import { NextRequest } from "next/server";
import {
  enforceRateLimit,
  jsonNoStore,
  setSecureCookie,
  verifySameOrigin,
} from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import { recoverParticipantSession } from "@/lib/server/participant-store";
import { isValidSlug, participantRecoverSchema } from "@/lib/server/validation";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function POST(req: NextRequest, context: RouteContext) {
  if (!verifySameOrigin(req)) {
    return jsonNoStore({ error: "Origem não permitida." }, { status: 403 });
  }

  const { slug } = await context.params;
  if (!isValidSlug(slug)) {
    return jsonNoStore({ error: "Convite inválido." }, { status: 404 });
  }

  // Strict rate limit protecting secret recovery codes against brute force
  const limited = await enforceRateLimit(req, "participant_recover", 10, 900, slug);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonNoStore({ error: "Payload JSON inválido." }, { status: 400 });
  }

  const parsed = participantRecoverSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      { error: "Código secreto inválido ou não encontrado neste evento." },
      { status: 400 }
    );
  }

  const recovered = await recoverParticipantSession(slug, parsed.data.recoveryCode);
  if (!recovered) {
    return jsonNoStore(
      { error: "Código secreto inválido ou não encontrado neste evento." },
      { status: 401 }
    );
  }

  const res = jsonNoStore({
    participantName: recovered.participant.name,
    approvalStatus: recovered.participant.status,
  });

  setSecureCookie(
    res,
    req,
    COOKIE_NAMES.participantSession(slug),
    recovered.sessionToken,
    recovered.ttlSeconds
  );

  return res;
}
