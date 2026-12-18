import { NextRequest } from "next/server";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

process.env.USE_IN_MEMORY_REDIS_MOCK = "1";
process.env.ORGANIZER_ACCESS_KEY = "http-route-organizer-secret-2026";
process.env.ASSIGNMENT_ENCRYPTION_KEY =
  "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
process.env.SESSION_PEPPER =
  "0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c4b5a69788796a5b4c3d2e1f0";

import { POST as adminAuthPost } from "@/app/api/admin/auth/route";
import { GET as adminEventsGet, POST as adminEventsPost } from "@/app/api/admin/events/route";
import { GET as adminEventDetailGet } from "@/app/api/admin/events/[slug]/route";
import { PATCH as adminApprovePatch } from "@/app/api/admin/events/[slug]/participants/[pid]/route";
import { POST as adminRedrawPost } from "@/app/api/admin/events/[slug]/redraw/route";
import { POST as adminReleasePost } from "@/app/api/admin/events/[slug]/release/route";
import { POST as registerPost } from "@/app/api/events/[slug]/register/route";
import { POST as recoverPost } from "@/app/api/events/[slug]/recover/route";
import { GET as meGet } from "@/app/api/events/[slug]/me/route";
import { POST as revealPost } from "@/app/api/events/[slug]/reveal/route";
import { getRedis, resetTestRedisStore } from "@/lib/server/redis";

function makeReq(
  url: string,
  init: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    cookie?: string;
  } = {}
): NextRequest {
  const headers = new Headers({
    host: "localhost:3000",
    origin: "http://localhost:3000",
    ...(init.body ? { "content-type": "application/json" } : {}),
    ...(init.cookie ? { cookie: init.cookie } : {}),
    ...(init.headers ?? {}),
  });

  return new NextRequest(url, {
    method: init.method ?? "GET",
    headers,
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
}

function extractCookiePair(res: Response): string {
  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) throw new Error("Missing Set-Cookie header");
  return setCookie.split(";")[0];
}

describe("HTTP API Routes — Security Headers, Cookies, CSRF, Rate Limit & Isolation", () => {
  beforeAll(() => {
    getRedis();
  });

  beforeEach(() => {
    resetTestRedisStore();
  });

  it("blocks cross-origin mutating requests (CSRF defense-in-depth)", async () => {
    const req = makeReq("http://localhost:3000/api/admin/auth", {
      method: "POST",
      body: { accessKey: process.env.ORGANIZER_ACCESS_KEY },
      headers: { origin: "https://evil-attacker.example" },
    });
    const res = await adminAuthPost(req);
    expect(res.status).toBe(403);
  });

  it("rejects unauthorized organizer requests and sets HttpOnly + SameSite cookies on login", async () => {
    const unauth = await adminEventsGet(
      makeReq("http://localhost:3000/api/admin/events")
    );
    expect(unauth.status).toBe(401);

    const loginRes = await adminAuthPost(
      makeReq("http://localhost:3000/api/admin/auth", {
        method: "POST",
        body: { accessKey: process.env.ORGANIZER_ACCESS_KEY },
      })
    );
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie") ?? "";
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(loginRes.headers.get("cache-control")).toContain("no-store");
    expect(loginRes.headers.get("x-robots-tag")).toContain("noindex");
    expect(loginRes.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("protects whole-event redraw behind organizer authentication and same-origin checks", async () => {
    const slug = "event-test";
    const context = { params: Promise.resolve({ slug }) };
    const url = `http://localhost:3000/api/admin/events/${slug}/redraw`;
    const unauth = await adminRedrawPost(makeReq(url, { method: "POST", body: { drawVersion: 1 } }), context);
    expect(unauth.status).toBe(401);
    const crossOrigin = await adminRedrawPost(makeReq(url, { method: "POST", body: { drawVersion: 1 }, headers: { origin: "https://untrusted.example" } }), context);
    expect(crossOrigin.status).toBe(403);
  });

  it("enforces full HTTP flow isolation, no-store on reveal, and rate-limits recovery brute force", async () => {
    // 1. Organizer logs in & creates event
    const loginRes = await adminAuthPost(
      makeReq("http://localhost:3000/api/admin/auth", {
        method: "POST",
        body: { accessKey: process.env.ORGANIZER_ACCESS_KEY },
      })
    );
    const orgCookie = extractCookiePair(loginRes);

    const createRes = await adminEventsPost(
      makeReq("http://localhost:3000/api/admin/events", {
        method: "POST",
        cookie: orgCookie,
        body: { name: "Ceia Privada" },
      })
    );
    expect(createRes.status).toBe(201);
    const { event } = (await createRes.json()) as { event: { slug: string } };
    const slug = event.slug;

    // 2. Register 2 participants
    const regA = await registerPost(
      makeReq(`http://localhost:3000/api/events/${slug}/register`, {
        method: "POST",
        body: { name: "Beatriz" },
      }),
      { params: Promise.resolve({ slug }) }
    );
    expect(regA.status).toBe(201);
    const cookieA = extractCookiePair(regA);
    const bodyA = (await regA.json()) as { recoveryCode: string };

    const regB = await registerPost(
      makeReq(`http://localhost:3000/api/events/${slug}/register`, {
        method: "POST",
        body: { name: "Daniel" },
      }),
      { params: Promise.resolve({ slug }) }
    );
    expect(regB.status).toBe(201);
    const cookieB = extractCookiePair(regB);

    // 3. Organizer approves both and releases draw
    const detailPre = await adminEventDetailGet(
      makeReq(`http://localhost:3000/api/admin/events/${slug}`, { cookie: orgCookie }),
      { params: Promise.resolve({ slug }) }
    );
    const detailData = (await detailPre.json()) as {
      participants: Array<{ id: string; name: string }>;
    };

    for (const p of detailData.participants) {
      const approveRes = await adminApprovePatch(
        makeReq(`http://localhost:3000/api/admin/events/${slug}/participants/${p.id}`, {
          method: "PATCH",
          cookie: orgCookie,
          body: { status: "APPROVED" },
        }),
        { params: Promise.resolve({ slug, pid: p.id }) }
      );
      expect(approveRes.status).toBe(200);
    }

    const releaseRes = await adminReleasePost(
      makeReq(`http://localhost:3000/api/admin/events/${slug}/release`, {
        method: "POST",
        cookie: orgCookie,
      }),
      { params: Promise.resolve({ slug }) }
    );
    expect(releaseRes.status).toBe(200);
    const releasePayload = (await releaseRes.json()) as Record<string, unknown>;
    expect(Object.keys(releasePayload).sort()).toEqual(["approvedCount", "status"]);

    // 4. GET /me never contains recipient name
    const meA = await meGet(
      makeReq(`http://localhost:3000/api/events/${slug}/me`, { cookie: cookieA }),
      { params: Promise.resolve({ slug }) }
    );
    expect(meA.status).toBe(200);
    expect(await meA.text()).not.toContain("Daniel");

    // 5. POST /reveal returns exact assignment with no-store & private headers
    const revealA = await revealPost(
      makeReq(`http://localhost:3000/api/events/${slug}/reveal`, {
        method: "POST",
        cookie: cookieA,
      }),
      { params: Promise.resolve({ slug }) }
    );
    expect(revealA.status).toBe(200);
    expect(revealA.headers.get("cache-control")).toContain("no-store");
    expect(revealA.headers.get("cache-control")).toContain("private");
    const revealAData = (await revealA.json()) as { recipientName: string };
    expect(revealAData.recipientName).toBe("Daniel");

    // Participant B gets Beatriz (not Daniel)
    const revealB = await revealPost(
      makeReq(`http://localhost:3000/api/events/${slug}/reveal`, {
        method: "POST",
        cookie: cookieB,
      }),
      { params: Promise.resolve({ slug }) }
    );
    const revealBData = (await revealB.json()) as { recipientName: string };
    expect(revealBData.recipientName).toBe("Beatriz");

    // Organizer detail still has zero reveal indicators or timestamps
    const detailPost = await adminEventDetailGet(
      makeReq(`http://localhost:3000/api/admin/events/${slug}`, { cookie: orgCookie }),
      { params: Promise.resolve({ slug }) }
    );
    const postText = await detailPost.text();
    expect(postText).not.toContain("hasOpened");
    expect(postText).not.toContain("revealed");

    // 6. Rate limiting stops recovery code brute-force after 10 attempts
    let saw429 = false;
    for (let i = 0; i < 12; i++) {
      const attempt = await recoverPost(
        makeReq(`http://localhost:3000/api/events/${slug}/recover`, {
          method: "POST",
          headers: { "x-forwarded-for": "203.0.113.77" },
          body: { recoveryCode: "2222-3333-4444-5555" },
        }),
        { params: Promise.resolve({ slug }) }
      );
      if (attempt.status === 429) {
        saw429 = true;
        expect(attempt.headers.get("retry-after")).toBeTruthy();
        break;
      }
      expect(attempt.status).toBe(401);
    }
    expect(saw429).toBe(true);

    // Valid recovery from a clean IP succeeds
    const validRecover = await recoverPost(
      makeReq(`http://localhost:3000/api/events/${slug}/recover`, {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.12" },
        body: { recoveryCode: bodyA.recoveryCode },
      }),
      { params: Promise.resolve({ slug }) }
    );
    expect(validRecover.status).toBe(200);
  });
});
