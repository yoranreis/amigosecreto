import { NextRequest } from "next/server";
import {
  DomainError,
  redrawEvent,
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

  const limited = await enforceRateLimit(req, "admin_redraw", 5, 300, slug);
  if (limited) return limited;

  let drawVersion: number;
  try {
    const body = await req.json();
    drawVersion = body?.drawVersion;
    if (!Number.isSafeInteger(drawVersion) || drawVersion < 1) throw new Error();
  } catch {
    return jsonNoStore({ error: "Versão do sorteio inválida." }, { status: 400 });
  }

  try {
    const result = await redrawEvent(slug, drawVersion);
    return jsonNoStore(result);
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonNoStore({ error: err.message }, { status: err.statusCode });
    }
    return jsonNoStore(
      { error: "Não foi possível refazer o sorteio neste momento." },
      { status: 500 }
    );
  }
}
