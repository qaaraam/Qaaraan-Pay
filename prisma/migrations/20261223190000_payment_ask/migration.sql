-- The odayga asks every member to pay an amount. Adds one table; changes nothing else.
CREATE TABLE "payment_ask" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "amountEnc" TEXT NOT NULL,
    "whatEnc" TEXT NOT NULL,
    "dueOn" DATE,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "payment_ask_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "payment_ask_groupId_closedAt_idx" ON "payment_ask"("groupId", "closedAt");
ALTER TABLE "payment_ask" ADD CONSTRAINT "payment_ask_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "group"("id") ON DELETE CASCADE ON UPDATE CASCADE;
