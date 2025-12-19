import OpenAI from "openai";
import { storage } from "../storage";
import type {
  SeoKeyword,
  InsertSeoKeyword,
  KeywordMetrics,
  KeywordIntent,
  KeywordCluster,
  ScoreConfig,
  InsertKeywordScore,
} from "@shared/schema";

const openai = process.env.OPENAI_API_KEY 
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// ========== NORMALIZATION & DEDUPLICATION ==========

export function normalizeKeyword(phrase: string): string {
  return phrase
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export async function deduplicateKeywords(
  projectId: number,
  keywords: InsertSeoKeyword[]
): Promise<{ unique: InsertSeoKeyword[]; duplicates: InsertSeoKeyword[] }> {
  const existingKeywords = await storage.getSeoKeywords(projectId);
  const existingNormalized = new Set(existingKeywords.map((k) => k.normalized));

  const seenNormalized = new Set<string>();
  const unique: InsertSeoKeyword[] = [];
  const duplicates: InsertSeoKeyword[] = [];

  for (const kw of keywords) {
    const normalized = normalizeKeyword(kw.phrase);
    if (existingNormalized.has(normalized) || seenNormalized.has(normalized)) {
      duplicates.push(kw);
    } else {
      seenNormalized.add(normalized);
      unique.push({ ...kw, normalized });
    }
  }

  return { unique, duplicates };
}

// ========== INTENT CLASSIFICATION ==========

const INTENT_PATTERNS = {
  transactional: [
    /\b(acheter|achat|commander|prix|tarif|devis|pas cher|promo|reduction|soldes|livraison)\b/i,
    /\b(buy|purchase|order|price|cheap|discount|deal|coupon|free shipping)\b/i,
  ],
  commercial: [
    /\b(meilleur|comparatif|avis|test|vs|versus|alternative|top \d+|classement)\b/i,
    /\b(best|review|compare|comparison|alternative|top \d+|versus|vs)\b/i,
  ],
  navigational: [
    /\b(site|officiel|login|connexion|mon compte|espace client)\b/i,
    /\b(login|sign in|website|official|account|portal)\b/i,
  ],
  informational: [
    /\b(comment|pourquoi|quoi|qu'est-ce|definition|guide|tutoriel|conseil)\b/i,
    /\b(how|what|why|when|where|who|guide|tutorial|tips|definition)\b/i,
  ],
};

export function classifyIntentRuleBased(
  phrase: string
): { intent: string; confidence: number } | null {
  for (const [intent, patterns] of Object.entries(INTENT_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(phrase)) {
        return { intent, confidence: 0.7 };
      }
    }
  }
  return null;
}

export async function classifyIntentWithLLM(
  keywords: SeoKeyword[]
): Promise<Map<number, { intent: string; confidence: number; rationale: string }>> {
  const results = new Map<number, { intent: string; confidence: number; rationale: string }>();

  if (keywords.length === 0) return results;

  const keywordTexts = keywords.map((k) => `${k.id}: "${k.phrase}"`).join("\n");

  try {
    if (!openai) {
      console.warn("OpenAI API key not configured - skipping LLM classification");
      return results;
    }
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are an SEO expert classifying keyword search intent.
Categories:
- informational: User wants to learn (how to, what is, guide, tips)
- navigational: User wants a specific page/site
- commercial: User is researching before purchase (best, review, vs, compare)
- transactional: User wants to buy/convert (buy, price, order, cheap)

Return JSON array: [{"id": <number>, "intent": "<category>", "confidence": <0-1>, "rationale": "<brief reason>"}]`,
        },
        {
          role: "user",
          content: `Classify these keywords:\n${keywordTexts}`,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    });

    const content = response.choices[0]?.message?.content;
    if (content) {
      const parsed = JSON.parse(content);
      const items = parsed.results || parsed.keywords || parsed;
      if (Array.isArray(items)) {
        for (const item of items) {
          results.set(item.id, {
            intent: item.intent,
            confidence: item.confidence || 0.8,
            rationale: item.rationale || "",
          });
        }
      }
    }
  } catch (error) {
    console.error("LLM intent classification failed:", error);
  }

  return results;
}

export async function classifyKeywordIntents(
  projectId: number
): Promise<{ classified: number; failed: number }> {
  const keywords = await storage.getSeoKeywords(projectId);
  let classified = 0;
  let failed = 0;

  const needsLLM: SeoKeyword[] = [];

  for (const keyword of keywords) {
    const ruleResult = classifyIntentRuleBased(keyword.phrase);
    if (ruleResult) {
      await storage.upsertKeywordIntent({
        keywordId: keyword.id,
        intent: ruleResult.intent,
        confidence: String(ruleResult.confidence),
        rationaleJson: { method: "rule-based" },
      });
      classified++;
    } else {
      needsLLM.push(keyword);
    }
  }

  if (needsLLM.length > 0) {
    const batchSize = 20;
    for (let i = 0; i < needsLLM.length; i += batchSize) {
      const batch = needsLLM.slice(i, i + batchSize);
      const llmResults = await classifyIntentWithLLM(batch);

      for (const keyword of batch) {
        const result = llmResults.get(keyword.id);
        if (result) {
          await storage.upsertKeywordIntent({
            keywordId: keyword.id,
            intent: result.intent,
            confidence: String(result.confidence),
            rationaleJson: { method: "llm", rationale: result.rationale },
          });
          classified++;
        } else {
          await storage.upsertKeywordIntent({
            keywordId: keyword.id,
            intent: "informational",
            confidence: "0.5",
            rationaleJson: { method: "fallback" },
          });
          failed++;
        }
      }
    }
  }

  return { classified, failed };
}

// ========== CLUSTERING ==========

export async function clusterKeywordsWithLLM(
  projectId: number,
  maxClusters: number = 10
): Promise<KeywordCluster[]> {
  const keywords = await storage.getSeoKeywords(projectId);
  
  if (keywords.length === 0) return [];

  const keywordTexts = keywords.map((k) => `${k.id}: "${k.phrase}"`).join("\n");

  try {
    if (!openai) {
      console.warn("OpenAI API key not configured - skipping clustering");
      return [];
    }
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are an SEO expert creating topic clusters from keywords.
Group semantically related keywords into clusters that could target a single page.
Each cluster should have:
- name: Short descriptive name for the topic
- description: What this cluster is about
- pageType: One of: pillar, cluster, landing, blog, product, category, guide, faq
- primaryIntent: informational, navigational, commercial, or transactional
- keywordIds: Array of keyword IDs belonging to this cluster (a keyword can only be in ONE cluster)

Return JSON: {"clusters": [{"name": "...", "description": "...", "pageType": "...", "primaryIntent": "...", "keywordIds": [...]}]}

Create ${Math.min(maxClusters, Math.ceil(keywords.length / 3))} clusters max.`,
        },
        {
          role: "user",
          content: `Group these ${keywords.length} keywords into topic clusters:\n${keywordTexts}`,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return [];

    const parsed = JSON.parse(content);
    const clusterData = parsed.clusters || [];

    const createdClusters: KeywordCluster[] = [];

    for (let i = 0; i < clusterData.length; i++) {
      const c = clusterData[i];
      const cluster = await storage.createKeywordCluster({
        projectId,
        name: c.name,
        description: c.description,
        pageType: c.pageType,
        primaryIntent: c.primaryIntent,
        position: i,
        rationaleJson: { method: "llm", keywordCount: c.keywordIds?.length || 0 },
      });

      if (Array.isArray(c.keywordIds)) {
        for (let j = 0; j < c.keywordIds.length; j++) {
          const keywordId = c.keywordIds[j];
          const keyword = keywords.find((k) => k.id === keywordId);
          if (keyword) {
            await storage.addKeywordToCluster({
              clusterId: cluster.id,
              keywordId,
              role: j === 0 ? "primary" : "secondary",
              position: j,
            });
          }
        }
      }

      createdClusters.push(cluster);
    }

    return createdClusters;
  } catch (error) {
    console.error("LLM clustering failed:", error);
    return [];
  }
}

// ========== SCORING ==========

export function calculateKeywordScore(
  keyword: SeoKeyword,
  metrics: KeywordMetrics | undefined,
  intent: KeywordIntent | undefined,
  config: ScoreConfig
): InsertKeywordScore {
  const weightValue = Number(config.weightValue) || 0.35;
  const weightOpportunity = Number(config.weightOpportunity) || 0.30;
  const weightDemand = Number(config.weightDemand) || 0.20;
  const weightFit = Number(config.weightFit) || 0.15;

  const volume = metrics?.volume || keyword.manualVolume || 0;
  const difficulty = metrics?.difficulty || keyword.manualDifficulty || 50;

  const demandScore = Math.min(100, Math.log10(volume + 1) * 25);
  const opportunityScore = 100 - difficulty;

  let valueScore = 50;
  if (intent) {
    const intentMultipliers: Record<string, number> = {
      transactional: 100,
      commercial: 80,
      navigational: 40,
      informational: 30,
    };
    valueScore = intentMultipliers[intent.intent] || 50;
  }

  const fitScore = 70;

  const totalScore =
    valueScore * weightValue +
    opportunityScore * weightOpportunity +
    demandScore * weightDemand +
    fitScore * weightFit;

  const tags: string[] = [];
  if (opportunityScore >= 70 && demandScore >= 50) {
    tags.push("quick-win");
  }
  if (opportunityScore >= 80) {
    tags.push("low-competition");
  }
  if (valueScore >= 80) {
    tags.push("high-value");
  }

  return {
    keywordId: keyword.id,
    configId: config.id,
    valueScore: Math.round(valueScore),
    opportunityScore: Math.round(opportunityScore),
    demandScore: Math.round(demandScore),
    fitScore: Math.round(fitScore),
    totalScore: String(totalScore.toFixed(2)),
    tagsJson: tags,
    rationaleJson: {
      volume,
      difficulty,
      intent: intent?.intent,
      weights: { value: weightValue, opportunity: weightOpportunity, demand: weightDemand, fit: weightFit },
    },
  };
}

export async function scoreAllKeywords(
  projectId: number,
  configId?: number
): Promise<{ scored: number }> {
  let config: ScoreConfig | undefined;
  
  if (configId) {
    const configs = await storage.getScoreConfigs(projectId);
    config = configs.find((c) => c.id === configId);
  }
  
  if (!config) {
    config = await storage.getDefaultScoreConfig(projectId);
  }
  
  if (!config) {
    config = await storage.createScoreConfig({
      projectId,
      name: "Default",
      isDefault: true,
    });
  }

  const keywords = await storage.getSeoKeywords(projectId);
  let scored = 0;

  for (const keyword of keywords) {
    const metrics = await storage.getKeywordMetrics(keyword.id);
    const intent = await storage.getKeywordIntent(keyword.id);
    
    const scoreData = calculateKeywordScore(keyword, metrics, intent, config);
    await storage.upsertKeywordScore(scoreData);
    scored++;
  }

  return { scored };
}

// ========== CANNIBALIZATION DETECTION ==========

export interface CannibalizationIssue {
  url: string;
  keywords: SeoKeyword[];
  severity: "low" | "medium" | "high";
  recommendation: string;
}

export async function detectCannibalization(
  projectId: number
): Promise<CannibalizationIssue[]> {
  const clusters = await storage.getKeywordClusters(projectId);
  const issues: CannibalizationIssue[] = [];

  const urlToKeywords = new Map<string, SeoKeyword[]>();

  for (const cluster of clusters) {
    if (!cluster.canonicalUrl) continue;

    const clusterKeywords = await storage.getClusterKeywords(cluster.id);
    
    for (const ck of clusterKeywords) {
      const keyword = await storage.getSeoKeyword(ck.keywordId);
      if (!keyword) continue;

      const existing = urlToKeywords.get(cluster.canonicalUrl) || [];
      existing.push(keyword);
      urlToKeywords.set(cluster.canonicalUrl, existing);
    }
  }

  Array.from(urlToKeywords.entries()).forEach(([url, keywords]) => {
    if (keywords.length > 5) {
      issues.push({
        url,
        keywords,
        severity: keywords.length > 10 ? "high" : "medium",
        recommendation: `Consider splitting "${url}" into multiple pages to better target ${keywords.length} keywords.`,
      });
    }
  });

  const intentsPerCluster = new Map<number, Set<string>>();
  for (const cluster of clusters) {
    const clusterKeywords = await storage.getClusterKeywords(cluster.id);
    const intents = new Set<string>();
    
    for (const ck of clusterKeywords) {
      const intent = await storage.getKeywordIntent(ck.keywordId);
      if (intent) intents.add(intent.intent);
    }
    
    intentsPerCluster.set(cluster.id, intents);
  }

  const clusterIntentEntries = Array.from(intentsPerCluster.entries());
  for (let i = 0; i < clusterIntentEntries.length; i++) {
    const [clusterId, intents] = clusterIntentEntries[i];
    if (intents.size > 2) {
      const cluster = await storage.getKeywordCluster(clusterId);
      if (cluster) {
        issues.push({
          url: cluster.canonicalUrl || `Cluster: ${cluster.name}`,
          keywords: [],
          severity: "low",
          recommendation: `Cluster "${cluster.name}" targets mixed intents (${Array.from(intents).join(", ")}). Consider separating by intent.`,
        });
      }
    }
  }

  return issues;
}

// ========== CONTENT BRIEF GENERATION ==========

export async function generateContentBrief(
  clusterId: number
): Promise<{ h1: string; metaTitle: string; metaDescription: string; outline: any[]; faqs: any[] }> {
  const cluster = await storage.getKeywordCluster(clusterId);
  if (!cluster) {
    throw new Error("Cluster not found");
  }

  const clusterKeywords = await storage.getClusterKeywords(clusterId);
  const keywords: SeoKeyword[] = [];
  
  for (const ck of clusterKeywords) {
    const keyword = await storage.getSeoKeyword(ck.keywordId);
    if (keyword) keywords.push(keyword);
  }

  const primaryKeyword = keywords[0]?.phrase || cluster.name;
  const secondaryKeywords = keywords.slice(1, 5).map((k) => k.phrase);

  try {
    if (!openai) {
      throw new Error("OpenAI API key not configured");
    }
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are an SEO content strategist creating a content brief in French.
Generate a comprehensive content brief including:
- h1: The main heading (incorporating primary keyword naturally)
- metaTitle: SEO title under 60 chars
- metaDescription: Meta description under 155 chars
- outline: Array of {h2: "...", h3s: ["...", "..."]} for content structure
- faqs: Array of {question: "...", answer: "..."} (3-5 FAQs)

Return JSON with these exact fields.`,
        },
        {
          role: "user",
          content: `Create a content brief for a ${cluster.pageType || "blog"} page.
Topic: ${cluster.name}
Primary keyword: ${primaryKeyword}
Secondary keywords: ${secondaryKeywords.join(", ")}
Intent: ${cluster.primaryIntent || "informational"}`,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.6,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response from LLM");
    }

    const parsed = JSON.parse(content);
    
    return {
      h1: parsed.h1 || primaryKeyword,
      metaTitle: parsed.metaTitle || `${primaryKeyword} | Guide`,
      metaDescription: parsed.metaDescription || `Découvrez ${primaryKeyword}. Guide complet et conseils.`,
      outline: parsed.outline || [],
      faqs: parsed.faqs || [],
    };
  } catch (error) {
    console.error("Content brief generation failed:", error);
    return {
      h1: primaryKeyword,
      metaTitle: `${primaryKeyword.slice(0, 50)} | Guide`,
      metaDescription: `Découvrez tout sur ${primaryKeyword}. Guide complet avec conseils et astuces.`,
      outline: [{ h2: "Introduction", h3s: [] }, { h2: primaryKeyword, h3s: secondaryKeywords.slice(0, 2) }],
      faqs: [],
    };
  }
}

export default {
  normalizeKeyword,
  deduplicateKeywords,
  classifyIntentRuleBased,
  classifyIntentWithLLM,
  classifyKeywordIntents,
  clusterKeywordsWithLLM,
  calculateKeywordScore,
  scoreAllKeywords,
  detectCannibalization,
  generateContentBrief,
};
