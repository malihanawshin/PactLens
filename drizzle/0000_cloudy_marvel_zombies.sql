CREATE TABLE "contracts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_hash" text NOT NULL,
	"vendor" text NOT NULL,
	"annual_eur" numeric(11, 2) NOT NULL,
	"term_end" date NOT NULL,
	"notice_days" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vendor_length" CHECK (length(trim("contracts"."vendor")) between 1 and 70),
	CONSTRAINT "annual_range" CHECK ("contracts"."annual_eur" between 0 and 999999999),
	CONSTRAINT "notice_range" CHECK ("contracts"."notice_days" between 0 and 3650)
);
--> statement-breakpoint
CREATE INDEX "contracts_workspace_idx" ON "contracts" USING btree ("workspace_hash");