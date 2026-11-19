import nodemailer from "nodemailer";
import type {
  DeliveryProviderResult,
  OutboundEmailMessage,
} from "./delivery.types.js";

export type SmtpTransportConfig = {
  host: string;
  port: number;
  username?: string | null;
  password?: string | null;
  encryption?: string | null;
};

function resolveSecure(encryption: string | null | undefined, port: number) {
  const mode = (encryption ?? "").toUpperCase();
  if (mode === "SSL/TLS" || mode === "SSL" || mode === "TLS") return true;
  if (mode === "STARTTLS") return false;
  if (mode === "NONE") return false;
  // Common defaults: 465 = implicit TLS, 587 = STARTTLS.
  return port === 465;
}

export function smtpConfigReady(config: SmtpTransportConfig | null | undefined) {
  return Boolean(config?.host?.trim());
}

export async function sendViaSmtp(
  config: SmtpTransportConfig,
  message: OutboundEmailMessage,
): Promise<DeliveryProviderResult> {
  const host = config.host.trim();
  if (!host) {
    return { ok: false, permanent: true, error: "SMTP host is required." };
  }
  if (!message.fromEmail?.trim()) {
    return {
      ok: false,
      permanent: true,
      error: "From email is required for SMTP delivery.",
    };
  }

  const port = config.port || 587;
  const secure = resolveSecure(config.encryption, port);
  const user = config.username?.trim() || undefined;
  // Gmail App Passwords are often pasted with spaces — strip them.
  const pass = config.password?.replace(/\s+/g, "") || undefined;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user && pass ? { user, pass } : undefined,
    requireTLS: !secure && (config.encryption ?? "").toUpperCase() === "STARTTLS",
    tls: { minVersion: "TLSv1.2" },
    connectionTimeout: 20_000,
    greetingTimeout: 20_000,
    socketTimeout: 30_000,
  });

  try {
    await transporter.verify();
    const info = await transporter.sendMail({
      from: message.fromName
        ? `"${message.fromName.replace(/"/g, "")}" <${message.fromEmail}>`
        : message.fromEmail,
      to: message.to,
      replyTo: message.replyTo || undefined,
      subject: message.subject,
      text: message.text,
      html: message.html,
      headers: message.headers,
      envelope: {
        from: message.fromEmail,
        to: message.to,
      },
    });

    const rejected = Array.isArray(info.rejected) ? info.rejected : [];
    if (rejected.length > 0) {
      return {
        ok: false,
        permanent: true,
        error: `SMTP rejected recipient(s): ${rejected.join(", ")}`,
      };
    }

    const accepted = Array.isArray(info.accepted) ? info.accepted : [];
    if (accepted.length === 0 && !info.messageId) {
      return {
        ok: false,
        permanent: false,
        error: `SMTP returned no acceptance (${info.response ?? "no response"})`,
      };
    }

    console.info(
      `[smtp] sent to=${message.to} messageId=${info.messageId ?? "n/a"} response=${info.response ?? "n/a"}`,
    );

    return {
      ok: true,
      accepted: true,
      providerMessageId:
        (typeof info.messageId === "string" && info.messageId) ||
        `smtp_${Date.now()}`,
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : "SMTP send failed";
    console.error(`[smtp] send failed to=${message.to}: ${raw}`);
    const permanent =
      /auth|credential|invalid login|535|534|550|551|553|mailbox unavailable/i.test(
        raw,
      );
    return {
      ok: false,
      permanent,
      error: raw,
    };
  } finally {
    transporter.close();
  }
}
