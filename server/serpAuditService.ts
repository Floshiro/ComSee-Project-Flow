import * as cheerio from "cheerio";
import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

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

    $("script, style, nav, footer, header, aside, .sidebar, .menu, .navigation").remove();

    const bodyText = $("body").text().replace(/\s+/g, " ").trim();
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

    const hasSchema = $("script[type='application/ld+json']").length > 0;
    const hasBreadcrumbs = $(".breadcrumb, .breadcrumbs, [itemtype*='BreadcrumbList']").length > 0;
    const hasAuthor = $(".author, [rel='author'], [itemtype*='Person']").length > 0;
    const hasDate = $("time, .date, .published, [datetime]").length > 0;

    const estimatedReadTime = Math.ceil(wordCount / 200);

    const contentType = this.detectContentType($, url, h2Titles);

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
      structureAnalysis: {
        hasSchema,
        hasBreadcrumbs,
        hasAuthor,
        hasDate,
        estimatedReadTime,
      },
    };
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
      contentTypeCounts[result.contentType] = (contentTypeCounts[result.contentType] || 0) + 1;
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
    
    try {
      const aiResponse = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un expert SEO. Analyse les données des 5 premiers résultats Google pour un mot-clé et génère des recommandations concrètes.`
          },
          {
            role: "user",
            content: `Mot-clé analysé: "${keyword}"

Données des 5 premiers résultats:
${results.map((r, i) => `
${i + 1}. ${r.title}
   - Type: ${r.contentType}
   - Mots: ${r.wordCount}
   - H2: ${r.h2Count} (${r.h2Titles.slice(0, 3).join(", ")})
   - Images: ${r.imageCount}
   - Listes: ${r.hasLists ? "Oui" : "Non"}
   - FAQ: ${r.hasFaq ? "Oui" : "Non"}
`).join("")}

Génère 5 recommandations SEO concrètes en JSON: { "recommendations": ["...", "...", ...] }`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
      });

      const aiResult = JSON.parse(aiResponse.choices[0].message.content || "{}");
      recommendations = aiResult.recommendations || [];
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

    const insights = await this.generateInsights(analyzedResults, keyword);

    return { results: analyzedResults, insights };
  }
}

export const serpAuditService = new SerpAuditService();
