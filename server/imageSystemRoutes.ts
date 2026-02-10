import { Router, Request, Response } from 'express';
import { db } from './db';
import { 
  imageBrandKits, imageStyles, imageFormats, imageTemplates, 
  imagePages, imageSlots, imageGeneratedPrompts, imagePageModels 
} from '@shared/schema';
import { eq, desc, asc } from 'drizzle-orm';

function safeParseInt(value: any): number | null {
  if (value === undefined || value === null || value === '' || value === 'undefined' || value === 'null') return null;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? null : parsed;
}

const router = Router();

// ============================================
// BRAND KITS
// ============================================
router.get('/brand-kits', async (req: any, res: Response) => {
  try {
    const kits = await db.select().from(imageBrandKits).orderBy(desc(imageBrandKits.createdAt));
    res.json(kits);
  } catch (error: any) {
    console.error('Error fetching brand kits:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des brand kits' });
  }
});

router.get('/brand-kits/:id', async (req: any, res: Response) => {
  try {
    const [kit] = await db.select().from(imageBrandKits).where(eq(imageBrandKits.id, parseInt(req.params.id)));
    if (!kit) return res.status(404).json({ error: 'Brand kit non trouvé' });
    res.json(kit);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la récupération du brand kit' });
  }
});

router.post('/brand-kits', async (req: any, res: Response) => {
  try {
    const [kit] = await db.insert(imageBrandKits).values({
      ...req.body,
      createdById: req.user?.id
    }).returning();
    res.json(kit);
  } catch (error: any) {
    console.error('Error creating brand kit:', error);
    res.status(500).json({ error: 'Erreur lors de la création du brand kit' });
  }
});

router.put('/brand-kits/:id', async (req: any, res: Response) => {
  try {
    const [kit] = await db.update(imageBrandKits)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(imageBrandKits.id, parseInt(req.params.id)))
      .returning();
    res.json(kit);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la mise à jour du brand kit' });
  }
});

router.delete('/brand-kits/:id', async (req: any, res: Response) => {
  try {
    await db.delete(imageBrandKits).where(eq(imageBrandKits.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la suppression du brand kit' });
  }
});

// ============================================
// STYLES
// ============================================
router.get('/styles', async (req: any, res: Response) => {
  try {
    const brandKitId = safeParseInt(req.query.brandKitId);
    const styles = brandKitId 
      ? await db.select().from(imageStyles).where(eq(imageStyles.brandKitId, brandKitId)).orderBy(asc(imageStyles.order))
      : await db.select().from(imageStyles).orderBy(asc(imageStyles.order));
    res.json(styles);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la récupération des styles' });
  }
});

router.post('/styles', async (req: any, res: Response) => {
  try {
    const [style] = await db.insert(imageStyles).values(req.body).returning();
    res.json(style);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la création du style' });
  }
});

router.put('/styles/:id', async (req: any, res: Response) => {
  try {
    const [style] = await db.update(imageStyles)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(imageStyles.id, parseInt(req.params.id)))
      .returning();
    res.json(style);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la mise à jour du style' });
  }
});

router.delete('/styles/:id', async (req: any, res: Response) => {
  try {
    await db.delete(imageStyles).where(eq(imageStyles.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la suppression du style' });
  }
});

// ============================================
// FORMATS
// ============================================
router.get('/formats', async (req: any, res: Response) => {
  try {
    const brandKitId = safeParseInt(req.query.brandKitId);
    const formats = brandKitId
      ? await db.select().from(imageFormats).where(eq(imageFormats.brandKitId, brandKitId)).orderBy(asc(imageFormats.order))
      : await db.select().from(imageFormats).orderBy(asc(imageFormats.order));
    res.json(formats);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la récupération des formats' });
  }
});

router.post('/formats', async (req: any, res: Response) => {
  try {
    const [format] = await db.insert(imageFormats).values(req.body).returning();
    res.json(format);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la création du format' });
  }
});

router.put('/formats/:id', async (req: any, res: Response) => {
  try {
    const [format] = await db.update(imageFormats)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(imageFormats.id, parseInt(req.params.id)))
      .returning();
    res.json(format);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la mise à jour du format' });
  }
});

router.delete('/formats/:id', async (req: any, res: Response) => {
  try {
    await db.delete(imageFormats).where(eq(imageFormats.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la suppression du format' });
  }
});

// ============================================
// TEMPLATES
// ============================================
router.get('/templates', async (req: any, res: Response) => {
  try {
    const brandKitId = safeParseInt(req.query.brandKitId);
    const templates = brandKitId
      ? await db.select().from(imageTemplates).where(eq(imageTemplates.brandKitId, brandKitId)).orderBy(asc(imageTemplates.order))
      : await db.select().from(imageTemplates).orderBy(asc(imageTemplates.order));
    res.json(templates);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la récupération des templates' });
  }
});

router.post('/templates', async (req: any, res: Response) => {
  try {
    const [template] = await db.insert(imageTemplates).values(req.body).returning();
    res.json(template);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la création du template' });
  }
});

router.put('/templates/:id', async (req: any, res: Response) => {
  try {
    const [template] = await db.update(imageTemplates)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(imageTemplates.id, parseInt(req.params.id)))
      .returning();
    res.json(template);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la mise à jour du template' });
  }
});

router.delete('/templates/:id', async (req: any, res: Response) => {
  try {
    await db.delete(imageTemplates).where(eq(imageTemplates.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la suppression du template' });
  }
});

// ============================================
// PAGES
// ============================================
router.get('/pages', async (req: any, res: Response) => {
  try {
    const brandKitId = safeParseInt(req.query.brandKitId);
    const pages = brandKitId
      ? await db.select().from(imagePages).where(eq(imagePages.brandKitId, brandKitId)).orderBy(desc(imagePages.createdAt))
      : await db.select().from(imagePages).orderBy(desc(imagePages.createdAt));
    res.json(pages);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la récupération des pages' });
  }
});

router.post('/pages', async (req: any, res: Response) => {
  try {
    const [page] = await db.insert(imagePages).values(req.body).returning();
    res.json(page);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la création de la page' });
  }
});

router.put('/pages/:id', async (req: any, res: Response) => {
  try {
    const [page] = await db.update(imagePages)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(imagePages.id, parseInt(req.params.id)))
      .returning();
    res.json(page);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la mise à jour de la page' });
  }
});

router.delete('/pages/:id', async (req: any, res: Response) => {
  try {
    await db.delete(imagePages).where(eq(imagePages.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la suppression de la page' });
  }
});

// ============================================
// SLOTS
// ============================================
router.get('/slots', async (req: any, res: Response) => {
  try {
    const pageId = safeParseInt(req.query.pageId);
    const slots = pageId
      ? await db.select().from(imageSlots).where(eq(imageSlots.pageId, pageId)).orderBy(asc(imageSlots.order))
      : await db.select().from(imageSlots).orderBy(asc(imageSlots.order));
    res.json(slots);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la récupération des slots' });
  }
});

router.post('/slots', async (req: any, res: Response) => {
  try {
    const [slot] = await db.insert(imageSlots).values(req.body).returning();
    res.json(slot);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la création du slot' });
  }
});

router.put('/slots/:id', async (req: any, res: Response) => {
  try {
    const [slot] = await db.update(imageSlots)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(imageSlots.id, parseInt(req.params.id)))
      .returning();
    res.json(slot);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la mise à jour du slot' });
  }
});

router.delete('/slots/:id', async (req: any, res: Response) => {
  try {
    await db.delete(imageSlots).where(eq(imageSlots.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la suppression du slot' });
  }
});

// ============================================
// GENERATED PROMPTS
// ============================================
router.get('/generated-prompts', async (req: any, res: Response) => {
  try {
    const slotId = safeParseInt(req.query.slotId);
    const prompts = slotId
      ? await db.select().from(imageGeneratedPrompts).where(eq(imageGeneratedPrompts.slotId, slotId)).orderBy(desc(imageGeneratedPrompts.createdAt))
      : await db.select().from(imageGeneratedPrompts).orderBy(desc(imageGeneratedPrompts.createdAt));
    res.json(prompts);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la récupération des prompts' });
  }
});

router.post('/generated-prompts', async (req: any, res: Response) => {
  try {
    const [prompt] = await db.insert(imageGeneratedPrompts).values({
      ...req.body,
      generatedById: req.user?.id
    }).returning();
    res.json(prompt);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la création du prompt' });
  }
});

router.delete('/generated-prompts/:id', async (req: any, res: Response) => {
  try {
    await db.delete(imageGeneratedPrompts).where(eq(imageGeneratedPrompts.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la suppression du prompt' });
  }
});

// ============================================
// PAGE MODELS (Consolidated Templates)
// ============================================
router.get('/page-models', async (req: any, res: Response) => {
  try {
    const brandKitId = safeParseInt(req.query.brandKitId);
    const query = brandKitId 
      ? db.select().from(imagePageModels).where(eq(imagePageModels.brandKitId, brandKitId)).orderBy(desc(imagePageModels.createdAt))
      : db.select().from(imagePageModels).orderBy(desc(imagePageModels.createdAt));
    const models = await query;
    res.json(models);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la récupération des modèles de page' });
  }
});

router.get('/page-models/:id', async (req: any, res: Response) => {
  try {
    const [model] = await db.select().from(imagePageModels).where(eq(imagePageModels.id, parseInt(req.params.id)));
    if (!model) return res.status(404).json({ error: 'Modèle non trouvé' });
    res.json(model);
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la récupération du modèle' });
  }
});

router.post('/page-models', async (req: any, res: Response) => {
  try {
    const [model] = await db.insert(imagePageModels).values({
      ...req.body,
      createdById: req.user?.id
    }).returning();
    res.json(model);
  } catch (error: any) {
    console.error('Error creating page model:', error);
    res.status(500).json({ error: 'Erreur lors de la création du modèle' });
  }
});

router.post('/page-models/:id/apply', async (req: any, res: Response) => {
  try {
    const [model] = await db.select().from(imagePageModels).where(eq(imagePageModels.id, parseInt(req.params.id)));
    if (!model) return res.status(404).json({ error: 'Modèle non trouvé' });

    const pageConfig = model.pageConfig as any;
    const slotsConfig = model.slotsConfig as any[];

    const [newPage] = await db.insert(imagePages).values({
      brandKitId: req.body.brandKitId || model.brandKitId,
      slug: req.body.slug || `page-${Date.now()}`,
      name: req.body.name || pageConfig.name || 'Nouvelle page',
      theme: pageConfig.theme,
      promise: pageConfig.promise,
      cta: pageConfig.cta,
      persona: pageConfig.persona,
      metadata: pageConfig.metadata || {}
    }).returning();

    const createdSlots = [];
    for (const slotConfig of slotsConfig) {
      const [slot] = await db.insert(imageSlots).values({
        pageId: newPage.id,
        name: slotConfig.name,
        role: slotConfig.role,
        formatId: slotConfig.formatId,
        allowedStyleIds: slotConfig.allowedStyleIds || [],
        allowedTemplateIds: slotConfig.allowedTemplateIds || [],
        constraints: slotConfig.constraints || {},
        order: slotConfig.order || 0
      }).returning();
      createdSlots.push(slot);
    }

    res.json({ page: newPage, slots: createdSlots });
  } catch (error: any) {
    console.error('Error applying page model:', error);
    res.status(500).json({ error: 'Erreur lors de l\'application du modèle' });
  }
});

router.delete('/page-models/:id', async (req: any, res: Response) => {
  try {
    await db.delete(imagePageModels).where(eq(imagePageModels.id, parseInt(req.params.id)));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: 'Erreur lors de la suppression du modèle' });
  }
});

// ============================================
// ANALYZE REFERENCE IMAGE (GPT-4 Vision)
// ============================================
router.post('/analyze-reference-image', async (req: any, res: Response) => {
  try {
    const { imageBase64, mimeType } = req.body;
    
    if (!imageBase64) {
      return res.status(400).json({ error: 'Image requise' });
    }

    const OpenAI = (await import('openai')).default;
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this reference image for AI image generation. Extract and describe in English:
1. **Visual Style**: lighting, color palette, mood, atmosphere
2. **Composition**: framing, perspective, subject placement
3. **Key Elements**: main subjects, materials, textures
4. **Technical Aspects**: depth of field, contrast, saturation

Format your response as a concise prompt description that could be used to recreate a similar image. Be specific and use professional photography/design terminology. Keep it under 150 words.`
            },
            {
              type: "image_url",
              image_url: {
                url: `data:${mimeType || 'image/jpeg'};base64,${imageBase64}`
              }
            }
          ]
        }
      ],
      max_tokens: 500
    });

    const analysis = response.choices[0]?.message?.content || '';
    
    res.json({ 
      success: true, 
      analysis,
      usage: response.usage
    });
  } catch (error: any) {
    console.error('Error analyzing reference image:', error);
    res.status(500).json({ error: 'Erreur lors de l\'analyse de l\'image: ' + error.message });
  }
});

export default router;
