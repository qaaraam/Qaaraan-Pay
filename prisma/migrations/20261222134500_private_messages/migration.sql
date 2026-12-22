-- Private messages between two members. Existing rows stay group messages (toMembershipId empty).
ALTER TABLE "message" ADD COLUMN "toMembershipId" TEXT;
ALTER TABLE "message" ADD COLUMN "readAt" TIMESTAMP(3);
CREATE INDEX "message_toMembershipId_readAt_idx" ON "message"("toMembershipId", "readAt");
