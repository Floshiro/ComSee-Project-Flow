# Project Management Platform (ProjectFlow)

## Overview
ProjectFlow is a collaborative project management platform, inspired by ClickUp, designed to provide a comprehensive solution for teams to manage projects, tasks, and workflows. It emphasizes user experience and performance, aiming to streamline project management through robust features for task tracking, team collaboration, and workflow customization, including a sophisticated hierarchical structure from Spaces to Subtasks, and integrations for automation. The platform includes a secure vault for encrypted credentials, advanced CSV import capabilities, and customizable task statuses.

## User Preferences
Preferred communication style: Simple, everyday language.
Language: French interface required
Demo mode: Application must work immediately without authentication barriers
Product management: Products do not need price fields
Client management: Clients represent enterprises/companies, not individual users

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
    - **Assignment System**: Client-project and client-task relationships.
    - **Inline Client Creation**: Ability to create new clients directly within relevant modals.
    - **CSV Import**: Bulk task import functionality from CSV files with automatic webhook triggers, activity tracking, and hierarchical support for both project and template tasks.
    - **Secure Vault**: Encrypted credentials storage (AES-256-GCM) with admin-only access, PIN verification, audit logging, and on-demand password decryption.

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
- **Development Tools**:
    - `tsx`
    - `vite`
    - `@replit/vite-plugin-*`

## Recent Changes

### Client-Product CSV Import (November 6, 2025)
Implemented bulk client-product import system to allow mass importing client data and automatic product associations from CSV files.

#### Features Implemented
1. **CSV Import Route**
   - POST /api/clients/import-csv endpoint accepting multipart/form-data
   - Uses papaparse for CSV parsing with semicolon (;) delimiter
   - Automatic file cleanup after processing

2. **Client Creation/Update Logic**
   - Automatically creates new clients from "Task Name" column
   - Updates existing clients if name matches (case-sensitive)
   - Performance optimized with client cache (O(n) instead of O(n²))

3. **Product Auto-Assignment**
   - Supports 9 product columns: Site, Abonnement, Community, Social Ads, Google Ads, Pack Wedoor, Pack Réputation, SEO, Pack Print
   - Creates products if they don't exist (by name)
   - Automatically assigns products to clients when cell has a value
   - Cell value stored as "notes" in clientProducts relationship

4. **Frontend UI**
   - Import button in Clients page header with Upload icon
   - Modal dialog for file selection with drag-and-drop support
   - Selected file name preview
   - Success toast showing import statistics (clients created, products assigned)
   - Automatic cache invalidation and list refresh after import

5. **Performance Optimizations**
   - Preloads all clients and products into Map cache before processing
   - Single database query for each entity type
   - Avoids O(n²) complexity from repeated queries in loop

#### Technical Implementation
- **Backend Route**: server/routes.ts line 731 - POST /api/clients/import-csv
- **Dependencies**: papaparse for CSV parsing, multer for file uploads, fs for file operations
- **Frontend UI**: client/src/pages/Clients.tsx - Import modal and mutation
- **Cache Strategy**: Map<string, any> for clients and Map<string, number> for products

#### CSV Format
- Delimiter: semicolon (;)
- Required column: "Task Name" (client name)
- Optional product columns (exact names):
  - "Site (drop down)"
  - "Abonnement (drop down)"
  - "Community (short text)"
  - "Social Ads"
  - "Google Ads"
  - "Pack Wedoor (short text)"
  - "Pack Réputation (short text)"
  - "SEO (short text)"
  - "Pack Print (short text)"

#### Test Results
- ✅ Successfully imported 121 clients (3 created, 116 updated)
- ✅ 11 product assignments created
- ✅ Performance optimized with cache strategy
- ✅ End-to-end test validated with real CSV file

Files modified: server/routes.ts, client/src/pages/Clients.tsx

### WordPress Manual Publication with ACF Support (November 6, 2025)
Implemented manual WordPress publication workflow with Advanced Custom Fields (ACF) support, replacing automatic publication to allow admin configuration before publishing.

#### Features Implemented
1. **ACF Configuration Storage**
   - New table `acf_configurations` with JSONB field for flexible storage of ACF field definitions per client
   - Supports WordPress ACF JSON export format for easy configuration import
   - One configuration per client (unique constraint on clientId)

2. **Manual Publication Workflow**
   - Disabled automatic publication in `generateCompleteArticle()` - articles now stop at "validated" status
   - New route POST /api/seo/articles/:id/publish for manual publication with ACF field values
   - Admin must explicitly trigger publication via "Publier" button in Articles tab

3. **ACF Configuration Management**
   - GET /api/seo/acf-config/:clientId - Retrieve ACF configuration for a client
   - POST /api/seo/acf-config/:clientId - Save/update ACF configuration from uploaded JSON
   - WordPress tab includes file upload for ACF JSON export with preview of loaded configuration

4. **Dynamic ACF Fields in Publication Modal**
   - Publication modal dynamically renders form fields based on ACF configuration
   - Supports text, textarea, and URL field types with proper input components
   - Displays field labels, instructions, and required indicators from ACF config
   - Collected ACF values sent to WordPress REST API during publication

5. **WordPress Service Enhancement**
   - `wordpressService.publishArticle()` enhanced to accept optional `acfValues` parameter
   - ACF values added to WordPress post data as `acf` field for REST API integration
   - Maintains backward compatibility with non-ACF publications

#### Technical Implementation
- **Database Schema**: `acf_configurations` table in shared/schema.ts with jsonb field
- **Backend Routes**: server/seoRoutes.ts - ACF config routes and enhanced publish route
- **WordPress Service**: server/wordpressService.ts - ACF parameter support
- **Frontend UI**: client/src/pages/SeoContent.tsx - ACF upload in WordPressTab, dynamic fields in ArticlesTab publication modal
- **Type Safety**: Full TypeScript support with proper type annotations

#### Workflow
1. Admin uploads ACF JSON export in WordPress tab
2. Configuration saved to database for client
3. Article generated via existing SEO workflow (stops at "validated" status)
4. Admin clicks "Publier" button in Articles tab
5. Modal displays dynamically generated ACF fields based on client configuration
6. Admin fills ACF field values
7. Article published to WordPress with ACF fields
8. Article status updated to "published" with WordPress post ID and URL

Files modified: shared/schema.ts, server/seoRoutes.ts, server/wordpressService.ts, client/src/pages/SeoContent.tsx

### Client Propagation and Auto-Inheritance (October 21, 2025)
Implemented comprehensive client management system for seamless project-task client relationships:

#### Features Implemented
1. **Client Propagation on Project Update**
   - When a project's client is changed via PUT /api/projects/:id, all tasks in the project automatically inherit the new client
   - Uses bulk update `updateProjectTasksClient(projectId, clientId)` for efficiency
   - Creates detailed activity log entries tracking client changes (add/change/remove)

2. **Auto-Inheritance on Task Creation**
   - When creating a task without specifying clientId, it automatically inherits the project's client
   - Implementation: POST /api/tasks fetches parent project and applies project.clientId to new task
   - Preserves explicit clientId overrides when provided

3. **Partial Update Safety**
   - Fixed bug where updating project without clientId field would nullify all task clients
   - Now checks `'clientId' in req.body` before triggering propagation
   - Ensures updating project name/description/etc doesn't affect task client assignments

#### Technical Implementation
- **Database Method**: `updateProjectTasksClient()` in server/db.ts - single bulk UPDATE for all project tasks
- **API Route**: PUT /api/projects/:id enhanced with client change detection and propagation
- **API Route**: POST /api/tasks enhanced with automatic project client inheritance
- **Activity Tracking**: Descriptive messages for assign/change/remove client scenarios

#### Test Coverage
- ✅ Tasks auto-inherit project client on creation
- ✅ Changing project client propagates to all tasks
- ✅ Updating project name/description preserves task clients
- ✅ Activity log tracks all client changes

Files modified: server/routes.ts, server/db.ts, server/storage.ts