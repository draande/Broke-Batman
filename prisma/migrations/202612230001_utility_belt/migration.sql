-- AlterTable: additive Utility Belt mode columns with safe defaults
ALTER TABLE "UserPreference"
  ADD COLUMN IF NOT EXISTS "detectiveVision" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "stealthMode" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "alfredCommentary" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "cinematicEffects" BOOLEAN NOT NULL DEFAULT true;
