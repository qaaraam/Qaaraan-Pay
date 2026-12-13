-- AlterTable
ALTER TABLE "group" ADD COLUMN     "feeCheckoutId" TEXT;

-- AlterTable
ALTER TABLE "membership" ADD COLUMN     "paidUntil" TIMESTAMP(3),
ADD COLUMN     "subscriptionId" TEXT,
ADD COLUMN     "subscriptionStatus" TEXT;

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "stripeCustomerId" TEXT;

-- CreateTable
CREATE TABLE "stripe_event" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stripe_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "group_feeCheckoutId_key" ON "group"("feeCheckoutId");

-- CreateIndex
CREATE UNIQUE INDEX "membership_subscriptionId_key" ON "membership"("subscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "user_stripeCustomerId_key" ON "user"("stripeCustomerId");

