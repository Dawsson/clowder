CREATE FUNCTION notify_environment_change() RETURNS trigger AS $$
DECLARE
    environment environments;
BEGIN
    IF TG_OP = 'DELETE' THEN
        environment := OLD;
    ELSE
        environment := NEW;
    END IF;
    PERFORM pg_notify('environment_changes', environment.project_id::text || ':' || environment.id::text);
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER environments_notify
AFTER INSERT OR DELETE OR UPDATE OF name ON environments
FOR EACH ROW EXECUTE FUNCTION notify_environment_change();
