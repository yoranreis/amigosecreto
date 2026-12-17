import { NextRequest } from "next/server";
import { DomainError } from "@/lib/server/admin-store";
import {
  enforceRateLimit,
  jsonNoStore,
  verifySameOrigin,
} from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import { revealParticipantAssignment } from "@/lib/server/reveal-store";
import { isValidSlug, revealRequestSchema } from "@/lib/server/validation";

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

  const limited = await enforceRateLimit(req, "participant_reveal", 45, 900, slug);
  if (limited) return limited;

  let requestedParticipantId: string | undefined;
  try {
    const text = await req.text();
    if (text.trim().length > 0) {
      const parsed = revealRequestSchema.safeParse(JSON.parse(text));
      if (!parsed.success) {
        return jsonNoStore({ error: "Parâmetros inválidos." }, { status: 400 });
      }
      requestedParticipantId = parsed.data.participantId;
    }
  } catch {
    return jsonNoStore({ error: "Payload JSON inválido." }, { status: 400 });
  }

  const token = req.cookies.get(COOKIE_NAMES.participantSession(slug))?.value;

  try {
    const result = await revealParticipantAssignment(
      slug,
      token,
      requestedParticipantId
    );
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonNoStore({ error: err.message }, { status: err.statusCode });
    }
    return jsonNoStore(
      { error: "Não foi possível revelar seu amigo secreto neste momento." },
      { status: 500 }
    );
  }
}
