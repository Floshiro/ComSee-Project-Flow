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
        ? `\n\nContexte du client :\n${clientContext}\n\nTiens compte de ce contexte pour adapter le ton, l'audience et les angles d'approche.`
        : '';

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: `Tu es un expert SEO et rédacteur de contenu. Ta tâche est de générer des idées d'articles de blog optimisés pour le référencement naturel. Pour chaque idée, fournis un titre accrocheur, un plan détaillé et des mots-clés cibles. Réponds en JSON avec ce format: { "ideas": [{ "title": "...", "outline": "...", "targetKeywords": ["...", "..."] }] }`
          },
          {
            role: "user",
            content: `Génère ${numberOfIdeas} idées d'articles de blog optimisés SEO autour du mot-clé principal "${keyword}". Chaque idée doit avoir :
- Un titre accrocheur et optimisé SEO (60-70 caractères)
- Un plan détaillé avec sections H2 et H3
- Une liste de 3-5 mots-clés cibles connexes${contextInfo}

Réponds uniquement en JSON.`
          },
        ],
        response_format: { type: "json_object" },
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
        ? `\n\nContexte du client :\n${clientContext}\n\nAdapte le ton, le style et les exemples en fonction de ce contexte.`
        : '';

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: `Tu es un rédacteur SEO expert. Ta tâche est de rédiger des articles de blog complets et optimisés pour le référencement. L'article doit :
- Avoir une structure claire avec H1, H2, H3
- Inclure les mots-clés de manière naturelle
- Faire entre 1200 et 1800 mots
- Être rédigé en français de qualité
Réponds en JSON avec ce format: { "title": "...", "metaTitle": "...", "metaDescription": "...", "content": "...", "imagePrompt": "..." }`
          },
          {
            role: "user",
            content: `Rédige un article de blog complet basé sur :
- Titre : ${title}
- Plan : ${outline}
- Mots-clés cibles : ${keywords.join(", ")}${contextInfo}

L'article doit inclure :
1. Un titre H1 optimisé
2. Un meta-title de 50-60 caractères
3. Une meta-description de 150-160 caractères
4. Le contenu complet en HTML avec balises H2, H3, paragraphes <p>, listes <ul>/<ol>
5. Un prompt pour générer une image d'illustration (description en anglais, précise et détaillée)

Réponds uniquement en JSON.`
          },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 8192,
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
