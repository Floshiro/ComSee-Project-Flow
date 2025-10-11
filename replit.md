# Project Management Platform (ProjectFlow)

## Overview
ProjectFlow is a collaborative project management platform, inspired by ClickUp, designed to provide a comprehensive solution for teams to manage projects, tasks, and workflows. It emphasizes user experience and performance, featuring a React-based frontend and a Node.js/Express backend with PostgreSQL and Drizzle ORM. The platform aims to streamline project management through robust features for task tracking, team collaboration, and workflow customization, including a sophisticated hierarchical structure from Spaces to Subtasks, and integrations for automation.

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
- **Database**: PostgreSQL with Drizzle ORM (Drizzle Kit for migrations), connected via Neon Database serverless.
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
    - **Secure Vault**: Encrypted credentials storage (AES-256-GCM) for client websites and tools with admin-only access, audit logging, and on-demand password decryption.

### System Design Choices
- **Data Flow**: Frontend (React Query) communicates with backend (Express) via authenticated API calls. Backend performs database operations via Drizzle ORM. React Query manages caching and optimistic updates.
- **Real-time Updates**: Achieved through React Query's refetching mechanisms and optimistic updates.
- **Deployment**: Vite for frontend static assets, ESBuild for backend bundling. Single Node.js process serving both.
- **Environment Configuration**: Managed via environment variables for database, session secret, and authentication.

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

```
- October 11, 2025. CSV Import Integration in Project Templates - COMPLETE
  - Added CSV import functionality directly in the template detail modal for easier template management
  - Frontend implementation (client/src/pages/ProjectTemplates.tsx):
    * New "Importer CSV" button in template tasks toolbar (data-testid="button-import-csv")
    * ImportTemplateCSVModal component integrated with proper state management
    * Cache invalidation after import refreshes template and tasks data automatically
    * Upload icon from lucide-react for visual consistency
  - Integration points:
    * Button positioned next to "Ajouter" and "Gérer" buttons in tasks section
    * Modal controlled by isImportCSVModalOpen state
    * Reuses existing ImportTemplateCSVModal component (created previously)
    * onImportComplete callback invalidates both template detail and tasks queries
  - E2E Testing validated:
    * Button appears in template detail modal tasks section
    * Click opens CSV import modal with correct template ID
    * CSV file upload creates template tasks successfully
    * Task count updates immediately after import
    * UI reflects imported tasks without page reload
  - User experience:
    * Seamless integration in existing workflow
    * No need to navigate to separate import page
    * Immediate visual feedback after import
  - Files modified: client/src/pages/ProjectTemplates.tsx

- October 10, 2025. Secure Vault Implementation with PIN Authentication - COMPLETE
  - MAJOR SECURITY FEATURE: Encrypted credentials storage with dual-layer authentication (Admin role + PIN verification)
  - Backend implementation (server/):
    * encryption.ts: AES-256-GCM encryption/decryption with PBKDF2 key derivation, salted keys, auth tags
    * routes.ts: Admin-only API routes with database-verified authentication + PIN verification
    * PIN Authentication Routes:
      - POST /api/vault/verify-pin: Verifies PIN code and grants vault access (default PIN: 1234, configurable via VAULT_PIN env var)
      - GET /api/vault/access-status: Returns current vault access status
      - POST /api/vault/revoke-access: Revokes vault access
    * Credential Routes (all protected by requireVaultAccess middleware):
      - GET /api/credentials: Returns metadata only, no passwords
      - GET /api/credentials/:id/password: On-demand password decryption with audit logging
      - POST/PUT: Prevents direct encryptedPassword manipulation, validates all inputs
      - DELETE: Logs deletion events with credential name
    * requireVaultAccess middleware: Verifies admin role (from database) + session.vaultAccess flag
  - Frontend implementation (client/src/pages/SecureVault.tsx):
    * PIN verification dialog displayed on load (blocks interaction until verified)
    * Credentials query disabled until vault access granted (hasVaultAccess = true)
    * Passwords NEVER loaded in bulk - fetched individually on user click
    * State management: revealedPasswords stores only explicitly requested passwords
    * Loading states and disabled buttons during password fetch
    * Copy to clipboard only enabled when password is revealed
    * Admin-only page with security warning banner
  - Database schema (shared/schema.ts):
    * credentials table with encryptedPassword column
    * Category field (client_website vs tool), optional client linking
    * Metadata fields: name, url, username, notes (not encrypted)
  - Security measures:
    * Dual-layer protection: Admin role verification + PIN authentication
    * AES-256-GCM encryption with unique salt/IV per credential
    * Console.log audit trail for all credential access/modifications
    * Session-based vault access control (req.session.vaultAccess)
    * Passwords transmitted encrypted at rest, decrypted only on explicit request
    * No plaintext passwords in API responses except dedicated password endpoint
    * PIN verification works even in demo mode (bypasses auto-login limitation)
  - Production security notes:
    * PIN provides additional security layer even with demo auto-login
    * Default PIN (1234) should be changed via VAULT_PIN environment variable in production
    * For full security in production:
      1. Set custom VAULT_PIN environment variable
      2. Disable auto-login middleware in server/routes.ts (line 66-74)
      3. Enable setupAuth() for Replit authentication (uncomment line 77)
    * Consider adding rate limiting on /api/vault/verify-pin to prevent brute-force attacks
  - E2E Testing validated:
    * PIN dialog displays on load
    * Incorrect PIN rejected with error message
    * Correct PIN grants access with success message
    * Vault content accessible after authentication
    * Credential creation works after PIN verification
  - Navigation: Added "Coffre-fort Sécurisé" link in client management section
  - Files modified/created: server/encryption.ts (new), server/routes.ts, client/src/pages/SecureVault.tsx (new), shared/schema.ts, client/src/App.tsx, client/src/components/Sidebar.tsx

- October 1, 2025. Custom Status Integration with Task System - COMPLETE
  - MAJOR FEATURE: Full integration of custom statuses with task display across all views (List, Kanban, Table)
  - Frontend implementations:
    * TaskModal: Loads custom statuses via GET /api/custom-statuses and displays them in status selector with colored badges
    * TaskItem: Renders task status badges with custom colors using inline styles (rgba background with 0.1 alpha, hex border/text)
    * TaskTableView: Displays custom status badges with proper color styling in table view
    * ProjectDetail: Complete integration with custom statuses loaded at page level, passed through TaskTree → SortableTaskItem hierarchy
  - View-specific implementations:
    * List View: SortableTaskItem dropdown displays all project statuses with colors, custom statuses show colored dots
    * Kanban View: Dynamic columns based on availableStatuses (default + custom), custom columns show colored indicators, card dropdowns include all statuses with colors
    * All views properly scope statuses by project using availableStatuses filter
  - Color implementation:
    * Created hexToRgba utility function to convert hex colors to rgba with transparency
    * Custom statuses use inline styles: backgroundColor rgba(color, 0.1), color and borderColor use hex value
    * Status badges (data-testid=status-dropdown-*) render with custom colors in all views
  - Architecture improvements:
    * Helper functions (getStatusColor, getStatusLabel, getStatusStyle) now use availableStatuses (filtered by project) instead of unfiltered customStatuses
    * This prevents cross-project status conflicts when multiple projects have statuses with same name but different colors
    * SortableTaskItem receives project-scoped statuses via customStatuses prop (actually contains availableStatuses)
    * Kanban columns dynamically created from availableStatuses, ensuring only project-relevant statuses appear
  - Prop threading:
    * customStatuses and hexToRgba correctly passed through component hierarchy
    * SortableTaskItem receives and uses custom status props for color rendering
    * TaskTree recursively passes props to nested task components
  - End-to-end validation:
    * Automated Playwright tests confirm custom status "En validation" displays with violet color in all views
    * Status colors persist correctly after page reload
    * Dropdown menus in List and Kanban views show all available statuses with correct colors
    * Status changes work correctly across all views
    * Tasks move between Kanban columns when status changes
  - Files modified: client/src/components/TaskModal.tsx, client/src/components/TaskItem.tsx, client/src/components/TaskTableView.tsx, client/src/pages/ProjectDetail.tsx
```