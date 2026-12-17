import { NextRequest } from "next/server";
import {
  DomainError,
  getAdminEventView,
  updateEventMeta,
  verifyOrganizerSession,
} from "@/lib/server/admin-store";
import { jsonNoStore, verifySameOrigin } from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import { isValidSlug, updateEventSchema } from "@/lib/server/validation";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const token = req.cookies.get(COOKIE_NAMES.organizerSession)?.value;
  if (!(await verifyOrganizerSession(token))) {
    return jsonNoStore({ error: "Acesso restrito ao organizador." }, { status: 401 });
  }

  const { slug } = await context.params;
  if (!isValidSlug(slug)) {
    return jsonNoStore({ error: "Evento inválido." }, { status: 400 });
  }

  const view = await getAdminEventView(slug);
  if (!view) {
    return jsonNoStore({ error: "Evento não encontrado." }, { status: 404 });
  }

  return jsonNoStore(view);
}

export async function PATCH(req: NextRequest, context: RouteContext) {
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonNoStore({ error: "Payload JSON inválido." }, { status: 400 });
  }

  const parsed = updateEventSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      { error: parsed.error.issues[0]?.message || "Dados inválidos." },
      { status: 400 }
    );
  }

  try {
    const meta = await updateEventMeta(slug, parsed.data);
    return jsonNoStore({ meta });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonNoStore({ error: err.message }, { status: err.statusCode });
    }
    return jsonNoStore({ error: "Não foi possível atualizar o evento." }, { status: 500 });
  }
}
