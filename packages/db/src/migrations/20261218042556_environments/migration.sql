CREATE TABLE "environments" (
	"id" uuid PRIMARY KEY,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"parent_id" uuid,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "environments_project_name_uidx" UNIQUE("project_id","name")
);
--> statement-breakpoint
ALTER TABLE "resource_groups" ADD COLUMN "environment_id" uuid;--> statement-breakpoint
ALTER TABLE "resources" ADD COLUMN "environment_id" uuid;--> statement-breakpoint
-- Every existing project gets its production environment, which shares the project's id.
INSERT INTO "environments" ("id", "project_id", "name", "created_at") SELECT "id", "id", 'production', now() FROM "projects";--> statement-breakpoint
UPDATE "resource_groups" SET "environment_id" = "project_id";--> statement-breakpoint
UPDATE "resources" SET "environment_id" = "project_id";--> statement-breakpoint
ALTER TABLE "resource_groups" ALTER COLUMN "environment_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "resources" ALTER COLUMN "environment_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "resources" ADD COLUMN "forked_from_id" uuid;--> statement-breakpoint
CREATE INDEX "environments_parent_idx" ON "environments" ("parent_id");--> statement-breakpoint
CREATE INDEX "resource_groups_environment_idx" ON "resource_groups" ("environment_id");--> statement-breakpoint
CREATE INDEX "resources_environment_idx" ON "resources" ("environment_id");--> statement-breakpoint
ALTER TABLE "environments" ADD CONSTRAINT "environments_project_id_projects_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "environments" ADD CONSTRAINT "environments_parent_id_environments_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "environments"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "resource_groups" ADD CONSTRAINT "resource_groups_environment_id_environments_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_environment_id_environments_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE CASCADE;--> statement-breakpoint
-- Every project has its production environment, however the project is inserted.
CREATE FUNCTION "add_production_environment"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	INSERT INTO "environments" ("id", "project_id", "name", "created_at") VALUES (NEW."id", NEW."id", 'production', now());
	RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "projects_production_environment" AFTER INSERT ON "projects" FOR EACH ROW EXECUTE FUNCTION "add_production_environment"();
