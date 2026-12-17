import { NextRequest } from "next/server";
import {
  createEvent,
  listEvents,
  verifyOrganizerSession,
} from "@/lib/server/admin-store";
import {
  enforceRateLimit,
  jsonNoStore,
  verifySameOrigin,
} from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import { createEventSchema } from "@/lib/server/validation";

async function requireOrganizer(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get(COOKIE_NAMES.organizerSession)?.value;
  return verifyOrganizerSession(token);
}

export async function GET(req: NextRequest) {
  if (!(await requireOrganizer(req))) {
    return jsonNoStore({ error: "Acesso restrito ao organizador." }, { status: 401 });
  }
  const events = await listEvents();
  return jsonNoStore({ events });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return jsonNoStore({ error: "Origem não permitida." }, { status: 403 });
  }
  if (!(await requireOrganizer(req))) {
    return jsonNoStore({ error: "Acesso restrito ao organizador." }, { status: 401 });
  }

  const limited = await enforceRateLimit(req, "admin_create_event", 15, 3600);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonNoStore({ error: "Payload JSON inválido." }, { status: 400 });
  }

  const parsed = createEventSchema.safeParse(body);
  if (!parsed.success) {
    return jsonNoStore(
      { error: parsed.error.issues[0]?.message || "Dados inválidos." },
      { status: 400 }
    );
  }

  const event = await createEvent(parsed.data);
  return jsonNoStore({ event }, { status: 201 });
}
