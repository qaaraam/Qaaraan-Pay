-- Each bank statement keeps its own start date, start balance and list of payments, so it can be opened on its own.
ALTER TABLE "statement" ADD COLUMN "firstDate" DATE, ADD COLUMN "openingBalanceEnc" TEXT;

CREATE TABLE "statement_line" (
    "statementId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    CONSTRAINT "statement_line_pkey" PRIMARY KEY ("statementId", "entryId")
);
CREATE INDEX "statement_line_entryId_idx" ON "statement_line"("entryId");
ALTER TABLE "statement_line" ADD CONSTRAINT "statement_line_statementId_fkey" FOREIGN KEY ("statementId") REFERENCES "statement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "statement_line" ADD CONSTRAINT "statement_line_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Statements added before today: the payments they brought in, and the date of the first one.
INSERT INTO "statement_line" ("statementId", "entryId")
SELECT "statementId", "id" FROM "entry" WHERE "statementId" IS NOT NULL AND "source" <> 'OPENING_BALANCE';
UPDATE "statement" s SET "firstDate" = (
    SELECT MIN(e."bookedOn") FROM "entry" e WHERE e."statementId" = s."id" AND e."source" <> 'OPENING_BALANCE'
);

-- A payment request for chosen members only. Empty means everyone.
ALTER TABLE "payment_ask" ADD COLUMN "toMembershipIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
