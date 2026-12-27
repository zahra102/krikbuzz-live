-- CreateTable
CREATE TABLE "BallInsight" (
    "id" TEXT NOT NULL,
    "ballId" TEXT NOT NULL,
    "insight" TEXT NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BallInsight_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BallInsight_ballId_key" ON "BallInsight"("ballId");

-- AddForeignKey
ALTER TABLE "BallInsight" ADD CONSTRAINT "BallInsight_ballId_fkey" FOREIGN KEY ("ballId") REFERENCES "Ball"("id") ON DELETE CASCADE ON UPDATE CASCADE;
