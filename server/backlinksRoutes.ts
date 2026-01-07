import { Router, Request, Response } from 'express';
import { db } from './db';
import { backlinks, backlinkAlerts, clients, insertBacklinkSchema } from '@shared/schema';
import { eq, desc, and, sql } from 'drizzle-orm';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const { clientId } = req.query;
    
    let query = db.select().from(backlinks);
    
    if (clientId) {
      query = query.where(eq(backlinks.clientId, parseInt(clientId as string))) as any;
    }
    
    const result = await query.orderBy(desc(backlinks.createdAt));
    res.json(result);
  } catch (error: any) {
    console.error('Error fetching backlinks:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/stats/:clientId', async (req: Request, res: Response) => {
  try {
    const clientId = parseInt(req.params.clientId);
    
    const allBacklinks = await db
      .select()
      .from(backlinks)
      .where(eq(backlinks.clientId, clientId));
    
    const total = allBacklinks.length;
    const doFollow = allBacklinks.filter(b => b.linkType === 'dofollow').length;
    const noFollow = allBacklinks.filter(b => b.linkType === 'nofollow').length;
    const active = allBacklinks.filter(b => b.status === 'active').length;
    const lost = allBacklinks.filter(b => b.status === 'lost').length;
    const broken = allBacklinks.filter(b => b.status === 'broken').length;
    
    const avgDA = allBacklinks.length > 0
      ? allBacklinks.reduce((sum, b) => sum + (b.domainAuthority || 0), 0) / allBacklinks.length
      : 0;
    
    const avgPA = allBacklinks.length > 0
      ? allBacklinks.reduce((sum, b) => sum + (b.pageAuthority || 0), 0) / allBacklinks.length
      : 0;
    
    res.json({
      total,
      doFollow,
      noFollow,
      active,
      lost,
      broken,
      avgDomainAuthority: Math.round(avgDA * 10) / 10,
      avgPageAuthority: Math.round(avgPA * 10) / 10,
    });
  } catch (error: any) {
    console.error('Error fetching backlink stats:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const validated = insertBacklinkSchema.parse(req.body);
    
    const [newBacklink] = await db
      .insert(backlinks)
      .values(validated)
      .returning();
    
    res.status(201).json(newBacklink);
  } catch (error: any) {
    console.error('Error creating backlink:', error);
    res.status(400).json({ error: error.message });
  }
});

router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const updates = req.body;
    
    const [updated] = await db
      .update(backlinks)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(backlinks.id, id))
      .returning();
    
    if (!updated) {
      return res.status(404).json({ error: 'Backlink not found' });
    }
    
    res.json(updated);
  } catch (error: any) {
    console.error('Error updating backlink:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    
    await db.delete(backlinks).where(eq(backlinks.id, id));
    
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting backlink:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/alerts', async (req: Request, res: Response) => {
  try {
    const { clientId, unreadOnly } = req.query;
    
    let conditions = [];
    
    if (clientId) {
      conditions.push(eq(backlinkAlerts.clientId, parseInt(clientId as string)));
    }
    
    if (unreadOnly === 'true') {
      conditions.push(eq(backlinkAlerts.isRead, false));
    }
    
    let query = db.select().from(backlinkAlerts);
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    const alerts = await query.orderBy(desc(backlinkAlerts.createdAt));
    res.json(alerts);
  } catch (error: any) {
    console.error('Error fetching backlink alerts:', error);
    res.status(500).json({ error: error.message });
  }
});

router.patch('/alerts/:id/read', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    
    const [updated] = await db
      .update(backlinkAlerts)
      .set({ isRead: true })
      .where(eq(backlinkAlerts.id, id))
      .returning();
    
    res.json(updated);
  } catch (error: any) {
    console.error('Error marking alert as read:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/check/:clientId', async (req: Request, res: Response) => {
  try {
    const clientId = parseInt(req.params.clientId);
    
    const clientBacklinks = await db
      .select()
      .from(backlinks)
      .where(eq(backlinks.clientId, clientId));
    
    let checkedCount = 0;
    const alerts: any[] = [];
    
    for (const backlink of clientBacklinks) {
      try {
        const response = await fetch(backlink.sourceUrl, {
          method: 'HEAD',
          signal: AbortSignal.timeout(10000),
        });
        
        const previousStatus = backlink.status;
        let newStatus = 'active';
        
        if (!response.ok) {
          newStatus = response.status === 404 ? 'lost' : 'broken';
        }
        
        await db
          .update(backlinks)
          .set({ status: newStatus, lastCheckedAt: new Date(), updatedAt: new Date() })
          .where(eq(backlinks.id, backlink.id));
        
        if (previousStatus !== newStatus && newStatus !== 'active') {
          const [alert] = await db
            .insert(backlinkAlerts)
            .values({
              backlinkId: backlink.id,
              clientId: clientId,
              alertType: newStatus,
              message: `Backlink ${newStatus}: ${backlink.sourceUrl}`,
            })
            .returning();
          alerts.push(alert);
        }
        
        checkedCount++;
      } catch (error) {
        await db
          .update(backlinks)
          .set({ status: 'broken', lastCheckedAt: new Date(), updatedAt: new Date() })
          .where(eq(backlinks.id, backlink.id));
      }
    }
    
    res.json({ checkedCount, alertsCreated: alerts.length, alerts });
  } catch (error: any) {
    console.error('Error checking backlinks:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
