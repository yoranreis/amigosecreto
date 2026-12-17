import { NextRequest } from "next/server";
import {
  addExclusion,
  DomainError,
  removeExclusion,
  verifyOrganizerSession,
} from "@/lib/server/admin-store";
import { jsonNoStore, verifySameOrigin } from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import { exclusionSchema, isValidSlug } from "@/lib/server/validation";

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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonNoStore({ error: "Payload JSON inválido." }, { status: 400 });
  }

  const parsed = exclusionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      { error: parsed.error.issues[0]?.message || "Dados inválidos." },
      { status: 400 }
    );
  }

  try {
    await addExclusion(slug, parsed.data.fromId, parsed.data.toId, parsed.data.mutual);
    return jsonNoStore({ saved: true }, { status: 201 });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonNoStore({ error: err.message }, { status: err.statusCode });
    }
    return jsonNoStore({ error: "Erro ao salvar restrição." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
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

  const parsed = exclusionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore({ error: "Dados inválidos." }, { status: 400 });
  }

  try {
    await removeExclusion(slug, parsed.data.fromId, parsed.data.toId, parsed.data.mutual);
    return jsonNoStore({ removed: true });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonNoStore({ error: err.message }, { status: err.statusCode });
    }
    return jsonNoStore({ error: "Erro ao remover restrição." }, { status: 500 });
  }
}
