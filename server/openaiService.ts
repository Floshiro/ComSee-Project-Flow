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

// Normalized ACF field structure
export interface NormalizedAcfField {
  key: string;
  name: string;
  label: string;
  type: string;
  order: number;
  groupTitle?: string;
}

// ACF-based article content
export interface AcfBasedArticleContent {
  title: string;
  metaTitle: string;
  metaDescription: string;
  content: string; // Full article content for preview/editing
  imagePrompt: string;
  acfValues: Record<string, string>;
}

export class OpenAIService {
  // Generate article ideas from a keyword
  async generateArticleIdeas(keyword: string, numberOfIdeas: number = 5, clientContext?: string): Promise<ArticleIdea[]> {
    try {
      // Extract subject from context if present (look for various patterns)
      let extractedSubject = "";
      if (clientContext) {
        // Try different patterns to find the main subject
        const patterns = [
          /Sujet\s*:\s*([^.?!]+[.?!])/i,  // "Sujet : ..."
          /Titre\s*:\s*([^.?!]+[.?!])/i,  // "Titre : ..."
          /pour\s+professionnels\s*:\s*([^.?!]+[.?!])/i,  // "pour professionnels : ..."
          /([^.]+pour\s+professionnels\s*:\s*[^.?!]+[.?!])/i,  // Full sentence with "pour professionnels"
        ];
        
        for (const pattern of patterns) {
          const match = clientContext.match(pattern);
          if (match) {
            extractedSubject = match[1].trim();
            break;
          }
        }
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Expert SEO. Génère des idées d'articles en JSON: { "ideas": [{ "title": "...", "outline": "...", "targetKeywords": [...] }] }

RÈGLE IMPORTANTE: Si un sujet spécifique est fourni, la PREMIÈRE idée DOIT utiliser ce sujet comme titre principal (adapté pour le SEO si nécessaire). Les autres idées peuvent être des variations.`
          },
          {
            role: "user",
            content: `${numberOfIdeas} idées SEO pour le mot-clé "${keyword}":
${extractedSubject ? `\nSUJET PRINCIPAL À UTILISER POUR LA PREMIÈRE IDÉE: "${extractedSubject}"\n` : ''}
${clientContext ? `\nCONTEXTE COMPLET:\n${clientContext}\n` : ''}
Pour chaque idée:
- Titre optimisé SEO (inclure le mot-clé principal)
- Plan: 3-4 sections H2
- 3 mots-clés cibles

JSON uniquement.`
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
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

  // Generate SEO article with ACF-specific content
  async generateSeoArticleWithAcf(
    title: string,
    outline: string,
    keywords: string[],
    acfFields: NormalizedAcfField[],
    clientContext?: string
  ): Promise<AcfBasedArticleContent> {
    try {
      const contextInfo = clientContext 
        ? `\nContexte entreprise: ${clientContext.substring(0, 200)}`
        : '';

      // Build field descriptions for the prompt
      const fieldDescriptions = acfFields.map((field, index) => {
        const fieldType = this.getFieldTypeDescription(field);
        return `  "${field.name}": ${fieldType} // ${field.label}`;
      }).join('\n');

      // Build example values hint
      const fieldHints = acfFields.map(field => {
        return `- "${field.name}" (${field.label}): ${this.getFieldContentHint(field)}`;
      }).join('\n');

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un rédacteur SEO expert. Tu génères des articles structurés avec du contenu UNIQUE et SPÉCIFIQUE pour chaque champ ACF WordPress.

RÈGLE CRITIQUE: Chaque champ titre doit avoir un contenu DIFFÉRENT et PERTINENT à sa section. Ne jamais répéter le même titre.

Génère une réponse JSON avec:
1. "title": Titre principal de l'article (H1)
2. "metaTitle": Meta-titre SEO (50-60 caractères)
3. "metaDescription": Meta-description (150 caractères max)
4. "content": Article complet en format Markdown avec H2/H3, paragraphes, listes (pour prévisualisation et édition)
5. "imagePrompt": Prompt DALL-E en anglais pour l'image principale
6. "acfValues": Objet avec le contenu pour chaque champ ACF`
          },
          {
            role: "user",
            content: `Génère un article SEO complet (1200-1500 mots total) avec du contenu pour chaque champ ACF.

Sujet: ${title}
Plan: ${outline}
Mots-clés: ${keywords.join(", ")}${contextInfo}

CHAMPS ACF À REMPLIR (dans cet ordre):
${fieldHints}

IMPORTANT:
- Chaque titre de section doit être UNIQUE et décrire le contenu de SA section
- Les paragraphes doivent être riches et informatifs (200-400 mots chacun)
- Utilise des listes et sous-titres dans les paragraphes
- Les résumés doivent être concis (1-2 phrases)
- Le champ "content" doit être un article Markdown complet lisible, cohérent avec les champs ACF

Retourne un JSON avec cette structure exacte:
{
  "title": "...",
  "metaTitle": "...",
  "metaDescription": "...",
  "content": "# Titre\\n\\n## Section 1\\n\\nContenu...",
  "imagePrompt": "...",
  "acfValues": {
${fieldDescriptions}
  }
}`
          },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 8192,
        temperature: 0.8,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      
      console.log("ACF-based article generated with", Object.keys(result.acfValues || {}).length, "field values");

      return {
        title: result.title || title,
        metaTitle: result.metaTitle || title,
        metaDescription: result.metaDescription || "",
        content: result.content || "",
        imagePrompt: result.imagePrompt || "",
        acfValues: result.acfValues || {},
      };
    } catch (error) {
      console.error("Error generating ACF-based SEO article:", error);
      throw new Error("Impossible de générer l'article avec ACF");
    }
  }

  // Helper: Get field type description for prompt
  private getFieldTypeDescription(field: NormalizedAcfField): string {
    const name = field.name.toLowerCase();
    const label = field.label.toLowerCase();
    
    if (name.includes('titre') || name.includes('title') || label.includes('titre') || label.includes('h1')) {
      return '"Titre unique pour cette section"';
    }
    if (name.includes('resume') || name.includes('summary') || label.includes('résumé') || label.includes('seo')) {
      return '"Résumé concis (1-2 phrases)"';
    }
    if (name.includes('paragraphe') || name.includes('content') || name.includes('texte') || field.type === 'wysiwyg' || field.type === 'textarea') {
      return '"Contenu riche avec paragraphes, listes si pertinent (200-400 mots)"';
    }
    if (name.includes('lien') || name.includes('link') || name.includes('url')) {
      return '"Description courte pour le lien"';
    }
    return '"Contenu adapté au champ"';
  }

  // Helper: Get content hint for prompt
  private getFieldContentHint(field: NormalizedAcfField): string {
    const name = field.name.toLowerCase();
    const label = field.label.toLowerCase();
    
    if (name.includes('titre') || name.includes('title') || label.includes('titre') || label.includes('h1')) {
      return 'Titre UNIQUE décrivant le contenu de cette section spécifique';
    }
    if (name.includes('resume') || name.includes('summary') || label.includes('résumé') || label.includes('seo')) {
      return 'Résumé concis optimisé SEO (1-2 phrases max)';
    }
    if (name.includes('paragraphe') || name.includes('content') || name.includes('texte') || field.type === 'wysiwyg' || field.type === 'textarea') {
      return 'Contenu riche avec paragraphes, sous-titres H3 si utile, listes (200-400 mots)';
    }
    if (name.includes('lien') || name.includes('link')) {
      return 'Phrase d\'appel à l\'action pour ce lien';
    }
    return 'Contenu pertinent pour ce champ';
  }
}

export const openaiService = new OpenAIService();
