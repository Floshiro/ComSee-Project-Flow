import { Router } from "express";
import { db } from "./db";
import { eq, desc, and, sql } from "drizzle-orm";
import PDFDocument from "pdfkit";
import { storage } from "./storage";
import fs from "fs";
import path from "path";
import {
  keywords,
  articleIdeas,
  seoArticles,
  wordpressCredentials,
  clients,
  acfConfigurations,
  acfFieldMappings,
  seoCalendar,
  clientProducts,
  products,
  contentWorkflows,
  seoAudits,
  wireframes,
  wireframePages,
  wireframeElements,
  insertKeywordSchema,
  insertArticleIdeaSchema,
  insertSeoArticleSchema,
  insertWordpressCredentialSchema,
  insertSeoCalendarSchema,
  insertAcfFieldMappingSchema,
  insertContentWorkflowSchema,
} from "@shared/schema";
import { openaiService, NormalizedAcfField } from "./openaiService";
import { brevoService } from "./brevoService";
import { wordpressService } from "./wordpressService";

const router = Router();

// Helper function to normalize and order ACF fields from imported JSON config
function normalizeAcfFields(fieldsData: any[]): NormalizedAcfField[] {
  const normalizedFields: NormalizedAcfField[] = [];
  let order = 0;

  for (const group of fieldsData) {
    if (group.fields && Array.isArray(group.fields)) {
      for (const field of group.fields) {
        // Skip tab fields and fields without name
        if (field.type === 'tab' || !field.name) continue;
        
        // Only include text-based fields that can hold content
        const textTypes = ['text', 'textarea', 'wysiwyg', 'url', 'link'];
        if (!textTypes.includes(field.type)) continue;

        normalizedFields.push({
          key: field.key || field.name,
          name: field.name,
          label: field.label || field.name,
          type: field.type,
          order: order++,
          groupTitle: group.title
        });
      }
    }
  }

  console.log(`Normalized ${normalizedFields.length} ACF fields from config`);
  return normalizedFields;
}

// ========== KEYWORDS ROUTES ==========

// Get all keywords for a client
router.get("/keywords/client/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    const clientKeywords = await db
      .select()
      .from(keywords)
      .where(eq(keywords.clientId, clientId))
      .orderBy(desc(keywords.createdAt));

    res.json(clientKeywords);
  } catch (error) {
    console.error("Error fetching keywords:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des mots-clés" });
  }
});

// Add keyword for a client
router.post("/keywords", async (req, res) => {
  try {
    const validatedData = insertKeywordSchema.parse(req.body);
    
    const [newKeyword] = await db
      .insert(keywords)
      .values(validatedData)
      .returning();

    res.json(newKeyword);
  } catch (error) {
    console.error("Error adding keyword:", error);
    res.status(400).json({ error: "Erreur lors de l'ajout du mot-clé" });
  }
});

// Delete keyword
router.delete("/keywords/:id", async (req, res) => {
  try {
    const keywordId = parseInt(req.params.id);
    await db.delete(keywords).where(eq(keywords.id, keywordId));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting keyword:", error);
    res.status(500).json({ error: "Erreur lors de la suppression du mot-clé" });
  }
});

// ========== ARTICLE IDEAS ROUTES ==========

// Generate article ideas from a keyword using AI
router.post("/ideas/generate/:keywordId", async (req, res) => {
  try {
    const keywordId = parseInt(req.params.keywordId);
    const { numberOfIdeas = 5 } = req.body;

    // Get keyword details
    const [keyword] = await db
      .select()
      .from(keywords)
      .where(eq(keywords.id, keywordId));

    if (!keyword) {
      return res.status(404).json({ error: "Mot-clé introuvable" });
    }

    // Get client SEO context
    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, keyword.clientId));

    const clientContext = client?.seoContext || undefined;

    // Generate ideas using OpenAI with client context
    const ideas = await openaiService.generateArticleIdeas(keyword.keyword, numberOfIdeas, clientContext);

    // Save ideas to database
    const savedIdeas = [];
    for (const idea of ideas) {
      const [savedIdea] = await db
        .insert(articleIdeas)
        .values({
          keywordId: keywordId,
          clientId: keyword.clientId,
          title: idea.title,
          outline: idea.outline,
          targetKeywords: idea.targetKeywords,
          status: "draft",
        })
        .returning();
      
      savedIdeas.push(savedIdea);
    }

    res.json(savedIdeas);
  } catch (error) {
    console.error("Error generating ideas:", error);
    res.status(500).json({ error: "Erreur lors de la génération des idées" });
  }
});

// Get all ideas for a client
router.get("/ideas/client/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    const ideas = await db
      .select({
        idea: articleIdeas,
        keyword: keywords,
      })
      .from(articleIdeas)
      .leftJoin(keywords, eq(articleIdeas.keywordId, keywords.id))
      .where(eq(articleIdeas.clientId, clientId))
      .orderBy(desc(articleIdeas.createdAt));

    res.json(ideas);
  } catch (error) {
    console.error("Error fetching ideas:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des idées" });
  }
});

// Send idea to client for validation
router.post("/ideas/:id/send-validation", async (req, res) => {
  try {
    const ideaId = parseInt(req.params.id);

    // Get idea with client details
    const [result] = await db
      .select({
        idea: articleIdeas,
        client: clients,
      })
      .from(articleIdeas)
      .leftJoin(clients, eq(articleIdeas.clientId, clients.id))
      .where(eq(articleIdeas.id, ideaId));

    if (!result || !result.client) {
      return res.status(404).json({ error: "Idée ou client introuvable" });
    }

    const { idea, client } = result;

    if (!client.email) {
      return res.status(400).json({ error: "Le client n'a pas d'email" });
    }

    // Generate validation URLs (these will be webhooks)
    const baseUrl = process.env.REPLIT_DEV_DOMAIN 
      ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
      : `http://localhost:5000`;
    
    const validationUrl = `${baseUrl}/api/seo/ideas/${ideaId}/validate?action=approve`;
    const rejectionUrl = `${baseUrl}/api/seo/ideas/${ideaId}/validate?action=reject`;

    // Send email via Brevo
    await brevoService.sendValidationEmail(
      { email: client.email, name: client.name },
      {
        clientName: client.name,
        articleTitle: idea.title,
        articleOutline: idea.outline || "",
        validationUrl,
        rejectionUrl,
      }
    );

    // Update idea status
    await db
      .update(articleIdeas)
      .set({ 
        status: "sent",
        sentAt: new Date(),
      })
      .where(eq(articleIdeas.id, ideaId));

    res.json({ success: true, message: "Email envoyé au client" });
  } catch (error) {
    console.error("Error sending validation email:", error);
    res.status(500).json({ error: "Erreur lors de l'envoi de l'email" });
  }
});

// Direct validation by admin (without client email)
router.post("/ideas/:id/approve-direct", async (req, res) => {
  try {
    const ideaId = parseInt(req.params.id);

    // Update idea status
    await db
      .update(articleIdeas)
      .set({ 
        status: "approved",
        validatedAt: new Date(),
      })
      .where(eq(articleIdeas.id, ideaId));

    // Get idea details
    const [idea] = await db
      .select()
      .from(articleIdeas)
      .where(eq(articleIdeas.id, ideaId));

    if (!idea) {
      return res.status(404).json({ error: "Idée introuvable" });
    }

    // Generate complete article in background (non-blocking)
    generateCompleteArticle(idea).catch(err => {
      console.error("Error generating article in background:", err);
    });

    res.json({ success: true, message: "Article en cours de génération" });
  } catch (error) {
    console.error("Error approving idea:", error);
    res.status(500).json({ error: "Erreur lors de la validation" });
  }
});

// Webhook: Client validates or rejects an idea
router.get("/ideas/:id/validate", async (req, res) => {
  try {
    const ideaId = parseInt(req.params.id);
    const action = req.query.action as string; // 'approve' or 'reject'

    if (!action || !["approve", "reject"].includes(action)) {
      return res.status(400).send("Action invalide");
    }

    const status = action === "approve" ? "approved" : "rejected";

    // Update idea status
    await db
      .update(articleIdeas)
      .set({ 
        status,
        validatedAt: new Date(),
      })
      .where(eq(articleIdeas.id, ideaId));

    // If approved, generate complete article
    if (action === "approve") {
      // Get idea details
      const [idea] = await db
        .select()
        .from(articleIdeas)
        .where(eq(articleIdeas.id, ideaId));

      if (idea) {
        // Generate complete article in background (non-blocking)
        generateCompleteArticle(idea).catch(err => {
          console.error("Error generating article in background:", err);
        });
      }
    }

    // Send confirmation page
    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>${action === "approve" ? "Article validé" : "Article refusé"}</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            margin: 0;
            background: linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%);
          }
          .card {
            background: white;
            padding: 40px;
            border-radius: 16px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
            text-align: center;
            max-width: 500px;
          }
          .icon {
            font-size: 64px;
            margin-bottom: 20px;
          }
          h1 {
            color: #333;
            margin: 0 0 10px 0;
          }
          p {
            color: #666;
            line-height: 1.6;
          }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="icon">${action === "approve" ? "✅" : "❌"}</div>
          <h1>${action === "approve" ? "Article validé !" : "Article refusé"}</h1>
          <p>
            ${action === "approve" 
              ? "L'article complet est en cours de génération. Vous recevrez un email une fois qu'il sera publié sur votre site." 
              : "L'article a été refusé. Aucune action supplémentaire ne sera effectuée."}
          </p>
        </div>
      </body>
      </html>
    `);
  } catch (error) {
    console.error("Error validating idea:", error);
    res.status(500).send("Erreur lors de la validation");
  }
});

// Helper function to extract sections from markdown content with titles and paragraphs
function extractContentSections(content: string): Array<{ title: string; content: string }> {
  const sections: Array<{ title: string; content: string }> = [];
  const lines = content.split('\n');
  let currentTitle = '';
  let currentContent = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    
    // Check if line is a heading (H2 or H3 for sections)
    const headingMatch = trimmed.match(/^(#+)\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      
      // H2 is a main section (skip H1)
      if (level === 2) {
        // Save previous section if exists
        if (currentTitle && currentContent.trim()) {
          sections.push({
            title: currentTitle,
            content: currentContent.trim()
          });
        }
        
        // Start new section
        currentTitle = headingMatch[2];
        currentContent = '';
      } else if (level >= 3 && currentTitle) {
        // H3+ are part of current section's content
        currentContent += (currentContent ? '\n\n' : '') + trimmed;
      }
    } else if (trimmed && currentTitle) {
      // Content lines
      currentContent += (currentContent ? '\n' : '') + trimmed;
    }
  }

  // Save last section
  if (currentTitle && currentContent.trim()) {
    sections.push({
      title: currentTitle,
      content: currentContent.trim()
    });
  }

  console.log(`Extracted ${sections.length} H2 sections from article content`);
  return sections;
}

// Background function to generate complete article
async function generateCompleteArticle(idea: any) {
  try {
    console.log("=== generateCompleteArticle START ===");
    console.log("Idea:", { id: idea.id, title: idea.title, clientId: idea.clientId });
    
    // Get client SEO context
    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, idea.clientId));

    const clientContext = client?.seoContext || undefined;
    console.log("Client found:", client?.name);
    console.log("Client SEO Context exists:", !!clientContext);
    console.log("Context preview:", clientContext?.substring(0, 200) + "...");

    // Check if client has ACF configuration
    const [acfConfig] = await db
      .select()
      .from(acfConfigurations)
      .where(eq(acfConfigurations.clientId, idea.clientId));

    let article: any;
    let acfValues: Record<string, any> = {};

    if (acfConfig && acfConfig.fields) {
      // Client has ACF config - use new ACF-based generation
      console.log("Client has ACF config - using ACF-based generation");
      const normalizedFields = normalizeAcfFields(acfConfig.fields as any[]);
      
      if (normalizedFields.length > 0) {
        // Generate article with ACF-specific content
        const acfArticle = await openaiService.generateSeoArticleWithAcf(
          idea.title,
          idea.outline || "",
          idea.targetKeywords || [],
          normalizedFields,
          clientContext
        );
        
        article = {
          title: acfArticle.title,
          metaTitle: acfArticle.metaTitle,
          metaDescription: acfArticle.metaDescription,
          content: acfArticle.content, // Full article content for preview/editing
          imagePrompt: acfArticle.imagePrompt,
        };
        
        // Use ACF values directly from OpenAI response
        acfValues = acfArticle.acfValues;
        console.log(`ACF-based generation completed with ${Object.keys(acfValues).length} fields`);
      } else {
        // Fallback to standard generation if no valid ACF fields
        article = await openaiService.generateSeoArticle(
          idea.title,
          idea.outline || "",
          idea.targetKeywords || [],
          clientContext
        );
      }
    } else {
      // No ACF config - use standard generation
      console.log("No ACF config - using standard generation");
      article = await openaiService.generateSeoArticle(
        idea.title,
        idea.outline || "",
        idea.targetKeywords || [],
        clientContext
      );
    }

    // Generate image
    let imageUrl = "";
    if (article.imagePrompt) {
      try {
        imageUrl = await openaiService.generateArticleImage(article.imagePrompt);
      } catch (error) {
        console.error("Error generating image:", error);
      }
    }

    // Save to database with pre-mapped ACF values
    const [seoArticle] = await db
      .insert(seoArticles)
      .values({
        articleIdeaId: idea.id,
        clientId: idea.clientId,
        keywordId: idea.keywordId,
        title: article.title,
        metaTitle: article.metaTitle,
        metaDescription: article.metaDescription,
        content: article.content || "",
        imageUrl: imageUrl,
        imagePrompt: article.imagePrompt,
        acfValues: Object.keys(acfValues).length > 0 ? acfValues : null,
        status: "validated",
        validatedAt: new Date(),
      })
      .returning();

    console.log("Article generated successfully with pre-mapped ACF values:", seoArticle.id);

    // Note: Manual publication is now required via the "Publier" button
    // Article already has pre-mapped ACF values and is ready to publish
  } catch (error) {
    console.error("Error in generateCompleteArticle:", error);
  }
}

// ========== SEO ARTICLES ROUTES ==========

// Get all published articles (all clients)
router.get("/articles/all", async (req, res) => {
  try {
    const articles = await db
      .select({
        article: seoArticles,
        client: clients,
        keyword: keywords,
      })
      .from(seoArticles)
      .leftJoin(clients, eq(seoArticles.clientId, clients.id))
      .leftJoin(keywords, eq(seoArticles.keywordId, keywords.id))
      .orderBy(desc(seoArticles.publishedAt));

    res.json(articles);
  } catch (error) {
    console.error("Error fetching all articles:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des articles" });
  }
});

// Get all articles for a client
router.get("/articles/client/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    const articles = await db
      .select({
        article: seoArticles,
        idea: articleIdeas,
        keyword: keywords,
      })
      .from(seoArticles)
      .leftJoin(articleIdeas, eq(seoArticles.articleIdeaId, articleIdeas.id))
      .leftJoin(keywords, eq(seoArticles.keywordId, keywords.id))
      .where(eq(seoArticles.clientId, clientId))
      .orderBy(desc(seoArticles.createdAt));

    res.json(articles);
  } catch (error) {
    console.error("Error fetching articles:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des articles" });
  }
});

// Get single article
router.get("/articles/:id", async (req, res) => {
  try {
    const articleId = parseInt(req.params.id);
    const [article] = await db
      .select()
      .from(seoArticles)
      .where(eq(seoArticles.id, articleId));

    if (!article) {
      return res.status(404).json({ error: "Article introuvable" });
    }

    res.json(article);
  } catch (error) {
    console.error("Error fetching article:", error);
    res.status(500).json({ error: "Erreur lors de la récupération de l'article" });
  }
});

// Update article
router.patch("/articles/:id", async (req, res) => {
  try {
    const articleId = parseInt(req.params.id);
    const { title, metaTitle, metaDescription, content } = req.body;

    const [updatedArticle] = await db
      .update(seoArticles)
      .set({
        title,
        metaTitle,
        metaDescription,
        content,
        updatedAt: new Date(),
      })
      .where(eq(seoArticles.id, articleId))
      .returning();

    if (!updatedArticle) {
      return res.status(404).json({ error: "Article introuvable" });
    }

    res.json(updatedArticle);
  } catch (error) {
    console.error("Error updating article:", error);
    res.status(500).json({ error: "Erreur lors de la modification de l'article" });
  }
});

// Regenerate ACF values for an existing article based on current ACF config
router.post("/articles/:id/regenerate-acf", async (req, res) => {
  try {
    const articleId = parseInt(req.params.id);
    
    // Get the article
    const [article] = await db
      .select()
      .from(seoArticles)
      .where(eq(seoArticles.id, articleId));

    if (!article) {
      return res.status(404).json({ error: "Article introuvable" });
    }

    // Get ACF config for this client
    const [acfConfig] = await db
      .select()
      .from(acfConfigurations)
      .where(eq(acfConfigurations.clientId, article.clientId));

    if (!acfConfig || !acfConfig.fields) {
      return res.status(400).json({ error: "Aucune configuration ACF trouvée pour ce client" });
    }

    // Parse ACF fields from config
    const acfFields: any[] = [];
    const fieldsData = acfConfig.fields as any[];
    
    for (const group of fieldsData) {
      if (group.fields && Array.isArray(group.fields)) {
        for (const field of group.fields) {
          // Skip tab fields, only use actual input fields
          if (field.type !== 'tab' && field.name) {
            acfFields.push({
              key: field.key,
              name: field.name,
              label: field.label,
              type: field.type,
              group: group.title
            });
          }
        }
      }
    }

    if (acfFields.length === 0) {
      return res.status(400).json({ error: "Aucun champ ACF trouvé dans la configuration" });
    }

    // Extract H2 sections from article content
    const sections = extractContentSections(article.content);
    console.log(`Regenerate ACF: Extracted ${sections.length} content sections`);

    // Build ACF values intelligently
    const acfValues: Record<string, any> = {};
    
    // Categorize fields by their likely purpose based on name/label
    const normalizeText = (text: string) => 
      text.toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, '');

    // Track which sections have been used
    let sectionIndex = 0;
    
    for (const field of acfFields) {
      const normalizedLabel = normalizeText(field.label);
      const normalizedName = normalizeText(field.name);
      const combined = normalizedLabel + normalizedName;
      
      // Title fields
      if (combined.includes('titre') || combined.includes('title') || combined.includes('h1')) {
        if (!acfValues[field.name]) {
          acfValues[field.name] = article.title;
          console.log(`  Mapped title to ${field.label}`);
        }
      }
      // Meta description / SEO resume fields
      else if (combined.includes('resume') || combined.includes('description') || combined.includes('meta') || combined.includes('seo')) {
        if (!acfValues[field.name]) {
          acfValues[field.name] = article.metaDescription || article.metaTitle;
          console.log(`  Mapped meta to ${field.label}`);
        }
      }
      // Content/paragraph fields - distribute sections
      else if (field.type === 'textarea' || field.type === 'wysiwyg' || 
               combined.includes('paragraphe') || combined.includes('contenu') || combined.includes('content')) {
        if (sectionIndex < sections.length) {
          const section = sections[sectionIndex];
          acfValues[field.name] = `${section.title}\n\n${section.content}`;
          console.log(`  Mapped section ${sectionIndex + 1} to ${field.label}`);
          sectionIndex++;
        } else if (sections.length === 0) {
          // No sections, use full content for first content field only
          if (!Object.values(acfValues).includes(article.content)) {
            acfValues[field.name] = article.content;
            console.log(`  Mapped full content to ${field.label}`);
          }
        }
      }
    }

    console.log(`Regenerated ${Object.keys(acfValues).length} ACF fields for article ${articleId}`);

    // Update article with new ACF values
    const [updatedArticle] = await db
      .update(seoArticles)
      .set({
        acfValues: Object.keys(acfValues).length > 0 ? acfValues : null,
        updatedAt: new Date(),
      })
      .where(eq(seoArticles.id, articleId))
      .returning();

    res.json({ 
      success: true, 
      article: updatedArticle,
      acfFieldsCount: Object.keys(acfValues).length 
    });
  } catch (error) {
    console.error("Error regenerating ACF values:", error);
    res.status(500).json({ error: "Erreur lors de la régénération des champs ACF" });
  }
});

// ========== WORDPRESS CREDENTIALS ROUTES ==========

// Get WordPress credentials for a client
router.get("/wordpress-credentials/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    const [creds] = await db
      .select()
      .from(wordpressCredentials)
      .where(eq(wordpressCredentials.clientId, clientId));

    if (!creds) {
      return res.status(404).json({ error: "Identifiants non trouvés" });
    }

    res.json(creds);
  } catch (error) {
    console.error("Error fetching WordPress credentials:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des identifiants" });
  }
});

// Save or update WordPress credentials
router.post("/wordpress-credentials", async (req, res) => {
  try {
    const validatedData = insertWordpressCredentialSchema.parse(req.body);

    // Check if credentials already exist
    const [existing] = await db
      .select()
      .from(wordpressCredentials)
      .where(eq(wordpressCredentials.clientId, validatedData.clientId));

    let result;
    if (existing) {
      // Update existing
      [result] = await db
        .update(wordpressCredentials)
        .set(validatedData)
        .where(eq(wordpressCredentials.clientId, validatedData.clientId))
        .returning();
    } else {
      // Create new
      [result] = await db
        .insert(wordpressCredentials)
        .values(validatedData)
        .returning();
    }

    res.json(result);
  } catch (error) {
    console.error("Error saving WordPress credentials:", error);
    res.status(400).json({ error: "Erreur lors de la sauvegarde des identifiants" });
  }
});

// Test WordPress connection
router.post("/wordpress-credentials/test", async (req, res) => {
  try {
    const { siteUrl, username, applicationPassword } = req.body;

    const isValid = await wordpressService.testConnection({
      siteUrl,
      username,
      applicationPassword,
    });

    res.json({ valid: isValid });
  } catch (error) {
    console.error("Error testing WordPress connection:", error);
    res.status(500).json({ error: "Erreur lors du test de connexion" });
  }
});

// ========== CLIENT SEO CONTEXT ROUTES ==========

// Get client SEO context
router.get("/client-context/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId));

    if (!client) {
      return res.status(404).json({ error: "Client introuvable" });
    }

    res.json({ seoContext: client.seoContext || "" });
  } catch (error) {
    console.error("Error fetching client SEO context:", error);
    res.status(500).json({ error: "Erreur lors de la récupération du contexte" });
  }
});

// Update client SEO context
router.patch("/client-context/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    const { seoContext } = req.body;

    const [updatedClient] = await db
      .update(clients)
      .set({ 
        seoContext,
        updatedAt: new Date(),
      })
      .where(eq(clients.id, clientId))
      .returning();

    if (!updatedClient) {
      return res.status(404).json({ error: "Client introuvable" });
    }

    res.json({ seoContext: updatedClient.seoContext });
  } catch (error) {
    console.error("Error updating client SEO context:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour du contexte" });
  }
});

// ========== ACF CONFIGURATION ROUTES ==========

// Get ACF configuration for a client
router.get("/acf-config/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    
    const [config] = await db
      .select()
      .from(acfConfigurations)
      .where(eq(acfConfigurations.clientId, clientId));

    if (!config) {
      return res.json({ fields: null });
    }

    res.json({ fields: config.fields });
  } catch (error) {
    console.error("Error fetching ACF config:", error);
    res.status(500).json({ error: "Erreur lors de la récupération de la configuration ACF" });
  }
});

// Get normalized/ordered ACF fields for a client (for publish modal and generation)
router.get("/acf-fields-ordered/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    
    const [config] = await db
      .select()
      .from(acfConfigurations)
      .where(eq(acfConfigurations.clientId, clientId));

    if (!config || !config.fields) {
      return res.json({ fields: [] });
    }

    const normalizedFields = normalizeAcfFields(config.fields as any[]);
    res.json({ fields: normalizedFields });
  } catch (error) {
    console.error("Error fetching ordered ACF fields:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des champs ACF ordonnés" });
  }
});

// Save/Update ACF configuration for a client
router.post("/acf-config/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    const { fields } = req.body;

    if (!fields) {
      return res.status(400).json({ error: "Les champs ACF sont requis" });
    }

    // Check if config exists
    const [existingConfig] = await db
      .select()
      .from(acfConfigurations)
      .where(eq(acfConfigurations.clientId, clientId));

    let config;
    let mappingsDeleted = 0;
    
    if (existingConfig) {
      // Delete existing mappings when replacing ACF config
      const deleteResult = await db
        .delete(acfFieldMappings)
        .where(eq(acfFieldMappings.clientId, clientId))
        .returning();
      mappingsDeleted = deleteResult.length;
      console.log(`Cleared ${mappingsDeleted} old ACF mappings for client ${clientId}`);
      
      // Update existing config
      [config] = await db
        .update(acfConfigurations)
        .set({
          fields,
          updatedAt: new Date(),
        })
        .where(eq(acfConfigurations.clientId, clientId))
        .returning();
    } else {
      // Create new config
      [config] = await db
        .insert(acfConfigurations)
        .values({
          clientId,
          fields,
        })
        .returning();
    }

    res.json({ 
      success: true, 
      config,
      mappingsCleared: mappingsDeleted,
      message: mappingsDeleted > 0 
        ? `Configuration ACF mise à jour. ${mappingsDeleted} ancien(s) mapping(s) supprimé(s).`
        : "Configuration ACF enregistrée."
    });
  } catch (error) {
    console.error("Error saving ACF config:", error);
    res.status(500).json({ error: "Erreur lors de la sauvegarde de la configuration ACF" });
  }
});

// ========== ACF FIELD MAPPING ROUTES ==========

// Get ACF field mappings for a client
router.get("/acf-field-mappings/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    
    const mappings = await db
      .select()
      .from(acfFieldMappings)
      .where(eq(acfFieldMappings.clientId, clientId));

    res.json(mappings);
  } catch (error) {
    console.error("Error fetching ACF field mappings:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des mappings ACF" });
  }
});

// Create or update ACF field mapping
router.post("/acf-field-mappings", async (req, res) => {
  try {
    const validatedData = insertAcfFieldMappingSchema.parse(req.body);
    const { clientId, articleField } = validatedData;
    
    // Check if mapping already exists
    const [existing] = await db
      .select()
      .from(acfFieldMappings)
      .where(
        and(
          eq(acfFieldMappings.clientId, clientId),
          eq(acfFieldMappings.articleField, articleField)
        )
      );

    let mapping;
    if (existing) {
      // Update existing mapping
      [mapping] = await db
        .update(acfFieldMappings)
        .set({
          acfFieldKey: validatedData.acfFieldKey,
          acfFieldLabel: validatedData.acfFieldLabel,
          updatedAt: new Date(),
        })
        .where(eq(acfFieldMappings.id, existing.id))
        .returning();
    } else {
      // Create new mapping
      [mapping] = await db
        .insert(acfFieldMappings)
        .values(validatedData)
        .returning();
    }

    res.json(mapping);
  } catch (error) {
    console.error("Error saving ACF field mapping:", error);
    res.status(400).json({ error: "Erreur lors de la sauvegarde du mapping" });
  }
});

// Delete ACF field mapping
router.delete("/acf-field-mappings/:id", async (req, res) => {
  try {
    const mappingId = parseInt(req.params.id);
    
    await db
      .delete(acfFieldMappings)
      .where(eq(acfFieldMappings.id, mappingId));

    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting ACF field mapping:", error);
    res.status(500).json({ error: "Erreur lors de la suppression du mapping" });
  }
});

// ========== MANUAL PUBLICATION ROUTE ==========

// Manually publish article to WordPress with ACF fields
router.post("/articles/:id/publish", async (req, res) => {
  try {
    const articleId = parseInt(req.params.id);
    const { acfValues: formAcfValues } = req.body; // ACF field values from the form (optional overrides)

    // Get article
    const [article] = await db
      .select()
      .from(seoArticles)
      .where(eq(seoArticles.id, articleId));

    if (!article) {
      return res.status(404).json({ error: "Article introuvable" });
    }

    if (article.status === "published") {
      return res.status(400).json({ error: "Article déjà publié" });
    }

    // Get WordPress credentials
    const [wpCreds] = await db
      .select()
      .from(wordpressCredentials)
      .where(eq(wordpressCredentials.clientId, article.clientId));

    if (!wpCreds) {
      return res.status(400).json({ error: "Identifiants WordPress non configurés pour ce client" });
    }

    // Use pre-mapped ACF values from article, allow form overrides
    const finalAcfValues = {
      ...(article.acfValues || {}),
      ...(formAcfValues || {}),
    };

    // Publish to WordPress with ACF fields
    const wpPost = await wordpressService.publishArticle(
      wpCreds,
      article.title,
      article.content,
      article.metaTitle,
      article.metaDescription,
      article.imageUrl || undefined,
      Object.keys(finalAcfValues).length > 0 ? finalAcfValues : undefined
    );

    // Update article with WordPress info
    await db
      .update(seoArticles)
      .set({
        status: "published",
        wordpressPostId: wpPost.id,
        wordpressUrl: wpPost.link,
        publishedAt: new Date(),
      })
      .where(eq(seoArticles.id, articleId));

    res.json({ 
      success: true, 
      message: "Article publié avec succès",
      wordpressUrl: wpPost.link 
    });
  } catch (error) {
    console.error("Error publishing article:", error);
    res.status(500).json({ error: "Erreur lors de la publication de l'article" });
  }
});

// ========== SEO CALENDAR ROUTES ==========

// GET clients with Gold or Platinum subscription products
router.get("/calendar/clients", async (req, res) => {
  try {
    const clientsWithProducts = await db
      .select({
        id: clients.id,
        name: clients.name,
      })
      .from(clients)
      .innerJoin(
        clientProducts,
        eq(clients.id, clientProducts.clientId)
      )
      .innerJoin(
        products,
        eq(clientProducts.productId, products.id)
      )
      .where(
        sql`LOWER(${products.name}) LIKE '%gold%' OR LOWER(${products.name}) LIKE '%platinum%' OR LOWER(${products.name}) LIKE '%platinium%'`
      );

    const uniqueClients = Array.from(
      new Map(clientsWithProducts.map(c => [c.id, c])).values()
    );

    res.json(uniqueClients);
  } catch (error) {
    console.error("Error fetching SEO calendar clients:", error);
    res.status(500).json({ error: "Failed to fetch clients" });
  }
});

// GET calendar entries for a specific year
router.get("/calendar/:year", async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    
    if (isNaN(year)) {
      return res.status(400).json({ error: "Invalid year" });
    }

    const entries = await db
      .select()
      .from(seoCalendar)
      .where(eq(seoCalendar.year, year));

    res.json(entries);
  } catch (error) {
    console.error("Error fetching calendar entries:", error);
    res.status(500).json({ error: "Failed to fetch calendar entries" });
  }
});

// UPSERT calendar entry (create or update)
router.post("/calendar/upsert", async (req, res) => {
  try {
    const { clientId, year, month, content } = insertSeoCalendarSchema.parse(req.body);

    const [result] = await db
      .insert(seoCalendar)
      .values({ clientId, year, month, content })
      .onConflictDoUpdate({
        target: [seoCalendar.clientId, seoCalendar.year, seoCalendar.month],
        set: { content, updatedAt: new Date() },
      })
      .returning();

    res.json(result);
  } catch (error) {
    console.error("Error upserting calendar entry:", error);
    res.status(500).json({ error: "Failed to save calendar entry" });
  }
});

// ========== DELETE ROUTES ==========

// Delete an article idea
router.delete("/ideas/:id", async (req, res) => {
  try {
    const ideaId = parseInt(req.params.id);
    await db.delete(articleIdeas).where(eq(articleIdeas.id, ideaId));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting idea:", error);
    res.status(500).json({ error: "Erreur lors de la suppression de l'idée" });
  }
});

// Delete an article
router.delete("/articles/:id", async (req, res) => {
  try {
    const articleId = parseInt(req.params.id);
    await db.delete(seoArticles).where(eq(seoArticles.id, articleId));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting article:", error);
    res.status(500).json({ error: "Erreur lors de la suppression de l'article" });
  }
});

// ========== CONTENT GENERATION FROM AUDIT ==========

// Generate SEO content from audit recommendations and wireframe
router.post("/generate-content-from-audit", async (req, res) => {
  try {
    const { 
      keyword, 
      recommendations, 
      suggestedStructure, 
      suggestedSections, 
      suggestedContentTypes,
      keyDifferentiators,
      seoTips, 
      averageWordCount,
      wireframeData
    } = req.body;

    if (!keyword) {
      return res.status(400).json({ error: "Mot-clé requis" });
    }

    const content = await openaiService.generateContentFromAudit(
      keyword,
      recommendations || [],
      suggestedStructure || [],
      suggestedSections || [],
      suggestedContentTypes || [],
      keyDifferentiators || [],
      seoTips || [],
      averageWordCount || 800,
      wireframeData
    );

    res.json(content);
  } catch (error) {
    console.error("Error generating content from audit:", error);
    res.status(500).json({ error: "Erreur lors de la génération du contenu" });
  }
});

// ========== CONTENT WORKFLOWS ==========

// Get all content workflows
router.get("/workflows", async (req, res) => {
  try {
    const workflows = await db
      .select()
      .from(contentWorkflows)
      .orderBy(desc(contentWorkflows.updatedAt));
    res.json(workflows);
  } catch (error) {
    console.error("Error fetching workflows:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des workflows" });
  }
});

// Get workflow by audit ID (must be before :id route)
router.get("/workflows/by-audit/:auditId", async (req, res) => {
  try {
    const auditId = parseInt(req.params.auditId);
    const [workflow] = await db
      .select()
      .from(contentWorkflows)
      .where(eq(contentWorkflows.seoAuditId, auditId))
      .orderBy(desc(contentWorkflows.updatedAt))
      .limit(1);
    
    if (!workflow) {
      return res.status(404).json({ error: "Aucun workflow trouvé pour cet audit" });
    }
    res.json(workflow);
  } catch (error) {
    console.error("Error fetching workflow by audit:", error);
    res.status(500).json({ error: "Erreur lors de la récupération du workflow" });
  }
});

// Get single content workflow
router.get("/workflows/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [workflow] = await db
      .select()
      .from(contentWorkflows)
      .where(eq(contentWorkflows.id, id));
    
    if (!workflow) {
      return res.status(404).json({ error: "Workflow non trouvé" });
    }
    res.json(workflow);
  } catch (error) {
    console.error("Error fetching workflow:", error);
    res.status(500).json({ error: "Erreur lors de la récupération du workflow" });
  }
});

// Create new content workflow
router.post("/workflows", async (req, res) => {
  try {
    const validatedData = insertContentWorkflowSchema.parse(req.body);
    const [newWorkflow] = await db
      .insert(contentWorkflows)
      .values(validatedData)
      .returning();
    res.json(newWorkflow);
  } catch (error) {
    console.error("Error creating workflow:", error);
    res.status(500).json({ error: "Erreur lors de la création du workflow" });
  }
});

// Update content workflow
router.patch("/workflows/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const updateData = {
      ...req.body,
      updatedAt: new Date(),
    };
    
    const [updated] = await db
      .update(contentWorkflows)
      .set(updateData)
      .where(eq(contentWorkflows.id, id))
      .returning();
    
    if (!updated) {
      return res.status(404).json({ error: "Workflow non trouvé" });
    }
    res.json(updated);
  } catch (error) {
    console.error("Error updating workflow:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour du workflow" });
  }
});

// Delete content workflow
router.delete("/workflows/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [deleted] = await db
      .delete(contentWorkflows)
      .where(eq(contentWorkflows.id, id))
      .returning();
    
    if (!deleted) {
      return res.status(404).json({ error: "Workflow non trouvé" });
    }
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting workflow:", error);
    res.status(500).json({ error: "Erreur lors de la suppression du workflow" });
  }
});

// ========== PDF EXPORT ==========

// Helper to strip HTML tags while preserving headings as markdown
function stripHtml(html: string): string {
  let result = html
    // First handle <li> with nested <p> tags: <li><p>text</p></li> → \n- text
    .replace(/<li[^>]*>\s*<p[^>]*>([\s\S]*?)<\/p>\s*<\/li>/gi, '\n- $1')
    // Convert remaining <li> to bullet points
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/li>/gi, '')
    // Remove <ul> and <ol> tags
    .replace(/<\/?(ul|ol)[^>]*>/gi, '')
    // Convert HTML headings to markdown format
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '\n### $1\n')
    .replace(/<h4[^>]*>(.*?)<\/h4>/gi, '\n#### $1\n')
    .replace(/<h5[^>]*>(.*?)<\/h5>/gi, '\n##### $1\n')
    .replace(/<h6[^>]*>(.*?)<\/h6>/gi, '\n###### $1\n')
    // Convert <p> to line breaks
    .replace(/<p[^>]*>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    // Convert <br> to line breaks
    .replace(/<br\s*\/?>/gi, '\n')
    // Convert <strong> and <b> (keep text, remove tags)
    .replace(/<(strong|b)[^>]*>(.*?)<\/(strong|b)>/gi, '$2')
    // Convert <em> and <i> (keep text, remove tags)
    .replace(/<(em|i)[^>]*>(.*?)<\/(em|i)>/gi, '$2');
  
  // Strip remaining HTML tags
  result = result
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  // Fix bullet lines: merge bullet marker with text on next line
  result = result.replace(/-\s*\n\s*/g, '- ');
  
  // Clean up multiple line breaks
  result = result.replace(/\n{3,}/g, '\n\n');
  
  return result;
}

function cleanSpecialChars(text: string): string {
  return text
    .replace(/[''`´]/g, "'")
    .replace(/[""]/g, '"')
    .replace(/[—–]/g, '-')
    .replace(/…/g, '...')
    .replace(/[•●◆◦○]/g, '-')
    .replace(/[★⭐🌟]/g, '*')
    .replace(/[✓✔☑️]/g, '[ok]')
    .replace(/[✗✘❌]/g, '[x]')
    .replace(/[→►▶▸➜➔➡️]/g, '->')
    .replace(/[←◄◀]/g, '<-')
    .replace(/[📌📍]/g, '[!]')
    .replace(/[📈📊]/g, '[graph]')
    .replace(/[💡🔑]/g, '[*]')
    .replace(/[🔗🌐]/g, '[lien]')
    .replace(/[📝✏️]/g, '[note]')
    .replace(/[⚠️🚨]/g, '[!]')
    .replace(/[👉🔹🔸]/g, '>')
    .replace(/[📋📄📃]/g, '[doc]')
    .replace(/[🎯]/g, '[cible]')
    .replace(/[🚀]/g, '[go]')
    .replace(/[✨]/g, '*')
    .replace(/[❤️💚💙💛🧡💜🤍]/g, '')
    .replace(/[🔍🔎]/g, '[recherche]')
    .replace(/[📞📱]/g, '[tel]')
    .replace(/[📧✉️]/g, '[email]')
    .replace(/[🏠🏡]/g, '[maison]')
    .replace(/[👤👥]/g, '[user]')
    .replace(/[💰💵💶]/g, '[prix]')
    .replace(/[🕐🕑🕒⏰]/g, '[heure]')
    .replace(/[📅📆🗓️]/g, '[date]')
    .replace(/[ℹ️]/g, '[i]')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[œŒ]/g, 'oe')
    .replace(/\u200B/g, '')
    .replace(/\uFEFF/g, '')
    .replace(/\u200D/g, '')
    // Remove remaining non-printable and special Unicode (keep ASCII + Latin accented chars)
    .replace(/[^\x20-\x7E\n\r\t\u00A0-\u024F]/g, '')
    // Clean up multiple spaces (but preserve newlines)
    .replace(/[^\S\n\r]{2,}/g, ' ');
}

function extractHeadingsFromContent(htmlContent: string): string[] {
  if (!htmlContent) return [];
  const headings: string[] = [];
  const headingRegex = /<(h[1-3])[^>]*>([\s\S]*?)<\/\1>/gi;
  let match;
  while ((match = headingRegex.exec(htmlContent)) !== null) {
    const tag = match[1].toUpperCase();
    const text = match[2].replace(/<[^>]+>/g, '').trim();
    if (text) {
      const indent = tag === 'H1' ? '' : tag === 'H2' ? '  ' : '    ';
      headings.push(`${indent}${tag}: ${text}`);
    }
  }
  return headings;
}

// Export workflow as PDF
router.get("/workflows/:id/export-pdf", async (req, res) => {
  try {
    const workflowId = parseInt(req.params.id);
    
    // Get workflow
    const [workflow] = await db
      .select()
      .from(contentWorkflows)
      .where(eq(contentWorkflows.id, workflowId));
    
    if (!workflow) {
      return res.status(404).json({ error: "Workflow non trouvé" });
    }

    // Get audit data
    const [audit] = await db
      .select()
      .from(seoAudits)
      .where(eq(seoAudits.id, workflow.seoAuditId));

    // Get wireframe if exists
    let wireframe = null;
    let pages: any[] = [];
    let elements: any[] = [];
    
    if (workflow.wireframeId) {
      const [wf] = await db
        .select()
        .from(wireframes)
        .where(eq(wireframes.id, workflow.wireframeId));
      wireframe = wf;
      
      if (wireframe) {
        pages = await db
          .select()
          .from(wireframePages)
          .where(eq(wireframePages.wireframeId, wireframe.id));
        
        for (const page of pages) {
          const pageElements = await db
            .select()
            .from(wireframeElements)
            .where(eq(wireframeElements.pageId, page.id));
          elements.push(...pageElements);
        }
      }
    }

    // Get client name
    let clientName = "Non assigné";
    if (workflow.clientId) {
      const [client] = await db
        .select()
        .from(clients)
        .where(eq(clients.id, workflow.clientId));
      if (client) clientName = client.name;
    }

    // Parse insights from audit
    const insights = audit?.summaryInsights as any || {};
    const recommendations = insights.recommendations || [];
    const pageConstruction = insights.pageConstructionRecommendations || {};

    // Create PDF
    const doc = new PDFDocument({ 
      margin: 50,
      size: 'A4',
      info: {
        Title: `Workflow SEO - ${workflow.name}`,
        Author: 'ProjectFlow SEO',
      }
    });

    // Set response headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="workflow-${workflowId}-${workflow.name.replace(/[^a-z0-9]/gi, '-')}.pdf"`);
    
    doc.pipe(res);

    // Title page
    doc.fontSize(28).font('Helvetica-Bold').text('Contenu Intégration', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(20).font('Helvetica').text(workflow.name, { align: 'center' });
    doc.moveDown(1);
    
    doc.fontSize(12).font('Helvetica');
    doc.text(`Client: ${clientName}`, { align: 'center' });
    doc.text(`Mot-clé: ${audit?.keyword || 'N/A'}`, { align: 'center' });
    doc.text(`Date: ${new Date().toLocaleDateString('fr-FR')}`, { align: 'center' });
    
    doc.moveDown(1.5);

    // Section 1: Recommandations SEO (sur la première page)
    doc.fontSize(18).font('Helvetica-Bold').fillColor('#2563eb').text('Recommandations SEO', { underline: true });
    doc.fillColor('#000000');
    doc.moveDown(0.5);

    if (recommendations.length > 0) {
      doc.fontSize(12).font('Helvetica-Bold').text('Recommandations générales:');
      doc.moveDown(0.5);
      doc.fontSize(11).font('Helvetica');
      recommendations.forEach((rec: string, i: number) => {
        doc.text(`• ${cleanSpecialChars(rec)}`, { indent: 20 });
      });
      doc.moveDown(1);
    }

    const contentHeadings = extractHeadingsFromContent(workflow.contentBody || '');
    if (contentHeadings.length > 0) {
      doc.fontSize(14).font('Helvetica-Bold').text('Structure de page suggérée:');
      doc.moveDown(0.5);
      doc.fontSize(11).font('Helvetica');
      contentHeadings.forEach((item: string) => {
        doc.text(`> ${cleanSpecialChars(item)}`, { indent: 20 });
      });
      doc.moveDown(1);
    }

    if (pageConstruction.suggestedContentTypes?.length > 0) {
      doc.fontSize(14).font('Helvetica-Bold').text('Types de contenu recommandés:');
      doc.moveDown(0.5);
      doc.fontSize(11).font('Helvetica');
      doc.text(pageConstruction.suggestedContentTypes.join(', '), { indent: 20 });
      doc.moveDown(1);
    }

    if (pageConstruction.keyDifferentiators?.length > 0) {
      doc.fontSize(14).font('Helvetica-Bold').text('Points de différenciation:');
      doc.moveDown(0.5);
      doc.fontSize(11).font('Helvetica');
      pageConstruction.keyDifferentiators.forEach((item: string) => {
        doc.text(`★ ${item}`, { indent: 20 });
      });
      doc.moveDown(1);
    }

    if (pageConstruction.seoTips?.length > 0) {
      doc.fontSize(14).font('Helvetica-Bold').text('Conseils SEO techniques:');
      doc.moveDown(0.5);
      doc.fontSize(11).font('Helvetica');
      pageConstruction.seoTips.forEach((tip: string) => {
        doc.text(`✓ ${cleanSpecialChars(tip)}`, { indent: 20 });
      });
    }

    // Section 2: Contenu Rédactionnel - ONLY add if there's real content
    const hasWorkflowContent = (workflow.contentTitle && workflow.contentTitle.trim()) ||
      (workflow.contentMetaTitle && workflow.contentMetaTitle.trim()) ||
      (workflow.contentMetaDescription && workflow.contentMetaDescription.trim()) ||
      (workflow.contentBody && workflow.contentBody.trim());
    
    if (hasWorkflowContent) {
      doc.addPage();
      doc.fontSize(22).font('Helvetica-Bold').fillColor('#16a34a').text('2. Contenu Rédactionnel', { underline: true });
      doc.fillColor('#000000');
      doc.moveDown(1);

      if (workflow.contentTitle && workflow.contentTitle.trim()) {
        doc.fontSize(14).font('Helvetica-Bold').text('Titre (H1):');
        doc.fontSize(12).font('Helvetica').text(workflow.contentTitle, { indent: 20 });
        doc.moveDown(1);
      }

      if (workflow.contentMetaTitle && workflow.contentMetaTitle.trim()) {
        doc.fontSize(14).font('Helvetica-Bold').text('Meta Title:');
        doc.fontSize(12).font('Helvetica').text(workflow.contentMetaTitle, { indent: 20 });
        doc.moveDown(1);
      }

      if (workflow.contentMetaDescription && workflow.contentMetaDescription.trim()) {
        doc.fontSize(14).font('Helvetica-Bold').text('Meta Description:');
        doc.fontSize(12).font('Helvetica').text(workflow.contentMetaDescription, { indent: 20 });
        doc.moveDown(1);
      }

      if (workflow.contentBody && workflow.contentBody.trim()) {
        doc.fontSize(14).font('Helvetica-Bold').text('Contenu:');
        doc.moveDown(0.5);
        doc.fontSize(11).font('Helvetica');
        
        // Strip HTML and format content
        const plainContent = stripHtml(workflow.contentBody);
        const lines = plainContent.split('\n').filter(l => l.trim());
        
        lines.forEach(line => {
          const trimmedLine = line.trim();
          if (trimmedLine.startsWith('##')) {
            doc.moveDown(0.5);
            doc.fontSize(13).font('Helvetica-Bold').text(trimmedLine.replace(/^#+\s*/, ''));
            doc.fontSize(11).font('Helvetica');
          } else if (trimmedLine) {
            doc.text(trimmedLine, { indent: 20, align: 'justify' });
          }
        });
      }
    }

    // Section 3: Wireframe (visual representation)
    if (wireframe) {
      doc.addPage();
      doc.fontSize(22).font('Helvetica-Bold').fillColor('#9333ea').text('3. Wireframe', { underline: true });
      doc.fillColor('#000000');
      doc.moveDown(0.5);
      doc.fontSize(12).font('Helvetica').text(`${wireframe.name}`, { align: 'center' });
      doc.moveDown(1);

      // Draw wireframe representation - CENTERED, FIT ON ONE PAGE
      const margin = 30;
      const pdfPageWidth = doc.page.width - (margin * 2);
      const availableHeight = doc.page.height - doc.y - 80;
      
      // Scale factor to fit wireframe in PDF (fit both width and height)
      const wireframeWidth = wireframe.width || 1200;
      const wireframeHeight = wireframe.height || 800;
      const scaleX = pdfPageWidth / wireframeWidth;
      const scaleY = availableHeight / wireframeHeight;
      const scale = Math.min(scaleX, scaleY);
      
      // Calculate centered position
      const scaledWidth = wireframeWidth * scale;
      const scaledHeight = wireframeHeight * scale;
      const startX = (doc.page.width - scaledWidth) / 2;
      const startY = doc.y;
      
      // Draw wireframe border
      doc.rect(startX, startY, scaledWidth, scaledHeight)
         .stroke('#cccccc');

      // Draw elements for first page
      if (pages.length > 0) {
        const firstPage = pages[0];
        const pageEls = elements.filter((el: any) => el.pageId === firstPage.id);
        
        // Sort by y position for proper layering
        pageEls.sort((a: any, b: any) => (a.y || 0) - (b.y || 0));
        
        pageEls.forEach((el: any) => {
          const x = startX + (el.x || 0) * scale;
          const y = startY + (el.y || 0) * scale;
          const w = Math.max((el.width || 100) * scale, 20);
          const h = Math.max((el.height || 50) * scale, 15);
          
          // Different colors for different element types
          let fillColor = '#f0f0f0';
          let strokeColor = '#999999';
          let label = el.type;
          
          switch (el.type) {
            case 'header':
              fillColor = '#e3f2fd'; strokeColor = '#2196f3'; label = 'HEADER'; break;
            case 'hero':
              fillColor = '#fff3e0'; strokeColor = '#ff9800'; label = 'HERO'; break;
            case 'heading':
              fillColor = '#e8f5e9'; strokeColor = '#4caf50'; 
              label = el.label?.substring(0, 30) || 'H2'; break;
            case 'text': case 'paragraph':
              fillColor = '#fafafa'; strokeColor = '#bdbdbd'; 
              label = el.label?.substring(0, 30) || 'Texte'; break;
            case 'image':
              fillColor = '#fce4ec'; strokeColor = '#e91e63'; label = 'Image'; break;
            case 'cta': case 'button':
              fillColor = '#ede7f6'; strokeColor = '#673ab7'; 
              label = el.label || 'CTA'; break;
            case 'list':
              fillColor = '#e0f7fa'; strokeColor = '#00bcd4'; label = 'Liste'; break;
            case 'footer':
              fillColor = '#eceff1'; strokeColor = '#607d8b'; label = 'FOOTER'; break;
            case 'section':
              fillColor = '#f3e5f5'; strokeColor = '#9c27b0'; 
              label = el.label || 'Section'; break;
            default:
              label = el.type.toUpperCase();
          }
          
          // Draw element box
          doc.rect(x, y, w, h).fillAndStroke(fillColor, strokeColor);
          
          // Add label
          const fontSize = Math.max(6, Math.min(8, h * 0.25));
          doc.fontSize(fontSize).fillColor('#333333')
             .text(label.substring(0, 20), x + 2, y + h/2 - fontSize/2, { 
               width: w - 4, 
               height: h,
               align: 'center'
             });
        });
      }
      
      // Legend
      doc.y = startY + scaledHeight + 10;
      doc.fontSize(9).font('Helvetica').fillColor('#666666')
         .text(`${pages.length} page(s) - ${elements.length} éléments`, 0, doc.y, { 
           width: doc.page.width, 
           align: 'center' 
         });
    }

    doc.end();
  } catch (error) {
    console.error("Error generating PDF:", error);
    res.status(500).json({ error: "Erreur lors de la génération du PDF" });
  }
});

// Shared PDF generation function - used by both export-workflow-pdf and create-task-with-pdf
async function generateWorkflowPdfBuffer(params: {
  audit: any;
  clientName: string;
  contentDraft: any;
  wireframeId: number | null;
  wireframeImages: string[];
  revisionData: any;
  wireframe: any;
  pages: any[];
  elements: any[];
}): Promise<Buffer> {
  const { audit, clientName, contentDraft, wireframeImages, revisionData, wireframe, pages, elements } = params;

  const insights = audit?.summaryInsights as any || {};
  const recommendations = revisionData?.recommendations || insights.recommendations || [];
  const pageConstruction = {
    suggestedStructure: revisionData?.suggestedStructure || insights.pageConstructionRecommendations?.suggestedStructure || [],
    suggestedContentTypes: revisionData?.suggestedContentTypes || insights.pageConstructionRecommendations?.suggestedContentTypes || [],
    keyDifferentiators: revisionData?.keyDifferentiators || insights.pageConstructionRecommendations?.keyDifferentiators || [],
    seoTips: revisionData?.seoTips || insights.pageConstructionRecommendations?.seoTips || [],
  };

  const COLORS = {
    primary: '#1E3A5F',
    accent: '#4FB3BF',
    lightBg: '#F8FAFC',
    darkText: '#1E293B',
    mutedText: '#64748B',
    success: '#10B981',
    warning: '#F59E0B',
    h1: '#1E40AF',
    h2: '#059669',
    h3: '#7C3AED',
    h4: '#EA580C',
    white: '#FFFFFF',
    border: '#E2E8F0',
  };
  const FONTS = { size: { xl: 28, lg: 20, md: 14, sm: 11, xs: 9 } };
  const SPACING = { section: 25, paragraph: 12, small: 6 };
  const MARGIN = 50;
  let pageNumber = 0;

  const doc = new PDFDocument({ 
    margin: MARGIN,
    size: 'A4',
    bufferPages: true,
    info: {
      Title: `Workflow SEO - ${audit.keyword}`,
      Author: 'ProjectFlow SEO',
    }
  });

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));

  const pdfPromise = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  let currentSectionTitle = '';
  let isManualPageAdd = false;
  
  let pageContentCount = 0;
  const pageContentCounts: number[] = [0];
  
  const markContentRendered = () => {
    pageContentCount++;
    const currentPageIndex = pageNumber > 0 ? pageNumber - 1 : 0;
    if (pageContentCounts[currentPageIndex] !== undefined) {
      pageContentCounts[currentPageIndex]++;
    } else {
      pageContentCounts[currentPageIndex] = 1;
    }
  };
  
  doc.on('pageAdded', () => {
    if (isManualPageAdd) {
      pageContentCount = 0;
      pageContentCounts.push(0);
    } else {
      console.log(`PDF Export - WARNING: Auto page created (suppressing). doc.y=${doc.y}`);
      pageNumber++;
      pageContentCount = 0;
      pageContentCounts.push(0);
      drawMiniHeader(currentSectionTitle ? `${currentSectionTitle} (suite)` : '');
      markContentRendered();
    }
  });

  const drawSectionHeader = (title: string, color: string = COLORS.primary) => {
    const y = doc.y;
    doc.save();
    doc.rect(MARGIN, y, 4, 24).fill(color);
    doc.fontSize(FONTS.size.lg).font('Helvetica-Bold').fillColor(color);
    doc.text(title, MARGIN + 12, y + 4, { lineBreak: false });
    doc.restore();
    doc.y = y + 36;
  };

  const drawMiniHeader = (title: string) => {
    doc.save();
    doc.rect(0, 0, doc.page.width, 50).fill(COLORS.primary);
    doc.fontSize(FONTS.size.md).font('Helvetica-Bold').fillColor(COLORS.white);
    doc.text(title, MARGIN, 18, { lineBreak: false });
    doc.restore();
    doc.y = 70;
  };

  const CONTENT_START_Y = 70;
  const FOOTER_MARGIN = 50;
  const PAGE_USABLE_HEIGHT = doc.page.height - CONTENT_START_Y - FOOTER_MARGIN;
  
  const hasSpace = (requiredHeight: number): boolean => {
    const availableSpace = doc.page.height - FOOTER_MARGIN - doc.y;
    return requiredHeight <= availableSpace;
  };
  
  const createContinuationPage = (headerTitle: string): void => {
    addFooter(pageNumber, audit.keyword, clientName);
    
    isManualPageAdd = true;
    doc.addPage();
    isManualPageAdd = false;
    pageNumber++;
    currentSectionTitle = headerTitle;
    
    doc.save();
    doc.rect(0, 0, doc.page.width, 50).fill(COLORS.primary);
    doc.fontSize(FONTS.size.md).font('Helvetica-Bold').fillColor(COLORS.white);
    doc.text(`${headerTitle} (suite)`, MARGIN, 18, { lineBreak: false });
    doc.restore();
    doc.y = 70;
    markContentRendered();
  };
  
  const ensureSpace = (requiredHeight: number, headerTitle: string): boolean => {
    if (!hasSpace(requiredHeight)) {
      createContinuationPage(headerTitle);
    }
    return true;
  };
  
  const renderTextSafely = (text: string, options: { fontSize: number, font: string, color: string, width: number, x?: number, align?: 'left' | 'right' | 'center' | 'justify', lineGap?: number }, headerTitle: string) => {
    const { fontSize, font, color, width, x = MARGIN + 5, lineGap = 2 } = options;
    
    doc.fontSize(fontSize).font(font).fillColor(color);
    
    const words = text.split(/\s+/);
    let currentLine = '';
    const lines: string[] = [];
    
    words.forEach(word => {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const testWidth = doc.widthOfString(testLine);
      
      if (testWidth <= width) {
        currentLine = testLine;
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    });
    if (currentLine) lines.push(currentLine);
    
    const lineHeight = fontSize * 1.4 + lineGap;
    
    for (const line of lines) {
      if (!hasSpace(lineHeight + 2)) {
        createContinuationPage(headerTitle);
      }
      const lineY = doc.y;
      doc.save();
      doc.fontSize(fontSize).font(font).fillColor(color);
      doc.text(line, x, lineY, { width, lineBreak: false });
      doc.restore();
      doc.y = lineY + lineHeight;
    }
  };

  const splitTextIntoLines = (text: string, fontSize: number, font: string, maxWidth: number): string[] => {
    doc.fontSize(fontSize).font(font);
    const words = text.split(/\s+/);
    let currentLine = '';
    const lines: string[] = [];
    
    words.forEach(word => {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const testWidth = doc.widthOfString(testLine);
      
      if (testWidth <= maxWidth) {
        currentLine = testLine;
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    });
    if (currentLine) lines.push(currentLine);
    return lines;
  };

  const sanitizeItems = (items: string[] | undefined | null): string[] => {
    if (!items || !Array.isArray(items)) return [];
    return items.map(item => (item || '').trim()).filter(item => item.length > 0);
  };
  
  const hasRealContent = (str: string | undefined | null): boolean => {
    return !!(str && str.trim().length > 0);
  };

  const drawSubsection = (title: string, items: string[], bullet: string = '•', bgColor: string = COLORS.lightBg, headerTitle: string = 'RECOMMANDATIONS SEO'): number => {
    const sanitizedItems = sanitizeItems(items);
    if (sanitizedItems.length === 0) {
      console.log(`PDF Export - drawSubsection skipped (no content after sanitization): ${title}`);
      return 0;
    }
    
    const contentWidth = doc.page.width - (MARGIN * 2);
    
    const titleHeight = 25;
    if (!hasSpace(titleHeight + 5)) {
      createContinuationPage(headerTitle);
    }
    
    const titleY = doc.y;
    doc.save();
    doc.rect(MARGIN, titleY - 3, contentWidth, titleHeight).fill(bgColor);
    doc.fontSize(FONTS.size.md).font('Helvetica-Bold').fillColor(COLORS.primary);
    doc.text(title, MARGIN + 10, titleY + 3, { lineBreak: false });
    doc.restore();
    doc.y = titleY + titleHeight + 5;
    markContentRendered();
    
    const lineHeight = FONTS.size.sm * 1.4;
    let renderedCount = 0;
    for (const item of sanitizedItems) {
      const itemText = `${bullet} ${cleanSpecialChars(item)}`;
      const lines = splitTextIntoLines(itemText, FONTS.size.sm, 'Helvetica', contentWidth - 30);
      
      const firstLineHeight = lineHeight + 6;
      if (!hasSpace(firstLineHeight + 5)) {
        createContinuationPage(headerTitle);
      }
      
      const itemStartY = doc.y;
      
      for (const line of lines) {
        if (!hasSpace(lineHeight + 4)) {
          createContinuationPage(headerTitle);
        }
        const lineY = doc.y;
        doc.save();
        doc.rect(MARGIN, lineY - 2, contentWidth, lineHeight + 4).fill(bgColor);
        doc.restore();
        doc.save();
        doc.fontSize(FONTS.size.sm).font('Helvetica').fillColor(COLORS.darkText);
        doc.text(line, MARGIN + 15, lineY, { lineBreak: false });
        doc.restore();
        doc.y = lineY + lineHeight;
      }
      doc.y += 2;
      markContentRendered();
      renderedCount++;
    }
    doc.y += 10;
    return renderedCount;
  };

  const addFooter = (pageNum: number, keyword: string, client: string) => {
    const savedY = doc.y;
    const footerY = doc.page.height - 35;
    doc.moveTo(MARGIN, footerY).lineTo(doc.page.width - MARGIN, footerY).stroke(COLORS.border);
    doc.fontSize(FONTS.size.xs).font('Helvetica').fillColor(COLORS.mutedText);
    doc.text(`${keyword} | ${client}`, MARGIN, footerY + 8, { lineBreak: false });
    const pageText = `Page ${pageNum}`;
    const pageTextWidth = doc.widthOfString(pageText);
    doc.text(pageText, doc.page.width - MARGIN - pageTextWidth, footerY + 8, { lineBreak: false });
    doc.y = savedY;
  };

  // ============ PAGE 1: TITLE PAGE ============
  pageNumber = 1;
  pageContentCounts[0] = 0;
  
  doc.rect(0, 0, doc.page.width, 120).fill(COLORS.primary);
  markContentRendered();
  
  const logoPath = './attached_assets/cropped-Design-sans-titre-2023-10-19T100036.844-e1704272345439_1765899993956.png';
  try {
    const fsModule = await import('fs');
    if (fsModule.existsSync(logoPath)) {
      doc.image(logoPath, (doc.page.width - 60) / 2, 30, { width: 60 });
      markContentRendered();
    }
  } catch (e) {
    console.log("Logo not found, continuing without it");
  }

  doc.y = 150;
  doc.save();
  doc.fontSize(FONTS.size.xl + 4).font('Helvetica-Bold').fillColor(COLORS.primary);
  doc.text('CONTENU INTEGRATION', MARGIN, 150, { width: doc.page.width - MARGIN * 2, align: 'center' });
  doc.restore();
  doc.y = 180;
  markContentRendered();
  
  const lineY = doc.y;
  doc.moveTo((doc.page.width - 80) / 2, lineY)
     .lineTo((doc.page.width + 80) / 2, lineY)
     .lineWidth(3)
     .stroke(COLORS.accent);
  doc.moveDown(0.8);

  const keywordBoxY = doc.y;
  const keywordWidth = Math.min(doc.widthOfString(audit.keyword) + 40, doc.page.width - 100);
  doc.save();
  doc.rect((doc.page.width - keywordWidth) / 2, keywordBoxY, keywordWidth, 40)
     .fill(COLORS.lightBg);
  doc.rect((doc.page.width - keywordWidth) / 2, keywordBoxY, keywordWidth, 40)
     .stroke(COLORS.accent);
  doc.fontSize(FONTS.size.lg).font('Helvetica-Bold').fillColor(COLORS.primary);
  doc.text(audit.keyword, MARGIN, keywordBoxY + 12, { width: doc.page.width - MARGIN * 2, align: 'center' });
  doc.restore();
  doc.y = keywordBoxY + 60;
  markContentRendered();
  
  doc.moveDown(1);
  const cardY = doc.y;
  const cardWidth = (doc.page.width - MARGIN * 2 - 20) / 3;
  
  doc.save();
  doc.rect(MARGIN, cardY, cardWidth, 50).fill(COLORS.lightBg);
  doc.fontSize(FONTS.size.xs).font('Helvetica').fillColor(COLORS.mutedText);
  doc.text('CLIENT', MARGIN + 10, cardY + 10);
  doc.fontSize(FONTS.size.sm).font('Helvetica-Bold').fillColor(COLORS.darkText);
  doc.text(clientName.substring(0, 20), MARGIN + 10, cardY + 26);
  doc.restore();
  markContentRendered();
  
  doc.save();
  doc.rect(MARGIN + cardWidth + 10, cardY, cardWidth, 50).fill(COLORS.lightBg);
  doc.fontSize(FONTS.size.xs).font('Helvetica').fillColor(COLORS.mutedText);
  doc.text('MOT-CLE', MARGIN + cardWidth + 20, cardY + 10);
  doc.fontSize(FONTS.size.sm).font('Helvetica-Bold').fillColor(COLORS.darkText);
  doc.text(audit.keyword.substring(0, 20), MARGIN + cardWidth + 20, cardY + 26);
  doc.restore();
  markContentRendered();
  
  doc.save();
  doc.rect(MARGIN + (cardWidth + 10) * 2, cardY, cardWidth, 50).fill(COLORS.lightBg);
  doc.fontSize(FONTS.size.xs).font('Helvetica').fillColor(COLORS.mutedText);
  doc.text('DATE', MARGIN + (cardWidth + 10) * 2 + 10, cardY + 10);
  doc.fontSize(FONTS.size.sm).font('Helvetica-Bold').fillColor(COLORS.darkText);
  doc.text(new Date().toLocaleDateString('fr-FR'), MARGIN + (cardWidth + 10) * 2 + 10, cardY + 26);
  doc.restore();
  markContentRendered();
  
  doc.y = cardY + 80;
  addFooter(pageNumber, audit.keyword, clientName);
  
  console.log(`PDF Export - Page 1 (Title) completed with ${pageContentCounts[0] || 0} items`);

  // ============ PAGE 2: SEO RECOMMENDATIONS ============
  const sanitizedRecommendations = sanitizeItems(recommendations);
  const contentHeadings = extractHeadingsFromContent(contentDraft?.content || '');
  const sanitizedStructure = sanitizeItems(contentHeadings.length > 0 ? contentHeadings : pageConstruction.suggestedStructure);
  const sanitizedContentTypes = sanitizeItems(pageConstruction.suggestedContentTypes);
  const sanitizedDifferentiators = sanitizeItems(pageConstruction.keyDifferentiators);
  const sanitizedSeoTips = sanitizeItems(pageConstruction.seoTips);
  
  const hasRecommendations = sanitizedRecommendations.length > 0 ||
    sanitizedStructure.length > 0 ||
    sanitizedContentTypes.length > 0 ||
    sanitizedDifferentiators.length > 0 ||
    sanitizedSeoTips.length > 0;
  
  console.log(`PDF Export - Recommendations check: recs=${sanitizedRecommendations.length}, struct=${sanitizedStructure.length}, types=${sanitizedContentTypes.length}, diff=${sanitizedDifferentiators.length}, tips=${sanitizedSeoTips.length}, hasRecommendations=${hasRecommendations}`);
  
  if (hasRecommendations) {
    isManualPageAdd = true;
    doc.addPage();
    isManualPageAdd = false;
    pageNumber = 2;
    currentSectionTitle = 'RECOMMANDATIONS SEO';
    
    doc.save();
    doc.rect(0, 0, doc.page.width, 50).fill(COLORS.primary);
    doc.fontSize(FONTS.size.md).font('Helvetica-Bold').fillColor(COLORS.white);
    doc.text('RECOMMANDATIONS SEO', MARGIN, 18, { lineBreak: false });
    doc.restore();
    doc.y = 70;
    markContentRendered();

    let recsPageContent = 0;

    if (sanitizedRecommendations.length > 0) {
      recsPageContent += drawSubsection('Recommandations generales', sanitizedRecommendations, '-', '#EFF6FF');
    }

    if (sanitizedStructure.length > 0) {
      recsPageContent += drawSubsection('Structure de page suggeree', sanitizedStructure, '>', '#ECFDF5');
    }

    if (sanitizedContentTypes.length > 0) {
      recsPageContent += drawSubsection('Types de contenu recommandes', sanitizedContentTypes, '*', '#FEF3C7');
    }

    if (sanitizedDifferentiators.length > 0) {
      recsPageContent += drawSubsection('Points de differenciation', sanitizedDifferentiators, '+', '#FCE7F3');
    }

    if (sanitizedSeoTips.length > 0) {
      recsPageContent += drawSubsection('Conseils SEO techniques', sanitizedSeoTips, '#', '#F0FDF4');
    }
    
    console.log(`PDF Export - Recommendations page rendered ${recsPageContent} items`);
    addFooter(pageNumber, audit.keyword, clientName);
  }

  // ============ PAGE 3+: CONTENT ============
  const hasContentToShow = contentDraft && (
    hasRealContent(contentDraft.title) || 
    hasRealContent(contentDraft.metaTitle) || 
    hasRealContent(contentDraft.metaDescription) || 
    hasRealContent(contentDraft.content)
  );
  
  console.log(`PDF Export - Content check: hasContentToShow=${hasContentToShow}, title=${hasRealContent(contentDraft?.title)}, meta=${hasRealContent(contentDraft?.metaTitle)}, desc=${hasRealContent(contentDraft?.metaDescription)}, content=${hasRealContent(contentDraft?.content)}`);
  
  if (hasContentToShow) {
    isManualPageAdd = true;
    doc.addPage();
    isManualPageAdd = false;
    pageNumber++;
    currentSectionTitle = 'CONTENU REDACTIONNEL';
    
    doc.save();
    doc.rect(0, 0, doc.page.width, 50).fill(COLORS.primary);
    doc.fontSize(FONTS.size.md).font('Helvetica-Bold').fillColor(COLORS.white);
    doc.text('CONTENU REDACTIONNEL', MARGIN, 18, { lineBreak: false });
    doc.restore();
    doc.y = 70;
    markContentRendered();

    const renderLabeledField = (label: string, text: string, fontSize: number, bold: boolean = false, extraSpacing: number = 15) => {
      if (!hasSpace(30)) {
        createContinuationPage('CONTENU REDACTIONNEL');
      }
      doc.save();
      doc.fontSize(FONTS.size.xs).font('Helvetica').fillColor(COLORS.mutedText);
      doc.text(label, MARGIN, doc.y, { lineBreak: false });
      doc.restore();
      doc.y += 12;
      
      const font = bold ? 'Helvetica-Bold' : 'Helvetica';
      const textWidth = doc.page.width - MARGIN * 2;
      const textLines = splitTextIntoLines(text, fontSize, font, textWidth);
      const lineHeight = fontSize * 1.3;
      
      for (const line of textLines) {
        if (!hasSpace(lineHeight + 2)) {
          createContinuationPage('CONTENU REDACTIONNEL');
        }
        doc.save();
        doc.fontSize(fontSize).font(font).fillColor(COLORS.darkText);
        doc.text(line, MARGIN, doc.y, { lineBreak: false });
        doc.restore();
        doc.y += lineHeight;
      }
      doc.y += extraSpacing;
    };

    if (contentDraft.title || contentDraft.metaTitle || contentDraft.metaDescription) {
      const metaStartY = doc.y;
      doc.save();
      doc.rect(MARGIN, metaStartY, doc.page.width - MARGIN * 2, 10).fill(COLORS.accent);
      doc.restore();
      doc.y = metaStartY + 15;
      
      if (contentDraft.title) {
        renderLabeledField('SLUG', cleanSpecialChars(contentDraft.title), FONTS.size.md, true);
      }

      if (contentDraft.metaTitle) {
        renderLabeledField('META TITLE', cleanSpecialChars(contentDraft.metaTitle), FONTS.size.sm);
      }

      if (contentDraft.metaDescription) {
        renderLabeledField('META DESCRIPTION', cleanSpecialChars(contentDraft.metaDescription), FONTS.size.sm, false, 20);
      }
      
      doc.save();
      doc.moveTo(MARGIN, doc.y).lineTo(doc.page.width - MARGIN, doc.y).stroke(COLORS.border);
      doc.restore();
      doc.y += 20;
    }

    if (contentDraft.content) {
      const plainContent = cleanSpecialChars(stripHtml(contentDraft.content));
      const lines = plainContent.split('\n').filter((l: string) => l.trim());
      
      console.log("PDF Export - Processing", lines.length, "lines of content");
      
      lines.forEach((line: string, index: number) => {
        const trimmedLine = line.trim();
        
        const isH1 = (trimmedLine.match(/^#\s/) && !trimmedLine.startsWith('##')) || 
                     trimmedLine.match(/^H1\s*[—:\-]/i);
        const isH2 = (trimmedLine.startsWith('##') && !trimmedLine.startsWith('###')) ||
                     trimmedLine.match(/^H2\s*[—:\-]/i);
        const isH3 = (trimmedLine.startsWith('###') && !trimmedLine.startsWith('####')) ||
                     trimmedLine.match(/^H3\s*[—:\-]/i);
        const isH4 = trimmedLine.startsWith('####') ||
                     trimmedLine.match(/^H4\s*[—:\-]/i);
        
        const contentWidth = doc.page.width - MARGIN * 2 - 50;
        
        const renderHeading = (text: string, level: 'H1' | 'H2' | 'H3' | 'H4') => {
          const config = {
            H1: { fontSize: FONTS.size.xl, color: COLORS.h1, badgeW: 30, badgeH: 18, textX: 38, labelX: 8, labelY: 4, labelSize: FONTS.size.xs },
            H2: { fontSize: FONTS.size.lg, color: COLORS.h2, badgeW: 28, badgeH: 16, textX: 35, labelX: 7, labelY: 3, labelSize: FONTS.size.xs },
            H3: { fontSize: FONTS.size.md + 2, color: COLORS.h3, badgeW: 26, badgeH: 14, textX: 32, labelX: 6, labelY: 2, labelSize: FONTS.size.xs - 1 },
            H4: { fontSize: FONTS.size.md, color: COLORS.h4, badgeW: 24, badgeH: 12, textX: 30, labelX: 5, labelY: 1, labelSize: FONTS.size.xs - 1 }
          }[level];
          
          const textLines = splitTextIntoLines(text, config.fontSize, 'Helvetica-Bold', contentWidth);
          const lineHeight = config.fontSize * 1.3;
          const badgeHeight = config.badgeH + 5;
          
          if (!hasSpace(badgeHeight + lineHeight)) {
            createContinuationPage('CONTENU REDACTIONNEL');
          }
          
          const badgeY = doc.y;
          
          doc.save();
          doc.rect(MARGIN, badgeY, config.badgeW, config.badgeH).fill(config.color);
          doc.fontSize(config.labelSize).font('Helvetica-Bold').fillColor(COLORS.white);
          doc.text(level, MARGIN + config.labelX, badgeY + config.labelY, { lineBreak: false });
          doc.restore();
          
          for (const line of textLines) {
            if (!hasSpace(lineHeight + 2)) {
              createContinuationPage('CONTENU REDACTIONNEL');
            }
            doc.save();
            doc.fontSize(config.fontSize).font('Helvetica-Bold').fillColor(config.color);
            doc.text(line, MARGIN + config.textX, doc.y, { lineBreak: false });
            doc.restore();
            doc.y += lineHeight;
          }
          
          doc.y += 10;
        };
        
        if (isH1) {
          const cleanText = trimmedLine.replace(/^#\s*/, '').replace(/^H1\s*[—:\-]\s*/i, '');
          renderHeading(cleanText, 'H1');
        }
        else if (isH2) {
          const cleanText = trimmedLine.replace(/^##\s*/, '').replace(/^H2\s*[—:\-]\s*/i, '');
          renderHeading(cleanText, 'H2');
        }
        else if (isH3) {
          const cleanText = trimmedLine.replace(/^###\s*/, '').replace(/^H3\s*[—:\-]\s*/i, '');
          renderHeading(cleanText, 'H3');
        }
        else if (isH4) {
          const cleanText = trimmedLine.replace(/^####\s*/, '').replace(/^H4\s*[—:\-]\s*/i, '');
          renderHeading(cleanText, 'H4');
        }
        else if (trimmedLine) {
          renderTextSafely(trimmedLine, {
            fontSize: FONTS.size.sm,
            font: 'Helvetica',
            color: COLORS.darkText,
            width: doc.page.width - MARGIN * 2 - 10,
            x: MARGIN + 5,
            align: 'justify',
            lineGap: 2
          }, 'CONTENU REDACTIONNEL');
          if (hasSpace(5)) {
            doc.y += 3;
          }
        }
      });
    }
    
    addFooter(pageNumber, audit.keyword, clientName);
  }

  const hasWireframeImages = wireframeImages && Array.isArray(wireframeImages) && wireframeImages.length > 0;
  if (wireframe || hasWireframeImages) {
    if (hasWireframeImages) {
      for (let i = 0; i < wireframeImages.length; i++) {
        const imgDataUrl = wireframeImages[i];
        
        isManualPageAdd = true;
        doc.addPage({ layout: 'landscape', size: 'A4' });
        isManualPageAdd = false;
        pageNumber++;
        currentSectionTitle = 'WIREFRAME';
        
        const wfMargin = 30;
        const landscapeWidth = doc.page.width;
        const landscapeHeight = doc.page.height;
        const pdfPageWidth = landscapeWidth - (wfMargin * 2);
        
        doc.save();
        doc.rect(0, 0, landscapeWidth, 45).fill(COLORS.primary);
        const headerText = `WIREFRAME${wireframe ? ' - ' + wireframe.name : ''}`;
        doc.fontSize(FONTS.size.md).font('Helvetica-Bold').fillColor(COLORS.white);
        doc.text(headerText, wfMargin, 15);
        doc.fontSize(FONTS.size.xs).font('Helvetica').fillColor(COLORS.accent);
        doc.text(`Page ${i + 1} / ${wireframeImages.length}`, landscapeWidth - wfMargin - 80, 17, { width: 80, align: 'right' });
        doc.restore();
        
        if (imgDataUrl && imgDataUrl.startsWith('data:image/')) {
          try {
            const base64Data = imgDataUrl.split(',')[1];
            const imageBuffer = Buffer.from(base64Data, 'base64');
            
            const imageY = 55;
            const imageMaxHeight = landscapeHeight - imageY - 40;
            
            doc.save();
            doc.rect(wfMargin - 2, imageY - 2, pdfPageWidth + 4, imageMaxHeight + 4)
               .fill('#E2E8F0');
            
            doc.image(imageBuffer, wfMargin, imageY, {
              fit: [pdfPageWidth, imageMaxHeight],
              align: 'center'
            });
            doc.restore();
            markContentRendered();
            
            console.log(`PDF Export - Added wireframe slice ${i + 1}/${wireframeImages.length} (landscape)`);
          } catch (imgError) {
            console.error(`Error adding wireframe slice ${i + 1}:`, imgError);
          }
        }
        
        doc.save();
        const wfFooterY = landscapeHeight - 25;
        doc.moveTo(wfMargin, wfFooterY).lineTo(landscapeWidth - wfMargin, wfFooterY).stroke(COLORS.border);
        doc.fontSize(FONTS.size.xs).font('Helvetica').fillColor(COLORS.mutedText);
        doc.text(`${audit.keyword} | ${clientName}`, wfMargin, wfFooterY + 5, { continued: false });
        doc.text(`Page ${pageNumber}`, landscapeWidth - wfMargin - 50, wfFooterY + 5, { continued: false });
        doc.restore();
        
        doc.x = wfMargin;
        doc.y = 60;
      }
      
      console.log("PDF Export - Used", wireframeImages.length, "wireframe slices in landscape format");
    } else if (wireframe) {
      isManualPageAdd = true;
      doc.addPage({ layout: 'landscape', size: 'A4' });
      isManualPageAdd = false;
      pageNumber++;
      currentSectionTitle = 'WIREFRAME';
      
      doc.rect(0, 0, doc.page.width, 45).fill(COLORS.primary);
      doc.fontSize(FONTS.size.md).font('Helvetica-Bold').fillColor(COLORS.white)
         .text('WIREFRAME', 30, 15);
      doc.y = 60;
      
      const wfMargin = 30;
      const pdfPageWidth = doc.page.width - (wfMargin * 2);
      const availableHeight = doc.page.height - doc.y - 60;
      
      const wireframeWidth = wireframe.width || 1200;
      const wireframeHeight = wireframe.height || 800;
      const scaleX = pdfPageWidth / wireframeWidth;
      const scaleY = availableHeight / wireframeHeight;
      const scale = Math.min(scaleX, scaleY);
      
      const scaledWidth = wireframeWidth * scale;
      const scaledHeight = wireframeHeight * scale;
      const startX = (doc.page.width - scaledWidth) / 2;
      const startY = doc.y;
      
      doc.rect(startX, startY, scaledWidth, scaledHeight).stroke('#cccccc');

      if (pages.length > 0) {
        const firstPage = pages[0];
        const pageEls = elements.filter((el: any) => el.pageId === firstPage.id);
        pageEls.sort((a: any, b: any) => (a.y || 0) - (b.y || 0));
        
        pageEls.forEach((el: any) => {
          const x = startX + (el.x || 0) * scale;
          const y = startY + (el.y || 0) * scale;
          const w = Math.max((el.width || 100) * scale, 20);
          const h = Math.max((el.height || 50) * scale, 15);
          
          let fillColor = '#f0f0f0';
          let strokeColor = '#999999';
          let label = el.type;
          
          switch (el.type) {
            case 'header':
              fillColor = '#e3f2fd'; strokeColor = '#2196f3'; label = 'HEADER'; break;
            case 'hero':
              fillColor = '#fff3e0'; strokeColor = '#ff9800'; label = 'HERO'; break;
            case 'heading':
              fillColor = '#e8f5e9'; strokeColor = '#4caf50'; 
              label = el.label?.substring(0, 30) || 'H2'; break;
            case 'text': case 'paragraph':
              fillColor = '#fafafa'; strokeColor = '#bdbdbd'; 
              label = el.label?.substring(0, 30) || 'Texte'; break;
            case 'image':
              fillColor = '#fce4ec'; strokeColor = '#e91e63'; label = 'Image'; break;
            case 'cta': case 'button':
              fillColor = '#ede7f6'; strokeColor = '#673ab7'; 
              label = el.label || 'CTA'; break;
            case 'list':
              fillColor = '#e0f7fa'; strokeColor = '#00bcd4'; label = 'Liste'; break;
            case 'footer':
              fillColor = '#eceff1'; strokeColor = '#607d8b'; label = 'FOOTER'; break;
            case 'section':
              fillColor = '#f3e5f5'; strokeColor = '#9c27b0'; 
              label = el.label || 'Section'; break;
            default:
              label = el.type.toUpperCase();
          }
          
          doc.rect(x, y, w, h).fillAndStroke(fillColor, strokeColor);
          
          const fontSize = Math.max(6, Math.min(8, h * 0.25));
          doc.fontSize(fontSize).fillColor('#333333')
             .text(label.substring(0, 20), x + 2, y + h/2 - fontSize/2, { 
               width: w - 4, 
               height: h,
               align: 'center'
             });
        });
      }
      
      doc.y = startY + scaledHeight + 10;
      doc.fontSize(9).font('Helvetica').fillColor('#666666')
         .text(`${pages.length} page(s) - ${elements.length} éléments`, 0, doc.y, { 
           width: doc.page.width, 
           align: 'center'
         });
    }
  }

  console.log(`PDF Export - Final page count: ${pageNumber}`);
  console.log(`PDF Export - Content counts per page:`, pageContentCounts);
  
  const emptyPages = pageContentCounts.map((count, idx) => count === 0 ? idx + 1 : null).filter(p => p !== null);
  if (emptyPages.length > 0) {
    console.warn(`PDF Export - WARNING: Pages with no content: ${emptyPages.join(', ')}`);
  }

  const range = doc.bufferedPageRange();
  console.log(`PDF Export - Buffered page range: start=${range.start}, count=${range.count}`);
  
  doc.flushPages();
  doc.end();

  return pdfPromise;
}

// Direct export from audit (without saved workflow)
router.post("/export-workflow-pdf", async (req, res) => {
  try {
    const { auditId, contentDraft, wireframeId, wireframeImages, revisionData } = req.body;
    
    console.log("PDF Export - Received wireframeId:", wireframeId, "auditId:", auditId, "wireframeImages:", wireframeImages?.length || 0, "slices");
    
    if (!auditId) {
      return res.status(400).json({ error: "Audit ID requis" });
    }

    const [audit] = await db
      .select()
      .from(seoAudits)
      .where(eq(seoAudits.id, auditId));

    if (!audit) {
      return res.status(404).json({ error: "Audit non trouvé" });
    }

    let wireframe = null;
    let pages: any[] = [];
    let elements: any[] = [];
    
    if (wireframeId) {
      const [wf] = await db
        .select()
        .from(wireframes)
        .where(eq(wireframes.id, wireframeId));
      wireframe = wf;
      
      if (wireframe) {
        pages = await db
          .select()
          .from(wireframePages)
          .where(eq(wireframePages.wireframeId, wireframe.id));
        
        for (const page of pages) {
          const pageElements = await db
            .select()
            .from(wireframeElements)
            .where(eq(wireframeElements.pageId, page.id));
          elements.push(...pageElements);
        }
      }
    }

    let clientName = "Non assigné";
    if (audit.clientId) {
      const [client] = await db
        .select()
        .from(clients)
        .where(eq(clients.id, audit.clientId));
      if (client) clientName = client.name;
    }

    const pdfBuffer = await generateWorkflowPdfBuffer({
      audit, clientName, contentDraft, wireframeId, wireframeImages, revisionData, wireframe, pages, elements
    });
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="workflow-seo-${audit.keyword.replace(/[^a-z0-9]/gi, '-')}.pdf"`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error("Error generating PDF:", error);
    res.status(500).json({ error: "Erreur lors de la génération du PDF" });
  }
});

// Create or update task with PDF attachment
router.post("/create-task-with-pdf", async (req, res) => {
  try {
    const { 
      auditId, 
      contentDraft, 
      wireframeId, 
      wireframeImages,
      mode, // "create" or "update"
      taskId, // for update mode
      projectId, // for create mode
      parentTaskId, // optional: create as subtask
      taskTitle, // optional override
      taskDescription,
      taskStatus,
      taskPriority,
    } = req.body;

    if (!auditId) {
      return res.status(400).json({ error: "auditId is required" });
    }

    // Get audit info
    const [audit] = await db.select().from(seoAudits).where(eq(seoAudits.id, auditId));
    if (!audit) {
      return res.status(404).json({ error: "Audit non trouvé" });
    }

    // Generate PDF to buffer
    const fs = await import('fs');
    const path = await import('path');
    const crypto = await import('crypto');

    // Get wireframe and content draft info
    let wireframe: any = null;
    let pages: any[] = [];
    let elements: any[] = [];

    if (wireframeId) {
      const [wf] = await db.select().from(wireframes).where(eq(wireframes.id, wireframeId));
      wireframe = wf;
      if (wf) {
        pages = await db.select().from(wireframePages).where(eq(wireframePages.wireframeId, wf.id));
        for (const page of pages) {
          const pageElements = await db.select().from(wireframeElements).where(eq(wireframeElements.pageId, page.id));
          elements.push(...pageElements);
        }
      }
    }

    // Get client name
    let clientName = "Non assigné";
    if (audit.clientId) {
      const [client] = await db.select().from(clients).where(eq(clients.id, audit.clientId));
      if (client) clientName = client.name;
    }

    const pdfBuffer = await generateWorkflowPdfBuffer({
      audit, clientName, contentDraft, wireframeId, wireframeImages,
      revisionData: req.body.revisionData,
      wireframe, pages, elements
    });

    // Save PDF to uploads folder
    const uploadsDir = path.join(process.cwd(), 'uploads');
    try {
      await fs.promises.mkdir(uploadsDir, { recursive: true });
    } catch (error) {
      // Directory might already exist
    }

    const filename = `contenu-page-${audit.keyword.replace(/[^a-z0-9]/gi, '-')}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.pdf`;
    const filePath = path.join(uploadsDir, filename);
    await fs.promises.writeFile(filePath, pdfBuffer);

    let task: any;
    
    if (mode === "create") {
      // Create new task
      if (!projectId) {
        return res.status(400).json({ error: "projectId is required for creating a task" });
      }

      const newTask = await storage.createTask({
        title: taskTitle || `Contenu Page ${audit.keyword}`,
        description: taskDescription || `Contenu généré pour le mot-clé: ${audit.keyword}\nClient: ${clientName}`,
        status: taskStatus || "todo",
        priority: taskPriority || "medium",
        projectId: projectId,
        clientId: audit.clientId || null,
        parentTaskId: parentTaskId || null,
        position: 0,
      });

      task = newTask;

      // Create activity
      await storage.createActivity({
        action: "created",
        description: `Tâche créée depuis le workflow SEO: "${newTask.title}"`,
        userId: "demo-user",
        taskId: newTask.id,
        projectId: projectId,
      });
    } else if (mode === "update") {
      // Update existing task
      if (!taskId) {
        return res.status(400).json({ error: "taskId is required for updating a task" });
      }

      const existingTask = await storage.getTask(taskId);
      if (!existingTask) {
        return res.status(404).json({ error: "Task not found" });
      }

      const updatedTask = await storage.updateTask(taskId, {
        title: taskTitle || existingTask.title,
        description: taskDescription !== undefined ? taskDescription : existingTask.description,
        status: taskStatus || existingTask.status,
        priority: taskPriority || existingTask.priority,
      });

      task = updatedTask;

      // Create activity
      await storage.createActivity({
        action: "updated",
        description: `Tâche mise à jour depuis le workflow SEO: "${task.title}"`,
        userId: "demo-user",
        taskId: task.id,
        projectId: task.projectId,
      });
    } else {
      return res.status(400).json({ error: "mode must be 'create' or 'update'" });
    }

    // Attach PDF file to task
    await storage.createFile({
      filename: filename,
      originalName: `Contenu Page ${audit.keyword}.pdf`,
      size: pdfBuffer.length,
      mimeType: 'application/pdf',
      taskId: task.id,
      uploadedBy: 'demo-user',
    });

    // Create activity for file attachment
    await storage.createActivity({
      action: "uploaded",
      description: `PDF du workflow SEO attaché à la tâche "${task.title}"`,
      userId: "demo-user",
      taskId: task.id,
      projectId: task.projectId,
    });

    res.json({ 
      success: true, 
      task,
      message: mode === "create" ? "Tâche créée avec le PDF attaché" : "Tâche mise à jour avec le PDF attaché"
    });

  } catch (error: any) {
    console.error("Error creating task with PDF:", error);
    console.error("Error stack:", error?.stack);
    res.status(500).json({ error: error?.message || "Erreur lors de la création de la tâche" });
  }
});

// ========== WIREFRAME PDF EXPORT ==========

router.post("/export-wireframe-pdf", async (req, res) => {
  try {
    const { wireframeId, wireframeName, wireframeSlices } = req.body;

    if (!wireframeId || !wireframeSlices || !Array.isArray(wireframeSlices)) {
      return res.status(400).json({ error: "wireframeId et wireframeSlices sont requis" });
    }

    // Get wireframe details
    const [wireframe] = await db
      .select()
      .from(wireframes)
      .where(eq(wireframes.id, wireframeId));

    if (!wireframe) {
      return res.status(404).json({ error: "Wireframe non trouvé" });
    }

    // Get client name if available
    let clientName = "Non assigné";
    if (wireframe.clientId) {
      const [client] = await db
        .select()
        .from(clients)
        .where(eq(clients.id, wireframe.clientId));
      if (client) clientName = client.name;
    }

    // Create PDF document in landscape mode for wireframes
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 30,
      info: {
        Title: `Wireframe - ${wireframeName || wireframe.name}`,
        Author: 'ProjectFlow',
      }
    });

    // Collect PDF chunks
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    
    const pdfReady = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    // First page: Title page with logo and info
    const logoPath = path.join(process.cwd(), 'attached_assets', 'logo.png');
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, 30, 30, { width: 120 });
    }

    // Title - positioned below logo
    doc.y = 80;
    doc.fontSize(28).font('Helvetica-Bold').fillColor('#000000')
       .text(`Wireframe: ${wireframeName || wireframe.name}`, { align: 'center' });
    doc.moveDown(1);
    
    doc.fontSize(14).font('Helvetica').fillColor('#666666');
    doc.text(`Client: ${clientName}`, { align: 'center' });
    doc.text(`Date: ${new Date().toLocaleDateString('fr-FR')}`, { align: 'center' });
    doc.moveDown(3);

    // Page dimensions for images
    const pageWidth = doc.page.width - 60;
    const pageHeight = doc.page.height - 60;

    // Add wireframe slices as images on separate pages
    for (let i = 0; i < wireframeSlices.length; i++) {
      // Always add a new page for each wireframe slice
      doc.addPage({ layout: 'landscape' });

      const slice = wireframeSlices[i];
      const base64Data = slice.replace(/^data:image\/\w+;base64,/, '');
      const imgBuffer = Buffer.from(base64Data, 'base64');

      try {
        doc.image(imgBuffer, 30, 30, {
          fit: [pageWidth, pageHeight],
          align: 'center',
          valign: 'center'
        });
      } catch (imgError) {
        console.error(`Error adding slice ${i}:`, imgError);
        doc.fontSize(12).text(`Erreur lors du chargement de la page ${i + 1}`, { align: 'center' });
      }
    }

    doc.end();

    const pdfBuffer = await pdfReady;

    // Send PDF response
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="wireframe-${(wireframeName || 'export').replace(/[^a-z0-9]/gi, '-')}.pdf"`);
    res.send(pdfBuffer);

  } catch (error) {
    console.error("Error exporting wireframe PDF:", error);
    res.status(500).json({ error: "Erreur lors de l'export du wireframe" });
  }
});

export default router;
