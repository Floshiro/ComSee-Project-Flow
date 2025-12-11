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
            content: `Tu es un expert SEO. Tu génères des idées d'articles STRICTEMENT basées sur le CONTEXTE CLIENT fourni.

RÈGLES ABSOLUES - À SUIVRE SCRUPULEUSEMENT:
1. Le CONTEXTE CLIENT ci-dessous est ta SEULE source d'information - utilise-le INTÉGRALEMENT
2. N'invente JAMAIS d'informations non présentes dans le contexte
3. Reprends les termes exacts, le vocabulaire, et les expressions utilisés dans le contexte
4. Si un sujet spécifique est mentionné dans le contexte, la PREMIÈRE idée DOIT l'utiliser comme titre principal
5. Respecte le ton demandé dans le contexte (vouvoiement, tutoiement, formel, etc.)
6. Intègre les mots-clés secondaires mentionnés dans le contexte
7. Mets en avant les services, expertises et avantages décrits dans le contexte

Format JSON: { "ideas": [{ "title": "...", "outline": "...", "targetKeywords": [...] }] }`
          },
          {
            role: "user",
            content: `Génère ${numberOfIdeas} idées d'articles SEO pour le mot-clé principal "${keyword}".

${clientContext ? `=== CONTEXTE CLIENT (OBLIGATOIRE - utilise SCRUPULEUSEMENT ces informations) ===\n${clientContext}\n=== FIN DU CONTEXTE ===\n` : 'ATTENTION: Aucun contexte client fourni - génère des idées génériques.'}
${extractedSubject ? `\nSUJET OBLIGATOIRE POUR LA PREMIÈRE IDÉE: "${extractedSubject}"` : ''}

Pour chaque idée:
- Titre optimisé SEO (60 caractères max, inclure le mot-clé principal)
- Plan: 3-4 sections H2 pertinentes au contexte
- 3 mots-clés cibles issus du contexte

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
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un rédacteur SEO expert. Tu rédiges des articles complets, optimisés SEO, avec les exigences suivantes:

EXIGENCES DE RÉDACTION:
1. Longueur: minimum 600 mots
2. Structure: introduction, développement structuré, conclusion, avec des titres et sous-titres clairs SANS utiliser de signes dièse (#) ou astérisques (*)
3. Ton: professionnel, clair, informatif, avec un style rédactionnel fluide et orienté valeur
4. SEO: Inclure naturellement les mots-clés principaux et secondaires
5. Meta title: optimisé (60 caractères maximum)
6. Meta description: optimisée (150-160 caractères)

QUALITÉ DU CONTENU:
- Aucune répétition
- Aucune information fausse ou approximative
- Pas de texte artificiellement allongé
- Pas de mots inutiles

MISE EN FORME:
- Pas de puces ni listes utilisant les symboles *, -, ou #
- Présente les sections sous forme de paragraphes continus avec titres en texte simple
- Utilise des balises HTML simples: <h2>, <h3>, <p> pour structurer

Format JSON: { "title": "...", "metaTitle": "...", "metaDescription": "...", "content": "...", "imagePrompt": "..." }`
          },
          {
            role: "user",
            content: `Rédige un article SEO complet.

${clientContext ? `=== CONTEXTE CLIENT (à utiliser pour personnaliser l'article) ===\n${clientContext}\n=== FIN DU CONTEXTE ===\n` : ''}

SUJET DE L'ARTICLE: ${title}

PLAN SUGGÉRÉ: ${outline}

MOTS-CLÉS À INTÉGRER: ${keywords.join(", ")}

STRUCTURE ATTENDUE:
- Titre principal (H1)
- Introduction engageante
- 3-4 sections (H2) avec paragraphes continus et détaillés
- Sous-sections (H3) si pertinent
- Conclusion avec appel à l'action
- Meta-title: 60 caractères max
- Meta-description: 150-160 caractères
- Image prompt: description détaillée en anglais pour l'image de mise en avant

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
            content: `Tu es un rédacteur SEO expert. Tu rédiges des articles complets, optimisés SEO, avec les exigences suivantes:

EXIGENCES DE RÉDACTION:
1. Longueur: minimum 600 mots
2. Structure: introduction, développement structuré, conclusion, avec des titres et sous-titres clairs SANS utiliser de signes dièse (#) ou astérisques (*)
3. Ton: professionnel, clair, informatif, avec un style rédactionnel fluide et orienté valeur
4. SEO: Inclure naturellement les mots-clés principaux et secondaires
5. Meta title: optimisé (60 caractères maximum)
6. Meta description: optimisée (150-160 caractères)

QUALITÉ DU CONTENU:
- Aucune répétition
- Aucune information fausse ou approximative
- Pas de texte artificiellement allongé
- Pas de mots inutiles

MISE EN FORME:
- Pas de puces ni listes utilisant les symboles *, -, ou #
- Présente les sections sous forme de paragraphes continus avec titres en texte simple
- Utilise des balises HTML: <h2>, <h3>, <p> pour structurer le contenu

Génère une réponse JSON avec:
1. "title": Titre principal de l'article (H1)
2. "metaTitle": Meta-titre SEO (60 caractères max)
3. "metaDescription": Meta-description (150-160 caractères)
4. "content": Article complet en HTML avec <h2>, <h3>, <p>
5. "imagePrompt": Prompt DALL-E en anglais pour l'image de mise en avant
6. "acfValues": Objet avec le contenu pour chaque champ ACF`
          },
          {
            role: "user",
            content: `Rédige un article SEO complet avec du contenu pour chaque champ ACF.

${clientContext ? `=== CONTEXTE CLIENT (à utiliser pour personnaliser l'article) ===\n${clientContext}\n=== FIN DU CONTEXTE ===\n` : ''}

SUJET DE L'ARTICLE: ${title}

PLAN SUGGÉRÉ: ${outline}

MOTS-CLÉS À INTÉGRER: ${keywords.join(", ")}

CHAMPS ACF À REMPLIR:
${fieldHints}

CONSIGNES:
- Chaque titre de section doit être UNIQUE et pertinent
- Les paragraphes doivent être riches et informatifs (200-400 mots chacun)
- Le champ "content" doit être un article HTML complet, cohérent avec les champs ACF
- Pas de symboles #, *, - pour les listes ou titres

Retourne un JSON avec cette structure exacte:
{
  "title": "...",
  "metaTitle": "...",
  "metaDescription": "...",
  "content": "<h2>Section 1</h2><p>Contenu...</p>",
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

  // Generate SparkTraffic campaign configuration from URL and keywords
  async generateSparkTrafficConfig(websiteUrl: string, keywords: string[]): Promise<SparkTrafficCampaignConfig> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un expert en SEO et en génération de trafic web. Tu analyses une URL de site web et des mots-clés pour configurer une campagne de trafic optimale avec PLUSIEURS sources de trafic.

Tu dois déterminer:
1. Le type de site (e-commerce, blog, vitrine, service, etc.)
2. La cible géographique probable (basée sur l'extension de domaine et la langue)
3. Les sources de trafic à activer et leur répartition (direct, organic, referral, social)
4. Les paramètres de trafic optimaux pour améliorer le référencement

SOURCES DE TRAFIC DISPONIBLES:
- direct: Visites directes (utilisateur tape l'URL)
- organic: Recherche Google/Bing avec les mots-clés
- referral: Depuis d'autres sites web (nécessite une URL référente)
- social: Depuis les réseaux sociaux (Facebook, Twitter, LinkedIn, Instagram, Pinterest, YouTube)

RÈGLES IMPORTANTES:
- Le total des pourcentages des sources actives doit faire 100%
- Le taux de rebond doit être réaliste (30-60% pour la plupart des sites)
- Le taux de retour doit être cohérent avec le type de site
- La durée de visite doit correspondre au contenu du site
- Le ratio desktop/mobile doit refléter les tendances actuelles
- Pour les sites français (.fr), cibler principalement la France
- Pour un site e-commerce, privilégier organic et social
- Pour un site B2B, privilégier organic et referral
- Pour un site vitrine local, privilégier direct et organic

Retourne un JSON avec les paramètres optimaux.`
          },
          {
            role: "user",
            content: `Analyse ce site web et ces mots-clés pour configurer une campagne de trafic SEO optimale:

URL du site: ${websiteUrl}
Mots-clés ciblés: ${keywords.join(', ')}

Génère une configuration JSON avec ces paramètres:
{
  "projectName": "Nom suggéré pour la campagne",
  "pageViewsPerDay": nombre (50-500),
  "bounceRate": pourcentage (30-60),
  "returnRate": pourcentage (10-40),
  "minVisitDuration": secondes (20-60),
  "maxVisitDuration": secondes (60-300),
  "timeOnEachPage": "short" | "medium" | "long",
  "trafficSources": {
    "direct": { "enabled": true/false, "percent": 0-100 },
    "organic": { "enabled": true/false, "percent": 0-100 },
    "referral": { "enabled": true/false, "percent": 0-100, "url": "site.référent.com si activé" },
    "social": { "enabled": true/false, "percent": 0-100, "platform": "facebook|twitter|linkedin|instagram|pinterest|youtube" }
  },
  "desktopPercent": pourcentage (40-70),
  "mobilePercent": pourcentage (30-60),
  "geoTargets": [{"code": "FR", "name": "France", "percent": 100}],
  "campaignDuration": jours (30-90),
  "timezone": "Europe/Paris" ou autre,
  "httpAcceptLanguage": "fr-FR" ou autre,
  "reasoning": "Explication courte des choix effectués incluant pourquoi ces sources de trafic ont été choisies"
}

Analyse le domaine, l'extension, et les mots-clés pour déterminer les meilleurs paramètres et les sources de trafic optimales.`
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.5,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result;
    } catch (error) {
      console.error("Error generating SparkTraffic config:", error);
      throw new Error("Impossible de générer la configuration de campagne");
    }
  }
  // Analyze website and suggest URL groups and exit URLs for Spark Traffic
  async analyzeWebsiteForTraffic(websiteUrl: string, keywords: string[] = []): Promise<WebsiteAnalysisResult> {
    try {
      // First, try to fetch sitemap or basic structure
      const baseUrl = websiteUrl.replace(/\/$/, '');
      
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un expert en SEO et en génération de trafic web. Tu analyses des sites web pour suggérer des configurations optimales de campagnes de trafic.

Ton rôle est de:
1. Analyser l'URL du site fournie
2. Proposer des groupes d'URLs pertinents basés sur la structure probable du site
3. Suggérer des URLs de sortie (pages INTERNES du site où le visiteur termine sa visite: contact, devis, panier, etc.)
4. Expliquer tes choix

STRUCTURE TYPIQUE DES SITES:
- Page d'accueil: /
- Pages principales: /services, /produits, /a-propos, /contact
- Blog/Articles: /blog, /actualites, /articles
- Pages catégories: /categorie/nom
- Pages produits/services: /produit/nom, /service/nom

FORMAT DE RÉPONSE JSON:
{
  "urlGroups": [
    {
      "name": "Nom du groupe",
      "description": "Description du groupe",
      "urls": ["url1", "url2", "url3"]
    }
  ],
  "exitUrls": [
    {
      "url": "https://...",
      "description": "Raison de cette URL de sortie"
    }
  ],
  "primaryUrls": [
    {
      "url": "https://...",
      "description": "Page principale à cibler"
    }
  ],
  "reasoning": "Explication détaillée des choix effectués"
}`
          },
          {
            role: "user",
            content: `Analyse ce site web et propose des configurations d'URLs pour une campagne de trafic:

URL DU SITE: ${baseUrl}

${keywords.length > 0 ? `MOTS-CLÉS CIBLES: ${keywords.join(', ')}` : ''}

Propose:
1. 3-5 groupes d'URLs logiques basés sur la structure probable du site (pages principales, blog, services, etc.)
2. 3-5 URLs de sortie - ce sont des pages INTERNES du site où le visiteur peut terminer sa session (contact, devis, formulaire, panier, etc.)
3. 1-3 URLs principales à prioriser

IMPORTANT: Toutes les URLs (principales, groupes et sorties) doivent être des URLs du site ${baseUrl}.
Les URLs de sortie sont les pages où l'on souhaite que le visiteur termine sa visite (pages de conversion, contact, etc.).

JSON uniquement.`
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result;
    } catch (error) {
      console.error("Error analyzing website:", error);
      throw new Error("Impossible d'analyser le site web");
    }
  }
}

// Type for website analysis result
export interface WebsiteAnalysisResult {
  urlGroups: Array<{
    name: string;
    description: string;
    urls: string[];
  }>;
  exitUrls: Array<{
    url: string;
    description: string;
  }>;
  primaryUrls: Array<{
    url: string;
    description: string;
  }>;
  reasoning: string;
}

// Type for SparkTraffic campaign configuration response
export interface SparkTrafficCampaignConfig {
  projectName: string;
  pageViewsPerDay: number;
  bounceRate: number;
  returnRate: number;
  minVisitDuration: number;
  maxVisitDuration: number;
  timeOnEachPage: string;
  // New multi-source traffic configuration
  trafficSources?: {
    direct: { enabled: boolean; percent: number };
    organic: { enabled: boolean; percent: number };
    referral: { enabled: boolean; percent: number; url?: string };
    social: { enabled: boolean; percent: number; platform?: string };
  };
  // Legacy fields for backward compatibility
  directTrafficPercent?: number;
  organicSearchPercent?: number;
  desktopPercent: number;
  mobilePercent: number;
  geoTargets: Array<{ code: string; name: string; percent: number }>;
  campaignDuration: number;
  timezone: string;
  httpAcceptLanguage: string;
  reasoning: string;
}

export const openaiService = new OpenAIService();
