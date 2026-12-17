const DEFAULT_TTL_SECONDS = 2_592_000; // 30 days

function assertServerSide(): void {
  if (typeof window !== "undefined") {
    throw new Error("Server environment configuration cannot be accessed on the client.");
  }
}

export interface ServerConfig {
  upstashUrl: string | null;
  upstashToken: string | null;
  useInMemoryMock: boolean;
  assignmentEncryptionKeyHex: string;
  sessionPepper: string;
  organizerAccessKey: string;
  eventTtlSeconds: number;
  appBaseUrl: string | null;
}

export function getServerConfig(): ServerConfig {
  assertServerSide();

  const upstashUrl =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim() ||
    process.env.STORAGE_KV_REST_API_URL?.trim() ||
    null;
  const upstashToken =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim() ||
    process.env.STORAGE_KV_REST_API_TOKEN?.trim() ||
    null;

  const useInMemoryMock =
    process.env.VERCEL !== "1" &&
    !upstashUrl &&
    process.env.USE_IN_MEMORY_REDIS_MOCK === "1";

  if (!useInMemoryMock && (!upstashUrl || !upstashToken)) {
    throw new Error(
      "Upstash Redis não configurado. Defina UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN (ou conecte a integração Upstash na Vercel que cria KV_REST_API_URL / KV_REST_API_TOKEN)."
    );
  }

  const assignmentEncryptionKeyHex =
    process.env.ASSIGNMENT_ENCRYPTION_KEY?.trim() || "";
  if (!/^[0-9a-fA-F]{64}$/.test(assignmentEncryptionKeyHex)) {
    throw new Error(
      "ASSIGNMENT_ENCRYPTION_KEY deve conter exatamente 64 caracteres hexadecimais (32 bytes)."
    );
  }

  const sessionPepper = process.env.SESSION_PEPPER?.trim() || "";
  if (sessionPepper.length < 32) {
    throw new Error("SESSION_PEPPER deve conter pelo menos 32 caracteres.");
  }

  const organizerAccessKey = process.env.ORGANIZER_ACCESS_KEY?.trim() || "";
  if (organizerAccessKey.length < 12) {
    throw new Error("ORGANIZER_ACCESS_KEY deve conter pelo menos 12 caracteres.");
  }

  const rawTtl = Number.parseInt(process.env.EVENT_TTL_SECONDS || "", 10);
  const eventTtlSeconds =
    Number.isFinite(rawTtl) && rawTtl >= 3600 ? rawTtl : DEFAULT_TTL_SECONDS;

  return {
    upstashUrl,
    upstashToken,
    useInMemoryMock,
    assignmentEncryptionKeyHex,
    sessionPepper,
    organizerAccessKey,
    eventTtlSeconds,
    appBaseUrl: process.env.APP_BASE_URL?.trim() || null,
  };
}
