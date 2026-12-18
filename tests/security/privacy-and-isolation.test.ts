import fs from "node:fs";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

// Configure test-only isolated environment BEFORE loading server modules
process.env.USE_IN_MEMORY_REDIS_MOCK = "1";
process.env.ORGANIZER_ACCESS_KEY = "unit-test-organizer-secret-key-2026";
process.env.ASSIGNMENT_ENCRYPTION_KEY =
  "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
process.env.SESSION_PEPPER =
  "0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c4b5a69788796a5b4c3d2e1f0";
process.env.EVENT_TTL_SECONDS = "2592000";

import {
  addExclusion,
  createEvent,
  createOrganizerSession,
  getAdminEventView,
  releaseEventDraw,
  redrawEvent,
  setParticipantApproval,
  verifyOrganizerSession,
} from "@/lib/server/admin-store";
import { decryptAssignment, encryptAssignment } from "@/lib/server/crypto";
import { REDIS_KEYS } from "@/lib/server/keys";
import {
  getParticipantSelfView,
  recoverParticipantSession,
  registerParticipant,
} from "@/lib/server/participant-store";
import { getRedis, resetTestRedisStore } from "@/lib/server/redis";
import { revealParticipantAssignment } from "@/lib/server/reveal-store";

describe("Security, Privacy, Impersonation, Concurrency & Zero-Leakage Audit", () => {
  beforeAll(() => {
    getRedis();
  });

  beforeEach(() => {
    resetTestRedisStore();
  });

  it("encrypts assignments at rest with AES-256-GCM bound to (eventId, giverId) AAD", async () => {
    const cipher = encryptAssignment("ev-1", "alice", "bob");
    expect(cipher).not.toContain("bob");
    expect(cipher).not.toContain("alice");
    expect(decryptAssignment("ev-1", "alice", cipher)).toBe("bob");

    // Cross-participant ciphertext transplant must fail authentication tag check
    expect(() => decryptAssignment("ev-1", "carol", cipher)).toThrow();
    expect(() => decryptAssignment("ev-2", "alice", cipher)).toThrow();
  });

  it("stores tokens and recovery codes strictly hashed and never plaintext in Redis", async () => {
    const event = await createEvent({ name: "Natal Secreto" });
    const reg = await registerParticipant(event.slug, "Matheus Silva");

    const rawSecrets = await getRedis().hgetall(REDIS_KEYS.eventSecrets(event.slug));
    const serialized = JSON.stringify(rawSecrets);
    expect(serialized).not.toContain(reg.sessionToken);
    expect(serialized).not.toContain(reg.recoveryCode);
    expect(serialized).not.toContain(reg.recoveryCode.replace(/-/g, ""));
  });

  it("prevents impersonation, cross-participant access, and invalidates old session upon recovery", async () => {
    const event = await createEvent({ name: "Festa Privada" });
    const alice = await registerParticipant(event.slug, "Alice");
    const bruno = await registerParticipant(event.slug, "Bruno");
    const clara = await registerParticipant(event.slug, "Clara");

    await setParticipantApproval(event.slug, alice.participant.id, "APPROVED");
    await setParticipantApproval(event.slug, bruno.participant.id, "APPROVED");
    await setParticipantApproval(event.slug, clara.participant.id, "APPROVED");
    await releaseEventDraw(event.slug);

    // Unauthenticated or forged tokens cannot reveal anything
    await expect(
      revealParticipantAssignment(event.slug, undefined)
    ).rejects.toMatchObject({ statusCode: 401 });
    await expect(
      revealParticipantAssignment(event.slug, "forged-token-with-enough-length-1234567890")
    ).rejects.toMatchObject({ statusCode: 401 });

    // Invalid recovery code returns null
    const badRecovery = await recoverParticipantSession(
      event.slug,
      "AAAA-BBBB-CCCC-DDDD"
    );
    expect(badRecovery).toBeNull();

    // Alice reveals her result
    const aliceFirst = await revealParticipantAssignment(
      event.slug,
      alice.sessionToken
    );

    // Alice recovers access on a second device with her secret recovery code
    const recovered = await recoverParticipantSession(
      event.slug,
      alice.recoveryCode
    );
    expect(recovered).not.toBeNull();
    expect(recovered!.participant.id).toBe(alice.participant.id);

    // Old token must immediately be revoked after recovery rotation
    await expect(
      revealParticipantAssignment(event.slug, alice.sessionToken)
    ).rejects.toMatchObject({ statusCode: 401 });

    // New rotated token yields the EXACT same assignment
    const aliceSecond = await revealParticipantAssignment(
      event.slug,
      recovered!.sessionToken
    );
    expect(aliceSecond.recipientName).toBe(aliceFirst.recipientName);

    // Bruno's token yields Bruno's own distinct recipient, never Alice's
    const brunoResult = await revealParticipantAssignment(
      event.slug,
      bruno.sessionToken
    );
    expect(brunoResult.recipientName).not.toBe(aliceFirst.recipientName);
    expect(brunoResult.recipientName).not.toBe("Bruno");
  });

  it("enforces zero leakage to organizer: no assignments, no reveal indicators, no timestamps", async () => {
    const event = await createEvent({ name: "Sigilo Total" });
    const p1 = await registerParticipant(event.slug, "Helena");
    const p2 = await registerParticipant(event.slug, "Rafael");
    const p3 = await registerParticipant(event.slug, "Sofia");

    await setParticipantApproval(event.slug, p1.participant.id, "APPROVED");
    await setParticipantApproval(event.slug, p2.participant.id, "APPROVED");
    await setParticipantApproval(event.slug, p3.participant.id, "APPROVED");

    await releaseEventDraw(event.slug);

    // Snapshot organizer view BEFORE anyone opens
    const adminBefore = await getAdminEventView(event.slug);

    // Two participants reveal their secret friend
    await revealParticipantAssignment(event.slug, p1.sessionToken);
    await revealParticipantAssignment(event.slug, p2.sessionToken);

    // Snapshot organizer view AFTER reveals — must be byte-for-byte identical!
    const adminAfter = await getAdminEventView(event.slug);
    expect(adminAfter).toEqual(adminBefore);

    const adminJson = JSON.stringify(adminAfter);
    expect(adminJson).not.toContain("hasOpened");
    expect(adminJson).not.toContain("revealed");
    expect(adminJson).not.toContain("recipient");
    expect(adminJson).not.toContain("assignment");
    expect(adminJson).not.toContain("openedAt");
    expect(adminJson).not.toContain("recoveryHash");
    expect(adminJson).not.toContain("sessionHash");
  });

  it("enforces static code boundary: zero admin routes or admin-store import reveal-store or opened key", () => {
    const adminApiDir = path.resolve(process.cwd(), "src/app/api/admin");
    const filesToScan: string[] = [
      path.resolve(process.cwd(), "src/lib/server/admin-store.ts"),
    ];

    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
          filesToScan.push(full);
        }
      }
    }
    walk(adminApiDir);

    expect(filesToScan.length).toBeGreaterThan(4);
    for (const file of filesToScan) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).not.toContain("reveal-store");
      expect(content).not.toContain("eventOpened");
      expect(content).not.toContain("decryptAssignment");
    }
  });

  it("handles concurrent release attempts atomically and freezes state afterward", async () => {
    const event = await createEvent({ name: "Concorrência" });
    const p1 = await registerParticipant(event.slug, "Ana");
    const p2 = await registerParticipant(event.slug, "Lucas");
    const p3 = await registerParticipant(event.slug, "Marina");
    const p4 = await registerParticipant(event.slug, "Pedro");

    for (const p of [p1, p2, p3, p4]) {
      await setParticipantApproval(event.slug, p.participant.id, "APPROVED");
    }
    await addExclusion(event.slug, p1.participant.id, p2.participant.id, true);

    // Fire 8 simultaneous release attempts
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () => releaseEventDraw(event.slug))
    );
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(7);

    // Registration, approval edits, and exclusions must now be permanently blocked
    await expect(registerParticipant(event.slug, "Invasor")).rejects.toMatchObject({
      statusCode: 409,
    });
    await expect(
      setParticipantApproval(event.slug, p1.participant.id, "PENDING")
    ).rejects.toMatchObject({ statusCode: 409 });
    await expect(
      addExclusion(event.slug, p3.participant.id, p4.participant.id, true)
    ).rejects.toMatchObject({ statusCode: 409 });

    // Concurrent repeated reveals for same participant are strictly idempotent
    const reveals = await Promise.all(
      Array.from({ length: 6 }, () =>
        revealParticipantAssignment(event.slug, p1.sessionToken)
      )
    );
    const uniqueNames = new Set(reveals.map((r) => r.recipientName));
    expect(uniqueNames.size).toBe(1);
    expect(reveals[0].recipientName).not.toBe("Ana");
    expect(reveals[0].recipientName).not.toBe("Lucas"); // Respected mutual exclusion!

    // Self view reports hasOpened=true without exposing recipient name
    const selfView = await getParticipantSelfView(event.slug, p1.sessionToken);
    expect(selfView?.hasOpened).toBe(true);
    expect(JSON.stringify(selfView)).not.toContain(reveals[0].recipientName);
  });

  it("redraws all approved members without reopening registration or invalidating sessions", async () => {
    const event = await createEvent({ name: "Novo sorteio" });
    const people = [];
    for (const name of ["Ana", "Bruno", "Clara", "Davi"]) people.push(await registerParticipant(event.slug, name));
    // Keep a distinct pending participant outside both draws.
    const pending = await registerParticipant(event.slug, "Eva");
    for (const person of people) {
      await setParticipantApproval(event.slug, person.participant.id, "APPROVED");
    }
    await addExclusion(event.slug, people[0].participant.id, people[1].participant.id);
    await releaseEventDraw(event.slug);
    // Legacy events without a persisted version must also be compatible.
    await getRedis().hdel(REDIS_KEYS.eventMeta(event.slug), "drawVersion");
    await revealParticipantAssignment(event.slug, people[0].sessionToken);
    expect((await getParticipantSelfView(event.slug, people[0].sessionToken))?.hasOpened).toBe(true);
    const firstView = await getAdminEventView(event.slug);
    expect(firstView?.meta.drawVersion).toBe(1);

    const outcomes = await Promise.allSettled([
      redrawEvent(event.slug, 1), redrawEvent(event.slug, 1),
    ]);
    expect(outcomes.filter(v => v.status === "fulfilled")).toHaveLength(1);
    expect(outcomes.filter(v => v.status === "rejected")).toHaveLength(1);
    expect(await getRedis().atomicMarkOpened(event.slug, people[0].participant.id, 1, event.ttlSeconds)).toBe(false);

    const nextView = await getAdminEventView(event.slug);
    expect(nextView?.meta.status).toBe("RELEASED");
    expect(nextView?.meta.drawVersion).toBe(2);
    expect(nextView?.participants).toEqual(firstView?.participants);
    expect(nextView?.exclusions).toEqual(firstView?.exclusions);
    expect(JSON.stringify(nextView)).not.toContain("hasOpened");
    expect(JSON.stringify(nextView)).not.toContain("recipientName");
    await expect(registerParticipant(event.slug, "Fernando")).rejects.toMatchObject({ statusCode: 409 });
    await expect(revealParticipantAssignment(event.slug, pending.sessionToken)).rejects.toMatchObject({ statusCode: 403 });
    for (const person of people) {
      expect((await getParticipantSelfView(event.slug, person.sessionToken))?.hasOpened).toBe(false);
    }
    const results = await Promise.all(people.map(person => revealParticipantAssignment(event.slug, person.sessionToken)));
    expect(new Set(results.map(result => result.recipientName)).size).toBe(people.length);
    for (const result of results) {
      expect(result.recipientName).not.toBe(result.participantName);
      expect(result.drawVersion).toBe(2);
      if (result.participantName === "Ana") expect(result.recipientName).not.toBe("Bruno");
      if (result.participantName === "Bruno") expect(result.recipientName).not.toBe("Ana");
    }
    await expect(redrawEvent(event.slug, 1)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("enforces organizer authentication and atomic rate limiting", async () => {
    const bad = await createOrganizerSession("wrong-key-12345");
    expect(bad).toBeNull();

    const good = await createOrganizerSession(process.env.ORGANIZER_ACCESS_KEY!);
    expect(good).not.toBeNull();
    expect(await verifyOrganizerSession(good!)).toBe(true);
    expect(await verifyOrganizerSession("fake-session-token-1234567890")).toBe(
      false
    );

    // Rate limit enforcement
    const key = REDIS_KEYS.rateLimit("test_bucket", "client-hash");
    for (let i = 0; i < 3; i++) {
      const r = await getRedis().atomicRateLimit(key, 3, 60);
      expect(r.allowed).toBe(true);
    }
    const blocked = await getRedis().atomicRateLimit(key, 3, 60);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("allows guardians to register children atomically and strictly blocks cross-family reveal (403)", async () => {
    const event = await createEvent({
      name: "Natal em Família",
      giftBudget: "Até R$ 50",
    });

    const matheus = await registerParticipant(event.slug, "Matheus", ["Lucas"]);
    const bruno = await registerParticipant(event.slug, "Bruno", ["Duda"]);

    expect(matheus.children).toHaveLength(1);
    expect(bruno.children).toHaveLength(1);

    const lucasId = matheus.children[0].id;
    const dudaId = bruno.children[0].id;

    for (const id of [
      matheus.participant.id,
      lucasId,
      bruno.participant.id,
      dudaId,
    ]) {
      await setParticipantApproval(event.slug, id, "APPROVED");
    }

    await releaseEventDraw(event.slug);

    // Matheus can reveal himself and his own child Lucas
    const matheusRes = await revealParticipantAssignment(
      event.slug,
      matheus.sessionToken,
      matheus.participant.id
    );
    const lucasRes = await revealParticipantAssignment(
      event.slug,
      matheus.sessionToken,
      lucasId
    );
    expect(matheusRes.recipientName).not.toBe("Matheus");
    expect(lucasRes.recipientName).not.toBe("Lucas");
    expect(matheusRes.recipientName).not.toBe(lucasRes.recipientName);
    expect(matheusRes.giftBudget).toBe("Até R$ 50");

    // Matheus MUST NOT be able to reveal Bruno or Bruno's child Duda (403 Forbidden)
    await expect(
      revealParticipantAssignment(event.slug, matheus.sessionToken, bruno.participant.id)
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      revealParticipantAssignment(event.slug, matheus.sessionToken, dudaId)
    ).rejects.toMatchObject({ statusCode: 403 });

    // Recovery restores access for both guardian and child
    const recovered = await recoverParticipantSession(
      event.slug,
      matheus.recoveryCode
    );
    expect(recovered).not.toBeNull();
    const selfAfterRecover = await getParticipantSelfView(
      event.slug,
      recovered!.sessionToken
    );
    expect(selfAfterRecover?.children).toHaveLength(1);
    expect(selfAfterRecover?.children[0].participantName).toBe("Lucas");
    expect(selfAfterRecover?.children[0].hasOpened).toBe(true);

    // Organizer still sees zero reveal status or assignments for adults or children
    const adminView = await getAdminEventView(event.slug);
    const serializedAdmin = JSON.stringify(adminView);
    expect(serializedAdmin).not.toContain("hasOpened");
    expect(serializedAdmin).not.toContain("recipient");
  });
});
