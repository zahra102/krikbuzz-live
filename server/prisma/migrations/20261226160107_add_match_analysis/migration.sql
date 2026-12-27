-- CreateTable
CREATE TABLE "MatchAnalysis" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "innings" INTEGER NOT NULL,
    "matchSituation" TEXT NOT NULL,
    "battingAnalysis" TEXT NOT NULL,
    "bowlingAnalysis" TEXT NOT NULL,
    "momentum" TEXT NOT NULL,
    "highlights" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MatchAnalysis_matchId_idx" ON "MatchAnalysis"("matchId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchAnalysis_matchId_innings_key" ON "MatchAnalysis"("matchId", "innings");

-- AddForeignKey
ALTER TABLE "MatchAnalysis" ADD CONSTRAINT "MatchAnalysis_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;
