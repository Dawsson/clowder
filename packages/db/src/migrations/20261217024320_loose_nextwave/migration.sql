ALTER TABLE "s3_connections" ADD CONSTRAINT "s3_connections_hippius_token_check" CHECK ("provider" != 'hippius' or (
                "provider_account_id" is null and "encrypted_api_token" is not null
            ));--> statement-breakpoint
ALTER TABLE "s3_connections" DROP CONSTRAINT "s3_connections_provider_check", ADD CONSTRAINT "s3_connections_provider_check" CHECK ("provider" in ('generic', 'rustfs', 'r2', 'hippius'));