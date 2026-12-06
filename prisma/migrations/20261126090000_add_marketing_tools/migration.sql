-- CreateTable: a business's own promo codes - distributed by the
-- business through their own channels (flyers, social posts, WhatsApp
-- status), never sent out by Datacrux on their behalf.
CREATE TABLE IF NOT EXISTS "promo_codes" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "discountPercent" DECIMAL(5,2),
    "discountAmount" DECIMAL(10,2),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promo_codes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: a code only needs to be unique within one business, not
-- across the whole platform.
CREATE UNIQUE INDEX IF NOT EXISTS "promo_codes_clientId_code_key" ON "promo_codes"("clientId", "code");
CREATE INDEX IF NOT EXISTS "promo_codes_clientId_idx" ON "promo_codes"("clientId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable: which promo code (if any) was used on an order - just the
-- code string, for display/reporting, not a strict relation.
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "promoCodeUsed" TEXT;

-- AlterTable: per-plan daily limit on AI-generated ad captions (null =
-- unlimited), same pattern as conversationLimit/productLimit.
ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "adCopyDailyLimit" INTEGER;

-- CreateTable: a simple log used only to count today's ad-copy
-- generations against the daily limit.
CREATE TABLE IF NOT EXISTS "ad_copy_generations" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ad_copy_generations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ad_copy_generations_clientId_createdAt_idx" ON "ad_copy_generations"("clientId", "createdAt");

DO $$ BEGIN
  ALTER TABLE "ad_copy_generations" ADD CONSTRAINT "ad_copy_generations_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
