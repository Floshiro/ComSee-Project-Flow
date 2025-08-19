# Project Management Platform (ProjectFlow)

## Overview

ProjectFlow is a modern, collaborative project management platform inspired by ClickUp. It provides a comprehensive solution for teams to manage projects, tasks, and workflows with a focus on user experience and performance. The application features a React-based frontend with a Node.js/Express backend, using PostgreSQL for data persistence and Drizzle ORM for database operations.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Build Tool**: Vite for fast development and optimized builds
- **State Management**: TanStack Query (React Query) for server state management
- **UI Framework**: Radix UI components with Tailwind CSS styling
- **Routing**: Wouter for lightweight client-side routing
- **Form Management**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express framework
- **Language**: TypeScript with ES modules
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Replit Auth with OpenID Connect
- **Session Management**: Express sessions with PostgreSQL store
- **File Uploads**: Multer for handling file attachments

### Database Design
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema**: Type-safe database schema with Zod validation
- **Migrations**: Drizzle Kit for database migrations
- **Connection**: Neon Database serverless connection

## Key Components

### Authentication System
- **Provider**: Replit Auth with OpenID Connect
- **Session Storage**: PostgreSQL-backed session store
- **User Management**: Automatic user creation/updates from auth provider
- **Role-Based Access**: Admin, collaborator, and client roles

### Project Management
- **Projects**: Hierarchical project structure with status tracking
- **Tasks**: Full CRUD operations with priority levels and status management
- **Comments**: Task-based discussion system
- **Files**: Attachment support for tasks and projects
- **Labels**: Categorization system for tasks
- **Activity Tracking**: Comprehensive audit trail for all actions

### User Interface
- **Multiple Views**: List, Kanban, and Calendar views for tasks
- **Real-time Updates**: Live updates using React Query
- **Mobile Responsive**: Tailwind CSS for responsive design
- **Dark/Light Mode**: Theme switching capability
- **Component Library**: Reusable UI components based on Radix UI

## Data Flow

### Frontend to Backend
1. User actions trigger API calls through React Query
2. API requests include authentication credentials
3. Express routes handle requests with middleware validation
4. Database operations performed through Drizzle ORM
5. Responses cached and updated in React Query store

### Authentication Flow
1. User redirected to Replit Auth provider
2. Authentication callback creates/updates user record
3. Session established with PostgreSQL store
4. Protected routes verify session validity
5. User context provided to React components

### Real-time Updates
1. User actions trigger optimistic updates
2. Background refetching keeps data synchronized
3. Error handling with automatic retry mechanisms
4. Toast notifications for user feedback

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL database connection
- **drizzle-orm**: Type-safe database operations
- **@tanstack/react-query**: Server state management
- **@radix-ui/react-***: Accessible UI components
- **tailwindcss**: Utility-first CSS framework

### Development Tools
- **tsx**: TypeScript execution for development
- **vite**: Frontend build tool and dev server
- **drizzle-kit**: Database migrations and schema management
- **@replit/vite-plugin-***: Replit-specific development tools

### Authentication & Security
- **passport**: Authentication middleware
- **openid-client**: OpenID Connect implementation
- **express-session**: Session management
- **connect-pg-simple**: PostgreSQL session store

## Deployment Strategy

### Development Environment
- **Server**: Node.js with tsx for TypeScript execution
- **Client**: Vite dev server with HMR
- **Database**: Neon Database with environment-based configuration
- **Authentication**: Replit Auth with development domains

### Production Build
- **Frontend**: Vite builds static assets to `dist/public`
- **Backend**: ESBuild bundles server code to `dist/index.js`
- **Database**: Drizzle migrations applied via `db:push` command
- **Deployment**: Single Node.js process serving both static and API routes

### Environment Configuration
- **DATABASE_URL**: PostgreSQL connection string
- **SESSION_SECRET**: Session encryption key
- **REPLIT_DOMAINS**: Allowed domains for authentication
- **ISSUER_URL**: OpenID Connect issuer endpoint

## Changelog

```
Changelog:
- July 08, 2025. Initial setup
- July 08, 2025. Complete French translation and demo mode implementation
  - Translated entire application interface to French
  - Removed authentication dependencies for immediate functionality
  - Created demo mode with French sample data
  - Modified useAuth hook to return demo user without API calls
  - Updated TaskModal to work in standalone demo mode
  - Application now fully functional without backend authentication
- July 08, 2025. Product management system completion
  - Added complete product CRUD operations in demo mode
  - Created ProductAssignmentModal for client-product relationships
  - Removed price field from products per user request
  - Fixed runtime errors in Products page
  - Converted all product functionality to local demo data
  - Added "Produits" navigation item in sidebar
  - Implemented product assignment/removal from clients
- July 09, 2025. Google Calendar integration implementation
  - Created comprehensive Calendar page with French interface
  - Integrated react-big-calendar for calendar visualization
  - Added Google Calendar API service layer (client & server)
  - Implemented OAuth 2.0 authentication flow for Google
  - Added event creation, modification, and synchronization
  - Created backend routes for Google Calendar operations
  - Added demo calendar events and local event management
  - Configured CSS imports for calendar styling
  - Created detailed setup guide for Google Calendar integration
  - Added sidebar navigation link to Calendar page
- July 09, 2025. Complete assignment system implementation
  - Extended database schema to support client-project and client-task relationships
  - Added comprehensive assignment functionality with new storage methods
  - Implemented ProjectAssignmentModal for managing project-to-client assignments
  - Updated TaskModal to include client assignment alongside existing project assignment
  - Created API routes for managing client-project and client-task relationships
  - Added methods for retrieving tasks by client and clients with associated projects
  - Implemented full CRUD operations for assignment management
  - Updated frontend components to handle multiple assignment types
- July 11, 2025. Hierarchical reorganization with Spaces implementation
  - Added Spaces as top-level hierarchy: Espaces > Projets > Listes > Tâches > Sous-tâches
  - Created comprehensive database schema for spaces, lists, and subtasks
  - Implemented Spaces page with creation and management functionality
  - Added Lists page to manage project task lists
  - Enhanced task schema to support parent-child relationships for subtasks
  - Updated sidebar navigation to include Spaces with proper routing
  - Created French interface for all new hierarchical components
  - Modified project and task relationships to work within the new structure
- July 15, 2025. Complete email integration system for Google Workspace
  - Created comprehensive email integration system for pro@com-see.com
  - Added email_integration table to database schema with full CRUD operations
  - Implemented EmailService class for automatic email-to-task conversion
  - Created SAV (Service Après-Vente) project for customer service tasks
  - Added email webhook API endpoints for external service integration
  - Built comprehensive EmailIntegration admin page with testing capabilities
  - Created Google Apps Script for Google Workspace email forwarding
  - Added detailed documentation for Google Workspace configuration
  - Implemented email processing with formatted task descriptions
  - Added email tracking with processed status and task linking
  - Created test functions for integration validation
  - Added "Intégration Email" navigation item in sidebar
- July 16, 2025. Enhanced team management system with full member editing capabilities
  - Added complete member editing functionality with name and email modification
  - Implemented member deletion with security confirmations and admin protection
  - Enhanced invitation system with role-based permissions and project/space access control
  - Added comprehensive validation for all member data (name, email format, required fields)
  - Created EditMemberForm component with real-time preview of changes
  - Added accessibility improvements with proper dialog descriptions
  - Implemented local state management for team member CRUD operations
  - Added toast notifications for all team management actions
  - Protected admin account from deletion for security
  - Enhanced UI with edit and delete buttons for each team member
- July 16, 2025. Complete email invitation system with real email service integration
  - Implemented automatic email sending for team invitations with HTML templates
  - Added support for SendGrid and Mailgun email services with API integration
  - Created comprehensive email templates with role descriptions and invitation links
  - Added email service configuration with fallback to demo mode
  - Implemented proper error handling and status messages for email delivery
  - Created EMAIL_SETUP.md documentation for email service configuration
  - Added API route for sending invitation emails with validation
  - Enhanced invitation workflow with automatic email notifications
- July 22, 2025. Logo integration and brand identity implementation
  - Integrated official logo from provided image asset
  - Created new brand color palette based on logo (blue and coral/pink colors)
  - Updated all CSS variables and Tailwind configuration with new brand colors
  - Modified Logo component to use actual logo image instead of placeholder
  - Applied consistent brand colors throughout the interface
- July 22, 2025. Webhook integration system for Make.com automation
  - Replaced email integration system with comprehensive webhook system
  - Created WebhookService for automatic task event notifications
  - Implemented webhooks for task.created, task.updated, and task.deleted events
  - Added webhook configuration and test routes (/api/webhooks/config, /api/webhooks/test)
  - Created WebhookIntegration admin page with configuration and testing interface
  - Added comprehensive documentation for Make.com scenario setup
  - Updated navigation from "Intégration Email" to "Webhooks Make"
  - Integrated webhooks into all task CRUD operations for real-time automation
- July 22, 2025. Calendar event duplicate prevention solution
  - Added calendarEventId field to tasks table to track external calendar events
  - Modified WebhookService to include calendar event IDs in webhook payloads
  - Updated task deletion route to pass calendar event ID for proper cleanup
  - Created comprehensive Make.com configuration guide to prevent duplicate events
  - Added step-by-step documentation (MAKE_CONFIGURATION_STEP_BY_STEP.md)
  - Enhanced webhook integration page with duplicate prevention warnings
  - System now supports proper calendar event lifecycle management
- January 19, 2025. Complete custom status management system implementation
  - Added customStatuses table to database schema for space/project-level status workflows
  - Created comprehensive StatusManager page with French interface
  - Implemented custom status creation with color selection and context assignment
  - Added support for space-level (global to all projects) and project-specific statuses
  - Created API routes for CRUD operations on custom statuses (/api/custom-statuses)
  - Enhanced navigation with "Gestion des Statuts" menu item
  - Added drag-and-drop visual feedback for status reordering
  - Implemented validation and error handling for status management
  - System allows organizations to customize task workflows per business context
- January 19, 2025. Client data synchronization fix
  - Resolved client data inconsistency between Clients page and TaskModal dropdowns
  - Migrated Clients page from local demoClients to unified /api/clients API
  - Implemented React Query mutations with proper cache invalidation
  - Fixed date formatting error for client.createdAt in UI display
  - All components now use consistent client data source ensuring real-time synchronization
  - Clients created in Clients page now immediately appear in task assignment dropdowns
```

## User Preferences

```
Preferred communication style: Simple, everyday language.
Language: French interface required
Demo mode: Application must work immediately without authentication barriers
Product management: Products do not need price fields
Client management: Clients represent enterprises/companies, not individual users
```