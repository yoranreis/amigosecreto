import type { ParticipantRecord } from "../types";
import { DomainError } from "./admin-store";
import { decryptAssignment } from "./crypto";
import { REDIS_KEYS } from "./keys";
import { authenticateParticipantBySession } from "./participant-store";
import { getRedis } from "./redis";

/**
 * STRICTLY ISOLATED REVEAL MODULE
 *
 * Security boundary:
 * - Imported ONLY by POST /api/events/[slug]/reveal
 * - NEVER imported by any /api/admin/* route or admin-store module
 * - Decrypts exclusively for the authenticated participant OR a dependent child
 *   strictly owned by that authenticated guardian (`child.guardianId === auth.participant.id`)
 * - Rejects any attempt to query another participant with 403 Forbidden
 * - Fully idempotent: repeated calls always return the exact same recipient
 * - Stores ZERO timestamps, ZERO ordering, and ZERO logs of assignments
 */
export async function revealParticipantAssignment(
  slug: string,
  sessionToken: string | undefined,
  requestedParticipantId?: string
): Promise<{
  participantId: string;
  participantName: string;
  recipientName: string;
  eventName: string;
  eventDate: string | null;
  giftBudget: string | null;
  drawVersion: number;
}> {
  const auth = await authenticateParticipantBySession(slug, sessionToken);
  if (!auth) {
    throw new DomainError(
      "Sua sessão privada não foi encontrada neste dispositivo. Utilize seu código secreto para recuperar o acesso.",
      401
    );
  }

  if (auth.meta.status !== "RELEASED") {
    throw new DomainError("O sorteio ainda não foi liberado pelo organizador.", 409);
  }

  const redis = getRedis();
  let target: ParticipantRecord = auth.participant;

  if (requestedParticipantId && requestedParticipantId !== auth.participant.id) {
    const rawTarget = await redis.hget(
      REDIS_KEYS.eventParticipants(slug),
      requestedParticipantId
    );
    if (!rawTarget) {
      throw new DomainError("Acesso não autorizado a este participante.", 403);
    }
    const parsedTarget = JSON.parse(rawTarget) as ParticipantRecord;
    if (!parsedTarget.isChild || parsedTarget.guardianId !== auth.participant.id) {
      throw new DomainError("Acesso não autorizado a este participante.", 403);
    }
    target = parsedTarget;
  }

  if (target.status !== "APPROVED") {
    throw new DomainError(
      "Esta inscrição não foi incluída na lista aprovada para este sorteio.",
      403
    );
  }

  const encrypted = await redis.hget(
    REDIS_KEYS.eventAssignments(slug),
    target.id
  );
  if (!encrypted) {
    throw new DomainError(
      "Nenhuma atribuição encontrada para esta inscrição neste sorteio.",
      404
    );
  }

  const receiverId = decryptAssignment(auth.meta.id, target.id, encrypted);
  const rawReceiver = await redis.hget(
    REDIS_KEYS.eventParticipants(slug),
    receiverId
  );
  if (!rawReceiver) {
    throw new DomainError("Não foi possível carregar o resultado sorteado.", 500);
  }

  const receiver = JSON.parse(rawReceiver) as ParticipantRecord;

  // Idempotently mark private boolean flag (no timestamp, no ordering, invisible to organizer)
  const marked = await redis.atomicMarkOpened(
    slug, target.id, auth.meta.drawVersion, auth.meta.ttlSeconds
  );
  if (!marked) {
    throw new DomainError("O sorteio foi reiniciado. Atualize a página e aguarde a nova liberação.", 409);
  }

  return {
    participantId: target.id,
    participantName: target.name,
    recipientName: receiver.name,
    eventName: auth.meta.name,
    eventDate: auth.meta.eventDate,
    giftBudget: auth.meta.giftBudget,
    drawVersion: auth.meta.drawVersion,
  };
}
