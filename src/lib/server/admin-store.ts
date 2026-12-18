import { checkDrawFeasibility, DrawInfeasibleError, generateSecureDraw } from "../draw/solver";
import type {
  AdminEventView,
  ApprovalStatus,
  EventMeta,
  ExclusionRule,
  ParticipantRecord,
} from "../types";
import {
  encryptAssignment,
  generateEventSlug,
  generateOpaqueId,
  generateSessionToken,
  hashSessionToken,
  verifyOrganizerAccessKey,
} from "./crypto";
import { getServerConfig } from "./env";
import { REDIS_KEYS } from "./keys";
import { getRedis } from "./redis";

const ADMIN_SESSION_TTL = 60 * 60 * 12; // 12 hours

export class DomainError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "DomainError";
    this.statusCode = statusCode;
  }
}

function parseEventMeta(raw: Record<string, string> | null): EventMeta | null {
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

function parseParticipants(
  raw: Record<string, string> | null
): ParticipantRecord[] {
  if (!raw) return [];
  const items: ParticipantRecord[] = [];
  for (const json of Object.values(raw)) {
    try {
      const parsed = JSON.parse(json) as ParticipantRecord;
      if (parsed && parsed.id && parsed.name) {
        // Explicit whitelist so no extraneous secret/reveal property can ever leak
        items.push({
          id: parsed.id,
          name: parsed.name,
          normalizedName: parsed.normalizedName,
          status: parsed.status === "APPROVED" ? "APPROVED" : "PENDING",
          createdAt: parsed.createdAt,
          isChild: Boolean(parsed.isChild),
          guardianId: parsed.guardianId ?? null,
        });
      }
    } catch {
      // Ignore malformed entry safely
    }
  }
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function parseExclusions(members: string[]): ExclusionRule[] {
  const rules: ExclusionRule[] = [];
  for (const item of members) {
    const sep = item.indexOf(":");
    if (sep <= 0) continue;
    const fromId = item.slice(0, sep);
    const toId = item.slice(sep + 1);
    if (fromId && toId && fromId !== toId) {
      rules.push({ fromId, toId });
    }
  }
  return rules;
}

export async function createOrganizerSession(accessKey: string): Promise<string | null> {
  if (!verifyOrganizerAccessKey(accessKey)) {
    return null;
  }
  const token = generateSessionToken();
  const hash = hashSessionToken(token);
  await getRedis().set(REDIS_KEYS.adminSession(hash), "1", {
    ex: ADMIN_SESSION_TTL,
  });
  return token;
}

export async function verifyOrganizerSession(token: string | undefined): Promise<boolean> {
  if (!token || token.length < 20) return false;
  const hash = hashSessionToken(token);
  const exists = await getRedis().get(REDIS_KEYS.adminSession(hash));
  return exists === "1";
}

export async function revokeOrganizerSession(token: string | undefined): Promise<void> {
  if (!token) return;
  const hash = hashSessionToken(token);
  await getRedis().del(REDIS_KEYS.adminSession(hash));
}

export async function createEvent(input: {
  name: string;
  eventDate?: string | null;
  giftBudget?: string | null;
}): Promise<EventMeta> {
  const redis = getRedis();
  const { eventTtlSeconds } = getServerConfig();
  const id = generateOpaqueId(12);
  const slug = generateEventSlug(input.name);
  const createdAt = new Date().toISOString();

  const meta: EventMeta = {
    id,
    slug,
    name: input.name.trim(),
    eventDate: input.eventDate?.trim() || null,
    giftBudget: input.giftBudget?.trim() || null,
    status: "OPEN",
    drawVersion: 1,
    createdAt,
    ttlSeconds: eventTtlSeconds,
  };

  const metaKey = REDIS_KEYS.eventMeta(slug);
  await redis.hset(metaKey, {
    id: meta.id,
    slug: meta.slug,
    name: meta.name,
    eventDate: meta.eventDate ?? "",
    giftBudget: meta.giftBudget ?? "",
    status: meta.status,
    drawVersion: String(meta.drawVersion),
    createdAt: meta.createdAt,
    ttlSeconds: String(meta.ttlSeconds),
  });
  await redis.expire(metaKey, eventTtlSeconds);
  await redis.sadd(REDIS_KEYS.eventsIndex, slug);

  return meta;
}

export async function listEvents(): Promise<EventMeta[]> {
  const redis = getRedis();
  const slugs = await redis.smembers(REDIS_KEYS.eventsIndex);
  const events: EventMeta[] = [];

  for (const slug of slugs) {
    const raw = await redis.hgetall(REDIS_KEYS.eventMeta(slug));
    if (raw === null) {
      // Clean up genuinely expired event slug from index lazily
      await redis.srem(REDIS_KEYS.eventsIndex, slug);
      continue;
    }
    const parsed = parseEventMeta(raw);
    if (parsed) {
      events.push(parsed);
    }
  }

  return events.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Returns the organizer management snapshot.
 * Strictly NEVER touches assignments or the private opened set.
 */
export async function getAdminEventView(slug: string): Promise<AdminEventView | null> {
  const redis = getRedis();
  const meta = parseEventMeta(await redis.hgetall(REDIS_KEYS.eventMeta(slug)));
  if (!meta) return null;

  const [rawParticipants, rawExclusions] = await Promise.all([
    redis.hgetall(REDIS_KEYS.eventParticipants(slug)),
    redis.smembers(REDIS_KEYS.eventExclusions(slug)),
  ]);

  const participants = parseParticipants(rawParticipants);
  const exclusions = parseExclusions(rawExclusions);
  const approvedIds = participants
    .filter((p) => p.status === "APPROVED")
    .map((p) => p.id);

  const feasibility = checkDrawFeasibility(approvedIds, exclusions);

  return {
    meta,
    participants,
    exclusions,
    feasibility,
  };
}

export async function updateEventMeta(
  slug: string,
  updates: { name?: string; eventDate?: string | null; giftBudget?: string | null }
): Promise<EventMeta> {
  const redis = getRedis();
  const metaKey = REDIS_KEYS.eventMeta(slug);
  const existing = parseEventMeta(await redis.hgetall(metaKey));
  if (!existing) {
    throw new DomainError("Evento não encontrado.", 404);
  }
  if (existing.status !== "OPEN") {
    throw new DomainError("Não é possível editar detalhes após a liberação do sorteio.", 409);
  }

  const next: EventMeta = {
    ...existing,
    name: updates.name !== undefined ? updates.name.trim() : existing.name,
    eventDate:
      updates.eventDate !== undefined ? updates.eventDate?.trim() || null : existing.eventDate,
    giftBudget:
      updates.giftBudget !== undefined
        ? updates.giftBudget?.trim() || null
        : existing.giftBudget,
  };

  await redis.hset(metaKey, {
    name: next.name,
    eventDate: next.eventDate ?? "",
    giftBudget: next.giftBudget ?? "",
  });
  await redis.expire(metaKey, existing.ttlSeconds);

  return next;
}

export async function setParticipantApproval(
  slug: string,
  participantId: string,
  status: ApprovalStatus
): Promise<ParticipantRecord> {
  const redis = getRedis();
  const meta = parseEventMeta(await redis.hgetall(REDIS_KEYS.eventMeta(slug)));
  if (!meta) throw new DomainError("Evento não encontrado.", 404);
  if (meta.status !== "OPEN") {
    throw new DomainError("O evento já foi liberado e não pode mais ser alterado.", 409);
  }

  const partsKey = REDIS_KEYS.eventParticipants(slug);
  const raw = await redis.hget(partsKey, participantId);
  if (!raw) throw new DomainError("Participante não encontrado.", 404);

  const parsed = JSON.parse(raw) as ParticipantRecord;
  const updated: ParticipantRecord = {
    id: parsed.id,
    name: parsed.name,
    normalizedName: parsed.normalizedName,
    status,
    createdAt: parsed.createdAt,
    isChild: Boolean(parsed.isChild),
    guardianId: parsed.guardianId ?? null,
  };

  await redis.hset(partsKey, { [participantId]: JSON.stringify(updated) });
  await redis.expire(partsKey, meta.ttlSeconds);
  return updated;
}

export async function removeParticipant(slug: string, participantId: string): Promise<void> {
  const redis = getRedis();
  const meta = parseEventMeta(await redis.hgetall(REDIS_KEYS.eventMeta(slug)));
  if (!meta) throw new DomainError("Evento não encontrado.", 404);
  if (meta.status !== "OPEN") {
    throw new DomainError("Não é possível remover participantes após a liberação.", 409);
  }

  const partsKey = REDIS_KEYS.eventParticipants(slug);
  const secretsKey = REDIS_KEYS.eventSecrets(slug);
  const allParticipants = parseParticipants(await redis.hgetall(partsKey));
  const idsToRemove = new Set<string>([participantId]);
  // If removing a guardian, also remove dependent children registered under their session
  for (const p of allParticipants) {
    if (p.guardianId === participantId) {
      idsToRemove.add(p.id);
    }
  }

  for (const targetId of idsToRemove) {
    const rawSecret = await redis.hget(secretsKey, targetId);
    if (rawSecret) {
      try {
        const parsed = JSON.parse(rawSecret) as { sessionHash?: string };
        if (parsed.sessionHash) {
          await redis.del(REDIS_KEYS.eventSession(slug, parsed.sessionHash));
        }
      } catch {
        // Ignore malformed secret
      }
    }
  }

  const removeList = Array.from(idsToRemove);
  await redis.hdel(partsKey, ...removeList);
  await redis.hdel(secretsKey, ...removeList);

  // Remove any exclusion referencing any removed participant
  const exclKey = REDIS_KEYS.eventExclusions(slug);
  const exclusions = await redis.smembers(exclKey);
  const toRemove = exclusions.filter((rule) => {
    const [a, b] = rule.split(":");
    return idsToRemove.has(a) || idsToRemove.has(b);
  });
  if (toRemove.length > 0) {
    await redis.srem(exclKey, ...toRemove);
  }
}

export async function addExclusion(
  slug: string,
  fromId: string,
  toId: string,
  mutual = true
): Promise<void> {
  if (fromId === toId) {
    throw new DomainError("Selecione dois participantes diferentes.", 400);
  }

  const redis = getRedis();
  const meta = parseEventMeta(await redis.hgetall(REDIS_KEYS.eventMeta(slug)));
  if (!meta) throw new DomainError("Evento não encontrado.", 404);
  if (meta.status !== "OPEN") {
    throw new DomainError("Não é possível alterar restrições após a liberação.", 409);
  }

  const [pFrom, pTo] = await Promise.all([
    redis.hget(REDIS_KEYS.eventParticipants(slug), fromId),
    redis.hget(REDIS_KEYS.eventParticipants(slug), toId),
  ]);
  if (!pFrom || !pTo) {
    throw new DomainError("Participante informado não existe neste evento.", 404);
  }

  const exclKey = REDIS_KEYS.eventExclusions(slug);
  const pairs = mutual ? [`${fromId}:${toId}`, `${toId}:${fromId}`] : [`${fromId}:${toId}`];
  await redis.sadd(exclKey, ...pairs);
  await redis.expire(exclKey, meta.ttlSeconds);
}

export async function removeExclusion(
  slug: string,
  fromId: string,
  toId: string,
  mutual = true
): Promise<void> {
  const redis = getRedis();
  const meta = parseEventMeta(await redis.hgetall(REDIS_KEYS.eventMeta(slug)));
  if (!meta) throw new DomainError("Evento não encontrado.", 404);
  if (meta.status !== "OPEN") {
    throw new DomainError("Não é possível alterar restrições após a liberação.", 409);
  }

  const exclKey = REDIS_KEYS.eventExclusions(slug);
  const pairs = mutual ? [`${fromId}:${toId}`, `${toId}:${fromId}`] : [`${fromId}:${toId}`];
  await redis.srem(exclKey, ...pairs);
}

/**
 * Locks registrations, generates ONE complete CSPRNG valid draw respecting all restrictions,
 * encrypts every individual assignment with AES-256-GCM, and commits atomically via Lua.
 *
 * Returns only the new event status and approved participant count — NEVER any assignment.
 */
export async function releaseEventDraw(
  slug: string
): Promise<{ status: "RELEASED"; approvedCount: number }> {
  const redis = getRedis();
  const lockKey = REDIS_KEYS.eventReleaseLock(slug);

  const lockAcquired = await redis.set(lockKey, "1", { ex: 15, nx: true });
  if (!lockAcquired) {
    throw new DomainError("Liberação do sorteio já está em andamento.", 409);
  }

  try {
    const meta = parseEventMeta(await redis.hgetall(REDIS_KEYS.eventMeta(slug)));
    if (!meta) throw new DomainError("Evento não encontrado.", 404);
    if (meta.status !== "OPEN") {
      throw new DomainError("O sorteio deste evento já foi liberado anteriormente.", 409);
    }

    const [rawParticipants, rawExclusions] = await Promise.all([
      redis.hgetall(REDIS_KEYS.eventParticipants(slug)),
      redis.smembers(REDIS_KEYS.eventExclusions(slug)),
    ]);

    const participants = parseParticipants(rawParticipants);
    const approvedIds = participants
      .filter((p) => p.status === "APPROVED")
      .map((p) => p.id);
    const exclusions = parseExclusions(rawExclusions);

    let rawAssignments: Record<string, string>;
    try {
      rawAssignments = generateSecureDraw(approvedIds, exclusions);
    } catch (err) {
      if (err instanceof DrawInfeasibleError) {
        throw new DomainError(err.message, 422);
      }
      throw err;
    }

    // Encrypt every single assignment individually with AAD bound to (eventId, giverId)
    const encryptedAssignments: Record<string, string> = {};
    for (const [giverId, receiverId] of Object.entries(rawAssignments)) {
      encryptedAssignments[giverId] = encryptAssignment(meta.id, giverId, receiverId);
    }

    const commitResult = await redis.atomicReleaseEvent({
      metaKey: REDIS_KEYS.eventMeta(slug),
      assignmentsKey: REDIS_KEYS.eventAssignments(slug),
      participantsKey: REDIS_KEYS.eventParticipants(slug),
      secretsKey: REDIS_KEYS.eventSecrets(slug),
      exclusionsKey: REDIS_KEYS.eventExclusions(slug),
      assignments: encryptedAssignments,
      drawVersion: meta.drawVersion,
      ttlSeconds: meta.ttlSeconds,
    });

    if (commitResult !== "RELEASED") {
      throw new DomainError("O sorteio deste evento já foi liberado.", 409);
    }

    return {
      status: "RELEASED",
      approvedCount: approvedIds.length,
    };
  } finally {
    await redis.del(lockKey);
  }
}

/**
 * Replace the complete draw, keeping registrations closed and preserving all
 * participant sessions and restrictions. No private result is read or returned.
 */
export async function redrawEvent(
  slug: string,
  expectedVersion: number
): Promise<{ status: "RELEASED" }> {
  const redis = getRedis();
  const lockKey = REDIS_KEYS.eventReleaseLock(slug);
  const lockAcquired = await redis.set(lockKey, "1", { ex: 15, nx: true });
  if (!lockAcquired) {
    throw new DomainError("Outra alteração no sorteio está em andamento.", 409);
  }

  try {
    const meta = parseEventMeta(await redis.hgetall(REDIS_KEYS.eventMeta(slug)));
    if (!meta) throw new DomainError("Evento não encontrado.", 404);
    if (meta.status !== "RELEASED" || meta.drawVersion !== expectedVersion) {
      throw new DomainError("O estado do evento mudou. Atualize o painel antes de tentar novamente.", 409);
    }
    const [rawParticipants, rawExclusions] = await Promise.all([
      redis.hgetall(REDIS_KEYS.eventParticipants(slug)),
      redis.smembers(REDIS_KEYS.eventExclusions(slug)),
    ]);
    const approvedIds = parseParticipants(rawParticipants)
      .filter((p) => p.status === "APPROVED")
      .map((p) => p.id);

    let assignments: Record<string, string>;
    try {
      assignments = generateSecureDraw(approvedIds, parseExclusions(rawExclusions));
    } catch (err) {
      if (err instanceof DrawInfeasibleError) throw new DomainError(err.message, 422);
      throw err;
    }
    const encrypted: Record<string, string> = {};
    for (const [giverId, receiverId] of Object.entries(assignments)) {
      encrypted[giverId] = encryptAssignment(meta.id, giverId, receiverId);
    }
    if (!(await redis.atomicRedrawEvent(slug, encrypted, expectedVersion, meta.ttlSeconds))) {
      throw new DomainError("O sorteio já foi alterado. Atualize o painel.", 409);
    }
    return { status: "RELEASED" };
  } finally {
    await redis.del(lockKey);
  }
}
