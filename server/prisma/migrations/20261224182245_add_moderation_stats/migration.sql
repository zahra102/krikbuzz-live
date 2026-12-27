-- CreateTable
CREATE TABLE "ModerationStat" (
    "category" TEXT NOT NULL,
    "reviewed" INTEGER NOT NULL DEFAULT 0,
    "approved" INTEGER NOT NULL DEFAULT 0,
    "rejected" INTEGER NOT NULL DEFAULT 0,
    "totalDurationMs" BIGINT NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModerationStat_pkey" PRIMARY KEY ("category")
);
