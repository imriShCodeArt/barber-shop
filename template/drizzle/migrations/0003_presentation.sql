CREATE TABLE "presentation" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"template" text,
	"choose_on_next_sign_in" boolean DEFAULT false NOT NULL,
	CONSTRAINT "presentation_singleton" CHECK ("presentation"."id" = 1),
	CONSTRAINT "presentation_template_known" CHECK ("presentation"."template" is null or "presentation"."template" in ('solo-practice', 'team-studio', 'front-desk'))
);
