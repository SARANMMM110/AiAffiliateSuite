import { prisma } from "../../database/prisma.js";
import { env } from "../../config/env.js";
import { openSecret, sealSecret } from "../crypto/secret-box.js";
import { badRequest } from "../../utils/errors.js";

function maskApiKey(plain: string): string {
  const key = plain.trim();
  if (key.length <= 12) return "sk-…";
  return `${key.slice(0, 7)}…${key.slice(-4)}`;
}

export async function getUserOpenAIApiKeyStatus(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { openaiApiKeyEnc: true },
  });
  const plain = openSecret(user.openaiApiKeyEnc);
  return {
    openaiApiKeySet: Boolean(plain),
    openaiApiKeyPreview: plain ? maskApiKey(plain) : null,
  };
}

export async function updateUserOpenAIApiKey(
  userId: string,
  openaiApiKey: string | undefined,
) {
  if (openaiApiKey === undefined) {
    return getUserOpenAIApiKeyStatus(userId);
  }
  const trimmed = openaiApiKey.trim();
  await prisma.user.update({
    where: { id: userId },
    data: {
      openaiApiKeyEnc: trimmed ? sealSecret(trimmed) : null,
    },
  });
  return getUserOpenAIApiKeyStatus(userId);
}

/**
 * Prefer the user's sealed BYOK key; fall back to server OPENAI_API_KEY.
 */
export async function resolveOpenAIApiKeyForUser(
  userId: string,
): Promise<string | undefined> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { openaiApiKeyEnc: true },
  });
  const fromUser = openSecret(user?.openaiApiKeyEnc)?.trim();
  if (fromUser) return fromUser;
  const fromEnv = env().OPENAI_API_KEY?.trim();
  return fromEnv || undefined;
}

/** Providers that bill against a customer OpenAI key when selected. */
export function providerUsesOpenAIKey(providerKey: string): boolean {
  return providerKey === "openai";
}

/**
 * Resolve the OpenAI key for text/image when the active provider is OpenAI.
 * Test/stub/fal/anthropic/openvoice do not use this key.
 */
export async function requireOpenAIApiKeyForProvider(
  userId: string,
  providerKey: string,
  purpose: "text" | "image",
): Promise<string | undefined> {
  if (!providerUsesOpenAIKey(providerKey)) {
    return undefined;
  }
  const key = await resolveOpenAIApiKeyForUser(userId);
  if (!key) {
    throw badRequest(
      `Add your OpenAI API key in Settings to generate ${
        purpose === "text" ? "text" : "images"
      }.`,
    );
  }
  return key;
}
