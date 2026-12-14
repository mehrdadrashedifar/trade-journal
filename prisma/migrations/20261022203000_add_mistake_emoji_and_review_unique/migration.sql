-- AlterTable
ALTER TABLE "Mistake" ADD COLUMN "emoji" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Review_type_periodStart_key" ON "Review"("type", "periodStart");
