-- Invites are for one person and one email, and work once. Only adds columns: older group links
-- have no email, and the app refuses them.
ALTER TABLE "invite" ADD COLUMN "emailEnc" TEXT;
ALTER TABLE "invite" ADD COLUMN "nameEnc" TEXT;
ALTER TABLE "invite" ADD COLUMN "usedAt" TIMESTAMP(3);
ALTER TABLE "invite" ADD COLUMN "usedById" TEXT;
