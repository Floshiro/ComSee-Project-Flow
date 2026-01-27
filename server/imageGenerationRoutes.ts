import { Router, Request, Response } from 'express';
import { db } from './db';
import { users } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { google } from 'googleapis';
import { GoogleDriveService } from './services/googleDriveService';
import { decryptToken } from './encryption';
import OpenAI from 'openai';

const router = Router();

// OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Configuration OAuth2 pour Drive (utilise le callback existant)
const redirectUri = process.env.REPLIT_DEPLOYMENT
  ? `https://${process.env.REPLIT_DEPLOYMENT_URL || process.env.REPLIT_DEV_DOMAIN}/api/google/callback`
  : `https://${process.env.REPLIT_DEV_DOMAIN}/api/google/callback`;

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  redirectUri
);

// Scopes pour Google Drive
const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive'
];

// Middleware pour vérifier l'authentification
router.use((req: any, res, next) => {
  if (req.session?.userId && !req.user) {
    req.user = {
      id: req.session.userId,
      username: req.session.username || 'demo',
      email: req.session.email || 'demo@example.com',
      role: req.session.userRole || 'collaborator',
    };
  }
  next();
});

/**
 * GET /api/image-generation/drive-auth
 * Initie l'authentification Google Drive
 */
router.get('/drive-auth', async (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Non autorisé' });
    }

    // Générer un state token et le stocker en session
    const stateToken = `drive_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    req.session.googleOAuthState = stateToken;
    req.session.googleOAuthUserId = req.user.id;
    req.session.googleOAuthType = 'drive'; // Flag pour identifier le type d'auth

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: DRIVE_SCOPES,
      prompt: 'consent', // Force consent pour obtenir refresh token
      state: stateToken
    });

    res.json({ authUrl });
  } catch (error: any) {
    console.error('Error generating Drive auth URL:', error);
    res.status(500).json({ error: 'Erreur lors de la génération de l\'URL d\'authentification' });
  }
});

/**
 * GET /api/image-generation/drive-status
 * Vérifie si l'utilisateur a des tokens Drive valides
 */
router.get('/drive-status', async (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Non autorisé' });
    }

    const [user] = await db.select().from(users).where(eq(users.id, req.user.id));
    
    if (!user?.googleAccessToken || !user?.googleRefreshToken) {
      return res.json({ connected: false, message: 'Aucune connexion Google Drive' });
    }

    // Tester si les tokens fonctionnent
    try {
      const accessToken = decryptToken(user.googleAccessToken);
      const refreshToken = decryptToken(user.googleRefreshToken);
      
      oauth2Client.setCredentials({
        access_token: accessToken,
        refresh_token: refreshToken
      });

      // Tester l'accès Drive
      const drive = google.drive({ version: 'v3', auth: oauth2Client });
      await drive.about.get({ fields: 'user' });
      
      res.json({ connected: true, message: 'Google Drive connecté' });
    } catch (driveError: any) {
      console.error('Drive access error:', driveError.message);
      res.json({ 
        connected: false, 
        message: 'Tokens expirés ou permissions insuffisantes',
        needsReauth: true
      });
    }
  } catch (error: any) {
    console.error('Error checking Drive status:', error);
    res.status(500).json({ error: 'Erreur lors de la vérification' });
  }
});

/**
 * POST /api/image-generation/generate
 * Génère une image avec DALL-E 3
 */
router.post('/generate', async (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Non autorisé' });
    }

    const { prompt, size = '1024x1024', quality = 'standard', style = 'vivid' } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt requis' });
    }

    console.log(`Generating image with DALL-E 3: "${prompt.substring(0, 100)}..."`);

    const response = await openai.images.generate({
      model: 'dall-e-3',
      prompt,
      n: 1,
      size: size as '1024x1024' | '1792x1024' | '1024x1792',
      quality: quality as 'standard' | 'hd',
      style: style as 'vivid' | 'natural',
      response_format: 'b64_json'
    });

    const imageData = response.data[0];

    res.json({
      success: true,
      image: {
        b64_json: imageData.b64_json,
        revised_prompt: imageData.revised_prompt
      }
    });
  } catch (error: any) {
    console.error('Error generating image:', error);
    res.status(500).json({ 
      error: 'Erreur lors de la génération',
      details: error.message 
    });
  }
});

/**
 * POST /api/image-generation/generate-and-upload
 * Génère une image avec DALL-E 3 et l'upload sur Google Drive
 */
router.post('/generate-and-upload', async (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Non autorisé' });
    }

    const { 
      prompt, 
      fileName, 
      folderName = 'Batch Image Generator',
      size = '1024x1024', 
      quality = 'standard',
      style = 'vivid'
    } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt requis' });
    }

    // Récupérer les tokens Google de l'utilisateur
    const [user] = await db.select().from(users).where(eq(users.id, req.user.id));
    
    if (!user?.googleAccessToken || !user?.googleRefreshToken) {
      return res.status(401).json({ 
        error: 'Connexion Google requise',
        needsGoogleAuth: true 
      });
    }

    // Configurer OAuth2 avec les tokens de l'utilisateur
    try {
      const accessToken = decryptToken(user.googleAccessToken);
      const refreshToken = decryptToken(user.googleRefreshToken);
      
      // Vérifier que les tokens ont bien été déchiffrés (ne contiennent pas le format chiffré)
      if (!accessToken || !refreshToken || 
          accessToken.includes(':') && accessToken.length > 100 ||
          refreshToken.includes(':') && refreshToken.length > 100) {
        console.error('Tokens appear to still be encrypted or invalid');
        return res.status(401).json({ 
          error: 'Tokens Google corrompus, veuillez reconnecter votre compte Google',
          needsGoogleAuth: true 
        });
      }
      
      oauth2Client.setCredentials({
        access_token: accessToken,
        refresh_token: refreshToken
      });
    } catch (decryptError) {
      console.error('Error decrypting tokens:', decryptError);
      return res.status(401).json({ 
        error: 'Tokens Google invalides, reconnexion requise',
        needsGoogleAuth: true 
      });
    }

    console.log(`Generating image with DALL-E 3: "${prompt.substring(0, 100)}..."`);

    // 1. Générer l'image avec DALL-E
    const imageResponse = await openai.images.generate({
      model: 'dall-e-3',
      prompt,
      n: 1,
      size: size as '1024x1024' | '1792x1024' | '1024x1792',
      quality: quality as 'standard' | 'hd',
      style: style as 'vivid' | 'natural',
      response_format: 'b64_json'
    });

    const imageData = imageResponse.data[0];
    
    if (!imageData.b64_json) {
      throw new Error('Pas de données image reçues');
    }

    // 2. Convertir base64 en buffer
    const imageBuffer = Buffer.from(imageData.b64_json, 'base64');

    // 3. Upload sur Google Drive
    const driveService = new GoogleDriveService(oauth2Client);
    
    // Créer/trouver le dossier
    const folderId = await driveService.findOrCreateFolder(folderName);
    
    // Générer un nom de fichier unique si non fourni
    const finalFileName = fileName || `image_${Date.now()}.png`;
    
    // Upload l'image
    const uploadResult = await driveService.uploadImage(imageBuffer, finalFileName, folderId);

    console.log(`Image uploaded to Drive: ${uploadResult.webViewLink}`);

    res.json({
      success: true,
      image: {
        revised_prompt: imageData.revised_prompt,
        driveFile: uploadResult
      }
    });
  } catch (error: any) {
    console.error('Error generating/uploading image:', error);
    
    // Gérer les erreurs de token expiré
    if (error.message?.includes('invalid_grant') || error.message?.includes('Token has been expired')) {
      return res.status(401).json({ 
        error: 'Session Google expirée, reconnexion requise',
        needsGoogleAuth: true 
      });
    }
    
    res.status(500).json({ 
      error: 'Erreur lors de la génération/upload',
      details: error.message 
    });
  }
});

/**
 * POST /api/image-generation/batch-generate
 * Génère plusieurs images en batch
 */
router.post('/batch-generate', async (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Non autorisé' });
    }

    const { 
      prompts, // Array of { prompt, fileName }
      folderName = 'Batch Image Generator',
      size = '1024x1024', 
      quality = 'standard',
      style = 'vivid',
      uploadToDrive = true
    } = req.body;

    if (!prompts || !Array.isArray(prompts) || prompts.length === 0) {
      return res.status(400).json({ error: 'Liste de prompts requise' });
    }

    // Limiter le nombre d'images par batch
    if (prompts.length > 10) {
      return res.status(400).json({ error: 'Maximum 10 images par batch' });
    }

    let driveService: GoogleDriveService | null = null;
    let folderId: string | null = null;

    // Configurer Google Drive si upload requis
    if (uploadToDrive) {
      const [user] = await db.select().from(users).where(eq(users.id, req.user.id));
      
      if (!user?.googleAccessToken || !user?.googleRefreshToken) {
        return res.status(401).json({ 
          error: 'Connexion Google requise pour l\'upload',
          needsGoogleAuth: true 
        });
      }

      try {
        const accessToken = decryptToken(user.googleAccessToken);
        const refreshToken = decryptToken(user.googleRefreshToken);
        
        // Vérifier que les tokens ont bien été déchiffrés
        if (!accessToken || !refreshToken || 
            accessToken.includes(':') && accessToken.length > 100 ||
            refreshToken.includes(':') && refreshToken.length > 100) {
          return res.status(401).json({ 
            error: 'Tokens Google corrompus, veuillez reconnecter votre compte Google',
            needsGoogleAuth: true 
          });
        }
        
        oauth2Client.setCredentials({
          access_token: accessToken,
          refresh_token: refreshToken
        });
        
        driveService = new GoogleDriveService(oauth2Client);
        folderId = await driveService.findOrCreateFolder(folderName);
      } catch (decryptError) {
        return res.status(401).json({ 
          error: 'Tokens Google invalides',
          needsGoogleAuth: true 
        });
      }
    }

    const results: Array<{
      prompt: string;
      fileName: string;
      success: boolean;
      error?: string;
      driveFile?: { id: string; name: string; webViewLink: string; webContentLink: string };
      revisedPrompt?: string;
    }> = [];

    // Générer les images une par une (DALL-E n'accepte pas vraiment de batch)
    for (const item of prompts) {
      try {
        console.log(`Generating: ${item.fileName || 'unnamed'}`);
        
        const imageResponse = await openai.images.generate({
          model: 'dall-e-3',
          prompt: item.prompt,
          n: 1,
          size: size as '1024x1024' | '1792x1024' | '1024x1792',
          quality: quality as 'standard' | 'hd',
          style: style as 'vivid' | 'natural',
          response_format: 'b64_json'
        });

        const imageData = imageResponse.data[0];

        if (uploadToDrive && driveService && folderId && imageData.b64_json) {
          const imageBuffer = Buffer.from(imageData.b64_json, 'base64');
          const fileName = item.fileName || `image_${Date.now()}.png`;
          const uploadResult = await driveService.uploadImage(imageBuffer, fileName, folderId);
          
          results.push({
            prompt: item.prompt,
            fileName,
            success: true,
            driveFile: uploadResult,
            revisedPrompt: imageData.revised_prompt
          });
        } else {
          results.push({
            prompt: item.prompt,
            fileName: item.fileName || 'image.png',
            success: true,
            revisedPrompt: imageData.revised_prompt
          });
        }

        // Petit délai entre les requêtes pour éviter le rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (error: any) {
        console.error(`Error generating image for "${item.fileName}":`, error);
        results.push({
          prompt: item.prompt,
          fileName: item.fileName || 'image.png',
          success: false,
          error: error.message
        });
      }
    }

    res.json({
      success: true,
      totalRequested: prompts.length,
      totalSuccess: results.filter(r => r.success).length,
      totalFailed: results.filter(r => !r.success).length,
      results
    });
  } catch (error: any) {
    console.error('Error in batch generation:', error);
    res.status(500).json({ 
      error: 'Erreur lors de la génération batch',
      details: error.message 
    });
  }
});

/**
 * GET /api/image-generation/drive-status
 * Vérifie si l'utilisateur est connecté à Google Drive avec des tokens valides
 */
router.get('/drive-status', async (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Non autorisé' });
    }

    const [user] = await db.select().from(users).where(eq(users.id, req.user.id));
    
    // Vérifier si les tokens existent
    if (!user?.googleAccessToken || !user?.googleRefreshToken) {
      return res.json({ connected: false, reason: 'no_tokens' });
    }
    
    // Vérifier si les tokens peuvent être déchiffrés correctement
    const accessToken = decryptToken(user.googleAccessToken);
    const refreshToken = decryptToken(user.googleRefreshToken);
    
    // Si les tokens contiennent toujours le format chiffré, ils sont corrompus
    if (!accessToken || !refreshToken || 
        (accessToken.includes(':') && accessToken.length > 100) ||
        (refreshToken.includes(':') && refreshToken.length > 100)) {
      return res.json({ connected: false, reason: 'corrupted_tokens' });
    }
    
    res.json({ connected: true });
  } catch (error: any) {
    console.error('Error checking Drive status:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
