-- The odayga can take out a statement added by mistake. The row stays, so everyone sees that it was removed and when.
ALTER TABLE "statement" ADD COLUMN "removedAt" TIMESTAMP(3), ADD COLUMN "removedById" TEXT;
