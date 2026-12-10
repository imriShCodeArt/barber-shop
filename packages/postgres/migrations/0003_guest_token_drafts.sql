CREATE TABLE "booking"."guest_token_drafts" (
	"hash" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "guest_token_drafts_expiry_idx" ON "booking"."guest_token_drafts" USING btree ("expires_at");