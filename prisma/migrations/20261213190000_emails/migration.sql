-- AlterTable
ALTER TABLE "user" ADD COLUMN     "chatEmails" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "email_sent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_sent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "email_sent_userId_kind_key_key" ON "email_sent"("userId", "kind", "key");

