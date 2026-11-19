import net from "node:net";
import type {
  EmailEncryption,
  UpsertEmailDeliverySettingsInput,
} from "@aas/shared";
import { prisma } from "../../database/prisma.js";
import { env } from "../../config/env.js";
import { getMarketingDeliveryProvider } from "../../services/email/delivery.registry.js";
import {
  sendViaSmtp,
  smtpConfigReady,
} from "../../services/email/smtp.transport.js";

function blankToNull(value: string | null | undefined) {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function asEncryption(value: string | null | undefined): EmailEncryption {
  if (value === "None" || value === "SSL/TLS" || value === "STARTTLS") {
    return value;
  }
  return "STARTTLS";
}

function toPublic(row: {
  fromName: string | null;
  fromEmail: string | null;
  replyToEmail: string | null;
  physicalAddress: string | null;
  smtpHost: string | null;
  smtpPort: number;
  smtpUsername: string | null;
  smtpPassword: string | null;
  smtpEncryption: string;
  emailsPerMinute: number;
  imapHost: string | null;
  imapPort: number;
  imapUsername: string | null;
  imapPassword: string | null;
  imapEncryption: string;
}) {
  const smtpPasswordSet = Boolean(row.smtpPassword);
  const liveSmtpReady = Boolean(row.smtpHost?.trim() && smtpPasswordSet);
  return {
    fromName: row.fromName,
    fromEmail: row.fromEmail,
    replyToEmail: row.replyToEmail,
    physicalAddress: row.physicalAddress,
    smtpHost: row.smtpHost,
    smtpPort: row.smtpPort,
    smtpUsername: row.smtpUsername,
    smtpPasswordSet,
    smtpEncryption: asEncryption(row.smtpEncryption),
    emailsPerMinute: row.emailsPerMinute,
    emailsPerHour: row.emailsPerMinute * 60,
    imapHost: row.imapHost,
    imapPort: row.imapPort,
    imapUsername: row.imapUsername,
    imapPasswordSet: Boolean(row.imapPassword),
    imapEncryption: asEncryption(row.imapEncryption),
    liveSmtpReady,
    deliveryMode: liveSmtpReady ? ("smtp" as const) : ("mock" as const),
  };
}

const defaults = {
  fromName: null as string | null,
  fromEmail: null as string | null,
  replyToEmail: null as string | null,
  physicalAddress: null as string | null,
  smtpHost: null as string | null,
  smtpPort: 587,
  smtpUsername: null as string | null,
  smtpPassword: null as string | null,
  smtpEncryption: "STARTTLS",
  emailsPerMinute: 30,
  imapHost: null as string | null,
  imapPort: 993,
  imapUsername: null as string | null,
  imapPassword: null as string | null,
  imapEncryption: "SSL/TLS",
};

export async function getDeliverySettings(userId: string) {
  const row = await prisma.emailDeliverySettings.findUnique({
    where: { userId },
  });
  return toPublic(row ?? { ...defaults });
}

export async function getDeliverySettingsRaw(userId: string) {
  return prisma.emailDeliverySettings.findUnique({ where: { userId } });
}

export async function upsertDeliverySettings(
  userId: string,
  input: UpsertEmailDeliverySettingsInput,
) {
  const existing = await prisma.emailDeliverySettings.findUnique({
    where: { userId },
  });

  const data = {
    fromName:
      input.fromName !== undefined
        ? blankToNull(input.fromName)
        : (existing?.fromName ?? null),
    fromEmail:
      input.fromEmail !== undefined
        ? blankToNull(input.fromEmail)
        : (existing?.fromEmail ?? null),
    replyToEmail:
      input.replyToEmail !== undefined
        ? blankToNull(input.replyToEmail)
        : (existing?.replyToEmail ?? null),
    physicalAddress:
      input.physicalAddress !== undefined
        ? blankToNull(input.physicalAddress)
        : (existing?.physicalAddress ?? null),
    smtpHost:
      input.smtpHost !== undefined
        ? blankToNull(input.smtpHost)
        : (existing?.smtpHost ?? null),
    smtpPort: input.smtpPort ?? existing?.smtpPort ?? 587,
    smtpUsername:
      input.smtpUsername !== undefined
        ? blankToNull(input.smtpUsername)
        : (existing?.smtpUsername ?? null),
    smtpPassword:
      input.smtpPassword !== undefined &&
      input.smtpPassword !== null &&
      input.smtpPassword !== ""
        ? // Gmail App Passwords are often pasted with spaces.
          input.smtpPassword.replace(/\s+/g, "")
        : (existing?.smtpPassword ?? null),
    smtpEncryption: input.smtpEncryption ?? existing?.smtpEncryption ?? "STARTTLS",
    emailsPerMinute: input.emailsPerMinute ?? existing?.emailsPerMinute ?? 30,
    imapHost:
      input.imapHost !== undefined
        ? blankToNull(input.imapHost)
        : (existing?.imapHost ?? null),
    imapPort: input.imapPort ?? existing?.imapPort ?? 993,
    imapUsername:
      input.imapUsername !== undefined
        ? blankToNull(input.imapUsername)
        : (existing?.imapUsername ?? null),
    imapPassword:
      input.imapPassword !== undefined && input.imapPassword !== null && input.imapPassword !== ""
        ? input.imapPassword
        : (existing?.imapPassword ?? null),
    imapEncryption: input.imapEncryption ?? existing?.imapEncryption ?? "SSL/TLS",
  };

  const row = await prisma.emailDeliverySettings.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });

  return toPublic(row);
}

function probeTcp(host: string, port: number, timeoutMs = 4000) {
  return new Promise<{ ok: true } | { ok: false; error: string }>((resolve) => {
    const socket = net.connect({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve({ ok: false, error: `Timed out connecting to ${host}:${port}` });
    }, timeoutMs);

    socket.once("connect", () => {
      clearTimeout(timer);
      socket.end();
      resolve({ ok: true });
    });
    socket.once("error", (err) => {
      clearTimeout(timer);
      resolve({
        ok: false,
        error: err.message || `Could not reach ${host}:${port}`,
      });
    });
  });
}

export async function testImapConnection(userId: string) {
  const row = await getDeliverySettingsRaw(userId);
  const host = row?.imapHost?.trim();
  const port = row?.imapPort ?? 993;
  if (!host) {
    return {
      ok: false as const,
      error: "Save an IMAP host first, then test the connection.",
    };
  }
  if (!row?.imapUsername || !row.imapPassword) {
    return {
      ok: false as const,
      error: "IMAP username and password are required before testing.",
    };
  }
  const probe = await probeTcp(host, port);
  if (!probe.ok) return probe;
  return {
    ok: true as const,
    message: `Reached ${host}:${port}. Full IMAP login will run when bounce scanning is enabled.`,
  };
}

export async function sendTestEmail(userId: string, toEmail: string) {
  const row = await getDeliverySettingsRaw(userId);
  const cfg = env();
  const fromEmail = row?.fromEmail?.trim() || cfg.SMTP_FROM_EMAIL;
  const fromName = row?.fromName?.trim() || cfg.SMTP_FROM_NAME || "AI Affiliate Suite";
  const smtpHost = row?.smtpHost?.trim() || cfg.SMTP_HOST;

  if (!fromEmail) {
    return {
      ok: false as const,
      error: "Set a From Email in Sender Identity before sending a test.",
    };
  }

  const outbound = {
    to: toEmail,
    subject: "AI Affiliate Suite — test email",
    html: `<p>This is a test email from <strong>${fromName}</strong>.</p><p>If you received this, sender settings are wired to the delivery provider.</p>`,
    text: `This is a test email from ${fromName}. If you received this, sender settings are wired to the delivery provider.`,
    fromName,
    fromEmail,
    replyTo: row?.replyToEmail ?? undefined,
    idempotencyKey: `email-setup-test:${userId}:${Date.now()}`,
  };

  const userSmtpReady =
    smtpConfigReady({
      host: row?.smtpHost ?? "",
      port: row?.smtpPort ?? 587,
    }) && Boolean(row?.smtpPassword?.trim());

  if (userSmtpReady) {
    const probe = await probeTcp(row!.smtpHost!.trim(), row!.smtpPort ?? 587);
    if (!probe.ok) {
      return {
        ok: false as const,
        error: `SMTP host unreachable: ${probe.error}`,
      };
    }
    const result = await sendViaSmtp(
      {
        host: row!.smtpHost!,
        port: row!.smtpPort ?? 587,
        username: row!.smtpUsername,
        password: row!.smtpPassword,
        encryption: row!.smtpEncryption,
      },
      outbound,
    );
    if (!result.ok) {
      return {
        ok: false as const,
        error: result.error || "SMTP rejected the test email.",
      };
    }
    return {
      ok: true as const,
      message: `Test email sent via SMTP to ${toEmail}. Check the inbox (and spam).`,
      provider: "smtp" as const,
    };
  }

  if (!smtpHost && cfg.EMAIL_MARKETING_PROVIDER === "smtp") {
    return {
      ok: false as const,
      error: "Configure SMTP host and password before sending a live test.",
    };
  }

  const provider = getMarketingDeliveryProvider();
  const result = await provider.send(outbound);

  if (!result.ok) {
    return {
      ok: false as const,
      error:
        result.error ||
        "Delivery provider rejected the test.",
    };
  }

  if (provider.key === "mock") {
    return {
      ok: true as const,
      message: `Mock accepted for ${toEmail} — no real inbox delivery. Save SMTP host + Gmail App Password in Email Setup to send real mail.`,
      provider: "mock" as const,
    };
  }

  return {
    ok: true as const,
    message: `Test accepted via ${provider.key} for ${toEmail}.`,
    provider: provider.key,
  };
}
