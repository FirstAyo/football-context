import { createHmac } from "node:crypto";

// RFC 6238 test helper only: application authentication remains Better Auth.
export function totp(secret: string, now = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of secret.toUpperCase().replace(/=+$/, ""))
    bits += alphabet.indexOf(char).toString(2).padStart(5, "0");
  const bytes = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const digest = createHmac("sha1", bytes).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(
    6,
    "0",
  );
}

export async function emailText(
  to: string,
  subject: string,
  api = process.env.MAILPIT_API ?? "http://mailpit:8025",
) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const list = (await (await fetch(api + "/api/v1/messages")).json()) as {
      messages: { ID: string; Subject: string; To: { Address: string }[] }[];
    };
    const found = list.messages.find(
      (message) =>
        message.Subject === subject &&
        message.To.some((recipient) => recipient.Address === to),
    );
    if (found) {
      const message = (await (
        await fetch(api + "/api/v1/message/" + found.ID)
      ).json()) as { Text: string };
      return message.Text;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Expected local email not received");
}
export function fragmentToken(text: string) {
  const match = text.match(/#token=([^\s]+)/);
  if (!match) throw new Error("Local email token absent");
  return match[1];
}
export class CookieJar {
  private values = new Map<string, string>();
  absorb(response: Response) {
    for (const value of response.headers.getSetCookie()) {
      const [pair] = value.split(";");
      const equals = pair.indexOf("=");
      const key = pair.slice(0, equals);
      const entry = pair.slice(equals + 1);
      if (!entry || /max-age=0/i.test(value)) this.values.delete(key);
      else this.values.set(key, entry);
    }
  }
  get header() {
    return [...this.values].map(([key, value]) => `${key}=${value}`).join("; ");
  }
}
