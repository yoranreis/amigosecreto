import type {
  EventMeta,
  ManagedMemberView,
  ParticipantRecord,
  ParticipantSecretRecord,
  ParticipantSelfView,
  PublicEventInfo,
} from "../types";
import { DomainError } from "./admin-store";
import {
  generateOpaqueId,
  generateRecoveryCode,
  generateSessionToken,
  hashRecoveryCode,
  hashSessionToken,
  normalizeParticipantName,
  verifyRecoveryCode,
} from "./crypto";
import { REDIS_KEYS } from "./keys";
import { type AtomicRegisterEntry, getRedis } from "./redis";

const MAX_CHILDREN_PER_GUARDIAN = 5;

function parseMeta(raw: Record<string, string> | null): EventMeta | null {
  if (!raw || !raw.id || !raw.slug || !raw.name) return null;
  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    eventDate: raw.eventDate || null,
    giftBudget: raw.giftBudget || null,
    status: raw.status === "RELEASED" ? "RELEASED" : "OPEN",
    drawVersion: Number.parseInt(raw.drawVersion || "1", 10) || 1,
    createdAt: raw.createdAt || new Date().toISOString(),
    ttlSeconds: Number.parseInt(raw.ttlSeconds || "2592000", 10) || 2_592_000,
  };
}

export async function getPublicEventInfo(slug: string): Promise<PublicEventInfo | null> {
  const raw = await getRedis().hgetall(REDIS_KEYS.eventMeta(slug));
  const meta = parseMeta(raw);
  if (!meta) return null;
  return {
    slug: meta.slug,
    name: meta.name,
    eventDate: meta.eventDate,
    giftBudget: meta.giftBudget,
    status: meta.status,
    drawVersion: meta.drawVersion,
  };
}

export async function registerParticipant(
  slug: string,
  rawName: string,
  rawChildrenNames: string[] = []
): Promise<{
  participant: ParticipantRecord;
  children: ParticipantRecord[];
  sessionToken: string;
  recoveryCode: string;
  ttlSeconds: number;
}> {
  const redis = getRedis();
  const meta = parseMeta(await redis.hgetall(REDIS_KEYS.eventMeta(slug)));
  if (!meta) {
    throw new DomainError("Convite não encontrado ou expirado.", 404);
  }
  if (meta.status !== "OPEN") {
    throw new DomainError(
      "As inscrições já foram encerradas pelo organizador. Se você já se inscreveu, utilize seu código secreto de recuperação.",
      409
    );
  }

  const cleanChildren = rawChildrenNames
    .map((c) => c.trim().replace(/\s+/g, " "))
    .filter((c) => c.length >= 2)
    .slice(0, MAX_CHILDREN_PER_GUARDIAN);

  const cleanName = rawName.trim().replace(/\s+/g, " ");
  const normalizedName = normalizeParticipantName(cleanName);
  const participantId = generateOpaqueId(12);
  const sessionToken = generateSessionToken();
  const sessionHash = hashSessionToken(sessionToken);
  const recoveryCode = generateRecoveryCode();
  const { salt: recoverySalt, hash: recoveryHash } = hashRecoveryCode(recoveryCode);
  const nowIso = new Date().toISOString();

  const participant: ParticipantRecord = {
    id: participantId,
    name: cleanName,
    normalizedName,
    status: "PENDING",
    createdAt: nowIso,
    isChild: false,
    guardianId: null,
  };

  const childrenRecords: ParticipantRecord[] = cleanChildren.map((childName, idx) => ({
    id: generateOpaqueId(12),
    name: childName,
    normalizedName: normalizeParticipantName(childName),
    status: "PENDING",
    createdAt: new Date(Date.now() + idx + 1).toISOString(),
    isChild: true,
    guardianId: participantId,
  }));

  const extraEntries: AtomicRegisterEntry[] = childrenRecords.map((child) => ({
    participantId: child.id,
    normalizedName: child.normalizedName,
    participantJson: JSON.stringify(child),
  }));

  const secret: ParticipantSecretRecord = {
    participantId,
    sessionHash,
    recoverySalt,
    recoveryHash,
  };

  const status = await redis.atomicRegisterParticipant({
    metaKey: REDIS_KEYS.eventMeta(slug),
    participantsKey: REDIS_KEYS.eventParticipants(slug),
    secretsKey: REDIS_KEYS.eventSecrets(slug),
    sessionKey: REDIS_KEYS.eventSession(slug, sessionHash),
    participantId,
    normalizedName,
    participantJson: JSON.stringify(participant),
    secretJson: JSON.stringify(secret),
    extraEntries,
    ttlSeconds: meta.ttlSeconds,
  });

  if (status === "NOT_OPEN") {
    throw new DomainError(
      "As inscrições acabaram de ser encerradas pelo organizador.",
      409
    );
  }
  if (status === "DUPLICATE_NAME") {
    throw new DomainError(
      "Já existe alguém inscrito com um desses nomes (ou há nomes repetidos). Acrescente o sobrenome ou inicial para diferenciar.",
      409
    );
  }

  return {
    participant,
    children: childrenRecords,
    sessionToken,
    recoveryCode,
    ttlSeconds: meta.ttlSeconds,
  };
}

/**
 * Allows an already-registered parent/guardian to optionally add a child
 * while registrations are still OPEN.
 */
export async function addChildForGuardian(
  slug: string,
  sessionToken: string | undefined,
  rawChildName: string
): Promise<ParticipantRecord> {
  const auth = await authenticateParticipantBySession(slug, sessionToken);
  if (!auth) {
    throw new DomainError("Sessão privada não encontrada.", 401);
  }
  if (auth.meta.status !== "OPEN") {
    throw new DomainError(
      "As inscrições já foram encerradas pelo organizador.",
      409
    );
  }

  const redis = getRedis();
  const rawAll = await redis.hgetall(REDIS_KEYS.eventParticipants(slug));
  let existingChildrenCount = 0;
  if (rawAll) {
    for (const raw of Object.values(rawAll)) {
      try {
        const parsed = JSON.parse(raw) as ParticipantRecord;
        if (parsed.guardianId === auth.participant.id) {
          existingChildrenCount++;
        }
      } catch {
        // Ignore malformed
      }
    }
  }

  if (existingChildrenCount >= MAX_CHILDREN_PER_GUARDIAN) {
    throw new DomainError(
      `É possível cadastrar no máximo ${MAX_CHILDREN_PER_GUARDIAN} crianças por responsável.`,
      400
    );
  }

  const cleanName = rawChildName.trim().replace(/\s+/g, " ");
  const normalizedName = normalizeParticipantName(cleanName);
  const childRecord: ParticipantRecord = {
    id: generateOpaqueId(12),
    name: cleanName,
    normalizedName,
    status: "PENDING",
    createdAt: new Date().toISOString(),
    isChild: true,
    guardianId: auth.participant.id,
  };

  const status = await redis.atomicRegisterParticipant({
    metaKey: REDIS_KEYS.eventMeta(slug),
    participantsKey: REDIS_KEYS.eventParticipants(slug),
    secretsKey: REDIS_KEYS.eventSecrets(slug),
    sessionKey: REDIS_KEYS.eventSession(slug, "unused"),
    participantId: childRecord.id,
    normalizedName,
    participantJson: JSON.stringify(childRecord),
    secretJson: "",
    ttlSeconds: auth.meta.ttlSeconds,
  });

  if (status === "NOT_OPEN") {
    throw new DomainError("As inscrições já foram encerradas.", 409);
  }
  if (status === "DUPLICATE_NAME") {
    throw new DomainError(
      "Já existe um participante com este nome. Acrescente uma inicial ou sobrenome.",
      409
    );
  }

  return childRecord;
}

export async function authenticateParticipantBySession(
  slug: string,
  sessionToken: string | undefined
): Promise<{ meta: EventMeta; participant: ParticipantRecord } | null> {
  if (!sessionToken || sessionToken.length < 20) return null;

  const redis = getRedis();
  const sessionHash = hashSessionToken(sessionToken);
  const participantId = await redis.get(REDIS_KEYS.eventSession(slug, sessionHash));
  if (!participantId) return null;

  const [rawMeta, rawParticipant] = await Promise.all([
    redis.hgetall(REDIS_KEYS.eventMeta(slug)),
    redis.hget(REDIS_KEYS.eventParticipants(slug), participantId),
  ]);

  const meta = parseMeta(rawMeta);
  if (!meta || !rawParticipant) return null;

  // Refresh session key TTL to stay aligned with event lifetime
  await redis.expire(REDIS_KEYS.eventSession(slug, sessionHash), meta.ttlSeconds);

  const participant = JSON.parse(rawParticipant) as ParticipantRecord;
  return { meta, participant };
}

export async function getParticipantSelfView(
  slug: string,
  sessionToken: string | undefined
): Promise<ParticipantSelfView | null> {
  const auth = await authenticateParticipantBySession(slug, sessionToken);
  if (!auth) return null;

  const redis = getRedis();
  const [hasOpened, rawAllParticipants] = await Promise.all([
    redis.sismember(REDIS_KEYS.eventOpened(slug), auth.participant.id),
    redis.hgetall(REDIS_KEYS.eventParticipants(slug)),
  ]);

  const managedChildren: ParticipantRecord[] = [];
  if (rawAllParticipants) {
    for (const raw of Object.values(rawAllParticipants)) {
      try {
        const parsed = JSON.parse(raw) as ParticipantRecord;
        if (parsed.isChild && parsed.guardianId === auth.participant.id) {
          managedChildren.push(parsed);
        }
      } catch {
        // Ignore malformed
      }
    }
  }
  managedChildren.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const childrenViews: ManagedMemberView[] = await Promise.all(
    managedChildren.map(async (child) => ({
      participantId: child.id,
      participantName: child.name,
      approvalStatus: child.status,
      hasOpened: await redis.sismember(REDIS_KEYS.eventOpened(slug), child.id),
      isChild: true,
    }))
  );

  return {
    participantId: auth.participant.id,
    participantName: auth.participant.name,
    approvalStatus: auth.participant.status,
    eventStatus: auth.meta.status,
    hasOpened,
    children: childrenViews,
  };
}

/**
 * Verifies a participant's secret recovery code across stored scrypt hashes
 * without leaking whether any individual name exists, rotates their session token,
 * revokes the previous session hash, and issues a fresh cookie token.
 */
export async function recoverParticipantSession(
  slug: string,
  candidateRecoveryCode: string
): Promise<{
  participant: ParticipantRecord;
  sessionToken: string;
  ttlSeconds: number;
} | null> {
  const redis = getRedis();
  const meta = parseMeta(await redis.hgetall(REDIS_KEYS.eventMeta(slug)));
  if (!meta) return null;

  const secretsMap = await redis.hgetall(REDIS_KEYS.eventSecrets(slug));
  if (!secretsMap) return null;

  let matchedSecret: ParticipantSecretRecord | null = null;
  for (const raw of Object.values(secretsMap)) {
    try {
      const secret = JSON.parse(raw) as ParticipantSecretRecord;
      if (
        secret &&
        secret.recoverySalt &&
        secret.recoveryHash &&
        verifyRecoveryCode(
          candidateRecoveryCode,
          secret.recoverySalt,
          secret.recoveryHash
        )
      ) {
        matchedSecret = secret;
        break;
      }
    } catch {
      // Skip invalid entry
    }
  }

  if (!matchedSecret) {
    return null;
  }

  const rawParticipant = await redis.hget(
    REDIS_KEYS.eventParticipants(slug),
    matchedSecret.participantId
  );
  if (!rawParticipant) return null;

  const participant = JSON.parse(rawParticipant) as ParticipantRecord;

  // Rotate session token atomically and invalidate prior session hash
  const newToken = generateSessionToken();
  const newHash = hashSessionToken(newToken);
  const updatedSecret: ParticipantSecretRecord = {
    ...matchedSecret,
    sessionHash: newHash,
  };

  await redis.del(REDIS_KEYS.eventSession(slug, matchedSecret.sessionHash));
  await redis.set(REDIS_KEYS.eventSession(slug, newHash), participant.id, {
    ex: meta.ttlSeconds,
  });
  await redis.hset(REDIS_KEYS.eventSecrets(slug), {
    [participant.id]: JSON.stringify(updatedSecret),
  });
  await redis.expire(REDIS_KEYS.eventSecrets(slug), meta.ttlSeconds);

  return {
    participant,
    sessionToken: newToken,
    ttlSeconds: meta.ttlSeconds,
  };
}
