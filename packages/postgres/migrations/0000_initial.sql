CREATE SCHEMA "booking";
--> statement-breakpoint
CREATE TABLE "booking"."appointments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"customer_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"staff_member_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"price_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"status" text NOT NULL,
	"request_key" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "appointments_request_key_unique" UNIQUE("request_key"),
	CONSTRAINT "appointments_ends_after_start" CHECK ("booking"."appointments"."starts_at" < "booking"."appointments"."ends_at"),
	CONSTRAINT "appointments_status_valid" CHECK ("booking"."appointments"."status" in ('confirmed', 'cancelled', 'completed', 'no_show'))
);
--> statement-breakpoint
CREATE TABLE "booking"."business" (
	"id" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"name" text NOT NULL,
	"time_zone" text NOT NULL,
	"currency" text NOT NULL,
	"slot_interval_minutes" integer NOT NULL,
	"booking_window_days" integer NOT NULL,
	CONSTRAINT "business_single_row" CHECK ("booking"."business"."id"),
	CONSTRAINT "business_slot_interval_positive" CHECK ("booking"."business"."slot_interval_minutes" > 0),
	CONSTRAINT "business_booking_window_not_negative" CHECK ("booking"."business"."booking_window_days" >= 0)
);
--> statement-breakpoint
CREATE TABLE "booking"."customers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"phone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customers_contact_present" CHECK ("booking"."customers"."email" is not null or "booking"."customers"."phone" is not null)
);
--> statement-breakpoint
CREATE TABLE "booking"."service_assignments" (
	"staff_member_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	CONSTRAINT "service_assignments_staff_member_id_service_id_pk" PRIMARY KEY("staff_member_id","service_id")
);
--> statement-breakpoint
CREATE TABLE "booking"."services" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"price_minor" integer NOT NULL,
	"duration_minutes" integer NOT NULL,
	"offered" boolean DEFAULT true NOT NULL,
	CONSTRAINT "services_price_not_negative" CHECK ("booking"."services"."price_minor" >= 0),
	CONSTRAINT "services_duration_positive" CHECK ("booking"."services"."duration_minutes" > 0)
);
--> statement-breakpoint
CREATE TABLE "booking"."staff_members" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"bookable" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booking"."working_hours" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"staff_member_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"start_minute" smallint NOT NULL,
	"end_minute" smallint NOT NULL,
	CONSTRAINT "working_hours_weekday_valid" CHECK ("booking"."working_hours"."weekday" between 1 and 7),
	CONSTRAINT "working_hours_minutes_valid" CHECK (0 <= "booking"."working_hours"."start_minute" and "booking"."working_hours"."start_minute" < "booking"."working_hours"."end_minute" and "booking"."working_hours"."end_minute" <= 1440)
);
--> statement-breakpoint
ALTER TABLE "booking"."appointments" ADD CONSTRAINT "appointments_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "booking"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."appointments" ADD CONSTRAINT "appointments_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "booking"."services"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."appointments" ADD CONSTRAINT "appointments_staff_member_id_staff_members_id_fk" FOREIGN KEY ("staff_member_id") REFERENCES "booking"."staff_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."service_assignments" ADD CONSTRAINT "service_assignments_staff_member_id_staff_members_id_fk" FOREIGN KEY ("staff_member_id") REFERENCES "booking"."staff_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."service_assignments" ADD CONSTRAINT "service_assignments_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "booking"."services"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."working_hours" ADD CONSTRAINT "working_hours_staff_member_id_staff_members_id_fk" FOREIGN KEY ("staff_member_id") REFERENCES "booking"."staff_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appointments_customer_idx" ON "booking"."appointments" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "working_hours_staff_member_idx" ON "booking"."working_hours" USING btree ("staff_member_id");