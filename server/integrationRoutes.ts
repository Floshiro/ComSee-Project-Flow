import { Router, Response, Request } from 'express';
import { db } from './db';
import { tasks, clients } from '@shared/schema';
import { eq, and, ilike, sql } from 'drizzle-orm';
import { requireApiKey, requireApiKeyPermission } from './apiKeyMiddleware';
import { z } from 'zod';

const router = Router();

const findTaskQuerySchema = z.object({
  clientName: z.string().min(1, "clientName est requis"),
  period: z.string().min(1, "period est requis"),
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
});

const ALLOWED_SOURCE_APPS = ['CM_COMSEE'];

router.get('/tasks/find', requireApiKey, async (req: Request, res: Response) => {
  try {
    console.log('[Integration] /tasks/find called with:', { 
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
    });

    if (!queryValidation.success) {
      console.log('[Integration] Validation failed:', queryValidation.error.errors);
      return res.status(400).json({ 
        error: 'Paramètres invalides', 
        details: queryValidation.error.errors 
      });
    }

    const { clientName, period } = queryValidation.data;
    console.log('[Integration] Searching for client:', clientName, 'period:', period);

    const client = await db.select()
      .from(clients)
      .where(ilike(clients.name, `%${clientName}%`))
      .limit(1);

    if (client.length === 0) {
      console.log('[Integration] Client not found:', clientName);
      return res.status(404).json({ 
        error: 'Client non trouvé',
        clientName 
      });
    }

    console.log('[Integration] Client found:', client[0].name, 'ID:', client[0].id);

    const periodStr = String(period);
    let normalizedPeriod: string;

    if (periodStr.match(/^\d{4}-\d{2}$/)) {
      normalizedPeriod = periodStr;
    } else {
      const frenchMonths: Record<string, number> = {
        'janvier': 1, 'février': 2, 'mars': 3, 'avril': 4,
        'mai': 5, 'juin': 6, 'juillet': 7, 'août': 8,
        'septembre': 9, 'octobre': 10, 'novembre': 11, 'décembre': 12
      };
      
      const match = periodStr.toLowerCase().match(/(\w+)\s+(\d{4})/);
      if (match) {
        const monthNum = frenchMonths[match[1]];
        const year = match[2];
        if (monthNum !== undefined) {
          normalizedPeriod = `${year}-${String(monthNum).padStart(2, '0')}`;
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

    console.log('[Integration] Normalized period:', normalizedPeriod);

    const task = await db.select({
      id: tasks.id,
      title: tasks.title,
      status: tasks.status,
      planningPeriod: tasks.planningPeriod,
      clientId: tasks.clientId,
    })
    .from(tasks)
    .where(and(
      eq(tasks.clientId, client[0].id),
      eq(tasks.planningPeriod, normalizedPeriod)
    ))
    .limit(1);

    if (task.length === 0) {
      console.log('[Integration] Task not found for client:', client[0].id, 'period:', normalizedPeriod);
      return res.status(404).json({ 
        error: 'Tâche non trouvée pour cette période',
        clientName: client[0].name,
        period: normalizedPeriod,
        hint: 'Assurez-vous que la tâche a un champ planningPeriod défini au format YYYY-MM'
      });
    }

    console.log('[Integration] Task found:', task[0].id, task[0].title);

    const statusMap: Record<string, string> = {
      'todo': 'A_FAIRE',
      'in_progress': 'EN_COURS',
      'done': 'TERMINE',
      'review': 'EN_REVISION',
    };

    res.json({
      task: {
        id: task[0].id,
        clientName: client[0].name,
        period: periodStr,
        status: statusMap[task[0].status] || task[0].status.toUpperCase()
      }
    });
  } catch (error: any) {
    console.error('Error finding task:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/tasks/:taskId/ideas', requireApiKey, requireApiKeyPermission('write'), async (req: Request, res: Response) => {
  try {
    const sourceApp = req.headers['x-source-app'] as string;
    
    if (!sourceApp || !ALLOWED_SOURCE_APPS.includes(sourceApp)) {
      return res.status(400).json({ 
        error: 'Header X-Source-App invalide ou manquant',
        allowed: ALLOWED_SOURCE_APPS
      });
    }

    const taskId = parseInt(req.params.taskId);
    
    if (isNaN(taskId)) {
      return res.status(400).json({ error: 'ID de tâche invalide' });
    }

    const validation = addIdeaSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Données invalides', 
        details: validation.error.errors 
      });
    }

    const { ideaId, title, content, clientName, assignedMonth, status, createdAt } = validation.data;

    const [task] = await db.select()
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .limit(1);

    if (!task) {
      return res.status(404).json({ error: 'Tâche non trouvée' });
    }

    const ideaContent = `## ${title}\n\n${content}\n\n---\n*Source: ${sourceApp} | ID: ${ideaId} | Mois: ${assignedMonth} | Statut: ${status}*`;
    
    const currentDescription = task.description || '';
    const newDescription = currentDescription 
      ? `${currentDescription}\n\n---\n\n### Idée ajoutée le ${new Date().toLocaleDateString('fr-FR')}\n\n${ideaContent}`
      : `### Idée ajoutée le ${new Date().toLocaleDateString('fr-FR')}\n\n${ideaContent}`;

    await db.update(tasks)
      .set({ 
        description: newDescription,
        updatedAt: new Date()
      })
      .where(eq(tasks.id, taskId));

    console.log(`[Integration] Idée ${ideaId} ajoutée à la tâche ${taskId} depuis ${sourceApp}`);

    res.json({
      success: true,
      message: 'Idée ajoutée avec succès',
      taskId,
      ideaId
    });
  } catch (error: any) {
    console.error('Error adding idea to task:', error);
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
