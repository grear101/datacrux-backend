-- AlterTable: lets any admin login be disabled without resetting their
-- password to something unknown - used for suspending a Datacrux platform
-- staff account, and reusable later for a business's own team too.
ALTER TABLE "admin_users" ADD COLUMN IF NOT EXISTS "active" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable: a checklist of which sensitive platform actions this admin
-- is allowed to perform without superadmin approval (e.g.
-- {"suspendBusiness": true, "changePlan": false, ...}). Only meaningful
-- for Datacrux's own platform_staff role - a business's own admins
-- ignore this entirely.
ALTER TABLE "admin_users" ADD COLUMN IF NOT EXISTS "permissions" JSONB NOT NULL DEFAULT '{}';

-- AlterTable: set true when a business is onboarded by a platform_staff
-- account rather than the superadmin - blocks the widget (same as
-- suspended) until the superadmin approves it with one click.
ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "needsApproval" BOOLEAN NOT NULL DEFAULT false;
