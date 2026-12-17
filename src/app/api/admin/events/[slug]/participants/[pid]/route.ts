import { NextRequest } from "next/server";
import {
  DomainError,
  removeParticipant,
  setParticipantApproval,
  verifyOrganizerSession,
} from "@/lib/server/admin-store";
import { jsonNoStore, verifySameOrigin } from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import { approvalSchema, isValidSlug } from "@/lib/server/validation";

interface RouteContext {
  params: Promise<{ slug: string; pid: string }>;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  if (!verifySameOrigin(req)) {
    return jsonNoStore({ error: "Origem não permitida." }, { status: 403 });
  }
  const token = req.cookies.get(COOKIE_NAMES.organizerSession)?.value;
  if (!(await verifyOrganizerSession(token))) {
    return jsonNoStore({ error: "Acesso restrito ao organizador." }, { status: 401 });
  }

  const { slug, pid } = await context.params;
  if (!isValidSlug(slug) || !pid || pid.length > 64) {
    return jsonNoStore({ error: "Parâmetros inválidos." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonNoStore({ error: "Payload JSON inválido." }, { status: 400 });
  }

  const parsed = approvalSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore({ error: "Status de aprovação inválido." }, { status: 400 });
  }

  try {
    const participant = await setParticipantApproval(slug, pid, parsed.data.status);
    return jsonNoStore({ participant });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonNoStore({ error: err.message }, { status: err.statusCode });
    }
    return jsonNoStore({ error: "Erro ao atualizar participante." }, { status: 500 });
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

  const { slug, pid } = await context.params;
  if (!isValidSlug(slug) || !pid || pid.length > 64) {
    return jsonNoStore({ error: "Parâmetros inválidos." }, { status: 400 });
  }

  try {
    await removeParticipant(slug, pid);
    return jsonNoStore({ removed: true });
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonNoStore({ error: err.message }, { status: err.statusCode });
    }
    return jsonNoStore({ error: "Erro ao remover participante." }, { status: 500 });
  }
}
