import {
  pgTable,
  text,
  varchar,
  timestamp,
  jsonb,
  index,
  serial,
  integer,
  boolean,
  numeric,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table - required for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table - with login credentials
export const users = pgTable("users", {
  id: varchar("id").primaryKey().notNull(),
  username: varchar("username").unique().notNull(),
  email: varchar("email").unique(),
  passwordHash: varchar("password_hash").notNull(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role").notNull().default("collaborator"), // admin, collaborator, client
  googleAccessToken: text("google_access_token"),
  googleRefreshToken: text("google_refresh_token"),
  googleTokenExpiry: timestamp("google_token_expiry"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Spaces table - top level of hierarchy
export const spaces = pgTable("spaces", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  color: varchar("color").notNull().default("#6366F1"),
  ownerId: varchar("owner_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  color: varchar("color").notNull().default("#6366F1"),
  status: varchar("status").notNull().default("active"), // active, archived, completed
  ownerId: varchar("owner_id").notNull(),
  spaceId: integer("space_id").notNull(), // Appartient à un espace
  clientId: integer("client_id"), // Nouveau: assignation des projets aux clients
  projectManagerId: varchar("project_manager_id"), // Chef de projet assigné
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Lists table - between projects and tasks
export const lists = pgTable("lists", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  color: varchar("color").notNull().default("#6366F1"),
  projectId: integer("project_id").notNull(),
  position: integer("position").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  title: varchar("title").notNull(),
  description: text("description"),
  status: varchar("status").notNull().default("todo"), // todo, in_progress, review, done
  priority: varchar("priority").notNull().default("medium"), // low, medium, high, urgent
  assigneeId: varchar("assignee_id"),
  projectId: integer("project_id").notNull(),
  listId: integer("list_id"), // Appartient à une liste (optionnel)
  parentTaskId: integer("parent_task_id"), // Pour les sous-tâches
  position: integer("position").notNull().default(0), // Pour l'ordre des tâches
  clientId: integer("client_id"), // Nouveau: assignation des tâches aux clients
  startDate: timestamp("start_date"), // Date de début de la tâche
  duration: integer("duration"), // Durée en heures
  dueDate: timestamp("due_date"), // Date d'échéance (calculée automatiquement)
  deadline: timestamp("deadline"), // Deadline finale
  completed: boolean("completed").default(false),
  calendarEventId: varchar("calendar_event_id"), // ID de l'événement dans l'agenda externe
  sourceEmail: varchar("source_email"), // Email de l'expéditeur (pour tâches créées depuis email)
  sourceName: varchar("source_name"), // Nom de l'expéditeur
  sourceMessageId: varchar("source_message_id"), // Message-ID de l'email original
  sourceConfigId: integer("source_config_id"), // ID de la config IMAP d'origine
  planningPeriod: varchar("planning_period"), // Période de planification format "YYYY-MM" (ex: "2026-01")
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  content: text("content").notNull(),
  entityType: varchar("entity_type").notNull(), // "project", "task", "subtask"
  entityId: integer("entity_id").notNull(),
  userId: varchar("user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at"),
});

export const files = pgTable("files", {
  id: serial("id").primaryKey(),
  filename: varchar("filename").notNull(),
  originalName: varchar("original_name").notNull(),
  size: integer("size").notNull(),
  mimeType: varchar("mime_type").notNull(),
  taskId: integer("task_id").notNull(),
  uploadedBy: varchar("uploaded_by").notNull(),
  url: varchar("url"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Table for comment attachments (images and other files attached to comments)
export const commentAttachments = pgTable("comment_attachments", {
  id: serial("id").primaryKey(),
  filename: varchar("filename").notNull(),
  originalName: varchar("original_name").notNull(),
  size: integer("size").notNull(),
  mimeType: varchar("mime_type").notNull(),
  commentId: integer("comment_id").notNull(),
  uploadedBy: varchar("uploaded_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Documents locaux attachés aux tâches (alternative à Google Docs)
export const taskDocuments = pgTable("task_documents", {
  id: serial("id").primaryKey(),
  title: varchar("title").notNull(),
  content: text("content"), // Contenu HTML de l'éditeur riche
  taskId: integer("task_id").notNull(),
  createdBy: varchar("created_by").notNull(),
  updatedBy: varchar("updated_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTaskDocumentSchema = createInsertSchema(taskDocuments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTaskDocument = z.infer<typeof insertTaskDocumentSchema>;
export type TaskDocument = typeof taskDocuments.$inferSelect;

export const labels = pgTable("labels", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  color: varchar("color").notNull().default("#6366F1"),
  projectId: integer("project_id").notNull(),
});

export const taskLabels = pgTable("task_labels", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").notNull(),
  labelId: integer("label_id").notNull(),
});

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  action: varchar("action").notNull(), // created, updated, completed, commented, etc.
  description: text("description").notNull(),
  userId: varchar("user_id").notNull(),
  taskId: integer("task_id"),
  projectId: integer("project_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  email: varchar("email").unique(),
  phone: varchar("phone"),
  company: varchar("company"),
  address: text("address"),
  status: varchar("status").notNull().default("active"), // active, inactive
  notes: text("notes"),
  seoContext: text("seo_context"), // Context for SEO content generation
  reportContent: text("report_content"), // Compte rendu
  additionalInfo: text("additional_info"), // Infos complémentaires
  ownerId: varchar("owner_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  category: varchar("category"),
  price: numeric("price", { precision: 10, scale: 2 }), // Prix avec 2 décimales
  productionTime: integer("production_time"), // Temps de production (valeur numérique)
  productionTimeUnit: varchar("production_time_unit"), // Unité: 'minutes', 'hours', 'days'
  isRecurring: boolean("is_recurring").default(false), // Produit récurrent (mensuel) ou ponctuel
  options: jsonb("options"), // Options flexibles (ex: [{name: "Option 1", price: 10.00, productionTime: 24, productionTimeUnit: 'hours'}, ...])
  status: varchar("status").notNull().default("active"), // active, inactive, discontinued
  ownerId: varchar("owner_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const clientProducts = pgTable("client_products", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(),
  productId: integer("product_id").notNull(),
  assignedAt: timestamp("assigned_at").defaultNow(),
  notes: text("notes"),
});

// Table pour la gestion du cycle de vie client : Découverte → Devis → Onboarding → Cahier des charges
export const clientLifecycle = pgTable("client_lifecycle", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(),
  stage: varchar("stage").notNull().default("discovery"), // discovery, quote, onboarding, specification
  title: varchar("title").notNull(),
  description: text("description"),
  status: varchar("status").notNull().default("draft"), // draft, in_progress, completed, cancelled
  
  // Champs communs
  businessContext: text("business_context"),
  objectives: text("objectives"),
  budget: varchar("budget"),
  timeline: varchar("timeline"),
  contactPerson: varchar("contact_person"),
  priority: varchar("priority").notNull().default("medium"), // low, medium, high, urgent
  
  // Découverte client - 1) Contexte & Objectifs
  companyPresentation: text("company_presentation"), // activité, taille, historique, valeurs
  businessObjectives: text("business_objectives"), // CA, notoriété, génération de leads
  currentProblem: text("current_problem"), // ce qui bloque ou limite
  longTermVision: text("long_term_vision"), // où ils veulent être dans 1/3/5 ans
  budgetRange: varchar("budget_range"), // budget global envisagé
  timelineExpected: text("timeline_expected"), // délais / timing souhaité
  
  // 2) Cible & Personas
  mainTargets: text("main_targets"), // B2B / B2C, profils types, âges, localisations
  prioritySegments: text("priority_segments"), // clients rentables, prospects stratégiques
  clientPainPoints: text("client_pain_points"), // ce qui empêche les clients d'avancer
  buyingMotivations: text("buying_motivations"), // prix, qualité, rapidité, SAV, image
  customerJourney: text("customer_journey"), // comment ils achètent / interagissent
  
  // 3) Offre & Produits/Services
  mainProductsServices: text("main_products_services"), // produits / services principaux
  uniqueDifferentiators: text("unique_differentiators"), // USP - ce qui les rend uniques
  identifiedCompetitors: text("identified_competitors"), // concurrents directs, indirects
  competitiveBenchmark: text("competitive_benchmark"), // qui fait mieux/pire et pourquoi
  
  // 4) Communication & Branding
  existingBrandingAssets: text("existing_branding_assets"), // charte graphique / logo / couleurs
  communicationTone: text("communication_tone"), // sérieux, fun, premium, institutionnel
  visualUniverse: text("visual_universe"), // références visuelles, sites aimés
  existingContent: text("existing_content"), // textes, photos, vidéos, plaquettes
  socialProof: text("social_proof"), // avis clients / preuves sociales
  
  // 5) Site Web / Outils digitaux
  currentWebState: text("current_web_state"), // site existant ? CMS ? hébergeur ?
  expectedFeatures: text("expected_features"), // e-commerce, devis, paiement en ligne, réservation
  desiredStructure: text("desired_structure"), // rubriques, navigation
  currentSeo: text("current_seo"), // mots-clés, positions, trafic
  trackingAnalytics: text("tracking_analytics"), // Google Analytics, Tag Manager, Pixel Meta
  thirdPartyTools: text("third_party_tools"), // CRM, Hubspot, ERP, newsletter, API
  
  // 6) Marketing & Acquisition
  usedChannels: text("used_channels"), // Google Ads, SEO, réseaux sociaux, emailing
  campaignHistory: text("campaign_history"), // résultats passés, budgets
  acquisitionObjectives: text("acquisition_objectives"), // trafic, leads, ventes, notoriété
  advertisingTargets: text("advertising_targets"), // zones géographiques, centres d'intérêt
  retargetingStrategy: text("retargeting_strategy"), // déjà mis en place ou non
  
  // 7) Organisation & Process
  mainContactPerson: varchar("main_contact_person"), // qui valide quoi
  involvedTeam: text("involved_team"), // comité, service marketing, IT
  validationWorkflow: text("validation_workflow"), // maquettes, contenus, planning
  clientAvailability: text("client_availability"), // pour échanges réguliers
  expectedInvolvement: text("expected_involvement"), // fourniture de contenus
  
  // 8) Contraintes & Risques
  legalConstraints: text("legal_constraints"), // RGPD, mentions obligatoires, normes
  technicalConstraints: text("technical_constraints"), // logiciels internes, compatibilités
  identifiedRisks: text("identified_risks"), // dépendance fournisseurs, retards, manque de contenu
  planB: text("plan_b"), // si une fonctionnalité est trop complexe ou trop chère
  
  // 9) Livrables & Suivi
  expectedDeliverables: text("expected_deliverables"), // site, branding, stratégie SEO/SEA, formation
  successIndicators: text("success_indicators"), // KPI - nombre de leads, CA, trafic, taux de conversion
  postProjectMaintenance: text("post_project_maintenance"), // qui fait quoi
  futureEvolution: text("future_evolution"), // nouvelles fonctionnalités, multi-langues, nouveaux marchés
  
  // 10) Validation finale
  finalSummary: text("final_summary"), // résumé écrit du cahier des charges
  checkedValidations: text("checked_validations"), // cases à cocher / validation client
  signedAgreement: boolean("signed_agreement").default(false), // signature / accord sur le périmètre
  
  // Liste produits/services avec prix
  selectedProducts: text("selected_products"), // JSON des produits sélectionnés avec prix
  
  // Anciens champs (gardés pour compatibilité)
  companySize: varchar("company_size"),
  currentSolution: text("current_solution"),
  painPoints: text("pain_points"),
  successCriteria: text("success_criteria"),
  stakeholders: text("stakeholders"),
  
  // Devis
  proposedSolution: text("proposed_solution"),
  deliverables: text("deliverables"),
  pricing: text("pricing"),
  termsConditions: text("terms_conditions"),
  validUntil: timestamp("valid_until"),
  quoteNumber: varchar("quote_number"),
  
  // Onboarding
  kickoffDate: timestamp("kickoff_date"),
  teamAssignment: text("team_assignment"),
  communicationPlan: text("communication_plan"),
  milestones: text("milestones"),
  riskAssessment: text("risk_assessment"),
  
  // Cahier des charges
  functionalRequirements: text("functional_requirements"),
  technicalRequirements: text("technical_requirements"),
  uiUxRequirements: text("ui_ux_requirements"),
  integrationRequirements: text("integration_requirements"),
  performanceRequirements: text("performance_requirements"),
  securityRequirements: text("security_requirements"),
  acceptanceCriteria: text("acceptance_criteria"),
  
  // Champs dynamiques configurés dans l'administration
  dynamicFields: jsonb("dynamic_fields").$type<Record<string, any>>().default({}),
  
  // Métadonnées
  assignedTo: varchar("assigned_to"),
  ownerId: varchar("owner_id").notNull(),
  parentId: integer("parent_id"), // Référence vers l'étape précédente
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Configuration des champs de découverte client
export const discoveryFieldConfigs = pgTable("discovery_field_configs", {
  id: serial("id").primaryKey(),
  fieldKey: varchar("field_key").notNull(), // Clé unique du champ
  label: varchar("label").notNull(), // Libellé affiché
  type: varchar("type").notNull(), // text, textarea, select, checkbox, etc.
  required: boolean("required").default(false),
  placeholder: varchar("placeholder"),
  options: text("options"), // JSON pour les options de select/radio
  tabSection: varchar("tab_section").notNull(), // context, target, branding, digital, validation
  displayOrder: integer("display_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Configuration des onglets de découverte
export const discoveryTabs = pgTable("discovery_tabs", {
  id: serial("id").primaryKey(),
  key: varchar("key").notNull().unique(), // Clé unique de l'onglet (context, targets, products, etc.)
  label: varchar("label").notNull(), // Nom affiché de l'onglet
  icon: varchar("icon"), // Icône optionnelle (nom de l'icône lucide-react)
  displayOrder: integer("display_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Configuration des onglets onboarding
export const onboardingTabs = pgTable("onboarding_tabs", {
  id: serial("id").primaryKey(),
  key: varchar("key").notNull().unique(), // Clé unique de l'onglet (launch, planning, risks, etc.)
  label: varchar("label").notNull(), // Nom affiché de l'onglet
  icon: varchar("icon"), // Icône optionnelle (nom de l'icône lucide-react)
  displayOrder: integer("display_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Configuration des champs onboarding  
export const onboardingFieldConfigs = pgTable("onboarding_field_configs", {
  id: serial("id").primaryKey(),
  fieldKey: varchar("field_key").notNull(), // Clé unique du champ
  label: varchar("label").notNull(), // Libellé affiché
  type: varchar("type").notNull(), // text, textarea, select, checkbox, etc.
  required: boolean("required").default(false),
  placeholder: varchar("placeholder"),
  options: text("options"), // JSON pour les options de select/radio
  tabSection: varchar("tab_section").notNull(), // launch, planning, risks, etc.
  displayOrder: integer("display_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Contacts des clients (entreprises)
export const clientContacts = pgTable("client_contacts", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  firstName: varchar("first_name").notNull(),
  lastName: varchar("last_name").notNull(),
  role: varchar("role").notNull(), // Contact principal, Responsable marketing, Technique, Comptabilité, etc.
  email: varchar("email"),
  phone: varchar("phone"),
  mobile: varchar("mobile"),
  position: varchar("position"), // Poste dans l'entreprise
  notes: text("notes"),
  isPrimary: boolean("is_primary").default(false), // Contact principal
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Calendrier SEO - Planification de contenu par client et par mois
export const seoCalendar = pgTable("seo_calendar", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  year: integer("year").notNull(),
  month: integer("month").notNull(), // 1-12
  content: text("content"), // Contenu planifié pour ce mois
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  uniqueClientYearMonth: unique().on(table.clientId, table.year, table.month),
}));

// Suivi Google Ads - Actions par campagne et par client
export const googleAdsTracking = pgTable("google_ads_tracking", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  campaign: text("campaign"), // Campagne
  date: timestamp("date"), // Date
  month: text("month"), // Mois correspondant (format YYYY-MM)
  adGroup: text("ad_group"), // Groupe d'annonces
  level: text("level"), // Niveau
  objective: text("objective"), // Objectif
  referenceMetrics: text("reference_metrics"), // Métriques de référence
  actionToPut: text("action_to_put"), // Action à mettre en place
  deadline: timestamp("deadline"), // Délai
  status: text("status").default("pending"), // Statut (pending, in_progress, done)
  metricsAfterAction: text("metrics_after_action"), // Métriques après action
  result: text("result"), // Résultat
  assigneeId: varchar("assignee_id"), // Membre de l'équipe assigné
  generatedTaskId: integer("generated_task_id"), // ID de la tâche générée
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Suivi Social Ads - Actions par campagne et par client
export const socialAdsTracking = pgTable("social_ads_tracking", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  campaign: text("campaign"), // Campagne
  date: timestamp("date"), // Date
  month: text("month"), // Mois correspondant (format YYYY-MM)
  adSet: text("ad_set"), // Ensemble de publicité (anciennement groupe d'annonces)
  level: text("level"), // Niveau
  objective: text("objective"), // Objectif
  referenceMetrics: text("reference_metrics"), // Métriques de référence
  actionToPut: text("action_to_put"), // Action à mettre en place
  deadline: timestamp("deadline"), // Délai
  status: text("status").default("pending"), // Statut (pending, in_progress, done)
  metricsAfterAction: text("metrics_after_action"), // Métriques après action
  result: text("result"), // Résultat
  assigneeId: varchar("assignee_id"), // Membre de l'équipe assigné
  generatedTaskId: integer("generated_task_id"), // ID de la tâche générée
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Actions SEO - Suivi des actions SEO par client
export const seoActions = pgTable("seo_actions", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  month: integer("month").notNull(), // 1-12
  year: integer("year").notNull(),
  actionType: text("action_type").notNull(), // 'trafic_cible', 'back_link', 'optimisation_contenu', 'creation_page', 'page_speed', 'article'
  keywords: text("keywords"), // Mots-clés ciblés
  assigneeId: varchar("assignee_id"), // Membre de l'équipe assigné
  status: text("status").default("En attente"), // En attente, En attente validation Florian, Idée validée, En cours, Terminé
  startDate: timestamp("start_date"), // Date de début
  deadline: timestamp("deadline"), // Date d'échéance
  description: text("description"), // Description de l'action
  result: text("result"), // Résultat de l'action
  generatedTaskId: integer("generated_task_id"), // ID de la tâche générée
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Suivi du temps - Time tracking pour les tâches
export const timeEntries = pgTable("time_entries", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull(),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time"),
  duration: integer("duration"), // Durée en secondes (calculée à la fin)
  description: text("description"), // Description optionnelle de l'activité
  isRunning: boolean("is_running").default(false), // Chronomètre en cours
  createdAt: timestamp("created_at").defaultNow(),
});

// Zod schemas for validation
export const upsertUserSchema = createInsertSchema(users);
export const insertClientLifecycleSchema = createInsertSchema(clientLifecycle).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const updateClientLifecycleSchema = insertClientLifecycleSchema.partial();
export const insertSpaceSchema = createInsertSchema(spaces).omit({ id: true, createdAt: true, updatedAt: true });
export const insertProjectSchema = createInsertSchema(projects).omit({ id: true, createdAt: true, updatedAt: true });
export const insertListSchema = createInsertSchema(lists).omit({ id: true, createdAt: true, updatedAt: true });
export const insertTaskSchema = createInsertSchema(tasks).omit({ id: true, createdAt: true, updatedAt: true }).extend({
  startDate: z.string().transform(val => val ? new Date(val) : null).optional().nullable(),
  dueDate: z.string().transform(val => val ? new Date(val) : null).optional().nullable(),
  deadline: z.string().transform(val => val ? new Date(val) : null).optional().nullable(),
});
export const insertCommentSchema = createInsertSchema(comments).omit({ 
  id: true, 
  createdAt: true, 
  userId: true // userId sera dérivé de la session côté serveur
}).extend({
  entityType: z.enum(["project", "task", "subtask", "publication"]),
});
export const insertFileSchema = createInsertSchema(files).omit({ id: true, createdAt: true });
export const insertCommentAttachmentSchema = createInsertSchema(commentAttachments).omit({ id: true, createdAt: true });
export const insertLabelSchema = createInsertSchema(labels).omit({ id: true });
export const insertActivitySchema = createInsertSchema(activities).omit({ id: true, createdAt: true });
export const insertClientSchema = createInsertSchema(clients).omit({ id: true, createdAt: true, updatedAt: true });
export const insertProductSchema = createInsertSchema(products).omit({ id: true, createdAt: true, updatedAt: true }).extend({
  price: z.union([z.string(), z.number(), z.null()]).optional(), // Accepte string, number ou null
  options: z.array(z.object({
    name: z.string(),
    price: z.number().optional(),
    productionTime: z.number().optional(),
    productionTimeUnit: z.enum(['minutes', 'hours', 'days']).optional(),
  })).optional().nullable(), // Array d'options avec nom, prix, temps de production et unité
});
export const insertClientProductSchema = createInsertSchema(clientProducts).omit({ id: true, assignedAt: true });
export const insertDiscoveryFieldConfigSchema = createInsertSchema(discoveryFieldConfigs).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDiscoveryTabSchema = createInsertSchema(discoveryTabs).omit({ id: true, createdAt: true, updatedAt: true });
export const insertOnboardingTabSchema = createInsertSchema(onboardingTabs).omit({ id: true, createdAt: true, updatedAt: true });
export const insertOnboardingFieldConfigSchema = createInsertSchema(onboardingFieldConfigs).omit({ id: true, createdAt: true, updatedAt: true });
export const insertClientContactSchema = createInsertSchema(clientContacts).omit({ id: true, createdAt: true, updatedAt: true });
export const insertSeoCalendarSchema = createInsertSchema(seoCalendar).omit({ id: true, createdAt: true, updatedAt: true });
export const updateSeoCalendarSchema = insertSeoCalendarSchema.partial().required({ clientId: true, year: true, month: true });
export const insertGoogleAdsTrackingSchema = createInsertSchema(googleAdsTracking).omit({ id: true, createdAt: true, updatedAt: true }).extend({
  date: z.string().transform(val => val ? new Date(val) : null).optional().nullable(),
  deadline: z.string().transform(val => val ? new Date(val) : null).optional().nullable(),
});
export const updateGoogleAdsTrackingSchema = insertGoogleAdsTrackingSchema.partial().required({ clientId: true });
export const insertSocialAdsTrackingSchema = createInsertSchema(socialAdsTracking).omit({ id: true, createdAt: true, updatedAt: true }).extend({
  date: z.string().transform(val => val ? new Date(val) : null).optional().nullable(),
  deadline: z.string().transform(val => val ? new Date(val) : null).optional().nullable(),
});
export const updateSocialAdsTrackingSchema = insertSocialAdsTrackingSchema.partial().required({ clientId: true });
export const insertSeoActionSchema = createInsertSchema(seoActions).omit({ id: true, createdAt: true, updatedAt: true }).extend({
  startDate: z.string().transform(val => val ? new Date(val) : null).optional().nullable(),
  deadline: z.string().transform(val => val ? new Date(val) : null).optional().nullable(),
});
export const updateSeoActionSchema = insertSeoActionSchema.partial().required({ clientId: true });
export const insertTimeEntrySchema = createInsertSchema(timeEntries).omit({ id: true, createdAt: true }).extend({
  startTime: z.string().transform(val => new Date(val)),
  endTime: z.string().transform(val => val ? new Date(val) : null).optional().nullable(),
});

// Schema for task reordering
export const taskReorderSchema = z.object({
  items: z.array(z.object({
    id: z.number(),
    parentTaskId: z.number().nullable(),
    position: z.number(),
  }))
});


// Types
export type UpsertUser = z.infer<typeof upsertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertSpace = z.infer<typeof insertSpaceSchema>;
export type Space = typeof spaces.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;
export type InsertList = z.infer<typeof insertListSchema>;
export type List = typeof lists.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasks.$inferSelect;
export type InsertComment = z.infer<typeof insertCommentSchema>;
export type Comment = typeof comments.$inferSelect;
export type InsertFile = z.infer<typeof insertFileSchema>;
export type File = typeof files.$inferSelect;
export type InsertCommentAttachment = z.infer<typeof insertCommentAttachmentSchema>;
export type CommentAttachment = typeof commentAttachments.$inferSelect;
export type InsertLabel = z.infer<typeof insertLabelSchema>;
export type Label = typeof labels.$inferSelect;
export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type Activity = typeof activities.$inferSelect;
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clients.$inferSelect;
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof products.$inferSelect;
export type InsertClientProduct = z.infer<typeof insertClientProductSchema>;
export type ClientProduct = typeof clientProducts.$inferSelect;

export type ClientLifecycle = typeof clientLifecycle.$inferSelect;
export type InsertClientLifecycle = z.infer<typeof insertClientLifecycleSchema>;
export type UpdateClientLifecycle = z.infer<typeof updateClientLifecycleSchema>;

export type DiscoveryFieldConfig = typeof discoveryFieldConfigs.$inferSelect;
export type InsertDiscoveryFieldConfig = z.infer<typeof insertDiscoveryFieldConfigSchema>;
export type DiscoveryTab = typeof discoveryTabs.$inferSelect;
export type InsertDiscoveryTab = z.infer<typeof insertDiscoveryTabSchema>;
export type OnboardingTab = typeof onboardingTabs.$inferSelect;
export type InsertOnboardingTab = z.infer<typeof insertOnboardingTabSchema>;
export type OnboardingFieldConfig = typeof onboardingFieldConfigs.$inferSelect;
export type InsertOnboardingFieldConfig = z.infer<typeof insertOnboardingFieldConfigSchema>;
export type ClientContact = typeof clientContacts.$inferSelect;
export type InsertClientContact = z.infer<typeof insertClientContactSchema>;
export type InsertSeoCalendar = z.infer<typeof insertSeoCalendarSchema>;
export type UpdateSeoCalendar = z.infer<typeof updateSeoCalendarSchema>;
export type SeoCalendar = typeof seoCalendar.$inferSelect;
export type InsertGoogleAdsTracking = z.infer<typeof insertGoogleAdsTrackingSchema>;
export type UpdateGoogleAdsTracking = z.infer<typeof updateGoogleAdsTrackingSchema>;
export type GoogleAdsTracking = typeof googleAdsTracking.$inferSelect;
export type InsertSocialAdsTracking = z.infer<typeof insertSocialAdsTrackingSchema>;
export type UpdateSocialAdsTracking = z.infer<typeof updateSocialAdsTrackingSchema>;
export type SocialAdsTracking = typeof socialAdsTracking.$inferSelect;
export type InsertSeoAction = z.infer<typeof insertSeoActionSchema>;
export type UpdateSeoAction = z.infer<typeof updateSeoActionSchema>;
export type SeoAction = typeof seoActions.$inferSelect;
export type TimeEntry = typeof timeEntries.$inferSelect;
export type InsertTimeEntry = z.infer<typeof insertTimeEntrySchema>;

// Extended types for API responses
export type TaskWithDetails = Task & {
  assignee?: User;
  client?: Client;
  comments: Comment[];
  files: File[];
  labels: Label[];
  subtasks?: TaskWithDetails[];
};

export type ListWithTasks = List & {
  tasks: TaskWithDetails[];
};

export type ProjectWithTasks = Project & {
  tasks: TaskWithDetails[];
  lists: ListWithTasks[];
  owner: User;
  client?: Client;
};

export type SpaceWithProjects = Space & {
  projects: Project[];
};

export type ActivityWithUser = Activity & {
  user: User;
};

export type ClientWithProducts = Client & {
  products: Product[];
};

export type ProductWithClients = Product & {
  clients: Client[];
};

export type ClientWithProjects = Client & {
  projects: Project[];
};

export type ProjectWithClient = Project & {
  client?: Client;
};

// Email integration table
export const emailIntegration = pgTable("email_integration", {
  id: serial("id").primaryKey(),
  fromEmail: varchar("from_email").notNull(),
  toEmail: varchar("to_email").notNull(),
  subject: varchar("subject").notNull(),
  body: text("body").notNull(),
  messageId: varchar("message_id").unique(),
  taskId: integer("task_id"), // Lien vers la tâche créée
  projectId: integer("project_id").notNull(), // Projet cible (SAV)
  processed: boolean("processed").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Custom status configurations per space/project
export const customStatuses = pgTable("custom_statuses", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(), // e.g., "En attente client", "Validation"
  color: varchar("color").notNull().default("#6366F1"), // Couleur hex
  position: integer("position").default(0), // Ordre d'affichage
  isDefault: boolean("is_default").default(false), // Statut par défaut
  spaceId: integer("space_id"), // Si défini au niveau espace (global pour tous les projets de l'espace)
  projectId: integer("project_id"), // Si défini au niveau projet (spécifique au projet)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schema for email integration
export const insertEmailIntegrationSchema = createInsertSchema(emailIntegration).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});
export const insertCustomStatusSchema = createInsertSchema(customStatuses).omit({ id: true, createdAt: true, updatedAt: true });

// Type for email integration
export type InsertEmailIntegration = z.infer<typeof insertEmailIntegrationSchema>;
export type EmailIntegration = typeof emailIntegration.$inferSelect;
export type InsertCustomStatus = z.infer<typeof insertCustomStatusSchema>;
export type CustomStatus = typeof customStatuses.$inferSelect;

// Team invitations table
export const teamInvitations = pgTable("team_invitations", {
  id: serial("id").primaryKey(),
  email: varchar("email").notNull(),
  role: varchar("role").notNull().default("collaborator"), // admin, collaborator, client
  invitedBy: varchar("invited_by").notNull(),
  token: varchar("token").notNull().unique(), // Unique token for invitation link
  status: varchar("status").notNull().default("pending"), // pending, accepted, expired
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User project permissions table
export const userProjectPermissions = pgTable("user_project_permissions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  projectId: integer("project_id").notNull(),
  permission: varchar("permission").notNull().default("denied"), // allowed, denied
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User space permissions table
export const userSpacePermissions = pgTable("user_space_permissions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  spaceId: integer("space_id").notNull(),
  permission: varchar("permission").notNull().default("denied"), // allowed, denied
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas for team management
export const insertTeamInvitationSchema = createInsertSchema(teamInvitations).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true,
  token: true 
});

export const insertUserProjectPermissionSchema = createInsertSchema(userProjectPermissions).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertUserSpacePermissionSchema = createInsertSchema(userSpacePermissions).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

// Types for team management
export type InsertTeamInvitation = z.infer<typeof insertTeamInvitationSchema>;
export type TeamInvitation = typeof teamInvitations.$inferSelect;
export type InsertUserProjectPermission = z.infer<typeof insertUserProjectPermissionSchema>;
export type UserProjectPermission = typeof userProjectPermissions.$inferSelect;
export type InsertUserSpacePermission = z.infer<typeof insertUserSpacePermissionSchema>;
export type UserSpacePermission = typeof userSpacePermissions.$inferSelect;

// Extended types for team management
export type TeamInvitationWithInviter = TeamInvitation & {
  inviter: User;
};

export type UserWithPermissions = User & {
  projectPermissions: UserProjectPermission[];
  spacePermissions: UserSpacePermission[];
};

export type ProjectWithPermissions = Project & {
  userPermissions: UserProjectPermission[];
};

export type SpaceWithPermissions = Space & {
  userPermissions: UserSpacePermission[];
};

// Project templates table - for reusable project structures
export const projectTemplates = pgTable("project_templates", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  color: varchar("color").notNull().default("#6366F1"),
  category: varchar("category"), // e.g., "web", "marketing", "development"
  ownerId: varchar("owner_id").notNull(),
  isPublic: boolean("is_public").default(false), // Templates can be shared across organization
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Template tasks table - pre-configured tasks for each template
export const templateTasks = pgTable("template_tasks", {
  id: serial("id").primaryKey(),
  templateId: integer("template_id").notNull(),
  parentId: integer("parent_id"), // Reference to parent task for subtasks
  title: varchar("title").notNull(),
  description: text("description"),
  status: varchar("status").notNull().default("todo"), // todo, in_progress, review, done
  priority: varchar("priority").notNull().default("medium"), // low, medium, high, urgent
  position: integer("position").default(0), // Order within template
  duration: integer("duration"), // Durée en heures
  assigneeRole: varchar("assignee_role"), // Role to assign task to when deployed (admin, collaborator, etc.)
  daysFromStart: integer("days_from_start").default(0), // Days after project start to schedule this task
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas for templates
export const insertProjectTemplateSchema = createInsertSchema(projectTemplates).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertTemplateTaskSchema = createInsertSchema(templateTasks).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

// Extended type for template tasks with subtasks
export type TemplateTaskWithSubtasks = TemplateTask & {
  subtasks: TemplateTaskWithSubtasks[];
};

// Types for templates
export type InsertProjectTemplate = z.infer<typeof insertProjectTemplateSchema>;
export type ProjectTemplate = typeof projectTemplates.$inferSelect;
export type InsertTemplateTask = z.infer<typeof insertTemplateTaskSchema>;
export type TemplateTask = typeof templateTasks.$inferSelect;

// Extended types for templates
export type ProjectTemplateWithTasks = ProjectTemplate & {
  tasks: TemplateTask[];
};

export type TemplateTaskWithTemplate = TemplateTask & {
  template: ProjectTemplate;
};

// SEO Workflow tables
// Keywords table - stores keywords per client for SEO content generation
export const keywords = pgTable("keywords", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(), // Link to client
  keyword: varchar("keyword").notNull(),
  searchVolume: integer("search_volume"), // Monthly search volume (optional)
  difficulty: varchar("difficulty"), // low, medium, high (optional)
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Article ideas table - stores AI-generated article ideas
export const articleIdeas = pgTable("article_ideas", {
  id: serial("id").primaryKey(),
  keywordId: integer("keyword_id").notNull(), // Link to keyword
  clientId: integer("client_id").notNull(), // Link to client
  title: varchar("title").notNull(),
  outline: text("outline"), // Article outline/structure
  targetKeywords: text("target_keywords").array(), // Additional keywords to target
  status: varchar("status").notNull().default("draft"), // draft, sent, approved, rejected
  sentAt: timestamp("sent_at"), // When sent to client for approval
  validatedAt: timestamp("validated_at"), // When client approved/rejected
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// SEO articles table - stores complete generated articles
export const seoArticles = pgTable("seo_articles", {
  id: serial("id").primaryKey(),
  articleIdeaId: integer("article_idea_id").notNull(), // Link to idea
  clientId: integer("client_id").notNull(), // Link to client
  keywordId: integer("keyword_id").notNull(), // Link to keyword
  title: varchar("title").notNull(),
  metaTitle: varchar("meta_title").notNull(), // SEO meta title
  metaDescription: text("meta_description").notNull(), // SEO meta description
  content: text("content").notNull(), // Full HTML content with H1/H2/H3 structure
  imageUrl: text("image_url"), // AI-generated image URL
  imagePrompt: text("image_prompt"), // Prompt used for image generation
  acfValues: jsonb("acf_values"), // Pre-mapped ACF field values for WordPress publication
  status: varchar("status").notNull().default("proposed"), // proposed, sent, validated, published, rejected
  wordpressPostId: integer("wordpress_post_id"), // ID of published post on WordPress
  wordpressUrl: text("wordpress_url"), // URL of published post
  sentAt: timestamp("sent_at"), // When sent to client for validation
  validatedAt: timestamp("validated_at"), // When client validated
  publishedAt: timestamp("published_at"), // When published to WordPress
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// WordPress credentials table - stores WordPress API credentials per client
export const wordpressCredentials = pgTable("wordpress_credentials", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().unique(), // One credential set per client
  siteUrl: varchar("site_url").notNull(), // WordPress site URL
  username: varchar("username").notNull(), // WordPress username
  applicationPassword: text("application_password").notNull(), // WordPress application password
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ACF (Advanced Custom Fields) configuration per client
export const acfConfigurations = pgTable("acf_configurations", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().unique(), // One ACF config per client
  fields: jsonb("fields").notNull(), // JSON structure of ACF fields from export
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ACF Field Mapping - Maps article fields to ACF fields per client
export const acfFieldMappings = pgTable("acf_field_mappings", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(), // Client this mapping belongs to
  articleField: varchar("article_field").notNull(), // Article field: title, metaTitle, metaDescription, content
  acfFieldKey: varchar("acf_field_key").notNull(), // ACF field key (e.g., field_titre_seo)
  acfFieldLabel: varchar("acf_field_label"), // ACF field label for display
  displayOrder: integer("display_order").default(0), // Order for section mapping (for content fields)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas for SEO workflow
export const insertKeywordSchema = createInsertSchema(keywords).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertArticleIdeaSchema = createInsertSchema(articleIdeas).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertSeoArticleSchema = createInsertSchema(seoArticles).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertWordpressCredentialSchema = createInsertSchema(wordpressCredentials).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertAcfConfigurationSchema = createInsertSchema(acfConfigurations).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const insertAcfFieldMappingSchema = createInsertSchema(acfFieldMappings).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

// Types for SEO workflow
export type InsertKeyword = z.infer<typeof insertKeywordSchema>;
export type Keyword = typeof keywords.$inferSelect;
export type InsertArticleIdea = z.infer<typeof insertArticleIdeaSchema>;
export type ArticleIdea = typeof articleIdeas.$inferSelect;
export type InsertSeoArticle = z.infer<typeof insertSeoArticleSchema>;
export type SeoArticle = typeof seoArticles.$inferSelect;
export type InsertWordpressCredential = z.infer<typeof insertWordpressCredentialSchema>;
export type WordpressCredential = typeof wordpressCredentials.$inferSelect;
export type InsertAcfConfiguration = z.infer<typeof insertAcfConfigurationSchema>;
export type AcfConfiguration = typeof acfConfigurations.$inferSelect;
export type InsertAcfFieldMapping = z.infer<typeof insertAcfFieldMappingSchema>;
export type AcfFieldMapping = typeof acfFieldMappings.$inferSelect;

// Extended types for SEO workflow
export type KeywordWithClient = Keyword & {
  client: Client;
};

export type ArticleIdeaWithDetails = ArticleIdea & {
  keyword: Keyword;
  client: Client;
};

export type SeoArticleWithDetails = SeoArticle & {
  articleIdea: ArticleIdea;
  keyword: Keyword;
  client: Client;
};

// Secure Vault - Credentials storage with encryption
export const credentials = pgTable("credentials", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(), // Service name (e.g., "Site WordPress Client X", "Compte SendGrid")
  category: varchar("category").notNull(), // "client_website" or "tool"
  clientId: integer("client_id"), // Optional: linked to a specific client
  url: text("url"), // Service URL
  username: varchar("username"), // Username/login
  encryptedPassword: text("encrypted_password").notNull(), // AES-256 encrypted password
  notes: text("notes"), // Additional notes (not encrypted)
  createdBy: varchar("created_by").notNull(), // User who created this credential
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schema for credentials
export const insertCredentialSchema = createInsertSchema(credentials).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

// Types for credentials
export type InsertCredential = z.infer<typeof insertCredentialSchema>;
export type Credential = typeof credentials.$inferSelect;

// Extended type with client information
export type CredentialWithClient = Credential & {
  client?: Client;
};

// Email Integration Configuration - Manage email-to-task automation
export const emailIntegrationConfigs = pgTable("email_integration_configs", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(), // Nom de l'intégration (e.g., "SAV Production")
  targetEmail: varchar("target_email").notNull(), // Email surveillé (e.g., prod@com-see.com)
  projectId: integer("project_id").notNull(), // Projet destination (e.g., SAV)
  isActive: boolean("is_active").notNull().default(true),
  webhookSecret: varchar("webhook_secret"), // Secret pour valider les webhooks
  defaultPriority: varchar("default_priority").default("medium"), // Priorité par défaut des tâches
  defaultStatus: varchar("default_status").default("todo"), // Statut par défaut
  assigneeId: varchar("assignee_id"), // Assigné par défaut (optionnel)
  // IMAP Configuration (for direct email fetching without Make.com)
  imapEnabled: boolean("imap_enabled").default(false), // Activer la récupération IMAP directe
  imapHost: varchar("imap_host"), // Serveur IMAP (e.g., imap.gmail.com)
  imapPort: integer("imap_port").default(993), // Port IMAP (993 pour SSL)
  imapUser: varchar("imap_user"), // Utilisateur IMAP (souvent l'email)
  imapPassword: text("imap_password"), // Mot de passe ou app password (encrypted)
  imapUseTls: boolean("imap_use_tls").default(true), // Utiliser TLS/SSL
  imapFolder: varchar("imap_folder").default("INBOX"), // Dossier à surveiller
  imapFilterFrom: varchar("imap_filter_from"), // Filtrer par expéditeur (FROM)
  imapFilterTo: varchar("imap_filter_to"), // Filtrer par destinataire (TO) - utile pour listes de diffusion
  imapLastCheck: timestamp("imap_last_check"), // Dernière vérification
  imapCheckInterval: integer("imap_check_interval").default(5), // Intervalle de vérification en minutes
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schema for email integration config
export const insertEmailIntegrationConfigSchema = createInsertSchema(emailIntegrationConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types for email integration config
export type InsertEmailIntegrationConfig = z.infer<typeof insertEmailIntegrationConfigSchema>;
export type EmailIntegrationConfig = typeof emailIntegrationConfigs.$inferSelect;

// Processed Emails - Track emails that have been converted to tasks to prevent duplicates
export const processedEmails = pgTable("processed_emails", {
  id: serial("id").primaryKey(),
  messageId: varchar("message_id").notNull().unique(), // Unique email message ID
  emailIntegrationConfigId: integer("email_integration_config_id").notNull(), // Link to config
  taskId: integer("task_id"), // Link to created task
  fromEmail: varchar("from_email").notNull(), // Sender email
  subject: varchar("subject"), // Email subject
  receivedAt: timestamp("received_at").defaultNow(), // When email was received
  processedAt: timestamp("processed_at").defaultNow(), // When email was processed
  lastError: text("last_error"), // Last error message if failed
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schema for processed emails
export const insertProcessedEmailSchema = createInsertSchema(processedEmails).omit({
  id: true,
  createdAt: true,
  processedAt: true,
});

// Types for processed emails
export type InsertProcessedEmail = z.infer<typeof insertProcessedEmailSchema>;
export type ProcessedEmail = typeof processedEmails.$inferSelect;

// Dynamic Entity Schema Builder - Stores entity type definitions
export const entitySchemas = pgTable("entity_schemas", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull().unique(), // Display name (e.g., "Invoice", "Contract")
  slug: varchar("slug").notNull().unique(), // URL-safe identifier (e.g., "invoice", "contract")
  description: text("description"),
  icon: varchar("icon"), // Lucide icon name
  color: varchar("color").default("#6366F1"),
  isActive: boolean("is_active").notNull().default(true),
  version: integer("version").notNull().default(1), // Schema version for migrations
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Dynamic Entity Fields - Stores field definitions for each entity schema
export const entityFields = pgTable("entity_fields", {
  id: serial("id").primaryKey(),
  entitySchemaId: integer("entity_schema_id").notNull(),
  name: varchar("name").notNull(), // Field name (e.g., "amount", "dueDate")
  label: varchar("label").notNull(), // Display label (e.g., "Amount", "Due Date")
  type: varchar("type").notNull(), // string, number, boolean, date, email, url, select, multiselect, json
  required: boolean("required").notNull().default(false),
  defaultValue: text("default_value"), // Default value as string (parsed based on type)
  options: jsonb("options"), // For select/multiselect: {choices: [{value, label}]}
  validation: jsonb("validation"), // Additional validation rules: {min, max, pattern, etc.}
  position: integer("position").notNull().default(0), // Order in forms
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Dynamic Entity Records - Stores actual data for dynamic entities
export const dynamicRecords = pgTable("dynamic_records", {
  id: serial("id").primaryKey(),
  entitySchemaId: integer("entity_schema_id").notNull(),
  data: jsonb("data").notNull(), // All entity field values stored as JSON
  status: varchar("status").default("active"), // active, archived, deleted
  createdBy: varchar("created_by").notNull(),
  updatedBy: varchar("updated_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas for dynamic entity system
export const insertEntitySchemaSchema = createInsertSchema(entitySchemas).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEntityFieldSchema = createInsertSchema(entityFields).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDynamicRecordSchema = createInsertSchema(dynamicRecords).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types for dynamic entity system
export type InsertEntitySchema = z.infer<typeof insertEntitySchemaSchema>;
export type EntitySchema = typeof entitySchemas.$inferSelect;

export type InsertEntityField = z.infer<typeof insertEntityFieldSchema>;
export type EntityField = typeof entityFields.$inferSelect;

export type InsertDynamicRecord = z.infer<typeof insertDynamicRecordSchema>;
export type DynamicRecord = typeof dynamicRecords.$inferSelect;

// Extended types with relations
export type EntitySchemaWithFields = EntitySchema & {
  fields: EntityField[];
};

export type DynamicRecordWithSchema = DynamicRecord & {
  schema: EntitySchema;
  fields: EntityField[];
};

// ========== SPARK TRAFFIC CAMPAIGNS ==========

// Types for JSONB fields
export type UrlGroup = {
  id: string;
  urlsList: string[];
  viewCountPerVisit: number;
  autoExtractUrls: boolean;
  primaryUrl: string;
  autoCrawlUrls: boolean;
};

export type TrafficSourceConfig = {
  directTrafficPercent: number;
  organicSearchPercent: number;
  socialPercent?: number;
  referralPercent?: number;
  keywordsList: string[];
  referrersList?: string[];
  socialLinksList?: string[];
  additionalSources: Array<{
    id: string;
    name: string;
    percent: number;
    url?: string;
  }>;
};

export type DeviceTargeting = {
  desktopPercent: number;
  mobilePercent: number;
  devices: Array<{
    id: string;
    type: string;
    percent: number;
  }>;
};

export type GeoTarget = {
  id: string;
  type: "country" | "region" | "city";
  code: string;
  name: string;
  percent?: number;
};

export const sparkTrafficCampaigns = pgTable("spark_traffic_campaigns", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(),
  projectName: varchar("project_name").notNull(),
  websiteUrl: varchar("website_url").notNull(),
  
  // Traffic Information
  pageViewsPerDay: integer("page_views_per_day").default(100),
  dailyTrafficSchedule: jsonb("daily_traffic_schedule").$type<string[]>().default(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]),
  autoIncreaseTraffic: boolean("auto_increase_traffic").default(false),
  minVisitDuration: integer("min_visit_duration").default(30),
  maxVisitDuration: integer("max_visit_duration").default(120),
  bounceRate: integer("bounce_rate").default(50),
  returnRate: integer("return_rate").default(20),
  timeOnEachPage: varchar("time_on_each_page").default("random"),
  randomizeTimeOnPage: boolean("randomize_time_on_page").default(true),
  
  // URLs Configuration (3 groups)
  urlGroup1: jsonb("url_group_1").$type<UrlGroup>(),
  urlGroup2: jsonb("url_group_2").$type<UrlGroup>(),
  urlGroup3ExitUrl: varchar("url_group_3_exit_url"),
  urlGroup3AutoCrawl: boolean("url_group_3_auto_crawl").default(false),
  
  // Traffic Source
  trafficSourceConfig: jsonb("traffic_source_config").$type<TrafficSourceConfig>().default({
    directTrafficPercent: 30,
    organicSearchPercent: 70,
    keywordsList: [],
    additionalSources: []
  }),
  
  // Device Targeting
  deviceTargeting: jsonb("device_targeting").$type<DeviceTargeting>().default({
    desktopPercent: 60,
    mobilePercent: 40,
    devices: []
  }),
  
  // Geo-Targeting
  geoTargetingType: varchar("geo_targeting_type").default("country"),
  geoTargets: jsonb("geo_targets").$type<GeoTarget[]>().default([]),
  
  // Events
  pageViewsWithScrollEvents: boolean("page_views_with_scroll_events").default(true),
  viewsWithExternalWebsite: boolean("views_with_external_website").default(false),
  pageViewedBeforeExit: boolean("page_viewed_before_exit").default(true),
  
  // Advanced
  changeVolumeByTimeOfDay: boolean("change_volume_by_time_of_day").default(false),
  timezone: varchar("timezone").default("Europe/Paris"),
  utmSource: varchar("utm_source"),
  utmMedium: varchar("utm_medium"),
  utmCampaign: varchar("utm_campaign"),
  httpAcceptLanguage: varchar("http_accept_language").default("fr-FR"),
  
  // Project tier (demo, standard, pro, expert)
  projectTier: varchar("project_tier").default("expert"),
  
  // Google Analytics ID
  googleAnalyticsId: varchar("google_analytics_id"),
  
  // Legacy fields (kept for compatibility)
  targetCountry: varchar("target_country"),
  targetCity: varchar("target_city"),
  trafficSource: varchar("traffic_source").default("organic"),
  dailyVisits: integer("daily_visits").default(100),
  sessionDuration: integer("session_duration").default(60),
  pagesPerVisit: integer("pages_per_visit").default(2),
  deviceType: varchar("device_type").default("desktop"),
  campaignDuration: integer("campaign_duration").default(30),
  
  // System fields
  sparkProjectId: varchar("spark_project_id"),
  status: varchar("status").notNull().default("pending"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  lastSyncAt: timestamp("last_sync_at"),
  errorMessage: text("error_message"),
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSparkTrafficCampaignSchema = createInsertSchema(sparkTrafficCampaigns).omit({
  id: true,
  sparkProjectId: true,
  status: true,
  lastSyncAt: true,
  errorMessage: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSparkTrafficCampaign = z.infer<typeof insertSparkTrafficCampaignSchema>;
export type SparkTrafficCampaign = typeof sparkTrafficCampaigns.$inferSelect;

// ========== MENU ADMINISTRATION ==========

export const menuItems = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  type: varchar("type").notNull(), // 'section' | 'link'
  label: varchar("label").notNull(),
  path: varchar("path"), // Nullable for sections
  icon: varchar("icon").notNull(), // Lucide icon name (e.g., "Home", "Users")
  order: integer("order").notNull().default(0),
  parentId: integer("parent_id"), // For nested items under sections
  isVisible: boolean("is_visible").notNull().default(true),
  roleScope: jsonb("role_scope").$type<string[]>().notNull(), // Roles that can see this item
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMenuItemSchema = createInsertSchema(menuItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertMenuItem = z.infer<typeof insertMenuItemSchema>;
export type MenuItem = typeof menuItems.$inferSelect;

// Per-user menu overrides: hide specific menu items for specific users
export const userMenuOverrides = pgTable("user_menu_overrides", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  menuItemId: integer("menu_item_id").notNull().references(() => menuItems.id, { onDelete: "cascade" }),
  isHidden: boolean("is_hidden").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserMenuOverrideSchema = createInsertSchema(userMenuOverrides).omit({
  id: true,
  createdAt: true,
});

export type UserMenuOverride = typeof userMenuOverrides.$inferSelect;

// ========== TASK DISPLAY PREFERENCES ==========

export const TASK_DISPLAY_FIELDS = [
  'title',
  'description',
  'project',
  'assignee',
  'client',
  'parentTask',
  'priority',
  'status',
  'startDate',
  'dueDate',
  'duration',
  'deadline',
  'labels',
] as const;

export type TaskDisplayField = typeof TASK_DISPLAY_FIELDS[number];

export const TASK_DISPLAY_FIELD_LABELS: Record<TaskDisplayField, string> = {
  title: 'Titre',
  description: 'Description',
  project: 'Projet',
  assignee: 'Assigné à',
  client: 'Client',
  parentTask: 'Tâche parent',
  priority: 'Priorité',
  status: 'Statut',
  startDate: 'Date de début',
  dueDate: 'Date de fin',
  duration: 'Durée',
  deadline: 'Deadline',
  labels: 'Étiquette',
};

export const taskDisplayPreferences = pgTable("task_display_preferences", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  projectId: integer("project_id"),
  viewType: varchar("view_type").notNull().default("list"),
  visibleFields: jsonb("visible_fields").$type<TaskDisplayField[]>().notNull(),
  fieldOrder: jsonb("field_order").$type<TaskDisplayField[]>().notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  unique("task_display_preferences_user_project_view").on(table.userId, table.projectId, table.viewType),
]);

export const DEFAULT_VISIBLE_FIELDS: TaskDisplayField[] = [
  'title', 'status', 'priority', 'startDate', 'duration', 'dueDate', 'deadline', 'assignee', 'client'
];

export const DEFAULT_FIELD_ORDER: TaskDisplayField[] = [
  'title', 'description', 'project', 'assignee', 'client', 'parentTask', 'priority', 'status', 
  'startDate', 'dueDate', 'duration', 'deadline', 'labels'
];

export const insertTaskDisplayPreferencesSchema = createInsertSchema(taskDisplayPreferences).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTaskDisplayPreferences = z.infer<typeof insertTaskDisplayPreferencesSchema>;
export type TaskDisplayPreferences = typeof taskDisplayPreferences.$inferSelect;

// ========== SEO CONTENT AUDITS ==========

// SEO Audit - stores audit sessions for keyword analysis
export const seoAudits = pgTable("seo_audits", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id"), // Optional: link to specific client
  projectId: integer("project_id"), // Optional: link to specific project
  keyword: varchar("keyword").notNull(), // The keyword being audited
  status: varchar("status").notNull().default("pending"), // pending, processing, completed, failed
  totalResults: integer("total_results").default(0),
  summaryInsights: jsonb("summary_insights"), // AI-generated insights summary
  comments: text("comments"), // User comments/notes for this audit
  executedAt: timestamp("executed_at"),
  durationMs: integer("duration_ms"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
});

// SERP Results - stores individual search results for an audit
export const serpResults = pgTable("serp_results", {
  id: serial("id").primaryKey(),
  auditId: integer("audit_id").notNull(), // Link to seoAudits
  rank: integer("rank").notNull(), // Position in SERP (1-5)
  title: varchar("title").notNull(),
  url: text("url").notNull(),
  snippet: text("snippet"), // Google snippet
  domain: varchar("domain"), // Extracted domain
  contentType: varchar("content_type"), // blog, product, landing, service, homepage, etc.
  contentTags: text("content_tags").array(), // Multiple content tags: FAQ, Maps, Gallery, Video, etc.
  wordCount: integer("word_count"),
  h1Count: integer("h1_count"),
  h2Count: integer("h2_count"),
  h3Count: integer("h3_count"),
  imageCount: integer("image_count"),
  hasLists: boolean("has_lists").default(false),
  hasTables: boolean("has_tables").default(false),
  hasVideo: boolean("has_video").default(false),
  hasFaq: boolean("has_faq").default(false),
  structureAnalysis: jsonb("structure_analysis"), // Detailed structure analysis
  aiNotes: text("ai_notes"), // AI-generated analysis notes
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for SEO audits
export const insertSeoAuditSchema = createInsertSchema(seoAudits).omit({
  id: true,
  createdAt: true,
});

export const insertSerpResultSchema = createInsertSchema(serpResults).omit({
  id: true,
  createdAt: true,
});

// Types for SEO audits
export type InsertSeoAudit = z.infer<typeof insertSeoAuditSchema>;
export type SeoAudit = typeof seoAudits.$inferSelect;
export type InsertSerpResult = z.infer<typeof insertSerpResultSchema>;
export type SerpResult = typeof serpResults.$inferSelect;

// Extended type with results
export type SeoAuditWithResults = SeoAudit & {
  results: SerpResult[];
};

// ========== CONTENT WORKFLOWS ==========

// Content workflow to track progress through the 3-step content creation process
export const contentWorkflows = pgTable("content_workflows", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  seoAuditId: integer("seo_audit_id").notNull(), // Link to the source audit
  clientId: integer("client_id"), // Optional client association
  projectId: integer("project_id"), // Optional project association
  currentStep: integer("current_step").notNull().default(1), // 1, 2, or 3
  
  // Step 2: Rédaction content
  contentTitle: varchar("content_title"),
  contentMetaTitle: varchar("content_meta_title"),
  contentMetaDescription: text("content_meta_description"),
  contentBody: text("content_body"),
  
  // Step 3: Wireframe reference
  wireframeId: integer("wireframe_id"),
  
  status: varchar("status").notNull().default("draft"), // draft, in_progress, completed
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertContentWorkflowSchema = createInsertSchema(contentWorkflows).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertContentWorkflow = z.infer<typeof insertContentWorkflowSchema>;
export type ContentWorkflow = typeof contentWorkflows.$inferSelect;

// ========== WIREFRAMES ==========

// Wireframe element types
export const WIREFRAME_ELEMENT_TYPES = [
  'section', 'header', 'footer', 'sidebar', 'card',
  'heading', 'paragraph', 'list',
  'button', 'link', 'input', 'select', 'checkbox', 'textarea',
  'image', 'icon', 'video',
  'menu', 'breadcrumb', 'tabs', 'pagination'
] as const;

export type WireframeElementType = typeof WIREFRAME_ELEMENT_TYPES[number];

// Wireframe projects
export const wireframes = pgTable("wireframes", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  projectId: integer("project_id"), // Optional link to project
  clientId: integer("client_id"), // Optional link to client
  seoAuditId: integer("seo_audit_id"), // Link to SEO content audit
  width: integer("width").notNull().default(1200),
  height: integer("height").notNull().default(800),
  backgroundColor: varchar("background_color").default("#ffffff"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Wireframe pages (a wireframe can have multiple pages/screens)
export const wireframePages = pgTable("wireframe_pages", {
  id: serial("id").primaryKey(),
  wireframeId: integer("wireframe_id").notNull(),
  name: varchar("name").notNull(),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Wireframe elements on each page
export const wireframeElements = pgTable("wireframe_elements", {
  id: serial("id").primaryKey(),
  pageId: integer("page_id").notNull(),
  type: varchar("type").notNull(), // element type
  label: varchar("label"), // Display text
  x: integer("x").notNull().default(0),
  y: integer("y").notNull().default(0),
  width: integer("width").notNull().default(100),
  height: integer("height").notNull().default(50),
  rotation: integer("rotation").default(0),
  backgroundColor: varchar("background_color").default("#e5e7eb"),
  borderColor: varchar("border_color").default("#9ca3af"),
  borderWidth: integer("border_width").default(1),
  borderRadius: integer("border_radius").default(4),
  textColor: varchar("text_color").default("#1f2937"),
  fontSize: integer("font_size").default(14),
  fontWeight: varchar("font_weight").default("normal"),
  zIndex: integer("z_index").default(1),
  parentId: integer("parent_id"), // For nested elements
  properties: jsonb("properties"), // Additional element-specific properties
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for wireframes
export const insertWireframeSchema = createInsertSchema(wireframes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWireframePageSchema = createInsertSchema(wireframePages).omit({
  id: true,
  createdAt: true,
});

export const insertWireframeElementSchema = createInsertSchema(wireframeElements).omit({
  id: true,
  createdAt: true,
});

// Types for wireframes
export type InsertWireframe = z.infer<typeof insertWireframeSchema>;
export type Wireframe = typeof wireframes.$inferSelect;
export type InsertWireframePage = z.infer<typeof insertWireframePageSchema>;
export type WireframePage = typeof wireframePages.$inferSelect;
export type InsertWireframeElement = z.infer<typeof insertWireframeElementSchema>;
export type WireframeElement = typeof wireframeElements.$inferSelect;

// Extended types
export type WireframePageWithElements = WireframePage & {
  elements: WireframeElement[];
};

export type WireframeWithPages = Wireframe & {
  pages: WireframePageWithElements[];
};

// ========== KEYWORD STRATEGY BUILDER ==========

// Intent types for keywords
export const KEYWORD_INTENT_TYPES = [
  'informational',    // User wants information
  'navigational',     // User wants a specific page
  'commercial',       // User is researching before purchase
  'transactional',    // User wants to buy/convert
] as const;

// SERP feature types
export const SERP_FEATURE_TYPES = [
  'organic',
  'featured_snippet',
  'local_pack',
  'knowledge_panel',
  'people_also_ask',
  'video',
  'images',
  'shopping',
  'news',
] as const;

// Page types for content architecture
export const PAGE_TYPE_ENUM = [
  'pillar',           // Main topic page
  'cluster',          // Supporting topic page
  'landing',          // Conversion focused
  'blog',             // Blog post
  'product',          // Product page
  'category',         // Category page
  'guide',            // In-depth guide
  'faq',              // FAQ page
] as const;

// Roadmap effort and impact levels
export const EFFORT_LEVELS = ['low', 'medium', 'high'] as const;
export const IMPACT_LEVELS = ['low', 'medium', 'high'] as const;
export const ROADMAP_STATUS = ['backlog', 'planned', 'in_progress', 'completed'] as const;

// Keyword Strategy Projects - dedicated projects for keyword strategies
export const keywordStrategyProjects = pgTable("keyword_strategy_projects", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  clientId: integer("client_id"),
  projectId: integer("project_id"), // Link to existing project
  status: varchar("status").default("active"), // active, archived
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// SEO Brief - structured intake for a project
export const seoBriefs = pgTable("seo_briefs", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  
  // Business context
  offer: text("offer"),                      // What the business offers
  uvp: text("uvp"),                          // Unique Value Proposition
  audience: text("audience"),                 // Target audience description
  constraints: text("constraints"),           // Any limitations or restrictions
  
  // SEO specifics
  geoTargets: text("geo_targets").array(),   // Geographic targets
  languages: text("languages").array(),       // Target languages
  seasonality: jsonb("seasonality"),         // Seasonal patterns JSON
  competitors: text("competitors").array(),   // Competitor domains
  
  // Notes
  notes: text("notes"),
  
  status: varchar("status").notNull().default("draft"), // draft, active, completed
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Keywords - the core keyword universe
export const seoKeywords = pgTable("seo_keywords", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  
  phrase: varchar("phrase", { length: 500 }).notNull(),   // Original keyword phrase
  normalized: varchar("normalized", { length: 500 }),      // Normalized version (lowercase, trimmed)
  language: varchar("language").default("fr"),
  geo: varchar("geo").default("FR"),
  
  source: varchar("source"),                              // Where this keyword came from
  notes: text("notes"),
  
  // Manual override fields
  manualVolume: integer("manual_volume"),
  manualDifficulty: integer("manual_difficulty"),
  
  // Selection for site architecture
  selected: boolean("selected").default(false),
  selectedFor: varchar("selected_for"), // 'architecture', 'content', etc.
  
  // Page assignment for site architecture
  assignedPage: varchar("assigned_page", { length: 255 }),  // Page name/URL for this keyword
  pageType: varchar("page_type", { length: 50 }),           // 'home', 'service', 'blog', 'local', 'product'
  
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_seo_keywords_project").on(table.projectId),
  index("idx_seo_keywords_normalized").on(table.normalized),
]);

// Keyword Metrics - external/manual metrics data
export const keywordMetrics = pgTable("keyword_metrics", {
  id: serial("id").primaryKey(),
  keywordId: integer("keyword_id").notNull(),
  
  volume: integer("volume"),                             // Monthly search volume
  difficulty: integer("difficulty"),                      // 0-100 difficulty score
  cpc: numeric("cpc", { precision: 10, scale: 2 }),      // Cost per click
  trend: jsonb("trend"),                                 // Trend data over time
  seasonality: jsonb("seasonality"),                     // Seasonal pattern
  
  provider: varchar("provider").default("manual"),        // Data source
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Keyword Intent - AI/rule-based intent classification
export const keywordIntents = pgTable("keyword_intents", {
  id: serial("id").primaryKey(),
  keywordId: integer("keyword_id").notNull(),
  
  intent: varchar("intent").notNull(),                   // informational, navigational, commercial, transactional
  serpType: varchar("serp_type"),                        // Expected SERP feature
  confidence: numeric("confidence", { precision: 5, scale: 2 }), // 0-1 confidence score
  
  rationaleJson: jsonb("rationale_json"),                // Explanation of classification
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Keyword Clusters - topic groupings
export const keywordClusters = pgTable("keyword_clusters", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  
  name: varchar("name").notNull(),
  description: text("description"),
  canonicalUrl: varchar("canonical_url"),                 // Target URL for this cluster
  pageType: varchar("page_type"),                         // pillar, cluster, landing, etc.
  primaryIntent: varchar("primary_intent"),               // Main intent of this cluster
  
  rationaleJson: jsonb("rationale_json"),                 // Why keywords were grouped
  
  position: integer("position").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_keyword_clusters_project").on(table.projectId),
]);

// Cluster-Keyword relationship
export const clusterKeywords = pgTable("cluster_keywords", {
  id: serial("id").primaryKey(),
  clusterId: integer("cluster_id").notNull(),
  keywordId: integer("keyword_id").notNull(),
  
  role: varchar("role").notNull().default("secondary"),   // primary, secondary, support
  position: integer("position").default(0),
});

// Score Configuration - customizable scoring weights
export const scoreConfigs = pgTable("score_configs", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  
  name: varchar("name").notNull().default("Default"),
  
  // Weight percentages (should sum to 1.0)
  weightValue: numeric("weight_value", { precision: 3, scale: 2 }).default("0.35"),
  weightOpportunity: numeric("weight_opportunity", { precision: 3, scale: 2 }).default("0.30"),
  weightDemand: numeric("weight_demand", { precision: 3, scale: 2 }).default("0.20"),
  weightFit: numeric("weight_fit", { precision: 3, scale: 2 }).default("0.15"),
  
  // Preset configuration
  presets: jsonb("presets"),                              // Additional preset configurations
  
  isDefault: boolean("is_default").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Keyword Scores - calculated priority scores
export const keywordScores = pgTable("keyword_scores", {
  id: serial("id").primaryKey(),
  keywordId: integer("keyword_id").notNull(),
  configId: integer("config_id").notNull(),
  
  // Component scores (0-100)
  valueScore: integer("value_score"),                     // Business value potential
  opportunityScore: integer("opportunity_score"),         // Ranking opportunity (inverse of difficulty)
  demandScore: integer("demand_score"),                   // Search volume/demand
  fitScore: integer("fit_score"),                         // Brand/content fit
  
  // Calculated total
  totalScore: numeric("total_score", { precision: 5, scale: 2 }),
  
  // Overrides and metadata
  manualOverride: boolean("manual_override").default(false),
  tagsJson: jsonb("tags_json"),                          // Quick wins, low-hanging fruit, etc.
  rationaleJson: jsonb("rationale_json"),                // Explanation of scoring
  
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Content Briefs - detailed content specifications for clusters
export const contentBriefs = pgTable("content_briefs", {
  id: serial("id").primaryKey(),
  clusterId: integer("cluster_id").notNull(),
  
  // Core content elements
  h1: varchar("h1"),
  metaTitle: varchar("meta_title", { length: 70 }),
  metaDescription: varchar("meta_description", { length: 160 }),
  
  // Structured content
  outlineJson: jsonb("outline_json"),                     // H2/H3 outline structure
  faqJson: jsonb("faq_json"),                             // FAQ questions and answers
  schemaJson: jsonb("schema_json"),                       // Structured data suggestions
  internalLinksJson: jsonb("internal_links_json"),        // Internal linking suggestions
  ctasJson: jsonb("ctas_json"),                           // Call-to-action suggestions
  
  // AI generation metadata
  promptUsed: text("prompt_used"),
  modelOutput: text("model_output"),
  
  status: varchar("status").default("draft"),             // draft, reviewed, approved
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Roadmap Items - prioritized execution plan
export const roadmapItems = pgTable("roadmap_items", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  clusterId: integer("cluster_id"),
  
  title: varchar("title").notNull(),
  description: text("description"),
  
  // Priority factors
  effort: varchar("effort").default("medium"),            // low, medium, high
  impact: varchar("impact").default("medium"),            // low, medium, high
  priority: integer("priority").default(0),               // Calculated priority order
  
  // Execution
  dependenciesJson: jsonb("dependencies_json"),           // Other items this depends on
  kpiJson: jsonb("kpi_json"),                             // Success metrics
  
  status: varchar("status").default("backlog"),           // backlog, planned, in_progress, completed
  assigneeId: varchar("assignee_id"),
  
  startDate: timestamp("start_date"),
  dueDate: timestamp("due_date"),
  completedAt: timestamp("completed_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_roadmap_items_project").on(table.projectId),
  index("idx_roadmap_items_status").on(table.status),
]);

// Pipeline State - tracks wizard progress
export const keywordPipelineState = pgTable("keyword_pipeline_state", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  
  currentStep: integer("current_step").default(0),        // 0-8 for the 9 steps
  stepData: jsonb("step_data"),                           // Intermediate data per step
  
  status: varchar("status").default("in_progress"),       // in_progress, completed, abandoned
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas
export const insertKeywordStrategyProjectSchema = createInsertSchema(keywordStrategyProjects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSeoBriefSchema = createInsertSchema(seoBriefs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSeoKeywordSchema = createInsertSchema(seoKeywords).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertKeywordMetricsSchema = createInsertSchema(keywordMetrics).omit({
  id: true,
  updatedAt: true,
});

export const insertKeywordIntentSchema = createInsertSchema(keywordIntents).omit({
  id: true,
  createdAt: true,
});

export const insertKeywordClusterSchema = createInsertSchema(keywordClusters).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertClusterKeywordSchema = createInsertSchema(clusterKeywords).omit({
  id: true,
});

export const insertScoreConfigSchema = createInsertSchema(scoreConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertKeywordScoreSchema = createInsertSchema(keywordScores).omit({
  id: true,
  updatedAt: true,
});

export const insertContentBriefSchema = createInsertSchema(contentBriefs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertRoadmapItemSchema = createInsertSchema(roadmapItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertKeywordPipelineStateSchema = createInsertSchema(keywordPipelineState).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
export type InsertKeywordStrategyProject = z.infer<typeof insertKeywordStrategyProjectSchema>;
export type KeywordStrategyProject = typeof keywordStrategyProjects.$inferSelect;
export type InsertSeoBrief = z.infer<typeof insertSeoBriefSchema>;
export type SeoBrief = typeof seoBriefs.$inferSelect;
export type InsertSeoKeyword = z.infer<typeof insertSeoKeywordSchema>;
export type SeoKeyword = typeof seoKeywords.$inferSelect;
export type InsertKeywordMetrics = z.infer<typeof insertKeywordMetricsSchema>;
export type KeywordMetrics = typeof keywordMetrics.$inferSelect;
export type InsertKeywordIntent = z.infer<typeof insertKeywordIntentSchema>;
export type KeywordIntent = typeof keywordIntents.$inferSelect;
export type InsertKeywordCluster = z.infer<typeof insertKeywordClusterSchema>;
export type KeywordCluster = typeof keywordClusters.$inferSelect;
export type InsertClusterKeyword = z.infer<typeof insertClusterKeywordSchema>;
export type ClusterKeyword = typeof clusterKeywords.$inferSelect;
export type InsertScoreConfig = z.infer<typeof insertScoreConfigSchema>;
export type ScoreConfig = typeof scoreConfigs.$inferSelect;
export type InsertKeywordScore = z.infer<typeof insertKeywordScoreSchema>;
export type KeywordScore = typeof keywordScores.$inferSelect;
export type InsertContentBrief = z.infer<typeof insertContentBriefSchema>;
export type ContentBrief = typeof contentBriefs.$inferSelect;
export type InsertRoadmapItem = z.infer<typeof insertRoadmapItemSchema>;
export type RoadmapItem = typeof roadmapItems.$inferSelect;
export type InsertKeywordPipelineState = z.infer<typeof insertKeywordPipelineStateSchema>;
export type KeywordPipelineState = typeof keywordPipelineState.$inferSelect;

// Extended types for API responses
export type SeoKeywordWithDetails = SeoKeyword & {
  metrics?: KeywordMetrics;
  intent?: KeywordIntent;
  score?: KeywordScore;
  cluster?: KeywordCluster;
};

export type KeywordClusterWithKeywords = KeywordCluster & {
  keywords: (ClusterKeyword & { keyword: SeoKeywordWithDetails })[];
  brief?: ContentBrief;
};

export type RoadmapItemWithCluster = RoadmapItem & {
  cluster?: KeywordCluster;
};

// ============================================
// Site Menu Pages - Structure de menu hiérarchique
// ============================================

export const siteMenuPages = pgTable("site_menu_pages", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 255 }),
  pageType: varchar("page_type", { length: 50 }), // 'home', 'service', 'blog', 'local', 'product', 'category'
  parentId: integer("parent_id"), // For hierarchical structure (null = root level)
  sortOrder: integer("sort_order").default(0),
  keywords: jsonb("keywords").default([]), // Array of keyword IDs associated with this page
  metaTitle: varchar("meta_title", { length: 255 }),
  metaDescription: text("meta_description"),
  isActive: boolean("is_active").default(true),
  depth: integer("depth").default(0), // 0 = root, 1 = child, 2 = grandchild, etc.
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSiteMenuPageSchema = createInsertSchema(siteMenuPages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSiteMenuPage = z.infer<typeof insertSiteMenuPageSchema>;
export type SiteMenuPage = typeof siteMenuPages.$inferSelect;

export type SiteMenuPageWithChildren = SiteMenuPage & {
  children?: SiteMenuPageWithChildren[];
  keywordDetails?: SeoKeyword[];
};

// ============================================
// Publication Manager - Gestion des Publications
// ============================================

// Table des publications
export const publications = pgTable("publications", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(),
  projectId: integer("project_id"),
  periodMonth: integer("period_month").notNull(), // 1-12
  periodYear: integer("period_year").notNull(),
  canal: varchar("canal").notNull(), // Meta, Google, LinkedIn, Instagram, Blog, Autre
  volumePrevu: integer("volume_prevu").notNull().default(1),
  volumeValide: integer("volume_valide").notNull().default(0),
  volumePublie: integer("volume_publie").notNull().default(0),
  responsableAgenceId: varchar("responsable_agence_id"),
  responsableClientId: varchar("responsable_client_id"),
  statut: varchar("statut").notNull().default("IDEES_A_FAIRE"),
  dateEcheance: timestamp("date_echeance"),
  heureDebut: varchar("heure_debut", { length: 5 }), // Format HH:MM
  duree: integer("duree"), // Durée en minutes
  dateDerniereAction: timestamp("date_derniere_action").defaultNow(),
  bloquePar: varchar("bloque_par").default("none"), // agence, client, none
  retard: boolean("retard").default(false),
  historiqueStatuts: jsonb("historique_statuts").default([]), // Array of {status, changedBy, changedAt, note}
  notes: text("notes"),
  idees: text("idees"), // Zone de texte pour les idées de publication
  // Champs supplémentaires
  nb: integer("nb").default(0),
  boost: integer("boost").default(0),
  checkI: boolean("check_i").default(false),
  checkF: boolean("check_f").default(false),
  checkG: boolean("check_g").default(false),
  checkL: boolean("check_l").default(false),
  packWedoor: boolean("pack_wedoor").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Table des alertes de publication
export const publicationAlerts = pgTable("publication_alerts", {
  id: serial("id").primaryKey(),
  publicationId: integer("publication_id").notNull(),
  type: varchar("type").notNull(), // idees_non_recues, validation_client_48h, non_planifie_j3, en_retard
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Table des prompts IA (ChatGPT)
export const aiPrompts = pgTable("ai_prompts", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull().unique(), // Identifiant unique du prompt (ex: "article_ideas", "seo_article")
  label: varchar("label").notNull(), // Nom affiché (ex: "Génération d'idées d'articles")
  description: text("description"), // Description de l'utilisation
  category: varchar("category").notNull().default("general"), // Catégorie: seo, content, wireframe, etc.
  systemPrompt: text("system_prompt").notNull(), // Prompt système
  userPromptTemplate: text("user_prompt_template").notNull(), // Template du prompt utilisateur (avec variables {{keyword}}, {{context}}, etc.)
  model: varchar("model").notNull().default("gpt-4o"), // Modèle utilisé
  temperature: numeric("temperature").notNull().default("0.7"),
  maxTokens: integer("max_tokens"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas
export const insertPublicationSchema = createInsertSchema(publications).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  dateDerniereAction: true,
  retard: true,
  historiqueStatuts: true,
});

export const insertPublicationAlertSchema = createInsertSchema(publicationAlerts).omit({
  id: true,
  createdAt: true,
});

export const insertAiPromptSchema = createInsertSchema(aiPrompts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
export type InsertPublication = z.infer<typeof insertPublicationSchema>;
export type Publication = typeof publications.$inferSelect;
export type InsertAiPrompt = z.infer<typeof insertAiPromptSchema>;
export type AiPrompt = typeof aiPrompts.$inferSelect;
export type InsertPublicationAlert = z.infer<typeof insertPublicationAlertSchema>;
export type PublicationAlert = typeof publicationAlerts.$inferSelect;

// Status history entry type
export type PublicationStatusHistory = {
  status: string;
  changedBy: string;
  changedAt: string;
  note?: string;
};

// Extended type with relations
export type PublicationWithDetails = Publication & {
  client?: Client;
  project?: Project;
  responsableAgence?: User;
  responsableClient?: User;
  alerts?: PublicationAlert[];
};

// Publication statuses (workflow order)
export const PUBLICATION_STATUSES = [
  "IDEES_A_FAIRE",
  "IDEES_ENVOYEES",
  "PLANNING_A_FAIRE",
  "VERIFICATION_IDEES",
  "IDEES_A_REVOIR",
  "PLANNING_A_ENVOYER",
  "VERIFICATIONS_PUBLICATIONS",
  "PLANNING_ENVOYE",
  "PLANNING_A_REVOIR",
  "A_PROGRAMMER",
  "VALIDER",
] as const;

export type PublicationStatus = typeof PUBLICATION_STATUSES[number];

// Publication channels
export const PUBLICATION_CHANNELS = [
  "Meta",
  "Google",
  "LinkedIn",
  "Instagram",
  "Blog",
  "Autre",
] as const;

export type PublicationChannel = typeof PUBLICATION_CHANNELS[number];

// Blocker origin
export const BLOCKER_ORIGINS = ["agence", "client", "none"] as const;
export type BlockerOrigin = typeof BLOCKER_ORIGINS[number];

// Status transition rules (allowed next statuses from each status)
export const PUBLICATION_STATUS_TRANSITIONS: Record<string, string[]> = {
  "IDEES_A_FAIRE": ["IDEES_ENVOYEES", "IDEES_A_REVOIR"],
  "IDEES_ENVOYEES": ["VERIFICATION_IDEES", "IDEES_A_REVOIR"],
  "PLANNING_A_FAIRE": ["PLANNING_A_ENVOYER", "PLANNING_A_REVOIR"],
  "VERIFICATION_IDEES": ["PLANNING_A_FAIRE", "IDEES_A_REVOIR"],
  "IDEES_A_REVOIR": ["IDEES_A_FAIRE", "IDEES_ENVOYEES"],
  "PLANNING_A_ENVOYER": ["PLANNING_ENVOYE", "PLANNING_A_REVOIR"],
  "VERIFICATIONS_PUBLICATIONS": ["A_PROGRAMMER", "PLANNING_A_REVOIR"],
  "PLANNING_ENVOYE": ["VERIFICATIONS_PUBLICATIONS", "PLANNING_A_REVOIR"],
  "PLANNING_A_REVOIR": ["PLANNING_A_FAIRE", "PLANNING_A_ENVOYER"],
  "A_PROGRAMMER": ["VALIDER"],
  "VALIDER": [],
};

// Status labels in French
export const PUBLICATION_STATUS_LABELS: Record<string, string> = {
  "IDEES_A_FAIRE": "Idées à faire",
  "IDEES_ENVOYEES": "Idées envoyées",
  "PLANNING_A_FAIRE": "Planning à faire",
  "VERIFICATION_IDEES": "Vérification idées",
  "IDEES_A_REVOIR": "Idées à revoir",
  "PLANNING_A_ENVOYER": "Planning à envoyer",
  "VERIFICATIONS_PUBLICATIONS": "Vérifications publications",
  "PLANNING_ENVOYE": "Planning envoyé",
  "PLANNING_A_REVOIR": "Planning à revoir",
  "A_PROGRAMMER": "À programmer",
  "VALIDER": "Validé",
};

// Status colors for UI
export const PUBLICATION_STATUS_COLORS: Record<string, string> = {
  "IDEES_A_FAIRE": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  "IDEES_ENVOYEES": "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  "PLANNING_A_FAIRE": "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  "VERIFICATION_IDEES": "bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200",
  "IDEES_A_REVOIR": "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  "PLANNING_A_ENVOYER": "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
  "VERIFICATIONS_PUBLICATIONS": "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200",
  "PLANNING_ENVOYE": "bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200",
  "PLANNING_A_REVOIR": "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  "A_PROGRAMMER": "bg-lime-100 text-lime-800 dark:bg-lime-900 dark:text-lime-200",
  "VALIDER": "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
};

// ============================================
// Email Notification Templates - Suivi SAV
// ============================================

// Table des templates de notification email
export const emailNotificationTemplates = pgTable("email_notification_templates", {
  id: serial("id").primaryKey(),
  configId: integer("config_id").notNull(), // Référence à email_integration_configs
  type: varchar("type").notNull(), // "task_taken" (prise en charge) ou "task_closed" (clôture)
  subject: text("subject").notNull(), // Sujet de l'email (supporte les variables)
  body: text("body").notNull(), // Corps de l'email (supporte les variables)
  isActive: boolean("is_active").default(true),
  triggerStatus: varchar("trigger_status"), // Status qui déclenche l'envoi (ex: "in_progress", "done")
  replyTo: varchar("reply_to"), // Adresse de réponse optionnelle
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Table de suivi des notifications envoyées (pour éviter les doublons)
export const taskEmailNotifications = pgTable("task_email_notifications", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").notNull(),
  templateId: integer("template_id").notNull(),
  sentTo: varchar("sent_to").notNull(),
  sentAt: timestamp("sent_at").defaultNow(),
  status: varchar("status").notNull().default("sent"), // sent, failed
  errorMessage: text("error_message"),
});

// Insert schemas
export const insertEmailNotificationTemplateSchema = createInsertSchema(emailNotificationTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTaskEmailNotificationSchema = createInsertSchema(taskEmailNotifications).omit({
  id: true,
  sentAt: true,
});

// Types
export type InsertEmailNotificationTemplate = z.infer<typeof insertEmailNotificationTemplateSchema>;
export type EmailNotificationTemplate = typeof emailNotificationTemplates.$inferSelect;
export type InsertTaskEmailNotification = z.infer<typeof insertTaskEmailNotificationSchema>;
export type TaskEmailNotification = typeof taskEmailNotifications.$inferSelect;

// Types de notifications disponibles
export const EMAIL_NOTIFICATION_TYPES = ["task_taken", "task_closed"] as const;
export type EmailNotificationType = typeof EMAIL_NOTIFICATION_TYPES[number];

// Labels en français pour les types
export const EMAIL_NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  "task_taken": "Prise en charge",
  "task_closed": "Clôture",
};

// Variables dynamiques disponibles pour les templates
export const EMAIL_TEMPLATE_VARIABLES = [
  { key: "{{task_title}}", label: "Titre de la tâche", description: "Le titre/sujet de la tâche" },
  { key: "{{task_id}}", label: "ID de la tâche", description: "Numéro d'identification de la tâche" },
  { key: "{{sender_name}}", label: "Nom de l'expéditeur", description: "Nom de la personne ayant envoyé l'email" },
  { key: "{{sender_email}}", label: "Email de l'expéditeur", description: "Adresse email de l'expéditeur" },
  { key: "{{status}}", label: "Statut actuel", description: "Statut actuel de la tâche" },
  { key: "{{assignee_name}}", label: "Assigné à", description: "Nom du responsable de la tâche" },
  { key: "{{project_name}}", label: "Nom du projet", description: "Projet auquel appartient la tâche" },
  { key: "{{date}}", label: "Date du jour", description: "Date actuelle" },
  { key: "{{original_subject}}", label: "Sujet original", description: "Sujet de l'email d'origine" },
] as const;

// ============================================
// Publication Notification Configs
// ============================================

// Configuration des notifications de publication (email et Google Chat)
export const publicationNotificationConfigs = pgTable("publication_notification_configs", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(), // Nom de la configuration
  triggerStatus: varchar("trigger_status").notNull(), // Statut qui déclenche la notification
  
  // Email configuration
  emailEnabled: boolean("email_enabled").default(false),
  emailRecipients: text("email_recipients"), // Liste d'emails séparés par des virgules
  emailSubject: text("email_subject"), // Sujet de l'email
  emailBody: text("email_body"), // Corps de l'email (HTML ou texte)
  
  // Google Chat configuration
  googleChatEnabled: boolean("google_chat_enabled").default(false),
  googleChatWebhookUrl: text("google_chat_webhook_url"), // URL du webhook Google Chat
  googleChatMessage: text("google_chat_message"), // Message à envoyer
  
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Historique des notifications envoyées
export const publicationNotificationLogs = pgTable("publication_notification_logs", {
  id: serial("id").primaryKey(),
  configId: integer("config_id").notNull(),
  publicationId: integer("publication_id").notNull(),
  channel: varchar("channel").notNull(), // "email" ou "google_chat"
  recipient: text("recipient"), // Destinataire (email ou webhook URL)
  status: varchar("status").notNull().default("sent"), // sent, failed
  errorMessage: text("error_message"),
  sentAt: timestamp("sent_at").defaultNow(),
});

// Insert schemas
export const insertPublicationNotificationConfigSchema = createInsertSchema(publicationNotificationConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPublicationNotificationLogSchema = createInsertSchema(publicationNotificationLogs).omit({
  id: true,
  sentAt: true,
});

// Types
export type InsertPublicationNotificationConfig = z.infer<typeof insertPublicationNotificationConfigSchema>;
export type PublicationNotificationConfig = typeof publicationNotificationConfigs.$inferSelect;
export type InsertPublicationNotificationLog = z.infer<typeof insertPublicationNotificationLogSchema>;
export type PublicationNotificationLog = typeof publicationNotificationLogs.$inferSelect;

// Variables disponibles pour les messages de notification
export const PUBLICATION_NOTIFICATION_VARIABLES = [
  { key: "{{client_name}}", label: "Nom du client", description: "Nom du client concerné" },
  { key: "{{canal}}", label: "Canal", description: "Canal de publication (Meta, Google, etc.)" },
  { key: "{{period}}", label: "Période", description: "Mois et année de la publication" },
  { key: "{{status}}", label: "Statut", description: "Nouveau statut de la publication" },
  { key: "{{responsable}}", label: "Responsable", description: "Nom du responsable agence" },
  { key: "{{date}}", label: "Date", description: "Date du changement" },
  { key: "{{notes}}", label: "Notes", description: "Notes de la publication" },
] as const;

// ============================================
// Backlinks Management
// ============================================

export const backlinks = pgTable("backlinks", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(),
  sourceUrl: text("source_url").notNull(),
  targetUrl: text("target_url").notNull(),
  anchorText: text("anchor_text"),
  domainAuthority: integer("domain_authority"),
  pageAuthority: integer("page_authority"),
  spamScore: integer("spam_score"),
  linkType: varchar("link_type").default("dofollow"), // dofollow, nofollow, ugc, sponsored
  status: varchar("status").default("active"), // active, lost, broken
  firstSeenAt: timestamp("first_seen_at").defaultNow(),
  lastCheckedAt: timestamp("last_checked_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const backlinkAlerts = pgTable("backlink_alerts", {
  id: serial("id").primaryKey(),
  backlinkId: integer("backlink_id").notNull(),
  clientId: integer("client_id").notNull(),
  alertType: varchar("alert_type").notNull(), // lost, found, broken, spam_increase
  message: text("message"),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBacklinkSchema = createInsertSchema(backlinks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBacklinkAlertSchema = createInsertSchema(backlinkAlerts).omit({
  id: true,
  createdAt: true,
});

export type InsertBacklink = z.infer<typeof insertBacklinkSchema>;
export type Backlink = typeof backlinks.$inferSelect;
export type InsertBacklinkAlert = z.infer<typeof insertBacklinkAlertSchema>;
export type BacklinkAlert = typeof backlinkAlerts.$inferSelect;

// ============================================
// SEO Performance Data (Search Console)
// ============================================

export const seoPerformanceData = pgTable("seo_performance_data", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(),
  date: timestamp("date").notNull(),
  query: text("query"),
  page: text("page"),
  clicks: integer("clicks").default(0),
  impressions: integer("impressions").default(0),
  ctr: numeric("ctr", { precision: 5, scale: 4 }),
  position: numeric("position", { precision: 5, scale: 2 }),
  country: varchar("country"),
  device: varchar("device"), // desktop, mobile, tablet
  createdAt: timestamp("created_at").defaultNow(),
});

export const seoKpiSnapshots = pgTable("seo_kpi_snapshots", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(),
  date: timestamp("date").notNull(),
  totalClicks: integer("total_clicks").default(0),
  totalImpressions: integer("total_impressions").default(0),
  avgCtr: numeric("avg_ctr", { precision: 5, scale: 4 }),
  avgPosition: numeric("avg_position", { precision: 5, scale: 2 }),
  totalBacklinks: integer("total_backlinks").default(0),
  doFollowLinks: integer("do_follow_links").default(0),
  avgDomainAuthority: numeric("avg_domain_authority", { precision: 5, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSeoPerformanceDataSchema = createInsertSchema(seoPerformanceData).omit({
  id: true,
  createdAt: true,
});

export const insertSeoKpiSnapshotSchema = createInsertSchema(seoKpiSnapshots).omit({
  id: true,
  createdAt: true,
});

export type InsertSeoPerformanceData = z.infer<typeof insertSeoPerformanceDataSchema>;
export type SeoPerformanceData = typeof seoPerformanceData.$inferSelect;
export type InsertSeoKpiSnapshot = z.infer<typeof insertSeoKpiSnapshotSchema>;
export type SeoKpiSnapshot = typeof seoKpiSnapshots.$inferSelect;

// ============================================
// Workflow Automation
// ============================================

export const automationRecipes = pgTable("automation_recipes", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").default(true),
  triggerType: varchar("trigger_type").notNull(), // status_change, date_reached, task_created, etc.
  triggerConfig: jsonb("trigger_config"), // Configuration spécifique au trigger
  actions: jsonb("actions"), // Liste des actions à exécuter
  createdBy: varchar("created_by").notNull(),
  executionCount: integer("execution_count").default(0),
  lastExecutedAt: timestamp("last_executed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const automationLogs = pgTable("automation_logs", {
  id: serial("id").primaryKey(),
  recipeId: integer("recipe_id").notNull(),
  triggeredBy: varchar("triggered_by"), // ID de l'entité qui a déclenché
  triggerEntity: varchar("trigger_entity"), // Type d'entité (task, publication, etc.)
  status: varchar("status").notNull().default("success"), // success, failed, partial
  actionsExecuted: jsonb("actions_executed"), // Détails des actions exécutées
  errorMessage: text("error_message"),
  executedAt: timestamp("executed_at").defaultNow(),
});

export const insertAutomationRecipeSchema = createInsertSchema(automationRecipes).omit({
  id: true,
  executionCount: true,
  lastExecutedAt: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAutomationLogSchema = createInsertSchema(automationLogs).omit({
  id: true,
  executedAt: true,
});

export type InsertAutomationRecipe = z.infer<typeof insertAutomationRecipeSchema>;
export type AutomationRecipe = typeof automationRecipes.$inferSelect;
export type InsertAutomationLog = z.infer<typeof insertAutomationLogSchema>;
export type AutomationLog = typeof automationLogs.$inferSelect;

// Types de triggers disponibles
export const AUTOMATION_TRIGGER_TYPES = [
  "task_status_change",
  "task_created",
  "task_assigned",
  "publication_status_change",
  "date_reached",
  "backlink_alert",
] as const;

// Types d'actions disponibles
export const AUTOMATION_ACTION_TYPES = [
  "send_email",
  "send_google_chat",
  "create_task",
  "update_task_status",
  "sync_calendar",
  "create_notification",
] as const;

// ============================================
// Rapport Client Automatique
// ============================================

export const clientReports = pgTable("client_reports", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(),
  reportType: varchar("report_type").notNull().default("monthly"), // weekly, monthly
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
  data: jsonb("data"), // Données du rapport (KPIs, graphiques, etc.)
  pdfPath: text("pdf_path"), // Chemin du PDF généré
  status: varchar("status").default("draft"), // draft, generated, sent
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertClientReportSchema = createInsertSchema(clientReports).omit({
  id: true,
  createdAt: true,
});

export type InsertClientReport = z.infer<typeof insertClientReportSchema>;
export type ClientReport = typeof clientReports.$inferSelect;

// ============================================
// WordPress Multi-Sites Manager
// ============================================

// Configuration des sites WordPress par client
export const wordpressSites = pgTable("wordpress_sites", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id"), // Nullable pour sites globaux
  name: varchar("name").notNull(), // Nom du site
  siteUrl: varchar("site_url").notNull(), // URL du site WordPress
  apiUrl: varchar("api_url").notNull(), // URL de l'API REST (généralement /wp-json/wp/v2)
  username: varchar("username"), // Utilisateur WordPress (Application Password)
  applicationPassword: text("application_password"), // Mot de passe d'application (chiffré)
  acfSchema: jsonb("acf_schema"), // Schéma ACF importé (JSON export ACF)
  isActive: boolean("is_active").default(true),
  lastSyncAt: timestamp("last_sync_at"),
  syncStatus: varchar("sync_status").default("pending"), // pending, syncing, success, error
  syncError: text("sync_error"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Cache du contenu WordPress (pages, articles, CPT)
export const wordpressContent = pgTable("wordpress_content", {
  id: serial("id").primaryKey(),
  siteId: integer("site_id").notNull(), // Référence au site WordPress
  wpId: integer("wp_id").notNull(), // ID WordPress original
  postType: varchar("post_type").notNull(), // page, post, ou nom du CPT
  title: varchar("title").notNull(),
  slug: varchar("slug"),
  status: varchar("status").default("publish"), // publish, draft, pending, private
  wpModified: timestamp("wp_modified"), // Date de modification sur WordPress
  acfFields: jsonb("acf_fields"), // Champs ACF récupérés
  acfSchema: jsonb("acf_schema"), // Structure des champs ACF (types, labels)
  rawContent: text("raw_content"), // Contenu brut WordPress
  lastSyncAt: timestamp("last_sync_at"),
  syncStatus: varchar("sync_status").default("synced"), // synced, modified, pending_push, error
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Historique des modifications de contenu WordPress
export const wordpressContentHistory = pgTable("wordpress_content_history", {
  id: serial("id").primaryKey(),
  contentId: integer("content_id").notNull(),
  userId: varchar("user_id").notNull(),
  action: varchar("action").notNull(), // update, sync_from_wp, push_to_wp
  previousData: jsonb("previous_data"),
  newData: jsonb("new_data"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Types de contenu personnalisés découverts par site
export const wordpressPostTypes = pgTable("wordpress_post_types", {
  id: serial("id").primaryKey(),
  siteId: integer("site_id").notNull(),
  slug: varchar("slug").notNull(), // post, page, ou slug du CPT
  name: varchar("name").notNull(), // Nom affiché
  isBuiltin: boolean("is_builtin").default(false), // true pour post/page
  restBase: varchar("rest_base"), // Base de l'API REST
  supportsAcf: boolean("supports_acf").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWordpressSiteSchema = createInsertSchema(wordpressSites).omit({
  id: true,
  lastSyncAt: true,
  syncStatus: true,
  syncError: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWordpressContentSchema = createInsertSchema(wordpressContent).omit({
  id: true,
  lastSyncAt: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWordpressContentHistorySchema = createInsertSchema(wordpressContentHistory).omit({
  id: true,
  createdAt: true,
});

export const insertWordpressPostTypeSchema = createInsertSchema(wordpressPostTypes).omit({
  id: true,
  createdAt: true,
});

export type InsertWordpressSite = z.infer<typeof insertWordpressSiteSchema>;
export type WordpressSite = typeof wordpressSites.$inferSelect;
export type InsertWordpressContent = z.infer<typeof insertWordpressContentSchema>;
export type WordpressContent = typeof wordpressContent.$inferSelect;
export type InsertWordpressContentHistory = z.infer<typeof insertWordpressContentHistorySchema>;
export type WordpressContentHistory = typeof wordpressContentHistory.$inferSelect;
export type InsertWordpressPostType = z.infer<typeof insertWordpressPostTypeSchema>;
export type WordpressPostType = typeof wordpressPostTypes.$inferSelect;

// ============================================
// DRV (Demande de Rendez-vous) - Monthly Client Meetings
// ============================================

// Configuration globale DRV
export const drvSettings = pgTable("drv_settings", {
  id: serial("id").primaryKey(),
  isEnabled: boolean("is_enabled").default(true),
  assigneeEmail: varchar("assignee_email").notNull().default("johana@com-see.com"), // Commercial assigné
  defaultDayOfMonth: integer("default_day_of_month").default(15), // Jour par défaut du mois (1-28)
  reminderDaysBefore: integer("reminder_days_before").default(7), // Rappel X jours avant
  secondReminderDaysBefore: integer("second_reminder_days_before").default(1), // 2ème rappel
  taskTitleTemplate: varchar("task_title_template").default("DRV Mensuel - {{clientName}}"),
  taskDescriptionTemplate: text("task_description_template").default("Rendez-vous mensuel avec le client {{clientName}} (abonnement Platinum).\n\nObjectifs:\n- Point sur les performances\n- Suivi des projets en cours\n- Nouvelles opportunités"),
  subscriptionType: varchar("subscription_type").default("platinum"), // Type d'abonnement ciblé
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Suivi des DRV par client par mois
export const drvSchedule = pgTable("drv_schedule", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull(),
  year: integer("year").notNull(),
  month: integer("month").notNull(), // 1-12
  scheduledDate: timestamp("scheduled_date").notNull(), // Date prévue du DRV
  taskId: integer("task_id"), // Référence à la tâche créée
  status: varchar("status").default("pending"), // pending, scheduled, completed, cancelled
  reminderSentAt: timestamp("reminder_sent_at"), // 1er rappel envoyé
  secondReminderSentAt: timestamp("second_reminder_sent_at"), // 2ème rappel envoyé
  completedAt: timestamp("completed_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  unique().on(table.clientId, table.year, table.month),
]);

export const insertDrvSettingsSchema = createInsertSchema(drvSettings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDrvScheduleSchema = createInsertSchema(drvSchedule).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertDrvSettings = z.infer<typeof insertDrvSettingsSchema>;
export type DrvSettings = typeof drvSettings.$inferSelect;
export type InsertDrvSchedule = z.infer<typeof insertDrvScheduleSchema>;
export type DrvSchedule = typeof drvSchedule.$inferSelect;

// Configuration RDV par niveau d'abonnement
export const rdvConfigs = pgTable("rdv_configs", {
  id: serial("id").primaryKey(),
  subscriptionLevel: varchar("subscription_level").notNull(), // platinum, gold, silver, bronze
  label: varchar("label").notNull().default(""), // Nom affiché (ex: "Platinum - Mensuel")
  isEnabled: boolean("is_enabled").default(true),
  frequencyMonths: integer("frequency_months").notNull().default(1), // 1=mensuel, 3=trimestriel, 6=semestriel, 12=annuel
  defaultDayOfMonth: integer("default_day_of_month").default(15),
  assigneeEmail: varchar("assignee_email").notNull().default("johana@com-see.com"),
  reminderDaysBefore: integer("reminder_days_before").default(7),
  secondReminderDaysBefore: integer("second_reminder_days_before").default(1),
  taskTitleTemplate: varchar("task_title_template").default("RDV {{level}} - {{clientName}}"),
  taskDescriptionTemplate: text("task_description_template").default("Rendez-vous avec {{clientName}} (abonnement {{level}})."),
  googleChatWebhookUrl: text("google_chat_webhook_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRdvConfigSchema = createInsertSchema(rdvConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertRdvConfig = z.infer<typeof insertRdvConfigSchema>;
export type RdvConfig = typeof rdvConfigs.$inferSelect;

// ============================================
// Image Prompt Templates - AI Image Generation
// ============================================

export const imagePromptTemplates = pgTable("image_prompt_templates", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(), // Nom du template (ex: "Logo moderne")
  category: varchar("category").notNull().default("general"), // Catégorie: logo, illustration, photo, banner, etc.
  description: text("description"), // Description de l'utilisation
  promptTemplate: text("prompt_template").notNull(), // Template avec variables {{sujet}}, {{style}}, etc.
  negativePrompt: text("negative_prompt"), // Prompt négatif par défaut
  aspectRatio: varchar("aspect_ratio").default("1:1"), // Ratio: 1:1, 16:9, 9:16, 4:3, 3:4
  style: varchar("style"), // Style prédéfini (realistic, cartoon, etc.)
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertImagePromptTemplateSchema = createInsertSchema(imagePromptTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertImagePromptTemplate = z.infer<typeof insertImagePromptTemplateSchema>;
export type ImagePromptTemplate = typeof imagePromptTemplates.$inferSelect;

// Variables disponibles pour les templates d'images
export const IMAGE_PROMPT_VARIABLES = [
  { key: "{{sujet}}", label: "Sujet", description: "Le sujet principal de l'image" },
  { key: "{{style}}", label: "Style", description: "Style artistique (réaliste, cartoon, etc.)" },
  { key: "{{couleurs}}", label: "Couleurs", description: "Palette de couleurs souhaitée" },
  { key: "{{ambiance}}", label: "Ambiance", description: "Ambiance générale (lumineux, sombre, etc.)" },
  { key: "{{arriere_plan}}", label: "Arrière-plan", description: "Description de l'arrière-plan" },
  { key: "{{format}}", label: "Format", description: "Type de format (portrait, paysage, etc.)" },
  { key: "{{client}}", label: "Client", description: "Nom du client" },
  { key: "{{marque}}", label: "Marque", description: "Nom de la marque" },
] as const;

// Catégories de templates d'images
export const IMAGE_PROMPT_CATEGORIES = [
  { value: "logo", label: "Logo" },
  { value: "illustration", label: "Illustration" },
  { value: "photo", label: "Photo produit" },
  { value: "banner", label: "Bannière" },
  { value: "social", label: "Réseaux sociaux" },
  { value: "infographic", label: "Infographie" },
  { value: "general", label: "Général" },
] as const;

// ============================================
// Batch Image Collaboration Sessions
// ============================================

export const batchImageSessions = pgTable("batch_image_sessions", {
  id: varchar("id").primaryKey(), // UUID unique pour la session
  name: varchar("name").notNull(),
  ownerId: varchar("owner_id").notNull(),
  config: jsonb("config").notNull(), // ConfigParams (format, basePrompt, negativePrompt)
  templates: jsonb("templates").notNull(), // TemplateConfig[]
  themes: jsonb("themes").notNull(), // Theme[]
  compositions: jsonb("compositions").notNull(), // Composition[]
  generatedPrompts: jsonb("generated_prompts"), // GeneratedPrompt[]
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const batchImageSessionParticipants = pgTable("batch_image_session_participants", {
  id: serial("id").primaryKey(),
  sessionId: varchar("session_id").notNull(),
  userId: varchar("user_id").notNull(),
  role: varchar("role").notNull().default("editor"), // owner, editor, viewer
  joinedAt: timestamp("joined_at").defaultNow(),
  lastActiveAt: timestamp("last_active_at").defaultNow(),
}, (table) => [
  unique().on(table.sessionId, table.userId),
]);

export const insertBatchImageSessionSchema = createInsertSchema(batchImageSessions).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertBatchImageSessionParticipantSchema = createInsertSchema(batchImageSessionParticipants).omit({
  id: true,
  joinedAt: true,
  lastActiveAt: true,
});

export type InsertBatchImageSession = z.infer<typeof insertBatchImageSessionSchema>;
export type BatchImageSession = typeof batchImageSessions.$inferSelect;
export type InsertBatchImageSessionParticipant = z.infer<typeof insertBatchImageSessionParticipantSchema>;
export type BatchImageSessionParticipant = typeof batchImageSessionParticipants.$inferSelect;

// API Keys for external integrations
export const apiKeys = pgTable("api_keys", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  key: varchar("key").notNull().unique(),
  keyPrefix: varchar("key_prefix").notNull(), // Premiers caractères pour identification
  description: text("description"),
  createdById: varchar("created_by_id").notNull(),
  permissions: jsonb("permissions").default([]), // ['read', 'write', 'admin']
  lastUsedAt: timestamp("last_used_at"),
  expiresAt: timestamp("expires_at"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  revokedAt: timestamp("revoked_at"),
});

export const insertApiKeySchema = createInsertSchema(apiKeys).omit({
  id: true,
  createdAt: true,
  lastUsedAt: true,
  revokedAt: true,
});

export type InsertApiKey = z.infer<typeof insertApiKeySchema>;
export type ApiKey = typeof apiKeys.$inferSelect;

// ============================================
// IMAGE GENERATION SYSTEM - Brand Kit & Templates
// ============================================

// Brand Kit - Écran 1
export const imageBrandKits = pgTable("image_brand_kits", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  palette: jsonb("palette").default([]), // Array of hex colors
  ambiance: text("ambiance"), // Description de l'ambiance
  materials: jsonb("materials").default([]), // Matériaux récurrents (strings)
  realismLevel: varchar("realism_level").notNull().default("photo"), // photo, 3d, illustration
  forbidden: jsonb("forbidden").default([]), // Interdits (checkbox items)
  forbiddenCustom: text("forbidden_custom"), // Interdits texte libre
  brandTone: jsonb("brand_tone").default([]), // 3-5 adjectifs
  isDefault: boolean("is_default").default(false),
  createdById: varchar("created_by_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Styles - Écran 2
export const imageStyles = pgTable("image_styles", {
  id: serial("id").primaryKey(),
  brandKitId: integer("brand_kit_id").references(() => imageBrandKits.id),
  name: varchar("name").notNull(),
  description: text("description"),
  vocabularyBlock: text("vocabulary_block").notNull(), // Bloc de vocabulaire (ex: "editorial, soft studio light...")
  rules: jsonb("rules").default([]), // Règles spécifiques
  negatives: text("negatives"), // Négatifs spécifiques au style
  color: varchar("color").default("#6366F1"), // Couleur de la card
  order: integer("order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Formats - Écran 3
export const imageFormats = pgTable("image_formats", {
  id: serial("id").primaryKey(),
  brandKitId: integer("brand_kit_id").references(() => imageBrandKits.id),
  name: varchar("name").notNull(), // Ex: "Hero Desktop", "Card Mobile"
  ratio: varchar("ratio").notNull(), // Ex: "16:9", "1:1", "9:16"
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  subjectPlacement: varchar("subject_placement").default("center"), // left, right, center
  safeAreaTop: integer("safe_area_top").default(0), // en %
  safeAreaRight: integer("safe_area_right").default(0),
  safeAreaBottom: integer("safe_area_bottom").default(0),
  safeAreaLeft: integer("safe_area_left").default(0),
  depthOfField: varchar("depth_of_field"), // shallow, medium, deep (si photo)
  additionalRules: text("additional_rules"),
  order: integer("order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Templates - Écran 4
export const imageTemplates = pgTable("image_templates", {
  id: serial("id").primaryKey(),
  brandKitId: integer("brand_kit_id").references(() => imageBrandKits.id),
  name: varchar("name").notNull(),
  type: varchar("type").notNull(), // hero, bandeau, card, icon, packshot, background
  promptStructure: text("prompt_structure").notNull(), // Structure du prompt avec variables {{sujet}}, {{contexte}}
  compositionRules: jsonb("composition_rules").default({}), // Règles par format
  negatives: text("negatives"), // Négatifs standard
  variables: jsonb("variables").default([]), // Liste des variables disponibles
  variants: jsonb("variants").default([]), // Liste des variantes possibles
  description: text("description"),
  order: integer("order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Pages - Écran 5
export const imagePages = pgTable("image_pages", {
  id: serial("id").primaryKey(),
  brandKitId: integer("brand_kit_id").references(() => imageBrandKits.id),
  slug: varchar("slug").notNull(),
  name: varchar("name").notNull(),
  theme: text("theme"), // Thème de la page
  promise: text("promise"), // Promesse
  cta: varchar("cta"), // Call to action
  persona: text("persona"), // Persona cible
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Image Slots - Écran 5 (partie slots)
export const imageSlots = pgTable("image_slots", {
  id: serial("id").primaryKey(),
  pageId: integer("page_id").references(() => imagePages.id),
  name: varchar("name").notNull(),
  role: varchar("role").notNull(), // hero, illustration, icon, background, etc.
  formatId: integer("format_id").references(() => imageFormats.id),
  allowedStyleIds: jsonb("allowed_style_ids").default([]), // IDs des styles autorisés
  allowedTemplateIds: jsonb("allowed_template_ids").default([]), // IDs des templates autorisés
  constraints: jsonb("constraints").default({}), // Contraintes spécifiques
  order: integer("order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Generated Prompts - Historique des prompts générés
export const imageGeneratedPrompts = pgTable("image_generated_prompts", {
  id: serial("id").primaryKey(),
  slotId: integer("slot_id").references(() => imageSlots.id),
  templateId: integer("template_id").references(() => imageTemplates.id),
  styleId: integer("style_id").references(() => imageStyles.id),
  formatId: integer("format_id").references(() => imageFormats.id),
  variables: jsonb("variables").default({}), // Valeurs des variables
  finalPrompt: text("final_prompt").notNull(),
  negatives: text("negatives"),
  variants: jsonb("variants").default([]), // 3-5 variantes
  similarityScore: numeric("similarity_score"), // Score de similarité vs prompts existants
  imageUrl: text("image_url"), // URL de l'image générée
  status: varchar("status").default("draft"), // draft, generated, approved
  generatedById: varchar("generated_by_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas
export const insertImageBrandKitSchema = createInsertSchema(imageBrandKits).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertImageStyleSchema = createInsertSchema(imageStyles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertImageFormatSchema = createInsertSchema(imageFormats).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertImageTemplateSchema = createInsertSchema(imageTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertImagePageSchema = createInsertSchema(imagePages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertImageSlotSchema = createInsertSchema(imageSlots).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertImageGeneratedPromptSchema = createInsertSchema(imageGeneratedPrompts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
export type InsertImageBrandKit = z.infer<typeof insertImageBrandKitSchema>;
export type ImageBrandKit = typeof imageBrandKits.$inferSelect;
export type InsertImageStyle = z.infer<typeof insertImageStyleSchema>;
export type ImageStyle = typeof imageStyles.$inferSelect;
export type InsertImageFormat = z.infer<typeof insertImageFormatSchema>;
export type ImageFormat = typeof imageFormats.$inferSelect;
export type InsertImageTemplate = z.infer<typeof insertImageTemplateSchema>;
export type ImageTemplate = typeof imageTemplates.$inferSelect;
export type InsertImagePage = z.infer<typeof insertImagePageSchema>;
export type ImagePage = typeof imagePages.$inferSelect;
export type InsertImageSlot = z.infer<typeof insertImageSlotSchema>;
export type ImageSlot = typeof imageSlots.$inferSelect;
export type InsertImageGeneratedPrompt = z.infer<typeof insertImageGeneratedPromptSchema>;
export type ImageGeneratedPrompt = typeof imageGeneratedPrompts.$inferSelect;

// Image Page Models - Consolidated page templates
export const imagePageModels = pgTable("image_page_models", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  brandKitId: integer("brand_kit_id").references(() => imageBrandKits.id, { onDelete: "set null" }),
  pageConfig: jsonb("page_config").notNull().default({}),
  slotsConfig: jsonb("slots_config").notNull().default([]),
  createdById: varchar("created_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertImagePageModelSchema = createInsertSchema(imagePageModels).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertImagePageModel = z.infer<typeof insertImagePageModelSchema>;
export type ImagePageModel = typeof imagePageModels.$inferSelect;

// ========== ANALYTICS INTELLIGENCE ==========

export const analyticsConfigs = pgTable("analytics_configs", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  ga4PropertyId: varchar("ga4_property_id"),
  gscSiteUrl: varchar("gsc_site_url"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const analyticsSnapshots = pgTable("analytics_snapshots", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  dateFrom: varchar("date_from").notNull(),
  dateTo: varchar("date_to").notNull(),
  source: varchar("source").notNull().default("ga4"),
  sessions: integer("sessions"),
  users: integer("users"),
  newUsers: integer("new_users"),
  pageviews: integer("pageviews"),
  bounceRate: numeric("bounce_rate", { precision: 5, scale: 2 }),
  avgSessionDuration: numeric("avg_session_duration", { precision: 10, scale: 2 }),
  conversions: integer("conversions"),
  totalClicks: integer("total_clicks"),
  totalImpressions: integer("total_impressions"),
  avgCtr: numeric("avg_ctr", { precision: 5, scale: 4 }),
  avgPosition: numeric("avg_position", { precision: 5, scale: 2 }),
  topPages: jsonb("top_pages"),
  topQueries: jsonb("top_queries"),
  deviceBreakdown: jsonb("device_breakdown"),
  countryBreakdown: jsonb("country_breakdown"),
  rawData: jsonb("raw_data"),
  aiAnalysis: text("ai_analysis"),
  aiRecommendations: jsonb("ai_recommendations"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAnalyticsConfigSchema = createInsertSchema(analyticsConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAnalyticsSnapshotSchema = createInsertSchema(analyticsSnapshots).omit({
  id: true,
  createdAt: true,
});

export type InsertAnalyticsConfig = z.infer<typeof insertAnalyticsConfigSchema>;
export type AnalyticsConfig = typeof analyticsConfigs.$inferSelect;
export type InsertAnalyticsSnapshot = z.infer<typeof insertAnalyticsSnapshotSchema>;
export type AnalyticsSnapshot = typeof analyticsSnapshots.$inferSelect;

// ========== PLANNING MARKETING ==========

export const marketingPlans = pgTable("marketing_plans", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  title: varchar("title").notNull(),
  description: text("description"),
  month: varchar("month").notNull(),
  category: varchar("category").notNull().default("autre"),
  status: varchar("status").notNull().default("planned"),
  priority: varchar("priority").notNull().default("medium"),
  assigneeId: varchar("assignee_id"),
  startDate: timestamp("start_date"),
  dueDate: timestamp("due_date"),
  deadline: timestamp("deadline"),
  duration: integer("duration"),
  completed: boolean("completed").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMarketingPlanSchema = createInsertSchema(marketingPlans).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertMarketingPlan = z.infer<typeof insertMarketingPlanSchema>;
export type MarketingPlan = typeof marketingPlans.$inferSelect;

// ============================================
// Rank Tracker - Suivi de positions Google
// ============================================

export const keywordTrackers = pgTable("keyword_trackers", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id"),
  keyword: varchar("keyword").notNull(),
  targetDomain: varchar("target_domain").notNull().default(""),
  gscSiteUrl: varchar("gsc_site_url"),
  country: varchar("country").default("fr"),
  language: varchar("language").default("fr"),
  isActive: boolean("is_active").default(true),
  currentPosition: integer("current_position"),
  previousPosition: integer("previous_position"),
  lastCheckedAt: timestamp("last_checked_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const keywordRankingSnapshots = pgTable("keyword_ranking_snapshots", {
  id: serial("id").primaryKey(),
  trackerId: integer("tracker_id").notNull(),
  position: integer("position"),
  url: varchar("url"),
  title: varchar("title"),
  clicks: integer("clicks"),
  impressions: integer("impressions"),
  ctr: numeric("ctr", { precision: 5, scale: 4 }),
  dateRange: varchar("date_range"),
  checkedAt: timestamp("checked_at").defaultNow(),
});

export const insertKeywordTrackerSchema = createInsertSchema(keywordTrackers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const insertKeywordRankingSnapshotSchema = createInsertSchema(keywordRankingSnapshots).omit({
  id: true,
});

export type InsertKeywordTracker = z.infer<typeof insertKeywordTrackerSchema>;
export type KeywordTracker = typeof keywordTrackers.$inferSelect;
export type InsertKeywordRankingSnapshot = z.infer<typeof insertKeywordRankingSnapshotSchema>;
export type KeywordRankingSnapshot = typeof keywordRankingSnapshots.$inferSelect;

// ========== CHECKLIST QUALITÉ WP ==========

export const wpQualityAudits = pgTable("wp_quality_audits", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id"),
  name: varchar("name").notNull().default("Nouvel audit"),
  status: varchar("status").notNull().default("en_cours"), // en_cours, termine, envoye_client
  assigneeId: varchar("assignee_id"),
  checkData: jsonb("check_data").$type<Record<string, any>>().notNull().default({}),
  pages: jsonb("pages").$type<Array<{ id: string; name: string }>>().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertWpQualityAuditSchema = createInsertSchema(wpQualityAudits).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertWpQualityAudit = z.infer<typeof insertWpQualityAuditSchema>;
export type WpQualityAudit = typeof wpQualityAudits.$inferSelect;
