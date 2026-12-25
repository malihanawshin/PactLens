CREATE TABLE "reminder_preferences" (
	"workspace_hash" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"lead_days" integer[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "valid_leads" CHECK (cardinality("reminder_preferences"."lead_days") between 1 and 5 and "reminder_preferences"."lead_days" <@ ARRAY[90,30,7,1,0])
);
--> statement-breakpoint
CREATE TABLE "reminder_runs" (
	"workspace_hash" text NOT NULL,
	"run_day" date NOT NULL,
	"status" text NOT NULL,
	"deadline_count" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reminder_runs_workspace_hash_run_day_pk" PRIMARY KEY("workspace_hash","run_day"),
	CONSTRAINT "valid_run_status" CHECK ("reminder_runs"."status" in ('pending','accepted','failed'))
);
