import { NextRequest } from "next/server";
import {
  DomainError,
  releaseEventDraw,
  verifyOrganizerSession,
} from "@/lib/server/admin-store";
import {
  enforceRateLimit,
  jsonNoStore,
  verifySameOrigin,
} from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import { isValidSlug } from "@/lib/server/validation";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function POST(req: NextRequest, context: RouteContext) {
  if (!verifySameOrigin(req)) {
    return jsonNoStore({ error: "Origem não permitida." }, { status: 403 });
  }
  const token = req.cookies.get(COOKIE_NAMES.organizerSession)?.value;
  if (!(await verifyOrganizerSession(token))) {
    return jsonNoStore({ error: "Acesso restrito ao organizador." }, { status: 401 });
  }

  const { slug } = await context.params;
  if (!isValidSlug(slug)) {
    return jsonNoStore({ error: "Evento inválido." }, { status: 400 });
  }

  const limited = await enforceRateLimit(req, "admin_release", 10, 300, slug);
  if (limited) return limited;

  try {
    const result = await releaseEventDraw(slug);
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonNoStore({ error: err.message }, { status: err.statusCode });
    }
    return jsonNoStore(
      { error: "Não foi possível liberar o sorteio neste momento." },
      { status: 500 }
    );
  }
}
