-- AlterEnum
ALTER TYPE "ClinicalNoteStatus" ADD VALUE 'REVIEWED';

-- AlterTable
ALTER TABLE "ClinicalNote" ADD COLUMN     "signoffReportedAt" TIMESTAMP(3),
ADD COLUMN     "signoffReportedBy" TEXT;
