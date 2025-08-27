CREATE TABLE "activities" (
	"id" serial PRIMARY KEY NOT NULL,
	"action" varchar NOT NULL,
	"description" text NOT NULL,
	"user_id" varchar NOT NULL,
	"task_id" integer,
	"project_id" integer,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "client_lifecycle" (
	"id" serial PRIMARY KEY NOT NULL,
	"client_id" integer NOT NULL,
	"stage" varchar DEFAULT 'discovery' NOT NULL,
	"title" varchar NOT NULL,
	"description" text,
	"status" varchar DEFAULT 'draft' NOT NULL,
	"business_context" text,
	"objectives" text,
	"budget" varchar,
	"timeline" varchar,
	"contact_person" varchar,
	"priority" varchar DEFAULT 'medium' NOT NULL,
	"company_presentation" text,
	"business_objectives" text,
	"current_problem" text,
	"long_term_vision" text,
	"budget_range" varchar,
	"timeline_expected" text,
	"main_targets" text,
	"priority_segments" text,
	"client_pain_points" text,
	"buying_motivations" text,
	"customer_journey" text,
	"main_products_services" text,
	"unique_differentiators" text,
	"identified_competitors" text,
	"competitive_benchmark" text,
	"existing_branding_assets" text,
	"communication_tone" text,
	"visual_universe" text,
	"existing_content" text,
	"social_proof" text,
	"current_web_state" text,
	"expected_features" text,
	"desired_structure" text,
	"current_seo" text,
	"tracking_analytics" text,
	"third_party_tools" text,
	"used_channels" text,
	"campaign_history" text,
	"acquisition_objectives" text,
	"advertising_targets" text,
	"retargeting_strategy" text,
	"main_contact_person" varchar,
	"involved_team" text,
	"validation_workflow" text,
	"client_availability" text,
	"expected_involvement" text,
	"legal_constraints" text,
	"technical_constraints" text,
	"identified_risks" text,
	"plan_b" text,
	"expected_deliverables" text,
	"success_indicators" text,
	"post_project_maintenance" text,
	"future_evolution" text,
	"final_summary" text,
	"checked_validations" text,
	"signed_agreement" boolean DEFAULT false,
	"company_size" varchar,
	"current_solution" text,
	"pain_points" text,
	"success_criteria" text,
	"stakeholders" text,
	"proposed_solution" text,
	"deliverables" text,
	"pricing" text,
	"terms_conditions" text,
	"valid_until" timestamp,
	"quote_number" varchar,
	"kickoff_date" timestamp,
	"team_assignment" text,
	"communication_plan" text,
	"milestones" text,
	"risk_assessment" text,
	"functional_requirements" text,
	"technical_requirements" text,
	"ui_ux_requirements" text,
	"integration_requirements" text,
	"performance_requirements" text,
	"security_requirements" text,
	"acceptance_criteria" text,
	"assigned_to" varchar,
	"owner_id" varchar NOT NULL,
	"parent_id" integer,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "client_products" (
	"id" serial PRIMARY KEY NOT NULL,
	"client_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"assigned_at" timestamp DEFAULT now(),
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"email" varchar,
	"phone" varchar,
	"company" varchar,
	"address" text,
	"status" varchar DEFAULT 'active' NOT NULL,
	"notes" text,
	"owner_id" varchar NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "clients_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "comments" (
	"id" serial PRIMARY KEY NOT NULL,
	"content" text NOT NULL,
	"task_id" integer NOT NULL,
	"user_id" varchar NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "custom_statuses" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"color" varchar DEFAULT '#6366F1' NOT NULL,
	"position" integer DEFAULT 0,
	"is_default" boolean DEFAULT false,
	"space_id" integer,
	"project_id" integer,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "email_integration" (
	"id" serial PRIMARY KEY NOT NULL,
	"from_email" varchar NOT NULL,
	"to_email" varchar NOT NULL,
	"subject" varchar NOT NULL,
	"body" text NOT NULL,
	"message_id" varchar,
	"task_id" integer,
	"project_id" integer NOT NULL,
	"processed" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "email_integration_message_id_unique" UNIQUE("message_id")
);
--> statement-breakpoint
CREATE TABLE "files" (
	"id" serial PRIMARY KEY NOT NULL,
	"filename" varchar NOT NULL,
	"original_name" varchar NOT NULL,
	"size" integer NOT NULL,
	"mime_type" varchar NOT NULL,
	"task_id" integer NOT NULL,
	"uploaded_by" varchar NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "labels" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"color" varchar DEFAULT '#6366F1' NOT NULL,
	"project_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lists" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"description" text,
	"color" varchar DEFAULT '#6366F1' NOT NULL,
	"project_id" integer NOT NULL,
	"position" integer DEFAULT 0,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"description" text,
	"category" varchar,
	"status" varchar DEFAULT 'active' NOT NULL,
	"owner_id" varchar NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "project_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"description" text,
	"color" varchar DEFAULT '#6366F1' NOT NULL,
	"category" varchar,
	"owner_id" varchar NOT NULL,
	"is_public" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"description" text,
	"color" varchar DEFAULT '#6366F1' NOT NULL,
	"status" varchar DEFAULT 'active' NOT NULL,
	"owner_id" varchar NOT NULL,
	"space_id" integer NOT NULL,
	"client_id" integer,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"sid" varchar PRIMARY KEY NOT NULL,
	"sess" jsonb NOT NULL,
	"expire" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "spaces" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar NOT NULL,
	"description" text,
	"color" varchar DEFAULT '#6366F1' NOT NULL,
	"owner_id" varchar NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "task_labels" (
	"id" serial PRIMARY KEY NOT NULL,
	"task_id" integer NOT NULL,
	"label_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar NOT NULL,
	"description" text,
	"status" varchar DEFAULT 'todo' NOT NULL,
	"priority" varchar DEFAULT 'medium' NOT NULL,
	"assignee_id" varchar,
	"project_id" integer NOT NULL,
	"list_id" integer,
	"parent_task_id" integer,
	"client_id" integer,
	"start_date" timestamp,
	"duration" integer,
	"due_date" timestamp,
	"completed" boolean DEFAULT false,
	"calendar_event_id" varchar,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "team_invitations" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" varchar NOT NULL,
	"role" varchar DEFAULT 'collaborator' NOT NULL,
	"invited_by" varchar NOT NULL,
	"token" varchar NOT NULL,
	"status" varchar DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "team_invitations_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "template_tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"template_id" integer NOT NULL,
	"parent_id" integer,
	"title" varchar NOT NULL,
	"description" text,
	"status" varchar DEFAULT 'todo' NOT NULL,
	"priority" varchar DEFAULT 'medium' NOT NULL,
	"position" integer DEFAULT 0,
	"duration" integer,
	"assignee_role" varchar,
	"days_from_start" integer DEFAULT 0,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "user_project_permissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"project_id" integer NOT NULL,
	"permission" varchar DEFAULT 'denied' NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "user_space_permissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" varchar NOT NULL,
	"space_id" integer NOT NULL,
	"permission" varchar DEFAULT 'denied' NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" varchar PRIMARY KEY NOT NULL,
	"username" varchar NOT NULL,
	"email" varchar,
	"password_hash" varchar NOT NULL,
	"first_name" varchar,
	"last_name" varchar,
	"profile_image_url" varchar,
	"role" varchar DEFAULT 'collaborator' NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE INDEX "IDX_session_expire" ON "sessions" USING btree ("expire");