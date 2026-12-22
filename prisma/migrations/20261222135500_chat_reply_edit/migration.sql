-- Replying to a message and editing your own. Adds two empty columns; changes no rows.
ALTER TABLE "message" ADD COLUMN "editedAt" TIMESTAMP(3);
ALTER TABLE "message" ADD COLUMN "replyToId" TEXT;
