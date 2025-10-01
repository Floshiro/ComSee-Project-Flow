# Project Management Platform (ProjectFlow)

## Overview
ProjectFlow is a collaborative project management platform inspired by ClickUp, designed to offer a comprehensive solution for teams to manage projects, tasks, and workflows. It prioritizes user experience and performance, featuring a React-based frontend and a Node.js/Express backend with PostgreSQL and Drizzle ORM. The platform aims to streamline project management, offering robust features for task tracking, team collaboration, and workflow customization, including a sophisticated hierarchical structure from Spaces to Subtasks, and integrations for automation.

## User Preferences
Preferred communication style: Simple, everyday language.
Language: French interface required
Demo mode: Application must work immediately without authentication barriers
Product management: Products do not need price fields
Client management: Clients represent enterprises/companies, not individual users

## System Architecture
### UI/UX Decisions
- **Framework**: React with TypeScript
- **Build Tool**: Vite
- **State Management**: TanStack Query (React Query)
- **UI Framework**: Radix UI components with Tailwind CSS for styling and responsiveness
- **Routing**: Wouter
- **Form Management**: React Hook Form with Zod validation
- **Theming**: Dark/Light mode switching
- **Views**: Multiple task views (List, Kanban, Calendar)
- **Branding**: Integrated official logo and custom brand color palette.

### Technical Implementations
- **Backend**: Node.js with Express framework, TypeScript, ES modules.
- **Database**: PostgreSQL with Drizzle ORM for type-safe schema and migrations (Drizzle Kit), connected via Neon Database serverless.
- **Authentication**: Replit Auth with OpenID Connect, using Express sessions and a PostgreSQL store.
- **File Uploads**: Multer for handling attachments.
- **Core Features**:
    - **Authentication System**: Replit Auth integration, PostgreSQL-backed sessions, automatic user provisioning, role-based access (Admin, Collaborator, Client).
    - **Project Management**: Hierarchical structure (Spaces > Projects > Lists > Tasks > Subtasks), full CRUD for tasks with priority, status, comments, files, and labels. Comprehensive activity tracking.
    - **Custom Status Management**: Space/project-level custom statuses with color selection and drag-and-drop reordering.
    - **Team Management**: Full member editing, deletion, and invitation system with role-based permissions and email notifications.
    - **Assignment System**: Client-project and client-task relationships for comprehensive assignment management.
    - **Inline Client Creation**: Ability to create new clients directly within relevant modals.
    - **CSV Import**: Bulk task import functionality from CSV files with automatic webhook triggers and activity tracking.

### System Design Choices
- **Data Flow**: Frontend (React Query) communicates with backend (Express) via authenticated API calls. Backend performs database operations via Drizzle ORM. React Query manages caching and optimistic updates.
- **Real-time Updates**: Achieved through React Query's refetching mechanisms and optimistic updates.
- **Deployment**: Vite for frontend static assets, ESBuild for backend bundling. Single Node.js process serving both.
- **Environment Configuration**: Managed via environment variables for database, session secret, and authentication.

## External Dependencies
- **Database**:
    - `@neondatabase/serverless`
    - `drizzle-orm`
    - `drizzle-kit` (for migrations)
- **Frontend/State Management**:
    - `@tanstack/react-query`
    - `@radix-ui/react-*` (UI components)
    - `tailwindcss`
    - `react-big-calendar` (for calendar view)
- **Authentication & Security**:
    - `passport`
    - `openid-client`
    - `express-session`
    - `connect-pg-simple`
- **Email Services**:
    - `SendGrid` (via API integration for invitations)
    - `Mailgun` (via API integration for invitations)
- **Automation/Integration**:
    - `Google Calendar API` (for event synchronization)
    - `Make.com` (via Webhooks for automation and event handling)
- **Development Tools**:
    - `tsx`
    - `vite`
    - `@replit/vite-plugin-*`

## Recent Changes

```
- October 1, 2025. Custom Status Database Persistence Implementation
  - MAJOR FEATURE: Implemented full database persistence for custom statuses with PostgreSQL integration
  - Backend implementation:
    * Added complete CRUD methods to IStorage interface (server/storage.ts): getCustomStatuses, getCustomStatus, createCustomStatus, updateCustomStatus, deleteCustomStatus
    * Implemented DatabaseStorage methods (server/db.ts) using Drizzle ORM with proper ordering by position
    * Created custom_statuses table in PostgreSQL with snake_case column names (is_default, space_id, project_id, created_at, updated_at)
    * Added performance indexes: idx_custom_statuses_space_id, idx_custom_statuses_project_id, idx_custom_statuses_project_id_position
  - API routes enhancements (server/routes.ts):
    * Replaced hardcoded demo data with real database operations via storage layer
    * Added GET /api/custom-statuses/:id endpoint for fetching individual statuses
    * Implemented Zod validation using insertCustomStatusSchema for POST and PUT requests (.partial() for updates)
    * Added proper 404 error handling for non-existent status IDs in GET/:id, PUT/:id, DELETE/:id
    * Added 400 error responses for validation failures with detailed Zod error messages
  - Database schema:
    * Table: custom_statuses with columns: id (serial PK), name, color (default #6366F1), position (default 0), is_default (default false), space_id (FK), project_id (FK), created_at, updated_at
    * Foreign key constraints with ON DELETE CASCADE to spaces and projects tables
    * Three indexes for optimal query performance on space_id, project_id, and (project_id, position)
  - End-to-end validation:
    * Automated Playwright test confirms complete CRUD lifecycle
    * Creation: POST /api/custom-statuses returns 201 with new status
    * Display: Statuses render in UI with correct colors and names
    * Update: PUT /api/custom-statuses/:id updates name and color, pre-fills form correctly
    * Persistence: Page reload maintains all custom statuses from database
    * Deletion: DELETE /api/custom-statuses/:id removes status with confirmation dialog
    * All operations trigger proper React Query cache invalidation and toast notifications
  - Technical improvements:
    * Follows existing codebase patterns for CRUD operations and error handling
    * Type-safe operations with TypeScript interfaces and Drizzle ORM
    * Consistent with other resource management (projects, spaces, tasks)
    * Proper validation layer prevents invalid data from reaching database
  - Files modified: server/storage.ts, server/db.ts, server/routes.ts, shared/schema.ts (already had schema)

- October 1, 2025. Complete Project Editing Implementation & Bug Fixes
  - MAJOR FEATURE: Implemented complete project editing functionality with comprehensive bug fixes
  - Frontend changes (ProjectDetail.tsx):
    * Added "Modifier" button with Settings icon (data-testid="edit-project-button")
    * Fixed critical bug: added missing queryFn to project useQuery - was causing project.id to be undefined
    * Project now loads correctly via GET /api/projects/:id with all fields including ID
    * Integrated ProjectModal in edit mode with proper prop passing
  - Frontend changes (ProjectModal.tsx):
    * Enhanced formData state to include project.id field for reliable edit mode detection
    * Added comprehensive useEffect to synchronize formData when modal opens or project changes
    * Fixed form pre-filling: fields now correctly populate with project data in edit mode
    * Fixed critical bug: handleSubmit now uses formData.id (not project.id) to detect edit mode
    * formData.id persists through component remounts, ensuring PUT /api/projects/:id is sent correctly
    * Added key={project?.id || 'new'} to DialogContent to force remount when switching projects
    * Comprehensive cache invalidation: ['/api/projects'], ['/api/projects', id], ['/api/projects', id, 'tasks']
    * Removed verbose debug console logs for cleaner production code
  - Backend changes (server/routes.ts):
    * Fixed client creation with empty email: empty strings now converted to undefined before insertion
    * Prevents PostgreSQL unique constraint violations (NULL allows multiple, empty string doesn't)
    * Removed duplicate POST /api/clients route that was causing conflicts
    * Enhanced error handling for email uniqueness with French error messages (code 23505)
    * Applied sanitization to both POST /api/clients and PATCH /api/clients/:id
  - End-to-end validation:
    * Automated Playwright test confirms complete flow works correctly
    * Project loads with correct ID from GET /api/projects/:id
    * Modal pre-fills all fields correctly in edit mode
    * Submit sends PUT /api/projects/:id (not POST /api/projects)
    * UI updates immediately without page refresh
    * Changes persist correctly after page reload
    * Client creation without email works without errors
  - Technical improvements:
    * Fixed data fetching pattern with explicit queryFn for single-item queries
    * Improved form state management to handle component lifecycle correctly
    * Enhanced React Query cache invalidation strategy for immediate UI updates
  - Files modified: client/src/pages/ProjectDetail.tsx, client/src/components/ProjectModal.tsx, server/routes.ts

- October 1, 2025. Enhanced Comment Deletion Permissions
  - Extended comment deletion permissions to allow administrators to delete any comment
  - Modified CommentSection.tsx to display delete button for:
    * Comment authors (can delete their own comments)
    * Admin users (can delete any comment on projects, tasks, or subtasks)
  - Edit button remains restricted to comment authors only
  - Backend already supported admin deletion (server/routes.ts line 884-886)
  - Frontend now aligns with backend permission model
  - Files modified: client/src/components/CommentSection.tsx

- September 30, 2025. Fixed "Mes Tâches" Task Assignment Visibility
  - CRITICAL FIX: Resolved issue where assigned tasks were not appearing in "Mes Tâches" section
  - Backend corrections:
    * Fixed /api/tasks to use req.session.userId instead of hardcoded "demo-user"
    * Added new storage method getTasksByAssignee(userId) for direct task retrieval by assigneeId
    * Implemented in DatabaseStorage with optimized SQL query
    * Added /api/auth/me endpoint as alias to /api/auth/user for frontend compatibility
  - Frontend corrections:
    * Removed redundant client-side filtering in MyTasks.tsx (backend now handles filtering)
    * Simplified React Query enabled condition from `!!user && !!user.id` to `!!user`
    * Tasks now display directly from API response without transformation
  - Validated with automated end-to-end testing: 3 assigned tasks correctly displayed with accurate statistics
  - Files modified: server/routes.ts, server/storage.ts, server/db.ts, client/src/pages/MyTasks.tsx

- September 30, 2025. CSV Task Import Feature
  - Added bulk task import functionality from CSV files
  - Supports CSV format with columns: titre, description, statut, priorité, assigné, liste
  - Smart column mapping supporting both French and English headers
  - Server-side CSV parsing with validation and error reporting per line
  - Automatic user and list mapping by name/email
  - Created ImportCSVModal component with file upload and result display
  - Integrated "Importer CSV" button in project detail page
  - Each imported task triggers webhooks for external integrations (Make.com, etc.)
  - Activity tracking for all imported tasks
  - React Query cache invalidation for instant UI updates
  - End-to-end tested with automated Playwright validation
```