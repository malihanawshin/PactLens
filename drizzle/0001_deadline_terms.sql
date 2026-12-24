ALTER TABLE "contracts" ADD COLUMN "notice_months" integer;--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "renewal" text DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
ALTER TABLE "contracts" ADD COLUMN "renewal_months" integer;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "notice_months_range" CHECK ("contracts"."notice_months" is null or ("contracts"."notice_days"=0 and "contracts"."notice_months" between 1 and 120));--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "renewal_rule" CHECK ("contracts"."renewal" in ('unknown','automatic','manual') and ("contracts"."renewal_months" is null or ("contracts"."renewal"='automatic' and "contracts"."renewal_months" between 1 and 120)));