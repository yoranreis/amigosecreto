import crypto from "node:crypto";
import { getServerConfig } from "./env";

// Unambiguous 30-character alphabet (omits 0, O, 1, I, L) -> 30^16 ≈ 78.5 bits of entropy
const RECOVERY_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const RECOVERY_LENGTH = 16;

export function generateOpaqueId(bytes = 12): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function generateEventSlug(eventName: string): string {
  const base = eventName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);

  const suffix = Array.from({ length: 6 }, () => {
    const idx = crypto.randomInt(0, RECOVERY_ALPHABET.length);
    return RECOVERY_ALPHABET[idx].toLowerCase();
  }).join("");

  return `${base || "evento"}-${suffix}`;
}

export function normalizeParticipantName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function hashSessionToken(token: string): string {
  const { sessionPepper } = getServerConfig();
  return crypto
    .createHmac("sha256", sessionPepper)
    .update(`session:v1:${token}`)
    .digest("hex");
}

export function hashIpAddress(ip: string): string {
  const { sessionPepper } = getServerConfig();
  return crypto
    .createHmac("sha256", sessionPepper)
    .update(`ip:v1:${ip}`)
    .digest("hex")
    .slice(0, 32);
}

export function generateRecoveryCode(): string {
  let raw = "";
  for (let i = 0; i < RECOVERY_LENGTH; i++) {
    raw += RECOVERY_ALPHABET[crypto.randomInt(0, RECOVERY_ALPHABET.length)];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function hashRecoveryCode(
  code: string,
  saltHex?: string
): { salt: string; hash: string } {
  const { sessionPepper } = getServerConfig();
  const salt = saltHex ?? crypto.randomBytes(16).toString("hex");
  const normalized = normalizeRecoveryCode(code);
  const derived = crypto.scryptSync(
    `${sessionPepper}:${normalized}`,
    salt,
    32,
    { N: 16384, r: 8, p: 1 }
  );
  return { salt, hash: derived.toString("hex") };
}

export function verifyRecoveryCode(
  candidateCode: string,
  salt: string,
  expectedHashHex: string
): boolean {
  const normalized = normalizeRecoveryCode(candidateCode);
  if (normalized.length !== RECOVERY_LENGTH) {
    return false;
  }
  const { hash } = hashRecoveryCode(normalized, salt);
  const actualBuf = Buffer.from(hash, "hex");
  const expectedBuf = Buffer.from(expectedHashHex, "hex");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function verifyOrganizerAccessKey(candidate: string): boolean {
  const { organizerAccessKey, sessionPepper } = getServerConfig();
  const actual = crypto
    .createHmac("sha256", sessionPepper)
    .update(`org-key:v1:${candidate}`)
    .digest();
  const expected = crypto
    .createHmac("sha256", sessionPepper)
    .update(`org-key:v1:${organizerAccessKey}`)
    .digest();
  return crypto.timingSafeEqual(actual, expected);
}

export function encryptAssignment(
  eventId: string,
  giverId: string,
  receiverId: string
): string {
  const { assignmentEncryptionKeyHex } = getServerConfig();
  const key = Buffer.from(assignmentEncryptionKeyHex, "hex");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(`atelier-assignment:v1:${eventId}:${giverId}`, "utf8"));
  const ciphertext = Buffer.concat([
    cipher.update(receiverId, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${ciphertext.toString("hex")}`;
}

export function decryptAssignment(
  eventId: string,
  giverId: string,
  encodedPayload: string
): string {
  const parts = encodedPayload.split(":");
  if (parts.length !== 3) {
    throw new Error("Formato de atribuição criptografada inválido.");
  }
  const [ivHex, tagHex, cipherHex] = parts;
  const { assignmentEncryptionKeyHex } = getServerConfig();
  const key = Buffer.from(assignmentEncryptionKeyHex, "hex");
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAAD(Buffer.from(`atelier-assignment:v1:${eventId}:${giverId}`, "utf8"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
