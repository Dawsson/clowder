ALTER TABLE "sandboxes" ADD COLUMN "env" text;--> statement-breakpoint
ALTER TABLE "sandboxes" ADD COLUMN "cpus" double precision;--> statement-breakpoint
ALTER TABLE "sandboxes" ADD COLUMN "memory" text;--> statement-breakpoint
ALTER TABLE "sandboxes" ADD COLUMN "ephemeral" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "sandboxes" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sandboxes" DROP CONSTRAINT "sandboxes_status_check", ADD CONSTRAINT "sandboxes_status_check" CHECK ("status" in ('provisioning', 'running', 'stopped', 'failed', 'destroying'));