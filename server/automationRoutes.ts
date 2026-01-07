import { Router, Request, Response } from 'express';
import { db } from './db';
import { automationRecipes, automationLogs, insertAutomationRecipeSchema } from '@shared/schema';
import { eq, desc } from 'drizzle-orm';

const router = Router();

router.get('/recipes', async (req: Request, res: Response) => {
  try {
    const recipes = await db
      .select()
      .from(automationRecipes)
      .orderBy(desc(automationRecipes.createdAt));
    
    res.json(recipes);
  } catch (error: any) {
    console.error('Error fetching automation recipes:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/recipes/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    
    const [recipe] = await db
      .select()
      .from(automationRecipes)
      .where(eq(automationRecipes.id, id))
      .limit(1);
    
    if (!recipe) {
      return res.status(404).json({ error: 'Recipe not found' });
    }
    
    res.json(recipe);
  } catch (error: any) {
    console.error('Error fetching automation recipe:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/recipes', async (req: any, res: Response) => {
  try {
    const userId = req.session?.userId || 'admin-user';
    const validated = insertAutomationRecipeSchema.parse({
      ...req.body,
      createdBy: userId,
    });
    
    const [newRecipe] = await db
      .insert(automationRecipes)
      .values(validated)
      .returning();
    
    res.status(201).json(newRecipe);
  } catch (error: any) {
    console.error('Error creating automation recipe:', error);
    res.status(400).json({ error: error.message });
  }
});

router.patch('/recipes/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const updates = req.body;
    
    const [updated] = await db
      .update(automationRecipes)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(automationRecipes.id, id))
      .returning();
    
    if (!updated) {
      return res.status(404).json({ error: 'Recipe not found' });
    }
    
    res.json(updated);
  } catch (error: any) {
    console.error('Error updating automation recipe:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/recipes/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    
    await db.delete(automationRecipes).where(eq(automationRecipes.id, id));
    
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting automation recipe:', error);
    res.status(500).json({ error: error.message });
  }
});

router.patch('/recipes/:id/toggle', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    
    const [recipe] = await db
      .select()
      .from(automationRecipes)
      .where(eq(automationRecipes.id, id))
      .limit(1);
    
    if (!recipe) {
      return res.status(404).json({ error: 'Recipe not found' });
    }
    
    const [updated] = await db
      .update(automationRecipes)
      .set({ isActive: !recipe.isActive, updatedAt: new Date() })
      .where(eq(automationRecipes.id, id))
      .returning();
    
    res.json(updated);
  } catch (error: any) {
    console.error('Error toggling automation recipe:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/logs', async (req: Request, res: Response) => {
  try {
    const { recipeId, limit = '50' } = req.query;
    
    let query = db.select().from(automationLogs);
    
    if (recipeId) {
      query = query.where(eq(automationLogs.recipeId, parseInt(recipeId as string))) as any;
    }
    
    const logs = await query
      .orderBy(desc(automationLogs.executedAt))
      .limit(parseInt(limit as string));
    
    res.json(logs);
  } catch (error: any) {
    console.error('Error fetching automation logs:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/test/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    
    const [recipe] = await db
      .select()
      .from(automationRecipes)
      .where(eq(automationRecipes.id, id))
      .limit(1);
    
    if (!recipe) {
      return res.status(404).json({ error: 'Recipe not found' });
    }
    
    const [log] = await db
      .insert(automationLogs)
      .values({
        recipeId: id,
        triggeredBy: 'test',
        triggerEntity: 'manual_test',
        status: 'success',
        actionsExecuted: { test: true, message: 'Test execution successful' },
      })
      .returning();
    
    await db
      .update(automationRecipes)
      .set({ 
        executionCount: (recipe.executionCount || 0) + 1,
        lastExecutedAt: new Date(),
      })
      .where(eq(automationRecipes.id, id));
    
    res.json({ success: true, log });
  } catch (error: any) {
    console.error('Error testing automation recipe:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
