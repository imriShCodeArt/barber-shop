CREATE TABLE "booking"."customer_account_links" (
	"account_id" text PRIMARY KEY NOT NULL,
	"customer_id" uuid NOT NULL,
	CONSTRAINT "customer_account_links_customer_unique" UNIQUE("customer_id")
);
--> statement-breakpoint
CREATE TABLE "booking"."guest_token_hashes" (
	"appointment_id" uuid PRIMARY KEY NOT NULL,
	"hash" text NOT NULL,
	CONSTRAINT "guest_token_hashes_hash_unique" UNIQUE("hash")
);
--> statement-breakpoint
CREATE TABLE "booking"."schedule_blocks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"staff_member_id" uuid,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	CONSTRAINT "schedule_blocks_finite_ordered_interval" CHECK (isfinite("booking"."schedule_blocks"."starts_at") and isfinite("booking"."schedule_blocks"."ends_at") and "booking"."schedule_blocks"."starts_at" < "booking"."schedule_blocks"."ends_at")
);
--> statement-breakpoint
CREATE TABLE "booking"."staff_access" (
	"account_id" text PRIMARY KEY NOT NULL,
	"staff_member_id" uuid NOT NULL,
	"role" text NOT NULL,
	CONSTRAINT "staff_access_staff_member_unique" UNIQUE("staff_member_id"),
	CONSTRAINT "staff_access_role_valid" CHECK ("booking"."staff_access"."role" in ('owner', 'staff'))
);
--> statement-breakpoint
ALTER TABLE "booking"."customer_account_links" ADD CONSTRAINT "customer_account_links_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "booking"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."guest_token_hashes" ADD CONSTRAINT "guest_token_hashes_appointment_id_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "booking"."appointments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."schedule_blocks" ADD CONSTRAINT "schedule_blocks_staff_member_id_staff_members_id_fk" FOREIGN KEY ("staff_member_id") REFERENCES "booking"."staff_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."staff_access" ADD CONSTRAINT "staff_access_staff_member_id_staff_members_id_fk" FOREIGN KEY ("staff_member_id") REFERENCES "booking"."staff_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "schedule_blocks_staff_start_idx" ON "booking"."schedule_blocks" USING btree ("staff_member_id","starts_at");