-- What people send from the feedback page.
CREATE TYPE "FeedbackKind" AS ENUM ('PROBLEM', 'CONFUSING', 'IDEA', 'PRAISE');
CREATE TABLE "feedback" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "kind" "FeedbackKind" NOT NULL,
    "text" TEXT NOT NULL,
    "page" TEXT NOT NULL DEFAULT '',
    "doneAt" TIMESTAMP(3),
    CONSTRAINT "feedback_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "feedback_doneAt_createdAt_idx" ON "feedback"("doneAt", "createdAt");
CREATE INDEX "feedback_userId_idx" ON "feedback"("userId");
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
