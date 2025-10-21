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