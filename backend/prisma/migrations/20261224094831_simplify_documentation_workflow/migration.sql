/*
  Warnings:

  - You are about to drop the column `encounterId` on the `Transcription` table. All the data in the column will be lost.
  - You are about to drop the `Encounter` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Patient` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `User` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[ehrDocumentId]` on the table `ClinicalNote` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `sessionId` to the `Transcription` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('CREATED', 'PROCESSING', 'DOCUMENTED', 'COMPLETED', 'FAILED');

-- DropForeignKey
ALTER TABLE "Encounter" DROP CONSTRAINT "Encounter_clinicianId_fkey";

-- DropForeignKey
ALTER TABLE "Encounter" DROP CONSTRAINT "Encounter_patientId_fkey";

-- DropForeignKey
ALTER TABLE "Transcription" DROP CONSTRAINT "Transcription_encounterId_fkey";

-- DropIndex
DROP INDEX "Transcription_encounterId_idx";

-- AlterTable
ALTER TABLE "ClinicalNote" ADD COLUMN     "editTimeMs" INTEGER,
ADD COLUMN     "ehrDocumentId" TEXT,
ADD COLUMN     "ehrSyncedAt" TIMESTAMP(3),
ADD COLUMN     "reviewStartedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Transcription" DROP COLUMN "encounterId",
ADD COLUMN     "sessionId" TEXT NOT NULL;

-- DropTable
DROP TABLE "Encounter";

-- DropTable
DROP TABLE "Patient";

-- DropTable
DROP TABLE "User";

-- DropEnum
DROP TYPE "EncounterStatus";

-- DropEnum
DROP TYPE "UserRole";

-- CreateTable
CREATE TABLE "DocumentationSession" (
    "id" TEXT NOT NULL,
    "ehrPatientId" TEXT,
    "ehrPractitionerId" TEXT,
    "ehrEncounterId" TEXT,
    "status" "SessionStatus" NOT NULL DEFAULT 'CREATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentationSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentationSession_ehrPatientId_idx" ON "DocumentationSession"("ehrPatientId");

-- CreateIndex
CREATE INDEX "DocumentationSession_ehrEncounterId_idx" ON "DocumentationSession"("ehrEncounterId");

-- CreateIndex
CREATE UNIQUE INDEX "ClinicalNote_ehrDocumentId_key" ON "ClinicalNote"("ehrDocumentId");

-- CreateIndex
CREATE INDEX "Transcription_sessionId_idx" ON "Transcription"("sessionId");

-- AddForeignKey
ALTER TABLE "Transcription" ADD CONSTRAINT "Transcription_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "DocumentationSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
