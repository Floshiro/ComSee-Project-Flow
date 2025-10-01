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