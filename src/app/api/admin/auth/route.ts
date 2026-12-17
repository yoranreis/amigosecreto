import { NextRequest } from "next/server";
import {
  createOrganizerSession,
  revokeOrganizerSession,
  verifyOrganizerSession,
} from "@/lib/server/admin-store";
import {
  clearSecureCookie,
  enforceRateLimit,
  jsonNoStore,
  setSecureCookie,
  verifySameOrigin,
} from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import { organizerLoginSchema } from "@/lib/server/validation";

const ADMIN_COOKIE_MAX_AGE = 60 * 60 * 12;

export async function GET(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAMES.organizerSession)?.value;
  const authenticated = await verifyOrganizerSession(token);
  return jsonNoStore({ authenticated });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return jsonNoStore({ error: "Origem da requisição não permitida." }, { status: 403 });
  }

  const rateLimited = await enforceRateLimit(req, "admin_auth", 8, 900);
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonNoStore({ error: "Requisição inválida." }, { status: 400 });
  }

  const parsed = organizerLoginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      { error: parsed.error.issues[0]?.message || "Dados inválidos." },
      { status: 400 }
    );
  }

  const sessionToken = await createOrganizerSession(parsed.data.accessKey);
  if (!sessionToken) {
    return jsonNoStore(
      { error: "Chave do organizador inválida." },
      { status: 401 }
    );
  }

  const res = jsonNoStore({ authenticated: true });
  setSecureCookie(
    res,
    req,
    COOKIE_NAMES.organizerSession,
    sessionToken,
    ADMIN_COOKIE_MAX_AGE
  );
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return jsonNoStore({ error: "Origem da requisição não permitida." }, { status: 403 });
  }

  const token = req.cookies.get(COOKIE_NAMES.organizerSession)?.value;
  await revokeOrganizerSession(token);

  const res = jsonNoStore({ authenticated: false });
  clearSecureCookie(res, req, COOKIE_NAMES.organizerSession);
  return res;
}
