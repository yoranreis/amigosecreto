import { NextRequest } from "next/server";
import { DomainError } from "@/lib/server/admin-store";
import {
  enforceRateLimit,
  jsonNoStore,
  setSecureCookie,
  verifySameOrigin,
} from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import { registerParticipant } from "@/lib/server/participant-store";
import { isValidSlug, participantRegisterSchema } from "@/lib/server/validation";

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

  const limited = await enforceRateLimit(req, "participant_register", 40, 900, slug);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonNoStore({ error: "Payload JSON inválido." }, { status: 400 });
  }

  const parsed = participantRegisterSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      { error: parsed.error.issues[0]?.message || "Informe nomes válidos." },
      { status: 400 }
    );
  }

  try {
    const result = await registerParticipant(
      slug,
      parsed.data.name,
      parsed.data.childrenNames
    );

    const res = jsonNoStore(
      {
        participantId: result.participant.id,
        participantName: result.participant.name,
        approvalStatus: result.participant.status,
        children: result.children.map((c) => ({
          participantId: c.id,
          participantName: c.name,
          approvalStatus: c.status,
          hasOpened: false,
          isChild: true,
        })),
        recoveryCode: result.recoveryCode,
      },
      { status: 201 }
    );

    setSecureCookie(
      res,
      req,
      COOKIE_NAMES.participantSession(slug),
      result.sessionToken,
      result.ttlSeconds
    );

    return res;
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonNoStore({ error: err.message }, { status: err.statusCode });
    }
    return jsonNoStore(
      { error: "Não foi possível concluir sua inscrição." },
      { status: 500 }
    );
  }
}
