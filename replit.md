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