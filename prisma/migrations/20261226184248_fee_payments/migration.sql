-- CreateEnum
CREATE TYPE "FeeKind" AS ENUM ('GROUP', 'MONTHLY');

-- CreateTable
CREATE TABLE "fee_payment" (
    "id" TEXT NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" "FeeKind" NOT NULL,
    "pence" INTEGER NOT NULL,
    "groupId" TEXT NOT NULL,
    "membershipId" TEXT,

    CONSTRAINT "fee_payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fee_payment_paidAt_idx" ON "fee_payment"("paidAt");

-- Groups whose £10 was already paid.
INSERT INTO "fee_payment" ("id", "paidAt", "kind", "pence", "groupId")
SELECT COALESCE("feeCheckoutId", 'group-' || "id"), "feePaidAt", 'GROUP', 1000, "id" FROM "group" WHERE "feePaidAt" IS NOT NULL;
