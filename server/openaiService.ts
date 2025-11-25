import OpenAI from "openai";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface ArticleIdea {
  title: string;
  outline: string;
  targetKeywords: string[];
}

export interface SeoArticleContent {
  title: string;
  metaTitle: string;
  metaDescription: string;
  content: string;
  imagePrompt: string;
}

export class OpenAIService {
  // Generate article ideas from a keyword
  async generateArticleIdeas(keyword: string, numberOfIdeas: number = 5, clientContext?: string): Promise<ArticleIdea[]> {
    try {
      const contextInfo = clientContext 
        ? `\n\nContexte: ${clientContext.substring(0, 200)}`
        : '';

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Expert SEO. Génère des idées d'articles rapides et pertinentes en JSON: { "ideas": [{ "title": "...", "outline": "...", "targetKeywords": [...] }] }`
          },
          {
            role: "user",
            content: `${numberOfIdeas} idées SEO pour "${keyword}":
- Titre optimisé (60 car max)
- Plan: 3-4 sections H2${contextInfo}
- 3 mots-clés

JSON uniquement.`
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
        timeout: 30000,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result.ideas || [];
    } catch (error) {
      console.error("Error generating article ideas:", error);
      throw new Error("Impossible de générer des idées d'articles");
    }
  }

  // Generate complete SEO-optimized article from an idea
  async generateSeoArticle(title: string, outline: string, keywords: string[], clientContext?: string): Promise<SeoArticleContent> {
    try {
      const contextInfo = clientContext 
        ? `\nContexte: ${clientContext.substring(0, 150)}`
        : '';

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Rédacteur SEO expert. Génère article JSON: { "title": "...", "metaTitle": "...", "metaDescription": "...", "content": "...", "imagePrompt": "..." }`
          },
          {
            role: "user",
            content: `Article SEO complet (1200-1500 mots):
Titre: ${title}
Plan: ${outline}
Mots-clés: ${keywords.join(", ")}${contextInfo}

Structure: H1, 3-4 H2 avec paragraphes, listes
Meta-title: 50-60 car
Meta-description: 150 car
Image prompt: anglais, détaillé

JSON uniquement.`
          },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 4096,
        temperature: 0.8,
        timeout: 60000,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return {
        title: result.title || title,
        metaTitle: result.metaTitle || title,
        metaDescription: result.metaDescription || "",
        content: result.content || "",
        imagePrompt: result.imagePrompt || "",
      };
    } catch (error) {
      console.error("Error generating SEO article:", error);
      throw new Error("Impossible de générer l'article");
    }
  }

  // Generate an image for the article using DALL-E
  async generateArticleImage(prompt: string): Promise<string> {
    try {
      const response = await openai.images.generate({
        model: "dall-e-3",
        prompt: prompt,
        n: 1,
        size: "1024x1024",
        quality: "standard",
      });

      return response.data?.[0]?.url || "";
    } catch (error) {
      console.error("Error generating article image:", error);
      throw new Error("Impossible de générer l'image");
    }
  }
}

export const openaiService = new OpenAIService();
