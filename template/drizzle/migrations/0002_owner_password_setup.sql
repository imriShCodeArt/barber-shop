CREATE TABLE "owner_password_setup" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"account_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "owner_password_setup_singleton" CHECK ("owner_password_setup"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "owner_password_setup" ADD CONSTRAINT "owner_password_setup_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;