-- Stops double booking inside the database: two appointments of one staff
-- member cannot overlap unless one of them is cancelled. Appointments that end
-- and start at the same moment do not overlap, because the range excludes its end.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "booking"."appointments" ADD CONSTRAINT "appointments_no_overlap" EXCLUDE USING gist (
	"staff_member_id" WITH =,
	tstzrange("starts_at", "ends_at", '[)') WITH &&
) WHERE ("status" <> 'cancelled');
