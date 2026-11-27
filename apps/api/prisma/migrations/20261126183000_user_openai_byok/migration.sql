-- BYOK: per-user OpenAI API key for text + image generation
ALTER TABLE `User` ADD COLUMN `openaiApiKeyEnc` TEXT NULL;
