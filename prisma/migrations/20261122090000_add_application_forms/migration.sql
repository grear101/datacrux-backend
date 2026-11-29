-- AlterTable: one standing application form per business - a title,
-- optional description, and an ordered list of simple text fields
-- (e.g. [{"id":"f1","label":"Full Name"},{"id":"f2","label":"Email"}]).
-- A business with no fields configured simply has no application form -
-- AMARA never offers this unless fields exist.
ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "applicationFormTitle" TEXT;
ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "applicationFormDescription" TEXT;
ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "applicationFormFields" JSONB NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE IF NOT EXISTS "application_submissions" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "conversationId" TEXT,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "application_submissions_clientId_idx" ON "application_submissions"("clientId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "application_submissions" ADD CONSTRAINT "application_submissions_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
