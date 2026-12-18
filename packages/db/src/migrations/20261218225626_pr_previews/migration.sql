ALTER TABLE "environments" ADD COLUMN "pull_request" jsonb;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "preview_environment_id" uuid;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "previews_enabled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_preview_environment_id_environments_id_fkey" FOREIGN KEY ("preview_environment_id") REFERENCES "environments"("id") ON DELETE SET NULL;