-- AlterTable
ALTER TABLE "membership" ADD COLUMN     "chatReadAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "message" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bodyEnc" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "deletedById" TEXT,

    CONSTRAINT "message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "message_groupId_createdAt_idx" ON "message"("groupId", "createdAt");

-- CreateIndex
CREATE INDEX "message_membershipId_createdAt_idx" ON "message"("membershipId", "createdAt");

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

