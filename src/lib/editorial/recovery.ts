export type RecoveryMaterial = {
  scope: string;
  key: string;
  expiresAt: string;
};
export type RecoveryEnvelope = {
  version: 1;
  scope: string;
  expiresAt: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
};
const encode = (value: Uint8Array) =>
  btoa(Array.from(value, (b) => String.fromCharCode(b)).join(""));
const decode = (value: string) =>
  Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
async function importKey(key: string) {
  return crypto.subtle.importKey("raw", decode(key), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
export async function encryptRecovery(
  material: RecoveryMaterial,
  payload: unknown,
): Promise<RecoveryEnvelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData: new TextEncoder().encode(
        material.scope + "|" + material.expiresAt,
      ),
    },
    await importKey(material.key),
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  return {
    version: 1,
    scope: material.scope,
    expiresAt: material.expiresAt,
    updatedAt: new Date().toISOString(),
    iv: encode(iv),
    ciphertext: encode(new Uint8Array(encrypted)),
  };
}
export async function decryptRecovery(
  material: RecoveryMaterial,
  envelope: RecoveryEnvelope,
) {
  if (
    !Number.isFinite(new Date(envelope.expiresAt).getTime()) ||
    !Number.isFinite(new Date(material.expiresAt).getTime()) ||
    envelope.version !== 1 ||
    material.scope !== envelope.scope ||
    new Date(envelope.expiresAt).getTime() <= Date.now() ||
    new Date(material.expiresAt).getTime() <= Date.now()
  )
    throw new Error("Recovery expired or belongs to another session");
  const plain = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: decode(envelope.iv),
      additionalData: new TextEncoder().encode(
        material.scope + "|" + envelope.expiresAt,
      ),
    },
    await importKey(material.key),
    decode(envelope.ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(plain)) as unknown;
}
export function clearEditorialRecovery() {
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith("editorial-recovery:")) sessionStorage.removeItem(key);
  } catch {
    /* Recovery storage is optional. */
  }
}
