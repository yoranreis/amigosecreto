import { NextRequest } from "next/server";
import { DomainError } from "@/lib/server/admin-store";
import {
  enforceRateLimit,
  jsonNoStore,
  verifySameOrigin,
} from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import { addChildForGuardian } from "@/lib/server/participant-store";
import { addChildSchema, isValidSlug } from "@/lib/server/validation";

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

  const limited = await enforceRateLimit(req, "participant_add_child", 20, 900, slug);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonNoStore({ error: "Payload JSON inválido." }, { status: 400 });
  }

  const parsed = addChildSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      { error: parsed.error.issues[0]?.message || "Informe o nome da criança." },
      { status: 400 }
    );
  }

  const token = req.cookies.get(COOKIE_NAMES.participantSession(slug))?.value;

  try {
    const child = await addChildForGuardian(slug, token, parsed.data.name);
    return jsonNoStore(
      {
        child: {
          participantId: child.id,
          participantName: child.name,
          approvalStatus: child.status,
          hasOpened: false,
          isChild: true,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof DomainError) {
      return jsonNoStore({ error: err.message }, { status: err.statusCode });
    }
    return jsonNoStore(
      { error: "Não foi possível cadastrar a criança agora." },
      { status: 500 }
    );
  }
}
