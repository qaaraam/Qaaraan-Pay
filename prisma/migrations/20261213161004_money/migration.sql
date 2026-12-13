-- CreateEnum
CREATE TYPE "Direction" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "EntrySource" AS ENUM ('PROOF', 'STATEMENT', 'OPENING_BALANCE');

-- CreateEnum
CREATE TYPE "ProofStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- CreateTable
CREATE TABLE "proof" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidOn" DATE NOT NULL,
    "amountEnc" TEXT NOT NULL,
    "noteEnc" TEXT NOT NULL,
    "fileEnc" BYTEA NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileNameEnc" TEXT NOT NULL,
    "status" "ProofStatus" NOT NULL DEFAULT 'PENDING',
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,
    "rejectReasonEnc" TEXT,

    CONSTRAINT "proof_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "statement" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fileNameEnc" TEXT NOT NULL,
    "lines" INTEGER NOT NULL,
    "added" INTEGER NOT NULL,
    "matched" INTEGER NOT NULL,
    "skipped" INTEGER NOT NULL,
    "closingBalanceEnc" TEXT NOT NULL,
    "lastDate" DATE,

    CONSTRAINT "statement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entry" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bookedOn" DATE NOT NULL,
    "direction" "Direction" NOT NULL,
    "source" "EntrySource" NOT NULL,
    "amountEnc" TEXT NOT NULL,
    "descriptionEnc" TEXT NOT NULL,
    "membershipId" TEXT,
    "proofId" TEXT,
    "statementId" TEXT,
    "bankLineHash" TEXT,

    CONSTRAINT "entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entry_change" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "changedById" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "field" TEXT NOT NULL,
    "oldEnc" TEXT NOT NULL,
    "newEnc" TEXT NOT NULL,

    CONSTRAINT "entry_change_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "proof_groupId_status_idx" ON "proof"("groupId", "status");

-- CreateIndex
CREATE INDEX "proof_membershipId_idx" ON "proof"("membershipId");

-- CreateIndex
CREATE INDEX "statement_groupId_idx" ON "statement"("groupId");

-- CreateIndex
CREATE UNIQUE INDEX "entry_proofId_key" ON "entry"("proofId");

-- CreateIndex
CREATE INDEX "entry_groupId_bookedOn_idx" ON "entry"("groupId", "bookedOn");

-- CreateIndex
CREATE UNIQUE INDEX "entry_groupId_bankLineHash_key" ON "entry"("groupId", "bankLineHash");

-- CreateIndex
CREATE INDEX "entry_change_entryId_idx" ON "entry_change"("entryId");

-- AddForeignKey
ALTER TABLE "proof" ADD CONSTRAINT "proof_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement" ADD CONSTRAINT "statement_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry" ADD CONSTRAINT "entry_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry" ADD CONSTRAINT "entry_proofId_fkey" FOREIGN KEY ("proofId") REFERENCES "proof"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry" ADD CONSTRAINT "entry_statementId_fkey" FOREIGN KEY ("statementId") REFERENCES "statement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entry_change" ADD CONSTRAINT "entry_change_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
