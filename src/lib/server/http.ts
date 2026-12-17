import { NextRequest, NextResponse } from "next/server";
import { hashIpAddress } from "./crypto";
import { REDIS_KEYS } from "./keys";
import { getRedis } from "./redis";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, private",
  Pragma: "no-cache",
  Expires: "0",
  "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
  "Referrer-Policy": "no-referrer",
} as const;

export function jsonNoStore<T>(
  data: T,
  init?: { status?: number; headers?: Record<string, string> }
): NextResponse<T> {
  return NextResponse.json(data, {
    status: init?.status ?? 200,
    headers: {
      ...NO_STORE_HEADERS,
      ...(init?.headers ?? {}),
    },
  });
}

export function isSecureRequest(req: NextRequest): boolean {
  if (process.env.VERCEL === "1") return true;
  const proto = req.headers.get("x-forwarded-proto");
  if (proto === "https") return true;
  return req.nextUrl.protocol === "https:";
}

export function setSecureCookie(
  res: NextResponse,
  req: NextRequest,
  name: string,
  value: string,
  maxAgeSeconds: number
): void {
  res.cookies.set({
    name,
    value,
    httpOnly: true,
    secure: isSecureRequest(req),
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export function clearSecureCookie(
  res: NextResponse,
  req: NextRequest,
  name: string
): void {
  res.cookies.set({
    name,
    value: "",
    httpOnly: true,
    secure: isSecureRequest(req),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Verifies same-origin for mutating HTTP requests (defense-in-depth alongside SameSite=Lax).
 */
export function verifySameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) {
    // Allow non-browser / server-to-server requests that omit Origin when Sec-Fetch-Site is absent or same-origin
    const fetchSite = req.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
      return false;
    }
    return true;
  }

  try {
    const originHost = new URL(origin).host;
    const expectedHost =
      req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

export function extractClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export async function enforceRateLimit(
  req: NextRequest,
  bucket: string,
  limit: number,
  windowSeconds: number,
  extraScope = ""
): Promise<NextResponse | null> {
  const ipHash = hashIpAddress(`${extractClientIp(req)}:${extraScope}`);
  const key = REDIS_KEYS.rateLimit(bucket, ipHash);
  const result = await getRedis().atomicRateLimit(key, limit, windowSeconds);
  if (!result.allowed) {
    return jsonNoStore(
      {
        error: "Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(result.retryAfterSeconds),
        },
      }
    );
  }
  return null;
}
