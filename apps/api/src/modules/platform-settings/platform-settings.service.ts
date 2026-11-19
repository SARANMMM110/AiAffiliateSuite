import {
  ACCESS_REQUEST_EMAIL_KEY,
  AccessRequestEmailSchema,
  DEFAULT_ACCESS_REQUEST_EMAIL,
} from "@aas/shared";
import { prisma } from "../../database/prisma.js";

export async function getAccessRequestEmail(): Promise<string> {
  const row = await prisma.platformSetting.findUnique({
    where: { key: ACCESS_REQUEST_EMAIL_KEY },
  });
  if (!row?.value?.trim()) return DEFAULT_ACCESS_REQUEST_EMAIL;
  const parsed = AccessRequestEmailSchema.safeParse(row.value.trim());
  return parsed.success ? parsed.data : DEFAULT_ACCESS_REQUEST_EMAIL;
}

export async function setAccessRequestEmail(email: string): Promise<string> {
  const normalized = AccessRequestEmailSchema.parse(email);
  await prisma.platformSetting.upsert({
    where: { key: ACCESS_REQUEST_EMAIL_KEY },
    create: { key: ACCESS_REQUEST_EMAIL_KEY, value: normalized },
    update: { value: normalized },
  });
  return normalized;
}
