import { Router, Response } from 'express';
import { db } from './db';
import { apiKeys } from '@shared/schema';
import { eq, desc, and, isNull } from 'drizzle-orm';
import crypto from 'crypto';

const router = Router();

function generateApiKey(): { key: string; prefix: string } {
  const prefix = 'pk_' + crypto.randomBytes(4).toString('hex');
  const secret = crypto.randomBytes(24).toString('hex');
  return {
    key: `${prefix}_${secret}`,
    prefix: prefix
  };
}

function hashApiKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

router.get('/', async (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Non autorisé' });
    }

    const keys = await db.select({
      id: apiKeys.id,
      name: apiKeys.name,
      keyPrefix: apiKeys.keyPrefix,
      description: apiKeys.description,
      permissions: apiKeys.permissions,
      lastUsedAt: apiKeys.lastUsedAt,
      expiresAt: apiKeys.expiresAt,
      isActive: apiKeys.isActive,
      createdAt: apiKeys.createdAt,
      revokedAt: apiKeys.revokedAt,
    })
    .from(apiKeys)
    .orderBy(desc(apiKeys.createdAt));

    res.json(keys);
  } catch (error: any) {
    console.error('Error fetching API keys:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/', async (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Non autorisé' });
    }

    const { name, description, permissions = ['read'], expiresAt } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Le nom est requis' });
    }

    const { key, prefix } = generateApiKey();
    const hashedKey = hashApiKey(key);

    const [newKey] = await db.insert(apiKeys).values({
      name,
      key: hashedKey,
      keyPrefix: prefix,
      description,
      createdById: req.user.id,
      permissions,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      isActive: true,
    }).returning();

    res.json({
      id: newKey.id,
      name: newKey.name,
      key: key,
      keyPrefix: prefix,
      description: newKey.description,
      permissions: newKey.permissions,
      expiresAt: newKey.expiresAt,
      createdAt: newKey.createdAt,
      message: 'Clé API créée. Copiez-la maintenant, elle ne sera plus affichée.'
    });
  } catch (error: any) {
    console.error('Error creating API key:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.delete('/:id', async (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Non autorisé' });
    }

    const id = parseInt(req.params.id);

    await db.update(apiKeys)
      .set({ 
        isActive: false, 
        revokedAt: new Date() 
      })
      .where(eq(apiKeys.id, id));

    res.json({ success: true, message: 'Clé API révoquée' });
  } catch (error: any) {
    console.error('Error revoking API key:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.patch('/:id', async (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Non autorisé' });
    }

    const id = parseInt(req.params.id);
    const { name, description, permissions } = req.body;

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (permissions !== undefined) updateData.permissions = permissions;

    const [updated] = await db.update(apiKeys)
      .set(updateData)
      .where(eq(apiKeys.id, id))
      .returning();

    res.json(updated);
  } catch (error: any) {
    console.error('Error updating API key:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export async function validateApiKey(key: string): Promise<{ valid: boolean; keyData?: any }> {
  if (!key) {
    return { valid: false };
  }

  const hashedKey = hashApiKey(key);
  
  const [keyRecord] = await db.select()
    .from(apiKeys)
    .where(
      and(
        eq(apiKeys.key, hashedKey),
        eq(apiKeys.isActive, true),
        isNull(apiKeys.revokedAt)
      )
    );

  if (!keyRecord) {
    return { valid: false };
  }

  if (keyRecord.expiresAt && new Date(keyRecord.expiresAt) < new Date()) {
    return { valid: false };
  }

  await db.update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeys.id, keyRecord.id));

  return { 
    valid: true, 
    keyData: {
      id: keyRecord.id,
      name: keyRecord.name,
      permissions: keyRecord.permissions
    }
  };
}

export default router;
