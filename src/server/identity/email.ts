import "server-only";
import nodemailer from "nodemailer";
import { identityConfig } from "../../lib/identity-config";

export async function sendIdentityEmail(
  to: string,
  subject: string,
  text: string,
) {
  const config = identityConfig();
  const local = config.deployment === "local" || config.deployment === "test";
  const host = process.env.SMTP_HOST ?? (local ? "mailpit" : "");
  if (
    (!local &&
      (!host ||
        host === "mailpit" ||
        !process.env.SMTP_USER ||
        !process.env.SMTP_PASSWORD)) ||
    (local && host !== "mailpit")
  )
    throw new Error("Invalid mail configuration");
  const secure = !local && process.env.SMTP_SECURE !== "false";
  const transport = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT ?? (local ? 1025 : 465)),
    secure,
    requireTLS: !local && !secure,
    auth: local
      ? undefined
      : { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASSWORD! },
    connectionTimeout: 3000,
    greetingTimeout: 3000,
    socketTimeout: 5000,
    logger: false,
    debug: false,
  });
  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM ?? "Editorial Studio <studio@local.test>",
      to,
      subject,
      text,
    });
  } finally {
    transport.close();
  }
}
