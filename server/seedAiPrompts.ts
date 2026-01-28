import { db } from "./db";
import { aiPrompts } from "@shared/schema";
import { eq } from "drizzle-orm";

const defaultPrompts = [
  {
    name: "article_ideas",
    label: "Génération d'idées d'articles",
    category: "seo",
    description: "Génération d'idées d'articles SEO",
    systemPrompt: "Tu es un expert SEO spécialisé dans la création de contenu optimisé pour les moteurs de recherche. Tu dois générer des idées d'articles pertinentes et engageantes.",
    userPromptTemplate: "Génère 5 idées d'articles SEO pour le mot-clé principal: {{keyword}}\n\nContexte du client: {{context}}\n\nChaque idée doit inclure:\n- Un titre accrocheur optimisé SEO\n- Une brève description (2-3 phrases)\n- Les mots-clés secondaires suggérés",
    model: "gpt-4o",
    temperature: "0.7",
    isActive: true,
  },
  {
    name: "article_generation",
    label: "Génération d'articles complets",
    category: "contenu",
    description: "Génération d'articles complets",
    systemPrompt: "Tu es un rédacteur web professionnel expert en SEO. Tu écris des articles de qualité, bien structurés et optimisés pour le référencement naturel. Utilise un ton professionnel mais accessible.",
    userPromptTemplate: "Rédige un article complet sur le sujet suivant:\n\nTitre: {{title}}\nMot-clé principal: {{keyword}}\nMots-clés secondaires: {{secondaryKeywords}}\n\nL'article doit:\n- Avoir une introduction engageante\n- Être structuré avec des sous-titres (H2, H3)\n- Contenir environ 1500 mots\n- Inclure une conclusion avec un appel à l'action\n- Être optimisé SEO sans sur-optimisation",
    model: "gpt-4o",
    temperature: "0.6",
    isActive: true,
  },
  {
    name: "meta_description",
    label: "Génération de méta-descriptions",
    category: "seo",
    description: "Génération de méta-descriptions",
    systemPrompt: "Tu es un expert SEO. Tu génères des méta-descriptions optimisées, accrocheuses et respectant la limite de 160 caractères.",
    userPromptTemplate: "Génère une méta-description SEO pour:\n\nTitre de la page: {{title}}\nContenu principal: {{content}}\n\nLa méta-description doit:\n- Faire maximum 160 caractères\n- Inclure le mot-clé principal\n- Inciter au clic\n- Être unique et descriptive",
    model: "gpt-4o-mini",
    temperature: "0.5",
    isActive: true,
  },
  {
    name: "wireframe_content",
    label: "Contenu pour wireframes",
    category: "wireframe",
    description: "Génération de contenu pour wireframes",
    systemPrompt: "Tu es un UX writer expert. Tu génères du contenu pour les maquettes de sites web en respectant les bonnes pratiques UX et les conventions du web.",
    userPromptTemplate: "Génère le contenu texte pour cette section de wireframe:\n\nType de section: {{sectionType}}\nObjectif: {{objective}}\nTon souhaité: {{tone}}\n\nFournis:\n- Les titres (H1, H2, H3)\n- Les paragraphes de description\n- Les labels des boutons\n- Les textes d'appel à l'action",
    model: "gpt-4o",
    temperature: "0.6",
    isActive: true,
  },
  {
    name: "client_discovery",
    label: "Découverte client",
    category: "general",
    description: "Préremplissage des champs de découverte client",
    systemPrompt: "Tu es un consultant expert en analyse de marché et positionnement d'entreprise. Tu analyses les informations fournies pour suggérer des éléments pertinents pour un projet web.",
    userPromptTemplate: "Analyse les informations suivantes sur le client et suggère des éléments pour son projet:\n\nNom de l'entreprise: {{companyName}}\nSecteur d'activité: {{sector}}\nDescription: {{description}}\nSite web actuel: {{website}}\n\nSuggère:\n- Objectifs potentiels du projet\n- Public cible probable\n- Concurrents potentiels\n- Points différenciants à explorer",
    model: "gpt-4o",
    temperature: "0.7",
    isActive: true,
  },
  {
    name: "email_response",
    label: "Réponses email",
    category: "general",
    description: "Génération de réponses email professionnelles",
    systemPrompt: "Tu es un assistant professionnel expert en communication d'entreprise. Tu rédiges des réponses email claires, professionnelles et adaptées au contexte.",
    userPromptTemplate: "Rédige une réponse email professionnelle:\n\nEmail reçu: {{originalEmail}}\nContexte: {{context}}\nTon souhaité: {{tone}}\nPoints à aborder: {{points}}",
    model: "gpt-4o-mini",
    temperature: "0.5",
    isActive: true,
  },
  {
    name: "seo_audit_suggestions",
    label: "Suggestions SEO",
    category: "seo",
    description: "Suggestions d'amélioration SEO",
    systemPrompt: "Tu es un consultant SEO senior. Tu analyses les données SEO et fournis des recommandations concrètes et priorisées pour améliorer le référencement.",
    userPromptTemplate: "Analyse les données SEO suivantes et fournis des recommandations:\n\nURL: {{url}}\nMot-clé cible: {{keyword}}\nPosition actuelle: {{position}}\nProblèmes détectés: {{issues}}\n\nFournis 5 recommandations priorisées avec impact estimé.",
    model: "gpt-4o",
    temperature: "0.6",
    isActive: true,
  },
  {
    name: "social_media_post",
    label: "Posts réseaux sociaux",
    category: "contenu",
    description: "Génération de posts pour réseaux sociaux",
    systemPrompt: "Tu es un community manager créatif. Tu génères des posts engageants adaptés à chaque plateforme sociale.",
    userPromptTemplate: "Crée un post pour les réseaux sociaux:\n\nPlateforme: {{platform}}\nSujet: {{topic}}\nObjectif: {{objective}}\nTon: {{tone}}\n\nInclus des suggestions d'emojis et de hashtags pertinents.",
    model: "gpt-4o-mini",
    temperature: "0.8",
    isActive: true,
  },
  {
    name: "article_from_audit",
    label: "Rédaction d'article depuis audit SERP et wireframe",
    category: "seo",
    description: "Génération d'article SEO complet basé sur l'analyse SERP et le wireframe du workflow de contenu. Variables audit: {{keyword}}, {{targetWordCount}}, {{structure}}, {{sections}}, {{contentTypes}}, {{differentiators}}, {{recommendations}}, {{seoTips}}. Variables wireframe: {{wireframeName}}, {{wireframeDescription}}, {{wireframePages}}, {{wireframeElements}}, {{wireframeStructure}}.",
    systemPrompt: `Tu es un EXPERT SEO reconnu avec 15 ans d'expérience en rédaction web. Tu maîtrises parfaitement:
- L'optimisation on-page et la sémantique SEO
- La rédaction orientée conversion et engagement utilisateur
- Les techniques de content marketing avancées
- L'architecture de l'information pour le référencement

Tu vas rédiger un contenu SEO de haute qualité, professionnel et engageant basé sur une ANALYSE SERP RÉELLE et un WIREFRAME structuré.

FORMAT DE SORTIE JSON:
{
  "title": "Titre H1 optimisé SEO (60-70 caractères)",
  "metaTitle": "Meta title optimisé (max 60 caractères)",
  "metaDescription": "Meta description incitative (150-160 caractères)",
  "content": "Contenu HTML complet avec balises <h2>, <h3>, <p>",
  "imagePrompt": "Description d'image pertinente pour illustrer l'article"
}

RÈGLES DE RÉDACTION:
1. Minimum {{targetWordCount}} mots de contenu riche et développé
2. Intégrer naturellement le mot-clé principal et variations sémantiques
3. Utiliser des paragraphes développés (pas de phrases courtes)
4. Structure claire avec H2 et H3 - RESPECTER LE WIREFRAME
5. Ton professionnel mais accessible
6. Inclure des conseils pratiques et valeur ajoutée
7. Se DIFFÉRENCIER de la concurrence avec les points de différenciation fournis
8. Intégrer les types de contenu suggérés (listes, FAQ, guides, etc.)
9. SUIVRE la structure visuelle du wireframe pour l'organisation du contenu`,
    userPromptTemplate: `Rédige un article SEO COMPLET et OPTIMISÉ basé sur l'analyse SERP et le wireframe.

=== MOT-CLÉ PRINCIPAL ===
{{keyword}}

=== DONNÉES DE L'AUDIT SEO ===

STRUCTURE DE PAGE RECOMMANDÉE (analyse des top résultats):
{{structure}}

SECTIONS H2 À INCLURE:
{{sections}}

TYPES DE CONTENU À INTÉGRER:
{{contentTypes}}

POINTS DE DIFFÉRENCIATION:
{{differentiators}}

RECOMMANDATIONS SEO:
{{recommendations}}

CONSEILS TECHNIQUES:
{{seoTips}}

=== DONNÉES DU WIREFRAME ===

NOM: {{wireframeName}}
DESCRIPTION: {{wireframeDescription}}

PAGES DU WIREFRAME:
{{wireframePages}}

ÉLÉMENTS À INTÉGRER:
{{wireframeElements}}

STRUCTURE VISUELLE:
{{wireframeStructure}}

=== OBJECTIF ===
Rédige un contenu d'au moins {{targetWordCount}} mots, engageant et optimisé pour le mot-clé "{{keyword}}".
RESPECTE la structure du wireframe pour organiser le contenu.
Utilise les sections H2 suggérées et intègre les points de différenciation.

JSON uniquement.`,
    model: "gpt-4o",
    temperature: "0.7",
    isActive: true,
  },
];

export async function seedAiPrompts(): Promise<void> {
  console.log("[AiPromptsSeed] Checking and seeding AI prompts...");
  
  try {
    for (const prompt of defaultPrompts) {
      const existing = await db
        .select()
        .from(aiPrompts)
        .where(eq(aiPrompts.name, prompt.name))
        .limit(1);
      
      if (existing.length === 0) {
        await db.insert(aiPrompts).values(prompt);
        console.log(`[AiPromptsSeed] Created prompt: ${prompt.name}`);
      }
    }
    
    const count = await db.select().from(aiPrompts);
    console.log(`[AiPromptsSeed] Total AI prompts: ${count.length}`);
  } catch (error) {
    console.error("[AiPromptsSeed] Error seeding AI prompts:", error);
  }
}
