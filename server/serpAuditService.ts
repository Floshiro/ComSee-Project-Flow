import * as cheerio from "cheerio";
import OpenAI from "openai";

const openai = process.env.OPENAI_API_KEY 
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

export interface SerperResult {
  title: string;
  link: string;
  snippet: string;
  position: number;
}

export interface PageAnalysis {
  url: string;
  domain: string;
  title: string;
  wordCount: number;
  h1Count: number;
  h2Count: number;
  h3Count: number;
  imageCount: number;
  hasLists: boolean;
  hasTables: boolean;
  hasVideo: boolean;
  hasFaq: boolean;
  h2Titles: string[];
  contentType: string;
  mainContent: string;
  aiContentAnalysis?: {
    detectedContentType: string;
    keyTopics: string[];
    contentStructure: string[];
    uniqueAngles: string[];
  };
  structureAnalysis: {
    hasSchema: boolean;
    hasBreadcrumbs: boolean;
    hasAuthor: boolean;
    hasDate: boolean;
    estimatedReadTime: number;
  };
}

export interface AuditInsights {
  dominantContentTypes: { type: string; count: number }[];
  averageWordCount: number;
  averageH2Count: number;
  commonStructures: string[];
  recommendations: string[];
  recurringElements?: string[];
  manualRecurringElements?: string[];
  pageConstructionRecommendations?: {
    suggestedStructure: string[];
    suggestedSections: string[];
    suggestedContentTypes: string[];
    keyDifferentiators: string[];
    seoTips: string[];
  };
}

class SerpAuditService {
  private serperApiKey: string | undefined;

  constructor() {
    this.serperApiKey = process.env.SERPER_API_KEY;
  }

  async searchGoogle(keyword: string, numResults: number = 5): Promise<SerperResult[]> {
    if (!this.serperApiKey) {
      throw new Error("Clé API Serper non configurée. Ajoutez SERPER_API_KEY dans les secrets.");
    }

    try {
      const response = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "X-API-KEY": this.serperApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          q: keyword,
          gl: "fr",
          hl: "fr",
          num: numResults,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Serper API error:", errorText);
        throw new Error(`Erreur API Serper: ${response.status}`);
      }

      const data = await response.json();
      const organic = data.organic || [];

      return organic.slice(0, numResults).map((result: any, index: number) => ({
        title: result.title || "",
        link: result.link || "",
        snippet: result.snippet || "",
        position: index + 1,
      }));
    } catch (error) {
      console.error("Error searching Google:", error);
      throw error;
    }
  }

  async fetchPageContent(url: string): Promise<string> {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
          "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
        },
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        console.warn(`Failed to fetch ${url}: ${response.status}`);
        return "";
      }

      return await response.text();
    } catch (error) {
      console.warn(`Error fetching ${url}:`, error);
      return "";
    }
  }

  analyzePage(html: string, url: string): PageAnalysis {
    const $ = cheerio.load(html);
    const domain = new URL(url).hostname.replace("www.", "");

    const hasSchema = $("script[type='application/ld+json']").length > 0;
    const hasBreadcrumbs = $(".breadcrumb, .breadcrumbs, [itemtype*='BreadcrumbList']").length > 0;
    const hasAuthor = $(".author, [rel='author'], [itemtype*='Person']").length > 0;
    const hasDate = $("time, .date, .published, [datetime]").length > 0;

    $("script, style, nav, footer, header, aside, .sidebar, .menu, .navigation, .cookie, .popup").remove();

    const mainContent = $("main, article, .content, .post-content, #content").first().text().replace(/\s+/g, " ").trim();
    const bodyText = mainContent || $("body").text().replace(/\s+/g, " ").trim();
    const wordCount = bodyText.split(/\s+/).filter(w => w.length > 0).length;

    const h1Elements = $("h1");
    const h2Elements = $("h2, article h2, main h2, .content h2");
    const h3Elements = $("h3");
    const images = $("img");
    const lists = $("ul, ol");
    const tables = $("table");
    const videos = $("video, iframe[src*='youtube'], iframe[src*='vimeo']");

    const h2Titles = h2Elements.map((_, el) => $(el).text().trim()).get().slice(0, 10);

    const hasFaq = 
      $("[itemtype*='FAQPage']").length > 0 ||
      $(".faq, #faq, .frequently-asked-questions").length > 0 ||
      h2Titles.some(t => t.toLowerCase().includes("faq") || t.toLowerCase().includes("questions"));

    const estimatedReadTime = Math.ceil(wordCount / 200);

    const contentType = this.detectContentType($, url, h2Titles);

    const truncatedContent = bodyText.substring(0, 3000);

    return {
      url,
      domain,
      title: $("title").text().trim() || $("h1").first().text().trim(),
      wordCount,
      h1Count: h1Elements.length,
      h2Count: h2Elements.length,
      h3Count: h3Elements.length,
      imageCount: images.length,
      hasLists: lists.length > 0,
      hasTables: tables.length > 0,
      hasVideo: videos.length > 0,
      hasFaq,
      h2Titles,
      contentType,
      mainContent: truncatedContent,
      structureAnalysis: {
        hasSchema,
        hasBreadcrumbs,
        hasAuthor,
        hasDate,
        estimatedReadTime,
      },
    };
  }

  async analyzeContentWithAI<T extends PageAnalysis>(results: T[], keyword: string): Promise<T[]> {
    const analyzedResults: T[] = [];

    for (const result of results) {
      if (!result.mainContent || result.mainContent.length < 100) {
        analyzedResults.push(result);
        continue;
      }

      try {
        if (!openai) {
          analyzedResults.push(result);
          continue;
        }
        const aiResponse = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: `Tu es un expert SEO. Analyse le contenu d'une page web pour le mot-clé "${keyword}" et identifie les éléments clés.`
            },
            {
              role: "user",
              content: `Analyse ce contenu de page pour le mot-clé "${keyword}":

Titre: ${result.title}
URL: ${result.url}
Contenu (extrait): ${result.mainContent.substring(0, 2000)}

Titres H2: ${result.h2Titles.join(", ")}

Réponds en JSON avec ce format:
{
  "detectedContentType": "type de contenu (guide, comparatif, page produit, article informatif, landing page, FAQ, etc.)",
  "keyTopics": ["sujet 1", "sujet 2", "sujet 3"],
  "contentStructure": ["description de la structure", "type d'intro", "organisation des sections"],
  "uniqueAngles": ["angle unique 1", "approche différenciante"]
}`
            }
          ],
          response_format: { type: "json_object" },
          temperature: 0.5,
          max_tokens: 500,
        });

        const aiResult = JSON.parse(aiResponse.choices[0].message.content || "{}");
        analyzedResults.push({
          ...result,
          aiContentAnalysis: {
            detectedContentType: aiResult.detectedContentType || result.contentType,
            keyTopics: aiResult.keyTopics || [],
            contentStructure: aiResult.contentStructure || [],
            uniqueAngles: aiResult.uniqueAngles || [],
          },
        } as T);
      } catch (error) {
        console.error(`Error analyzing content for ${result.url}:`, error);
        analyzedResults.push(result);
      }
    }

    return analyzedResults;
  }

  private detectContentType($: cheerio.CheerioAPI, url: string, h2Titles: string[]): string {
    const urlLower = url.toLowerCase();
    const h2Text = h2Titles.join(" ").toLowerCase();

    if (urlLower.includes("/product") || urlLower.includes("/produit") || 
        $("[itemtype*='Product']").length > 0 || $(".add-to-cart, .buy-now").length > 0) {
      return "product";
    }

    if (urlLower.includes("/blog") || urlLower.includes("/article") || urlLower.includes("/actualite") ||
        $("article").length > 0 || $(".post, .blog-post").length > 0) {
      return "blog";
    }

    if (urlLower.includes("/service") || urlLower.includes("/prestation") ||
        h2Text.includes("nos services") || h2Text.includes("nos prestations")) {
      return "service";
    }

    if (urlLower.includes("/guide") || urlLower.includes("/tutoriel") || urlLower.includes("/how-to") ||
        h2Text.includes("étape") || h2Text.includes("comment")) {
      return "guide";
    }

    if (urlLower.includes("/category") || urlLower.includes("/categorie") ||
        $(".product-list, .category-products").length > 0) {
      return "category";
    }

    if (urlLower.match(/\/(fr\/?)?$/) || urlLower.endsWith("/home")) {
      return "homepage";
    }

    if (urlLower.includes("/contact") || urlLower.includes("/devis")) {
      return "contact";
    }

    if ($("article").length > 0) {
      return "article";
    }

    return "landing";
  }

  async generateInsights(results: PageAnalysis[], keyword: string): Promise<AuditInsights> {
    const contentTypeCounts: Record<string, number> = {};
    let totalWordCount = 0;
    let totalH2Count = 0;
    const allH2Titles: string[] = [];

    for (const result of results) {
      const typeToCount = result.aiContentAnalysis?.detectedContentType || result.contentType;
      contentTypeCounts[typeToCount] = (contentTypeCounts[typeToCount] || 0) + 1;
      totalWordCount += result.wordCount;
      totalH2Count += result.h2Count;
      allH2Titles.push(...result.h2Titles);
    }

    const dominantContentTypes = Object.entries(contentTypeCounts)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count);

    const averageWordCount = Math.round(totalWordCount / results.length);
    const averageH2Count = Math.round(totalH2Count / results.length);

    const commonStructures: string[] = [];
    if (results.every(r => r.hasLists)) commonStructures.push("Listes à puces");
    if (results.filter(r => r.hasTables).length >= 2) commonStructures.push("Tableaux");
    if (results.filter(r => r.hasFaq).length >= 2) commonStructures.push("Section FAQ");
    if (results.filter(r => r.hasVideo).length >= 2) commonStructures.push("Vidéos intégrées");
    if (results.every(r => r.structureAnalysis.hasSchema)) commonStructures.push("Données structurées");

    let recommendations: string[] = [];
    let recurringElements: string[] = [];
    let pageConstructionRecommendations: AuditInsights["pageConstructionRecommendations"];
    
    try {
      const allTopics = results.flatMap(r => r.aiContentAnalysis?.keyTopics || []);
      const allAngles = results.flatMap(r => r.aiContentAnalysis?.uniqueAngles || []);
      const allStructures = results.flatMap(r => r.aiContentAnalysis?.contentStructure || []);

      if (!openai) {
        throw new Error("OpenAI API key not configured");
      }
      const aiResponse = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un expert SEO senior. Analyse les données des 5 premiers résultats Google et fournis des recommandations TRÈS détaillées pour construire une page optimisée qui surpassera la concurrence.`
          },
          {
            role: "user",
            content: `Mot-clé analysé: "${keyword}"

ANALYSE DES 5 PREMIERS RÉSULTATS:
${results.map((r, i) => `
--- RÉSULTAT ${i + 1} ---
Titre: ${r.title}
URL: ${r.url}
Type de contenu détecté: ${r.aiContentAnalysis?.detectedContentType || r.contentType}
Nombre de mots: ${r.wordCount}
Structure H2 (${r.h2Count} sections): ${r.h2Titles.join(" | ")}
Sujets clés: ${r.aiContentAnalysis?.keyTopics?.join(", ") || "Non analysé"}
Angles uniques: ${r.aiContentAnalysis?.uniqueAngles?.join(", ") || "Non analysé"}
Structure: ${r.aiContentAnalysis?.contentStructure?.join(", ") || "Non analysé"}
Éléments: Images(${r.imageCount}), Listes(${r.hasLists}), FAQ(${r.hasFaq}), Vidéo(${r.hasVideo}), Tables(${r.hasTables})
`).join("")}

SUJETS COMMUNS: ${Array.from(new Set(allTopics)).slice(0, 10).join(", ")}
ANGLES DIFFÉRENCIANTS: ${Array.from(new Set(allAngles)).slice(0, 8).join(", ")}

Génère une réponse JSON COMPLÈTE avec:
{
  "recommendations": ["5 recommandations SEO générales très concrètes"],
  "recurringElements": ["Éléments récurrents présents sur PLUSIEURS pages concurrentes (ex: formulaire de contact, témoignages clients, section FAQ, carte/localisation, galerie photos, avis Google, certifications, bouton devis gratuit, numéro de téléphone visible, etc.). Liste uniquement les éléments présents sur 2+ pages."],
  "pageConstruction": {
    "suggestedStructure": ["Structure H1/H2/H3 recommandée avec titres précis"],
    "suggestedSections": ["Sections à inclure obligatoirement avec description"],
    "suggestedContentTypes": ["Types de contenu à mixer pour se démarquer"],
    "keyDifferentiators": ["Comment se différencier de la concurrence existante"],
    "seoTips": ["Conseils SEO techniques pour optimiser la page"]
  }
}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
        max_tokens: 2000,
      });

      const aiResult = JSON.parse(aiResponse.choices[0].message.content || "{}");
      recommendations = aiResult.recommendations || [];
      recurringElements = aiResult.recurringElements || [];
      
      if (aiResult.pageConstruction) {
        pageConstructionRecommendations = {
          suggestedStructure: aiResult.pageConstruction.suggestedStructure || [],
          suggestedSections: aiResult.pageConstruction.suggestedSections || [],
          suggestedContentTypes: aiResult.pageConstruction.suggestedContentTypes || [],
          keyDifferentiators: aiResult.pageConstruction.keyDifferentiators || [],
          seoTips: aiResult.pageConstruction.seoTips || [],
        };
      }
    } catch (error) {
      console.error("Error generating AI insights:", error);
      recommendations = [
        `Visez environ ${averageWordCount} mots pour votre contenu`,
        `Structurez avec ${averageH2Count} sections H2`,
        dominantContentTypes[0] ? `Le format dominant est: ${dominantContentTypes[0].type}` : "Variez les formats de contenu",
      ];
    }

    return {
      dominantContentTypes,
      averageWordCount,
      averageH2Count,
      commonStructures,
      recommendations,
      recurringElements,
      pageConstructionRecommendations,
    };
  }

  async runAudit(keyword: string): Promise<{
    results: (SerperResult & PageAnalysis)[];
    insights: AuditInsights;
  }> {
    console.log(`Starting audit for keyword: "${keyword}"`);

    const serpResults = await this.searchGoogle(keyword, 5);
    console.log(`Found ${serpResults.length} SERP results`);

    const analyzedResults: (SerperResult & PageAnalysis)[] = [];

    for (const result of serpResults) {
      try {
        const html = await this.fetchPageContent(result.link);
        if (html) {
          const analysis = this.analyzePage(html, result.link);
          analyzedResults.push({
            ...result,
            ...analysis,
          });
        } else {
          analyzedResults.push({
            ...result,
            url: result.link,
            domain: new URL(result.link).hostname.replace("www.", ""),
            wordCount: 0,
            h1Count: 0,
            h2Count: 0,
            h3Count: 0,
            imageCount: 0,
            hasLists: false,
            hasTables: false,
            hasVideo: false,
            hasFaq: false,
            h2Titles: [],
            contentType: "unknown",
            mainContent: "",
            structureAnalysis: {
              hasSchema: false,
              hasBreadcrumbs: false,
              hasAuthor: false,
              hasDate: false,
              estimatedReadTime: 0,
            },
          });
        }
      } catch (error) {
        console.error(`Error analyzing ${result.link}:`, error);
      }
    }

    console.log(`Analyzing content with AI for ${analyzedResults.length} pages...`);
    const aiAnalyzedResults = await this.analyzeContentWithAI(analyzedResults, keyword);

    console.log(`Generating insights...`);
    const insights = await this.generateInsights(aiAnalyzedResults, keyword);

    return { results: aiAnalyzedResults, insights };
  }
}

export const serpAuditService = new SerpAuditService();
