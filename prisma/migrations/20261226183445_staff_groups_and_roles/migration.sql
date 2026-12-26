-- AlterEnum
ALTER TYPE "PlatformRole" ADD VALUE 'CUSTOM';

-- AlterTable
ALTER TABLE "group" ADD COLUMN     "removedAt" TIMESTAMP(3),
ADD COLUMN     "staffReason" TEXT,
ADD COLUMN     "suspendedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "membership" ADD COLUMN     "staffReason" TEXT,
ADD COLUMN     "staffRemovedAt" TIMESTAMP(3),
ADD COLUMN     "suspendedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "staffRoleId" TEXT;

-- CreateTable
CREATE TABLE "staff_role" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "permissions" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_role_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "staff_role_name_key" ON "staff_role"("name");

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_staffRoleId_fkey" FOREIGN KEY ("staffRoleId") REFERENCES "staff_role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
