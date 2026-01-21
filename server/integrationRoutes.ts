import { Router, Response, Request } from 'express';
import { db } from './db';
import { tasks, clients, publications } from '@shared/schema';
import { eq, and, ilike } from 'drizzle-orm';
import { requireApiKey, requireApiKeyPermission } from './apiKeyMiddleware';
import { z } from 'zod';

const router = Router();

const findTaskQuerySchema = z.object({
  clientName: z.string().min(1, "clientName est requis"),
  period: z.string().min(1, "period est requis"),
  packWedoor: z.enum(['true', 'false']).optional(),
});

const addIdeaSchema = z.object({
  ideaId: z.string().uuid(),
  title: z.string().min(1, "title est requis"),
  content: z.string().min(1, "content est requis"),
  clientName: z.string().min(1),
  assignedMonth: z.string().min(1),
  status: z.enum(['TO_VERIFY', 'APPROVED', 'REJECTED']).default('TO_VERIFY'),
  source: z.string().default('CM_COMSEE'),
  createdAt: z.string().datetime().optional(),
  packWedoor: z.boolean().optional().default(false),
});

const ALLOWED_SOURCE_APPS = ['CM_COMSEE'];

router.get('/publications/find', requireApiKey, async (req: Request, res: Response) => {
  try {
    console.log('[Integration] /publications/find called with:', { 
      clientName: req.query.clientName, 
      period: req.query.period,
      headers: {
        'x-api-key': req.headers['x-api-key'] ? 'present' : 'missing',
        'authorization': req.headers.authorization ? 'present' : 'missing'
      }
    });

    const queryValidation = findTaskQuerySchema.safeParse({
      clientName: typeof req.query.clientName === 'string' ? req.query.clientName : undefined,
      period: typeof req.query.period === 'string' ? req.query.period : undefined,
      packWedoor: typeof req.query.packWedoor === 'string' ? req.query.packWedoor : undefined,
    });

    if (!queryValidation.success) {
      console.log('[Integration] Validation failed:', queryValidation.error.errors);
      return res.status(400).json({ 
        error: 'Paramètres invalides', 
        details: queryValidation.error.errors 
      });
    }

    const { clientName, period, packWedoor } = queryValidation.data;
    const isPackWedoor = packWedoor === 'true';
    console.log('[Integration] Searching for client:', clientName, 'period:', period);

    const words = clientName.trim().split(/\s+/).filter(w => w.length >= 3);
    const searchTerms = words.slice(0, 2);
    
    console.log('[Integration] Search terms extracted:', searchTerms);

    let client: any[] = [];
    
    // Stratégie de recherche: 
    // 1. D'abord chercher un nom qui COMMENCE par le terme (plus précis)
    // 2. Ensuite chercher un mot qui COMMENCE par le terme (ex: "% Forma%")
    // 3. Éviter les correspondances partielles comme "Formation" pour "Forma"
    
    for (const term of searchTerms) {
      // Essayer d'abord: nom commence par le terme
      client = await db.select()
        .from(clients)
        .where(ilike(clients.name, `${term}%`))
        .limit(1);
      
      if (client.length > 0) {
        console.log('[Integration] Client found (starts with):', term);
        break;
      }
      
      // Sinon: un mot dans le nom commence par le terme (après un espace)
      client = await db.select()
        .from(clients)
        .where(ilike(clients.name, `% ${term}%`))
        .limit(1);
      
      if (client.length > 0) {
        console.log('[Integration] Client found (word starts with):', term);
        break;
      }
    }

    if (client.length === 0) {
      console.log('[Integration] Client not found with terms:', searchTerms);
      return res.status(404).json({ 
        error: 'Client non trouvé',
        clientName,
        searchTerms,
        hint: 'Aucun client ne correspond aux premiers mots du nom'
      });
    }

    console.log('[Integration] Client found:', client[0].name, 'ID:', client[0].id);

    const periodStr = String(period);
    let periodMonth: number;
    let periodYear: number;

    if (periodStr.match(/^\d{4}-\d{2}$/)) {
      const [year, month] = periodStr.split('-').map(Number);
      periodYear = year;
      periodMonth = month;
    } else {
      const frenchMonths: Record<string, number> = {
        'janvier': 1, 'février': 2, 'mars': 3, 'avril': 4,
        'mai': 5, 'juin': 6, 'juillet': 7, 'août': 8,
        'septembre': 9, 'octobre': 10, 'novembre': 11, 'décembre': 12
      };
      
      const match = periodStr.toLowerCase().match(/(\w+)\s+(\d{4})/);
      if (match) {
        const monthNum = frenchMonths[match[1]];
        const year = parseInt(match[2]);
        if (monthNum !== undefined) {
          periodMonth = monthNum;
          periodYear = year;
        } else {
          return res.status(400).json({ 
            error: 'Format de période invalide',
            expected: '2026-01 ou Janvier 2026' 
          });
        }
      } else {
        return res.status(400).json({ 
          error: 'Format de période invalide',
          expected: '2026-01 ou Janvier 2026' 
        });
      }
    }

    console.log('[Integration] Parsed period:', periodMonth, '/', periodYear, 'packWedoor:', isPackWedoor);

    const publication = await db.select({
      id: publications.id,
      clientId: publications.clientId,
      periodMonth: publications.periodMonth,
      periodYear: publications.periodYear,
      canal: publications.canal,
      statut: publications.statut,
      idees: publications.idees,
      packWedoor: publications.packWedoor,
    })
    .from(publications)
    .where(and(
      eq(publications.clientId, client[0].id),
      eq(publications.periodMonth, periodMonth),
      eq(publications.periodYear, periodYear),
      eq(publications.packWedoor, isPackWedoor)
    ))
    .limit(1);

    if (publication.length === 0) {
      console.log('[Integration] Publication not found for client:', client[0].id, 'period:', periodMonth, '/', periodYear, 'packWedoor:', isPackWedoor);
      return res.status(404).json({ 
        error: 'Publication non trouvée pour cette période',
        clientName: client[0].name,
        period: `${periodYear}-${String(periodMonth).padStart(2, '0')}`,
        packWedoor: isPackWedoor,
        hint: isPackWedoor 
          ? 'Aucune publication Pack Wedoor trouvée pour ce client et cette période'
          : 'Aucune publication classique trouvée pour ce client et cette période'
      });
    }

    console.log('[Integration] Publication found:', publication[0].id, 'canal:', publication[0].canal, 'packWedoor:', publication[0].packWedoor);

    const statusMap: Record<string, string> = {
      'IDEES_A_FAIRE': 'IDEES_A_FAIRE',
      'IDEES_A_VALIDER': 'IDEES_A_VALIDER',
      'EN_ATTENTE_VALIDATION': 'EN_ATTENTE_VALIDATION',
      'A_PRODUIRE': 'A_PRODUIRE',
      'EN_PRODUCTION': 'EN_PRODUCTION',
      'PUBLIE': 'PUBLIE',
    };

    res.json({
      publication: {
        id: publication[0].id,
        clientName: client[0].name,
        period: `${periodYear}-${String(periodMonth).padStart(2, '0')}`,
        canal: publication[0].canal,
        status: statusMap[publication[0].statut] || publication[0].statut,
        packWedoor: publication[0].packWedoor
      }
    });
  } catch (error: any) {
    console.error('Error finding publication:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/publications/:publicationId/ideas', requireApiKey, requireApiKeyPermission('write'), async (req: Request, res: Response) => {
  try {
    const sourceApp = req.headers['x-source-app'] as string;
    
    if (!sourceApp || !ALLOWED_SOURCE_APPS.includes(sourceApp)) {
      return res.status(400).json({ 
        error: 'Header X-Source-App invalide ou manquant',
        allowed: ALLOWED_SOURCE_APPS
      });
    }

    const publicationId = parseInt(req.params.publicationId);
    
    if (isNaN(publicationId)) {
      return res.status(400).json({ error: 'ID de publication invalide' });
    }

    const validation = addIdeaSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Données invalides', 
        details: validation.error.errors 
      });
    }

    const { ideaId, title, content, clientName, assignedMonth, status, packWedoor: ideaPackWedoor } = validation.data;

    const [publication] = await db.select()
      .from(publications)
      .where(eq(publications.id, publicationId))
      .limit(1);

    if (!publication) {
      return res.status(404).json({ error: 'Publication non trouvée' });
    }

    const packWedoorLabel = ideaPackWedoor ? ' | Type: Pack Wedoor' : '';
    const ideaContent = `## ${title}\n\n${content}\n\n---\n*Source: ${sourceApp} | ID: ${ideaId} | Mois: ${assignedMonth} | Statut: ${status}${packWedoorLabel}*`;
    
    const currentIdees = publication.idees || '';
    const newIdees = currentIdees 
      ? `${currentIdees}\n\n---\n\n### Idée ajoutée le ${new Date().toLocaleDateString('fr-FR')}\n\n${ideaContent}`
      : `### Idée ajoutée le ${new Date().toLocaleDateString('fr-FR')}\n\n${ideaContent}`;

    await db.update(publications)
      .set({ 
        idees: newIdees,
        dateDerniereAction: new Date(),
        updatedAt: new Date()
      })
      .where(eq(publications.id, publicationId));

    console.log(`[Integration] Idée ${ideaId} ajoutée à la publication ${publicationId} depuis ${sourceApp}`);

    res.json({
      success: true,
      message: 'Idée ajoutée avec succès',
      publicationId,
      ideaId
    });
  } catch (error: any) {
    console.error('Error adding idea to publication:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.get('/health', (req: Request, res: Response) => {
  res.json({ 
    status: 'ok', 
    service: 'ProjectFlow Integration API',
    timestamp: new Date().toISOString()
  });
});

export default router;
