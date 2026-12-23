ALTER TABLE "returns" ADD COLUMN "photos" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "returns" ADD COLUMN "pickup_awb" text;--> statement-breakpoint
ALTER TABLE "returns" ADD COLUMN "refund_amount" integer;--> statement-breakpoint
ALTER TABLE "returns" ADD COLUMN "refund_method" text;--> statement-breakpoint
ALTER TABLE "returns" ADD COLUMN "refund_ref" text;