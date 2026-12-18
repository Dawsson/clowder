CREATE TABLE "audit_logs" (
	"id" bigserial PRIMARY KEY,
	"organization_id" text NOT NULL,
	"actor_type" text NOT NULL,
	"actor_id" text NOT NULL,
	"actor_name" text,
	"actor_email" text,
	"ip_address" text,
	"action" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text,
	"target_name" text,
	"project_id" uuid,
	"details" jsonb,
	"outcome" text DEFAULT 'started' NOT NULL,
	"error_code" text,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "audit_logs_outcome_check" CHECK ("outcome" in ('started', 'success', 'failure'))
);
--> statement-breakpoint
CREATE INDEX "audit_logs_organization_idx" ON "audit_logs" ("organization_id","id");--> statement-breakpoint
CREATE INDEX "audit_logs_project_idx" ON "audit_logs" ("project_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs" ("created_at");--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organization_id_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE;