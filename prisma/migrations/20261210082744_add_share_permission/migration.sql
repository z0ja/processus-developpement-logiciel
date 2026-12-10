-- CreateEnum
CREATE TYPE "SharePermission" AS ENUM ('READ', 'WRITE');

-- AlterTable
ALTER TABLE "FileShare" ADD COLUMN     "permission" "SharePermission" NOT NULL DEFAULT 'READ';
