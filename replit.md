# Project Management Platform (ProjectFlow)

## Overview
ProjectFlow is a collaborative project management platform, inspired by ClickUp, designed to provide a comprehensive solution for teams to manage projects, tasks, and workflows. It emphasizes user experience and performance, aiming to streamline project management through robust features for task tracking, team collaboration, and workflow customization, including a sophisticated hierarchical structure from Spaces to Subtasks, and integrations for automation. The platform includes a secure vault for encrypted credentials, advanced CSV import capabilities, and customizable task statuses.

## User Preferences
Preferred communication style: Simple, everyday language.
Language: French interface required
Demo mode: Application must work immediately without authentication barriers
Product management: Products do not need price fields
Client management: Clients represent enterprises/companies, not individual users
ACF Mapping: Flexible per-project mapping - articles auto-mapped on generation, ready to publish immediately

## Recent Implementation Updates (Feb 7, 2026)
- **Analytics Intelligence** (`/analytics-intelligence`): Tableau de bord d'analyse des données Google Analytics (GA4) et Google Search Console avec préconisations IA
  - Configuration par client: GA4 Property ID et Search Console URL
  - Récupération automatique des métriques: sessions, utilisateurs, pages vues, taux de rebond, conversions, clics, impressions, CTR, position moyenne
  - Top pages, top requêtes, répartition par appareil et par pays
  - Snapshots historiques sauvegardés en base pour suivi dans le temps
  - Analyse IA (GPT-4o): résumé, analyse KPI avec statut, préconisations priorisées, opportunités et risques
  - Chat personnalisé: poser des questions libres sur les données analytics
  - Routes API: `/api/analytics/config`, `/api/analytics/fetch-data`, `/api/analytics/analyze`, `/api/analytics/analyze-custom`
  - Tables: `analytics_configs`, `analytics_snapshots`
- **Audits SEO en dossiers**: Vue arborescente Client > Projet > Audits avec dossiers dépliables, filtrage par projet, basculement vue liste/dossiers

## Previous Updates (Jan 20, 2026)
- **Batch Image Generator avec DALL-E 3 et Google Drive** (`/batch-image-generator` ou `/image-prompts`): Outil complet de génération en lot
  - Import de fichiers Excel avec structure spécifique (Config, Thèmes, Compositions, Templates)
  - Configuration globale: prompt de base, prompt négatif, format d'image (1:1, 16:9, 9:16)
  - Gestion des thèmes avec zone, sujet, template (A/B/C/D) et notes
  - Compositions/variations multiples (4 par défaut) pour chaque thème
  - **Génération d'images DALL-E 3**: Génération automatique via API OpenAI
  - **Upload Google Drive**: Stockage automatique des images générées sur Drive avec liens de partage
  - Indicateurs de statut par prompt (en attente, génération, terminé, erreur)
  - Génération individuelle ou en batch avec barre de progression
  - Export CSV et Excel avec métadonnées complètes
  - **Collaboration temps réel**: Sessions partagées avec WebSocket pour travail multi-utilisateurs
  - Structure basée sur le modèle "4 photos par acte" pour cliniques esthétiques
  - Routes API: `/api/image-generation/generate`, `/api/image-generation/generate-and-upload`, `/api/image-generation/batch-generate`
  - Services: `GoogleDriveService` pour upload et gestion de dossiers Drive

## Previous Updates (Jan 19, 2026)
- **Image Prompt Templates** (`/admin/image-prompts`): Système de création de prompts variables pour la génération d'images IA
  - Templates avec variables dynamiques ({{sujet}}, {{style}}, {{couleurs}}, {{ambiance}}, etc.)
  - Catégories: Logo, Illustration, Photo produit, Bannière, Réseaux sociaux, Infographie
  - Configuration du format (1:1, 16:9, 9:16, 4:3, 3:4), style prédéfini, et prompt négatif
  - Détection automatique des variables dans le template
  - Composant ImageGenerator pour utiliser les templates avec remplissage des variables
  - Validation côté client et serveur avec schéma Zod

## Previous Updates (Jan 7, 2026)
- **Chiffrement des tokens Google**: Les tokens Google OAuth (access/refresh) sont maintenant chiffrés avec AES-256-GCM avant stockage en base de données. Protection contre double-chiffrement et rétro-compatibilité avec tokens existants.
- **Système de file d'attente (Job Queue)**: File d'attente en mémoire avec retry automatique pour les opérations asynchrones (sync Google Calendar, envoi emails, notifications Google Chat). Handlers enregistrés au démarrage du serveur.
- **Backlinks Manager** (`/backlinks`): Suivi complet des backlinks par client avec statistiques (DA, PA, spam score), alertes automatiques (liens perdus/cassés), vérification des liens, et interface de gestion CRUD.
- **SEO Performance Hub** (`/seo-analytics`): Dashboard analytique avec graphiques Recharts pour clics, impressions, position moyenne, CTR. Intégration des données KPI et backlinks par client.
- **Workflow Automation Builder** (`/automation`): Interface no-code pour créer des automatisations. Triggers: changement statut tâche/publication, nouvelle tâche, date atteinte, alerte backlink. Actions: email, Google Chat, création tâche, sync calendrier.
- **Rapports clients PDF** (`/api/client-reports`): Génération automatique de rapports SEO avec PDFKit. Données KPI, backlinks, et statistiques par période (hebdomadaire/mensuel).

## Previous Updates (Dec 23, 2025)
- **AI Prompts Administration**: New admin page `/admin/ai-prompts` to manage all ChatGPT prompts used throughout the application
  - Categories: SEO, contenu, wireframe, général
  - Configurable system prompts and user prompt templates with variables ({{keyword}}, {{context}}, etc.)
  - Model selection (GPT-4o, GPT-4o-mini, GPT-4-turbo) and temperature settings
  - Default prompts seeded for article ideas, article generation, meta descriptions, and wireframe content
- **Mapping ACF Restructured**: UI now shows ALL ACF fields from imported WordPress JSON (not limited to 4 fixed fields)
- **Auto-Mapping on Article Generation**: When an article is generated, it's automatically populated with ACF values based on the configured mapping
- **Pre-mapped for Publishing**: Generated articles have acfValues pre-filled, requiring no additional setup before publishing to WordPress
- **Flexible Configuration**: Each project can have its own ACF mapping configuration per client

## System Architecture
### UI/UX Decisions
- **Framework**: React with TypeScript, Vite for building.
- **State Management**: TanStack Query (React Query).
- **UI Framework**: Radix UI components with Tailwind CSS for styling and responsiveness.
- **Routing**: Wouter.
- **Form Management**: React Hook Form with Zod validation.
- **Theming**: Dark/Light mode switching.
- **Views**: Multiple task views (List, Kanban, Calendar).
- **Branding**: Official logo and custom brand color palette integration.
- **Navigation**: Dynamic sidebar menu loaded from database with role-based filtering and hierarchical structure.

### Technical Implementations
- **Backend**: Node.js with Express framework, TypeScript, ES modules.
- **Database**: PostgreSQL with Drizzle ORM (Drizzle Kit for migrations), connected via Neon Database serverless.
- **Authentication**: Replit Auth with OpenID Connect, using Express sessions and a PostgreSQL store.
- **File Uploads**: Multer for handling attachments.
- **Core Features**:
    - **Authentication System**: Replit Auth, PostgreSQL-backed sessions, automatic user provisioning, role-based access (Admin, Collaborator, Client).
    - **Project Management**: Hierarchical structure (Spaces > Projects > Lists > Tasks > Subtasks), full CRUD for tasks with priority, status, comments, files, and labels. Comprehensive activity tracking.
    - **Custom Status Management**: Space/project-level custom statuses with color selection and drag-and-drop reordering, fully integrated into task views.
    - **Team Management**: Member editing, deletion, and invitation system with role-based permissions and email notifications.
    - **Client Management**: Client-project and client-task relationships, inline client creation, client propagation on project updates, and automatic client inheritance for tasks.
    - **CSV Import**: Bulk task import and client-product import functionality from CSV files with automatic webhook triggers, activity tracking, and hierarchical support.
    - **Secure Vault**: Encrypted credentials storage (AES-256-GCM) with admin-only access, PIN verification, and audit logging.
    - **Email-to-Task Integration**: Automatic conversion of incoming emails into tasks via Make.com webhooks with HMAC SHA256 security and deduplication.
    - **WordPress Publication**: Manual WordPress publication workflow with Advanced Custom Fields (ACF) support, allowing admin configuration before publishing.
    - **ACF Field Mapping**: Dynamic interface showing ALL ACF fields from the imported WordPress JSON file. Allows admins to map each ACF field to an article field (title, meta title, meta description, content). Auto-generated articles are automatically pre-mapped with configured ACF values - making them ready to publish without additional configuration.
    - **SEO Content Calendar**: Editable planning grid for Gold/Platinum clients showing months across columns and clients in rows. Features inline text editing with 500ms debounce auto-save, atomic mutation handling to prevent race conditions, and automatic flush of pending edits on year changes or navigation. Built with React Query for optimistic updates and reliable data persistence.
    - **SEO Tools Hub**: Centralized dashboard for SEO tools including:
        - **Articles Generator**: AI-powered article generation with keyword targeting, idea generation, and full HTML content creation
        - **Traffic Ciblé** (Planned): Traffic analysis and optimization using Spark Traffic API integration
        - **Back Link Manager** (Planned): Backlink tracking and management system
    - **Dynamic Menu Administration**: Hierarchical menu configuration system allowing admins to manage sidebar navigation dynamically. Features include type-based items (link/section), role-based visibility (admin/collaborator/client), custom ordering, and Lucide icon selection. Menu items are stored in the database with server-side role filtering for security.

### System Design Choices
- **Data Flow**: Frontend (React Query) communicates with backend (Express) via authenticated API calls. Backend performs database operations via Drizzle ORM. React Query manages caching and optimistic updates.
- **Real-time Updates**: Achieved through React Query's refetching mechanisms and optimistic updates.
- **Deployment**: Vite for frontend static assets, ESBuild for backend bundling. Single Node.js process serving both.
- **Environment Configuration**: Managed via environment variables.

## External Dependencies
- **Database**:
    - `@neondatabase/serverless`
    - `drizzle-orm`
    - `drizzle-kit`
- **Frontend/State Management**:
    - `@tanstack/react-query`
    - `@radix-ui/react-*`
    - `tailwindcss`
    - `react-big-calendar`
- **Authentication & Security**:
    - `passport`
    - `openid-client`
    - `express-session`
    - `connect-pg-simple`
- **Email Services**:
    - `SendGrid`
    - `Mailgun`
- **Automation/Integration**:
    - `Google Calendar API`
    - `Make.com` (via Webhooks)
    - `Spark Traffic API` (Planned for Traffic Ciblé tool)
- **Development Tools**:
    - `tsx`
    - `vite`
    - `@replit/vite-plugin-*`
- **CSV Parsing**:
    - `papaparse`