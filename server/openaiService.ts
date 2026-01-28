import OpenAI from "openai";
import { db } from "./db";
import { aiPrompts } from "@shared/schema";
import { eq } from "drizzle-orm";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = process.env.OPENAI_API_KEY 
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// Helper function to replace template variables
function replaceTemplateVariables(template: string, variables: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
  }
  return result;
}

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
            content: `Tu es un rédacteur SEO expert. Tu rédiges des articles complets, optimisés SEO.

EXIGENCE CRITIQUE - NOMBRE DE MOTS:
⚠️ L'article DOIT contenir MINIMUM 800 MOTS (vise 800-1000 mots). C'est NON NÉGOCIABLE.
⚠️ Compte tes mots avant de répondre. Si moins de 800 mots, développe davantage chaque section.

STRUCTURE OBLIGATOIRE:
1. Introduction engageante (100-150 mots)
2. 4-5 sections H2 développées (150-200 mots chacune)
3. Conclusion avec appel à l'action (100 mots)

STYLE ET TON:
- Professionnel, clair, informatif
- Style rédactionnel fluide et orienté valeur
- Inclure naturellement les mots-clés

META SEO:
- Meta title: 60 caractères max
- Meta description: 150-160 caractères

MISE EN FORME:
- PAS de signes #, *, - pour titres ou listes
- Paragraphes continus avec balises HTML: <h2>, <h3>, <p>
- Texte riche et développé, pas de phrases courtes

Format JSON: { "title", "metaTitle", "metaDescription", "content", "imagePrompt" }`
          },
          {
            role: "user",
            content: `Rédige un article SEO LONG et COMPLET (MINIMUM 800 MOTS).

${clientContext ? `=== CONTEXTE CLIENT ===\n${clientContext}\n=== FIN DU CONTEXTE ===\n` : ''}

SUJET: ${title}

PLAN: ${outline}

MOTS-CLÉS: ${keywords.join(", ")}

RAPPEL: L'article doit faire AU MOINS 800 mots avec des paragraphes riches et développés.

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

  // Generate content from audit recommendations and wireframe
  async generateContentFromAudit(
    keyword: string,
    recommendations: string[],
    suggestedStructure: string[],
    suggestedSections: string[],
    suggestedContentTypes: string[],
    keyDifferentiators: string[],
    seoTips: string[],
    averageWordCount: number,
    wireframeData?: {
      name?: string;
      description?: string;
      pages?: Array<{
        name: string;
        elements: Array<{
          type: string;
          label?: string;
        }>;
      }>;
    }
  ): Promise<SeoArticleContent> {
    try {
      const targetWordCount = Math.max(averageWordCount || 800, 600);
      
      // Load prompt from database
      const [promptConfig] = await db
        .select()
        .from(aiPrompts)
        .where(eq(aiPrompts.name, "article_from_audit"))
        .limit(1);
      
      // Format wireframe data for template
      let wireframeName = wireframeData?.name || 'Non défini';
      let wireframeDescription = wireframeData?.description || 'Aucune description';
      let wireframePages = 'Aucune page définie';
      let wireframeElements = 'Aucun élément défini';
      let wireframeStructure = 'Structure wireframe non disponible';
      
      if (wireframeData?.pages && wireframeData.pages.length > 0) {
        wireframePages = wireframeData.pages.map(p => `📄 ${p.name}`).join('\n');
        
        const allElements: string[] = [];
        const structureLines: string[] = [];
        
        wireframeData.pages.forEach(page => {
          structureLines.push(`\n## ${page.name}`);
          if (page.elements && page.elements.length > 0) {
            page.elements.forEach(el => {
              const elementDesc = el.label ? `${el.type}: "${el.label}"` : el.type;
              allElements.push(elementDesc);
              structureLines.push(`  - ${elementDesc}`);
            });
          }
        });
        
        wireframeElements = allElements.length > 0 ? allElements.map(e => `• ${e}`).join('\n') : 'Aucun élément défini';
        wireframeStructure = structureLines.join('\n');
      }
      
      // Prepare template variables (audit + wireframe)
      const variables: Record<string, string> = {
        // Audit variables
        keyword,
        targetWordCount: targetWordCount.toString(),
        structure: suggestedStructure.length > 0 ? suggestedStructure.join('\n') : 'Structure libre basée sur le sujet',
        sections: suggestedSections.length > 0 ? suggestedSections.map(s => `• ${s}`).join('\n') : 'Sections à déterminer selon le sujet',
        contentTypes: suggestedContentTypes.length > 0 ? suggestedContentTypes.join(', ') : 'Articles informatifs standard',
        differentiators: keyDifferentiators.length > 0 ? keyDifferentiators.map(d => `★ ${d}`).join('\n') : 'Apporter une valeur ajoutée unique',
        recommendations: recommendations.length > 0 ? recommendations.map(r => `→ ${r}`).join('\n') : 'Optimisation standard',
        seoTips: seoTips.length > 0 ? seoTips.map(t => `✓ ${t}`).join('\n') : 'Best practices SEO',
        // Wireframe variables
        wireframeName,
        wireframeDescription,
        wireframePages,
        wireframeElements,
        wireframeStructure,
      };
      
      // Use database prompt or fallback to default
      let systemPrompt: string;
      let userPrompt: string;
      let model: string = "gpt-4o";
      let temperature: number = 0.7;
      
      if (promptConfig && promptConfig.isActive) {
        systemPrompt = replaceTemplateVariables(promptConfig.systemPrompt, variables);
        userPrompt = replaceTemplateVariables(promptConfig.userPromptTemplate, variables);
        model = promptConfig.model || "gpt-4o";
        temperature = parseFloat(promptConfig.temperature || "0.7");
      } else {
        // Fallback to hardcoded prompt if not in database
        systemPrompt = `Tu es un EXPERT SEO reconnu avec 15 ans d'expérience en rédaction web. Tu maîtrises parfaitement:
- L'optimisation on-page et la sémantique SEO
- La rédaction orientée conversion et engagement utilisateur
- Les techniques de content marketing avancées
- L'architecture de l'information pour le référencement

Tu vas rédiger un contenu SEO de haute qualité, professionnel et engageant basé sur une ANALYSE SERP RÉELLE.

FORMAT DE SORTIE JSON:
{
  "title": "Titre H1 optimisé SEO (60-70 caractères)",
  "metaTitle": "Meta title optimisé (max 60 caractères)",
  "metaDescription": "Meta description incitative (150-160 caractères)",
  "content": "Contenu HTML complet avec balises <h2>, <h3>, <p>",
  "imagePrompt": "Description d'image pertinente pour illustrer l'article"
}

RÈGLES DE RÉDACTION:
1. Minimum ${targetWordCount} mots de contenu riche et développé
2. Intégrer naturellement le mot-clé principal et variations sémantiques
3. Utiliser des paragraphes développés (pas de phrases courtes)
4. Structure claire avec H2 et H3 - SUIVRE LA STRUCTURE SUGGÉRÉE
5. Ton professionnel mais accessible
6. Inclure des conseils pratiques et valeur ajoutée
7. Se DIFFÉRENCIER de la concurrence avec les points de différenciation fournis
8. Intégrer les types de contenu suggérés (listes, FAQ, guides, etc.)`;

        userPrompt = `Rédige un article SEO COMPLET et OPTIMISÉ basé sur l'analyse SERP et le wireframe.

=== MOT-CLÉ PRINCIPAL ===
${keyword}

=== DONNÉES DE L'AUDIT SEO ===

STRUCTURE DE PAGE RECOMMANDÉE (analyse des top résultats):
${variables.structure}

SECTIONS H2 À INCLURE:
${variables.sections}

TYPES DE CONTENU À INTÉGRER:
${variables.contentTypes}

POINTS DE DIFFÉRENCIATION:
${variables.differentiators}

RECOMMANDATIONS SEO:
${variables.recommendations}

CONSEILS TECHNIQUES:
${variables.seoTips}

=== DONNÉES DU WIREFRAME ===

NOM: ${variables.wireframeName}
DESCRIPTION: ${variables.wireframeDescription}

PAGES DU WIREFRAME:
${variables.wireframePages}

ÉLÉMENTS À INTÉGRER:
${variables.wireframeElements}

STRUCTURE VISUELLE:
${variables.wireframeStructure}

=== OBJECTIF ===
Rédige un contenu d'au moins ${targetWordCount} mots, engageant et optimisé pour le mot-clé "${keyword}".
RESPECTE la structure du wireframe pour organiser le contenu.
Utilise les sections H2 suggérées et intègre les points de différenciation.

JSON uniquement.`;
      }
      
      const response = await openai.chat.completions.create({
        model: model as any,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 4096,
        temperature,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return {
        title: result.title || `Guide complet : ${keyword}`,
        metaTitle: result.metaTitle || result.title || keyword,
        metaDescription: result.metaDescription || "",
        content: result.content || "",
        imagePrompt: result.imagePrompt || "",
      };
    } catch (error) {
      console.error("Error generating content from audit:", error);
      throw new Error("Impossible de générer le contenu depuis l'audit");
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
            content: `Tu es un rédacteur SEO expert. Tu rédiges des articles complets, optimisés SEO.

EXIGENCE CRITIQUE - NOMBRE DE MOTS:
⚠️ L'article DOIT contenir MINIMUM 800 MOTS (vise 800-1000 mots). C'est NON NÉGOCIABLE.
⚠️ Compte tes mots avant de répondre. Si moins de 800 mots, développe davantage chaque section.

STRUCTURE OBLIGATOIRE:
1. Introduction engageante (100-150 mots)
2. 4-5 sections H2 développées (150-200 mots chacune)
3. Conclusion avec appel à l'action (100 mots)

STYLE ET TON:
- Professionnel, clair, informatif
- Style rédactionnel fluide et orienté valeur
- Inclure naturellement les mots-clés

META SEO:
- Meta title: 60 caractères max
- Meta description: 150-160 caractères

MISE EN FORME:
- PAS de signes #, *, - pour titres ou listes
- Paragraphes continus avec balises HTML: <h2>, <h3>, <p>
- Texte riche et développé, pas de phrases courtes

Format JSON: { "title", "metaTitle", "metaDescription", "content", "imagePrompt", "acfValues" }`
          },
          {
            role: "user",
            content: `Rédige un article SEO LONG et COMPLET (MINIMUM 800 MOTS) avec du contenu pour chaque champ ACF.

${clientContext ? `=== CONTEXTE CLIENT ===\n${clientContext}\n=== FIN DU CONTEXTE ===\n` : ''}

SUJET: ${title}

PLAN: ${outline}

MOTS-CLÉS: ${keywords.join(", ")}

CHAMPS ACF À REMPLIR:
${fieldHints}

RAPPEL CRITIQUE:
⚠️ L'article dans "content" doit faire AU MOINS 800 MOTS
⚠️ Chaque section H2 doit avoir 150-200 mots minimum
⚠️ Développe chaque idée en profondeur

JSON avec: title, metaTitle, metaDescription, content (HTML 800+ mots), imagePrompt, acfValues`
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

  // Generate wireframe elements from page construction recommendations
  async generateWireframeFromRecommendations(
    keyword: string,
    recommendations: PageConstructionRecommendations,
    contentDraft?: { title?: string; metaTitle?: string; metaDescription?: string; content?: string },
    recurringElements?: string[]
  ): Promise<WireframeGenerationResult> {
    try {
      // Build content section for the prompt
      let contentSection = '';
      if (contentDraft?.title || contentDraft?.content) {
        contentSection = `
CONTENU RÉDACTIONNEL À INTÉGRER:
${contentDraft.title ? `Titre H1: "${contentDraft.title}"` : ''}
${contentDraft.metaTitle ? `Meta Title: "${contentDraft.metaTitle}"` : ''}
${contentDraft.metaDescription ? `Meta Description: "${contentDraft.metaDescription}"` : ''}
${contentDraft.content ? `Contenu principal (extrait des premiers 500 caractères): "${contentDraft.content.substring(0, 500)}..."` : ''}

IMPORTANT: Le wireframe doit refléter ce contenu rédigé. Utilise le titre H1 fourni, et structure les sections pour correspondre au contenu.
`;
      }

      // Build recurring elements section
      let recurringSection = '';
      if (recurringElements && recurringElements.length > 0) {
        recurringSection = `
ÉLÉMENTS RÉCURRENTS IDENTIFIÉS DANS L'AUDIT (à inclure obligatoirement):
${recurringElements.map(el => `- ${el}`).join('\n')}

Ces éléments sont présents sur les pages concurrentes les mieux classées. Assure-toi de les intégrer dans le wireframe.
`;
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un expert en conception de pages web et UX/UI. Tu génères des structures de wireframe basées sur des recommandations SEO, du contenu rédactionnel fourni, et des éléments récurrents identifiés lors d'un audit concurrentiel.

Tu dois créer des éléments de wireframe positionnés de manière logique sur une page de 1200px de large.

TYPES D'ÉLÉMENTS DISPONIBLES:
- header: En-tête de page (largeur: 1200, hauteur: 80)
- section: Section de contenu (largeur variable: 1100-1200, hauteur: 200-400)
- heading: Titre H1/H2/H3 (largeur: 600-1000, hauteur: 40-60)
- paragraph: Paragraphe de texte (largeur: 800-1100, hauteur: 80-150)
- button: Bouton CTA (largeur: 150-250, hauteur: 45)
- image: Image/Illustration (largeur: 400-600, hauteur: 250-400)
- list: Liste à puces (largeur: 600-900, hauteur: 100-200)
- card: Carte de contenu (largeur: 350, hauteur: 250)
- footer: Pied de page (largeur: 1200, hauteur: 80)
- menu: Menu navigation (largeur: 800, hauteur: 50)
- video: Vidéo intégrée (largeur: 800, hauteur: 450)
- form: Formulaire (largeur: 500, hauteur: 300)
- icon: Icône (largeur: 48, hauteur: 48)
- faq: Section FAQ (largeur: 1000, hauteur: 300)
- testimonial: Témoignage client (largeur: 800, hauteur: 200)
- gallery: Galerie d'images (largeur: 1100, hauteur: 350)
- map: Carte/Localisation (largeur: 600, hauteur: 400)
- cta: Call-to-action (largeur: 1100, hauteur: 150)

RÈGLES DE POSITIONNEMENT:
1. Les éléments commencent à y=0 et s'empilent verticalement
2. Centrer les éléments horizontalement (x = (1200 - width) / 2)
3. Espacer les sections de 40-60px verticalement
4. Les sections doivent contenir visuellement leurs sous-éléments
5. Créer une structure de page complète et cohérente
6. IMPORTANT: Intégrer le contenu rédactionnel fourni dans les labels des éléments

Format de sortie JSON:
{
  "elements": [
    {
      "type": "header",
      "label": "Header avec navigation",
      "x": 0,
      "y": 0,
      "width": 1200,
      "height": 80,
      "backgroundColor": "#f8f9fa",
      "borderColor": "#e9ecef",
      "notes": "Description de l'élément"
    }
  ],
  "pageName": "Nom suggéré pour la page",
  "totalHeight": hauteur_totale_estimée
}`
          },
          {
            role: "user",
            content: `Génère un wireframe complet pour une page ciblant le mot-clé "${keyword}".
${contentSection}
${recurringSection}
RECOMMANDATIONS DE CONSTRUCTION DE PAGE:
${recommendations.suggestedStructure?.length ? `Structure H1/H2/H3 suggérée:\n${recommendations.suggestedStructure.map(s => `- ${s}`).join('\n')}` : ''}

${recommendations.suggestedSections?.length ? `Sections à inclure:\n${recommendations.suggestedSections.map(s => `- ${s}`).join('\n')}` : ''}

${recommendations.suggestedContentTypes?.length ? `Types de contenu à mixer:\n${recommendations.suggestedContentTypes.map(s => `- ${s}`).join('\n')}` : ''}

${recommendations.keyDifferentiators?.length ? `Éléments différenciateurs:\n${recommendations.keyDifferentiators.map(s => `- ${s}`).join('\n')}` : ''}

${recommendations.seoTips?.length ? `Conseils SEO:\n${recommendations.seoTips.map(s => `- ${s}`).join('\n')}` : ''}

Crée un wireframe avec 15-25 éléments qui représente une page optimisée selon ces recommandations.
${contentDraft?.title ? `Utilise "${contentDraft.title}" comme titre H1 principal.` : ''}
Inclus: header, navigation, sections de contenu avec titres, paragraphes, images, CTAs, et footer.
${recurringElements?.length ? 'Assure-toi d\'inclure tous les éléments récurrents identifiés.' : ''}

JSON uniquement.`
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return {
        elements: result.elements || [],
        pageName: result.pageName || `Wireframe - ${keyword}`,
        totalHeight: result.totalHeight || 2000,
      };
    } catch (error) {
      console.error("Error generating wireframe from recommendations:", error);
      throw new Error("Impossible de générer le wireframe");
    }
  }

  // Generate AI-powered workflow optimization suggestions
  async generateWorkflowSuggestions(projectData: WorkflowSuggestionInput): Promise<WorkflowSuggestion[]> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un expert en gestion de projet et optimisation de workflows. Tu analyses les projets et tâches pour proposer des suggestions d'amélioration concrètes et actionnables.

TYPES DE SUGGESTIONS:
- "priority": Réorganisation des priorités des tâches
- "deadline": Suggestions de deadlines ou ajustements
- "assignment": Recommandations d'assignation de tâches
- "workflow": Optimisation du flux de travail global
- "risk": Identification de risques potentiels
- "efficiency": Améliorations d'efficacité

RÈGLES:
1. Analyse les données du projet de manière objective
2. Propose des suggestions spécifiques et actionnables
3. Priorise les suggestions par impact (high, medium, low)
4. Fournis un raisonnement clair pour chaque suggestion
5. Maximum 6 suggestions par analyse

Format JSON: { "suggestions": [{ "type", "title", "description", "impact", "reasoning", "actionItems" }] }`
          },
          {
            role: "user",
            content: `Analyse ce projet et génère des suggestions d'optimisation:

PROJET: ${projectData.projectName}
DESCRIPTION: ${projectData.projectDescription || 'Non spécifiée'}
STATUT: ${projectData.projectStatus}

TÂCHES (${projectData.tasks.length} au total):
${projectData.tasks.map(t => `- [${t.status}] ${t.title} (Priorité: ${t.priority}${t.dueDate ? `, Échéance: ${t.dueDate}` : ''}${t.assignee ? `, Assigné: ${t.assignee}` : ', Non assigné'})`).join('\n')}

STATISTIQUES:
- Tâches terminées: ${projectData.completedCount}/${projectData.tasks.length}
- Tâches en retard: ${projectData.overdueCount}
- Tâches sans assignation: ${projectData.unassignedCount}
- Tâches urgentes: ${projectData.urgentCount}

Génère des suggestions pertinentes en JSON.`
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result.suggestions || [];
    } catch (error) {
      console.error("Error generating workflow suggestions:", error);
      throw new Error("Impossible de générer les suggestions");
    }
  }

  // AI Prefill for Discovery/Onboarding fields
  async prefillClientLifecycleFields(
    summary: string,
    stage: 'discovery' | 'onboarding'
  ): Promise<ClientLifecyclePrefillResult> {
    if (!openai) {
      throw new Error("OpenAI API key not configured");
    }

    const discoveryFields = {
      // Onglet Context (Qui êtes-vous)
      companyPresentation: "Depuis combien de temps existe l'entreprise",
      businessObjectives: "Combien de personnes travaillent dans l'équipe",
      currentProblem: "Chiffre d'affaires N-1",
      longTermVision: "Ce qui rend le plus fier dans l'activité",
      autres_qui: "Autres informations sur le contexte",
      // Onglet Target (Services/Produits)
      mainTargets: "Services principaux",
      prioritySegments: "Services secondaires",
      clientPainPoints: "Service représentant la plus grosse part du CA",
      buyingMotivations: "Service représentant la plus grosse partie des clients",
      customerJourney: "Service à développer",
      mainProductsServices: "Service à arrêter ou réduire",
      // Onglet Targets (Ventes)
      service_develop: "Service à développer en particulier",
      pourcentage_activite: "Service représentant le plus de % dans l'activité",
      services_principaux: "Principaux services/produits actuels",
      services_rentables: "Service le plus rentable",
      autres_ventes: "Autres informations sur les ventes",
      // Onglet Products (Clients)
      client_zones: "D'où viennent les clients (zones géographiques)",
      choix_client: "Pourquoi les clients choisissent cette entreprise",
      client: "Types de clients servis le plus souvent",
      autres_clients: "Autres informations sur les clients",
      // Onglet Digital (Communication)
      currentWebsite: "Comment les clients entendent parler de l'entreprise",
      websiteLikes: "Comment les prospects trouvent l'entreprise",
      websiteDislikes: "Informations recherchées par un client avant contact",
      requiredFeatures: "Délai moyen entre premier contact et signature",
      autres_communication: "Autres informations sur la communication",
      // Onglet Branding (Concurrence)
      print_web: "Print et Web",
      existingBrandingAssets: "Principaux concurrents",
      socialProof: "Les clients investissent plus ou moins que l'entreprise",
      socialMediaPresence: "Comment les avis sont récoltés",
      autres_pourquoi: "Autres informations sur la concurrence",
      marketingTools: "Comment les clients sont fidélisés",
      // Onglet Validation (Supports de com)
      decisionMaker: "Supports de com actuels",
      validationProcess: "Support le plus utile",
      projectTeam: "Support pas assez exploité",
      internalResources: "Objectif de la communication",
      expectedDeliverables: "Difficultés rencontrées dans la communication"
    };

    const onboardingFields = {
      kickoffDate: "Date de kickoff ou démarrage",
      teamAssignment: "Équipe assignée au projet",
      communicationPlan: "Plan de communication avec le client",
      milestones: "Jalons et étapes clés du projet",
      riskAssessment: "Évaluation des risques",
      contingencyPlan: "Plan de contingence"
    };

    const fieldsToExtract = stage === 'discovery' ? discoveryFields : onboardingFields;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un expert en gestion de projet et découverte client. Tu analyses des résumés textuels de clients (notes de réunion, emails, briefs) pour en extraire les informations structurées.

RÈGLES IMPORTANTES:
1. Sois TRÈS FLEXIBLE dans l'interprétation - cherche des informations liées même si elles ne correspondent pas exactement à la description
2. Réponds en français
3. Pour chaque champ, fournis une valeur concise et exploitable (2-3 phrases max)
4. Si une information n'est pas du tout présente, mets null
5. Ne fabrique JAMAIS d'informations non présentes dans le texte
6. Regroupe les informations pertinentes même si elles sont dispersées dans le texte

CHAMPS À REMPLIR (sois flexible dans l'interprétation):
${Object.entries(fieldsToExtract).map(([key, desc]) => `- ${key}: ${desc}`).join('\n')}

EXEMPLES D'ASSOCIATIONS FLEXIBLES:
- "companyPresentation" peut inclure: histoire de l'entreprise, ancienneté, contexte de création
- "businessObjectives" peut inclure: taille de l'équipe, objectifs de croissance, nombre d'employés
- "currentProblem" peut inclure: chiffre d'affaires, données financières, budget
- "client" peut inclure: type de clientèle, profil des clients, segments ciblés
- "choix_client" peut inclure: avantages concurrentiels, différenciateurs, pourquoi les clients viennent
- "currentWebsite" peut inclure: canaux de communication actuels, comment les clients trouvent l'entreprise
- "existingBrandingAssets" peut inclure: concurrents, positionnement marché
- "decisionMaker" peut inclure: supports de communication, outils marketing utilisés

Réponds en JSON: { "fields": { "fieldKey": "valeur extraite ou null" }, "confidence": 0.0-1.0, "summary": "résumé de ce qui a été extrait" }`
          },
          {
            role: "user",
            content: `Analyse ce résumé de réunion/notes client et extrais TOUTES les informations que tu peux associer aux champs de découverte, même de manière indirecte.

Phase: "${stage === 'discovery' ? 'Découverte Client' : 'Onboarding'}"

=== CONTENU À ANALYSER ===
${summary}
=== FIN DU CONTENU ===

Sois généreux dans l'extraction - si une information peut correspondre à un champ, extrais-la. Réponds en JSON.`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.4,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      
      // Filter out null values
      const extractedFields: Record<string, string> = {};
      if (result.fields) {
        for (const [key, value] of Object.entries(result.fields)) {
          if (value !== null && value !== undefined && value !== '') {
            extractedFields[key] = String(value);
          }
        }
      }

      return {
        fields: extractedFields,
        confidence: result.confidence || 0.5,
        summary: result.summary || "Extraction effectuée",
        fieldsCount: Object.keys(extractedFields).length
      };
    } catch (error) {
      console.error("Error prefilling client lifecycle fields:", error);
      throw new Error("Impossible d'analyser le résumé client");
    }
  }

  async consolidateAudits(consolidatedData: {
    keywords: string[];
    auditsCount: number;
    totalPagesAnalyzed: number;
    recurringTags: Array<{ tag: string; count: number; percentage: number }>;
    structureRecommendations: string[];
    contentTypes: string[];
    keyDifferentiators: string[];
    seoTips: string[];
  }): Promise<{
    idealPageModel: string;
    prioritizedElements: Array<{ element: string; priority: string; reason: string }>;
    structureSummary: string;
    keyRecommendations: string[];
  }> {
    if (!openai) {
      throw new Error("OpenAI API key not configured");
    }
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un expert SEO et UX designer. Tu analyses des audits SEO consolidés pour créer un modèle de page idéal.

Tu dois analyser les données de plusieurs audits et produire:
1. Un modèle de page idéal qui synthétise les meilleures pratiques observées
2. Une liste d'éléments prioritaires avec leur importance
3. Un résumé de la structure recommandée
4. Des recommandations clés pour le succès

Réponds en français et en JSON avec cette structure:
{
  "idealPageModel": "Description détaillée du modèle de page idéal (structure, sections, flow utilisateur)",
  "prioritizedElements": [
    { "element": "nom de l'élément", "priority": "haute/moyenne/basse", "reason": "pourquoi inclure cet élément" }
  ],
  "structureSummary": "Résumé concis de la structure de page recommandée",
  "keyRecommendations": ["recommandation 1", "recommandation 2", ...]
}`
          },
          {
            role: "user",
            content: `Analyse ces données consolidées de ${consolidatedData.auditsCount} audits SEO pour créer un modèle de page unique idéal.

MOTS-CLÉS ANALYSÉS:
${consolidatedData.keywords.join(", ")}

ÉLÉMENTS RÉCURRENTS DÉTECTÉS (sur ${consolidatedData.totalPagesAnalyzed} pages):
${consolidatedData.recurringTags.map(t => `- ${t.tag}: ${t.count} occurrences (${t.percentage}%)`).join("\n")}

STRUCTURES RECOMMANDÉES:
${consolidatedData.structureRecommendations.slice(0, 10).join("\n")}

TYPES DE CONTENU:
${consolidatedData.contentTypes.slice(0, 8).join(", ")}

POINTS DE DIFFÉRENCIATION:
${consolidatedData.keyDifferentiators.slice(0, 6).join("\n")}

CONSEILS SEO:
${consolidatedData.seoTips.slice(0, 6).join("\n")}

Crée un modèle de page unique qui intègre les éléments les plus importants et récurrents.`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      
      return {
        idealPageModel: result.idealPageModel || "Modèle non disponible",
        prioritizedElements: result.prioritizedElements || [],
        structureSummary: result.structureSummary || "Résumé non disponible",
        keyRecommendations: result.keyRecommendations || [],
      };
    } catch (error) {
      console.error("Error consolidating audits with AI:", error);
      throw new Error("Impossible de générer le résumé consolidé");
    }
  }
}

// Type for workflow suggestion input
export interface WorkflowSuggestionInput {
  projectName: string;
  projectDescription?: string;
  projectStatus: string;
  tasks: Array<{
    id: number;
    title: string;
    status: string;
    priority: string;
    dueDate?: string;
    assignee?: string;
  }>;
  completedCount: number;
  overdueCount: number;
  unassignedCount: number;
  urgentCount: number;
}

// Type for workflow suggestion output
export interface WorkflowSuggestion {
  type: 'priority' | 'deadline' | 'assignment' | 'workflow' | 'risk' | 'efficiency';
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  reasoning: string;
  actionItems: string[];
}

// Type for page construction recommendations from SEO audit
export interface PageConstructionRecommendations {
  suggestedStructure?: string[];
  suggestedSections?: string[];
  suggestedContentTypes?: string[];
  keyDifferentiators?: string[];
  seoTips?: string[];
}

// Type for wireframe generation result
export interface WireframeGenerationResult {
  elements: Array<{
    type: string;
    label: string;
    x: number;
    y: number;
    width: number;
    height: number;
    backgroundColor?: string;
    borderColor?: string;
    notes?: string;
  }>;
  pageName: string;
  totalHeight: number;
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

// Type for client lifecycle AI prefill result
export interface ClientLifecyclePrefillResult {
  fields: Record<string, string>;
  confidence: number;
  summary: string;
  fieldsCount: number;
}

// Type for AI-generated wireframe structure
export interface AIWireframeElement {
  type: string;
  content: string;
  description: string;
  priority: "high" | "medium" | "low";
  suggestedWidth: number;
  suggestedHeight: number;
  children?: AIWireframeElement[];
}

export interface AIWireframeStructure {
  pageName: string;
  pageDescription: string;
  sections: AIWireframeElement[];
  seoRecommendations: string[];
}

// Generate intelligent wireframe structure from consolidated audit data
export async function generateAIWireframeStructure(
  keywords: string[],
  recurringTags: Array<{ tag: string; count: number; percentage: number }>,
  prioritizedElements: Array<{ element: string; priority: string; reason: string }>,
  structureSummary: string,
  keyRecommendations: string[]
): Promise<AIWireframeStructure> {
  if (!openai) {
    throw new Error("OpenAI API key not configured");
  }

  const prompt = `Tu es un expert UX/UI designer spécialisé dans la création de wireframes SEO-optimisés.

Basé sur l'analyse consolidée suivante de plusieurs audits SEO concurrentiels, génère une structure de wireframe optimale pour une page web.

## MOTS-CLÉS CIBLES:
${keywords.join(", ")}

## ÉLÉMENTS RÉCURRENTS CHEZ LES CONCURRENTS:
${recurringTags.map(t => `- ${t.tag} (présent sur ${t.percentage}% des pages)`).join("\n")}

## ÉLÉMENTS PRIORITAIRES IDENTIFIÉS:
${prioritizedElements.map(e => `- ${e.element} (${e.priority}) : ${e.reason}`).join("\n")}

## RÉSUMÉ STRUCTURE RECOMMANDÉE:
${structureSummary}

## RECOMMANDATIONS CLÉS:
${keyRecommendations.join("\n")}

Génère une structure de wireframe complète avec les sections suivantes. Chaque section doit avoir un type parmi: header, menu, section, card, heading, paragraph, button, image, list, footer.

Réponds UNIQUEMENT en JSON valide avec cette structure exacte:
{
  "pageName": "Nom descriptif de la page",
  "pageDescription": "Description courte de l'objectif de la page",
  "sections": [
    {
      "type": "header|menu|section|card|heading|paragraph|button|image|list|footer",
      "content": "Texte/titre de l'élément",
      "description": "Ce que contient cette section",
      "priority": "high|medium|low",
      "suggestedWidth": 800,
      "suggestedHeight": 100
    }
  ],
  "seoRecommendations": ["Recommandation 1", "Recommandation 2"]
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: "Tu es un expert UX/UI designer. Tu réponds UNIQUEMENT en JSON valide, sans markdown, sans code blocks." },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 2000,
    });

    const content = response.choices[0]?.message?.content || "{}";
    // Clean potential markdown formatting
    const cleanedContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    
    const parsed = JSON.parse(cleanedContent) as AIWireframeStructure;
    return parsed;
  } catch (error) {
    console.error("Error generating AI wireframe structure:", error);
    // Return a default structure if AI fails
    return {
      pageName: `Page ${keywords[0] || "Optimisée"}`,
      pageDescription: "Structure générée par défaut",
      sections: [
        { type: "header", content: keywords[0] || "Titre Principal", description: "En-tête avec titre H1", priority: "high", suggestedWidth: 800, suggestedHeight: 80 },
        { type: "menu", content: "Navigation", description: "Menu de navigation principal", priority: "high", suggestedWidth: 800, suggestedHeight: 50 },
        { type: "section", content: "Section Hero", description: "Section d'introduction avec CTA", priority: "high", suggestedWidth: 760, suggestedHeight: 200 },
        { type: "section", content: "Services", description: "Présentation des services", priority: "medium", suggestedWidth: 760, suggestedHeight: 150 },
        { type: "section", content: "Témoignages", description: "Avis clients", priority: "medium", suggestedWidth: 760, suggestedHeight: 120 },
        { type: "footer", content: "Footer", description: "Pied de page avec contact", priority: "low", suggestedWidth: 800, suggestedHeight: 60 }
      ],
      seoRecommendations: ["Ajouter un H1 avec le mot-clé principal", "Inclure des CTAs visibles"]
    };
  }
}

export const openaiService = new OpenAIService();

// Suggest keywords for site architecture based on context
export async function suggestKeywordsForArchitecture(
  keywords: Array<{ id: number; phrase: string; volume: number; difficulty: number; intent: string }>,
  context: string,
  goal: string
): Promise<{ selectedIds: number[]; reasoning: string; suggestedStructure: Array<{ category: string; keywords: number[] }> }> {
  if (!openai) {
    throw new Error("OpenAI API key not configured");
  }

  const keywordsList = keywords.map(kw => 
    `ID:${kw.id} | "${kw.phrase}" | Volume:${kw.volume} | Difficulté:${kw.difficulty} | Intent:${kw.intent}`
  ).join("\n");

  const totalKeywords = keywords.length;
  const suggestedCategories = Math.max(5, Math.min(15, Math.ceil(totalKeywords / 10)));
  const suggestedPerCategory = Math.ceil(totalKeywords * 0.7 / suggestedCategories);

  const prompt = `Tu es un expert SEO spécialisé dans l'architecture de sites web et la stratégie de mots-clés.

## CONTEXTE DU PROJET:
${context}

## OBJECTIF:
${goal === 'site_architecture' ? "Construire l'arborescence optimale d'un site web" : goal}

## STATISTIQUES:
- Nombre total de mots-clés disponibles: ${totalKeywords}
- Suggestion: créer environ ${suggestedCategories} catégories de pages avec ${suggestedPerCategory} mots-clés chacune

## LISTE DES MOTS-CLÉS DISPONIBLES:
${keywordsList}

## TÂCHE:
Analyse ces ${totalKeywords} mots-clés et construis une arborescence de site web COMPLÈTE et RÉALISTE.

RÈGLES IMPORTANTES:
1. Sélectionne entre 50% et 80% des mots-clés (soit ${Math.floor(totalKeywords * 0.5)} à ${Math.floor(totalKeywords * 0.8)} mots-clés)
2. Crée une structure hiérarchique avec ${suggestedCategories} à ${suggestedCategories + 5} catégories
3. Chaque catégorie doit avoir un nom de page web réaliste (pas juste "Services" mais "Nos prestations de couverture", "Réparation de toiture", etc.)
4. Organise les mots-clés par thématique et intent
5. Inclus des catégories variées: pages principales, pages services, pages locales, blog/contenu

Structure typique attendue:
- Page d'accueil (1-3 mots-clés principaux)
- Pages services/produits (5-10 par service)
- Pages géographiques si pertinent (par ville/région)
- Pages informatives/blog (mots-clés informationnels)
- Pages de contact/devis

Critères de sélection des mots-clés:
1. Pertinence par rapport au contexte du projet
2. Volume de recherche (prioriser volume élevé)
3. Difficulté raisonnable (< 50 de préférence)
4. Mix d'intents (transactionnel + informationnel)
5. Couverture géographique si applicable

Réponds UNIQUEMENT en JSON valide avec cette structure:
{
  "selectedIds": [liste complète des IDs sélectionnés],
  "reasoning": "Explication détaillée de la stratégie de sélection et de la structure proposée...",
  "suggestedStructure": [
    { "category": "Nom de page réaliste", "keywords": [IDs des mots-clés pour cette page] },
    { "category": "Autre page", "keywords": [IDs] }
  ]
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: "Tu es un expert SEO. Réponds toujours en JSON valide." },
        { role: "user", content: prompt }
      ],
      temperature: 0.3,
      response_format: { type: "json_object" }
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Empty response from OpenAI");
    }

    return JSON.parse(content);
  } catch (error) {
    console.error("Error suggesting keywords:", error);
    // Return default structure on error
    return {
      selectedIds: keywords.slice(0, Math.min(10, keywords.length)).map(k => k.id),
      reasoning: "Sélection automatique des 10 premiers mots-clés par défaut.",
      suggestedStructure: [
        { category: "Pages principales", keywords: keywords.slice(0, 5).map(k => k.id) }
      ]
    };
  }
}

// Suggest page assignments for selected keywords
export async function suggestPageAssignments(
  keywords: Array<{ id: number; phrase: string; volume: number; difficulty: number; intent: string }>,
  context: string
): Promise<{ 
  assignments: Array<{ keywordId: number; assignedPage: string; pageType: string }>;
  pages: Array<{ name: string; type: string; description: string }>;
  reasoning: string;
}> {
  if (!openai) {
    throw new Error("OpenAI API key not configured");
  }

  const keywordsList = keywords.map(kw => 
    `ID:${kw.id} | "${kw.phrase}" | Volume:${kw.volume} | Difficulté:${kw.difficulty} | Intent:${kw.intent}`
  ).join("\n");

  const totalKeywords = keywords.length;

  const prompt = `Tu es un expert SEO spécialisé dans l'architecture de sites web.

## CONTEXTE DU PROJET:
${context}

## MOTS-CLÉS SÉLECTIONNÉS (${totalKeywords} mots-clés):
${keywordsList}

## TÂCHE:
Organise ces ${totalKeywords} mots-clés en pages web concrètes. Chaque mot-clé doit être attribué à une page.

RÈGLES:
1. Crée des noms de pages réalistes et optimisés SEO (ex: "Réparation toiture ardoise", "Couvreur à Paris")
2. Regroupe les mots-clés similaires sur la même page (max 5-8 mots-clés par page)
3. Types de pages possibles: home, service, product, local, blog, landing, category
4. Chaque page doit avoir un objectif clair (transactionnel, informationnel, local)
5. TOUS les mots-clés doivent être attribués à une page

Réponds UNIQUEMENT en JSON valide:
{
  "assignments": [
    { "keywordId": 1, "assignedPage": "Nom de la page", "pageType": "service" }
  ],
  "pages": [
    { "name": "Nom de la page", "type": "service", "description": "Description courte de l'objectif de la page" }
  ],
  "reasoning": "Explication de la stratégie d'organisation..."
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: "Tu es un expert SEO. Réponds toujours en JSON valide." },
        { role: "user", content: prompt }
      ],
      temperature: 0.3,
      response_format: { type: "json_object" }
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Empty response from OpenAI");
    }

    return JSON.parse(content);
  } catch (error) {
    console.error("Error suggesting page assignments:", error);
    // Return default structure on error
    return {
      assignments: keywords.map(k => ({ keywordId: k.id, assignedPage: "Page principale", pageType: "service" })),
      pages: [{ name: "Page principale", type: "service", description: "Page par défaut" }],
      reasoning: "Attribution par défaut suite à une erreur."
    };
  }
}
