import { NextRequest } from "next/server";
import { jsonNoStore } from "@/lib/server/http";
import { COOKIE_NAMES } from "@/lib/server/keys";
import {
  getParticipantSelfView,
  getPublicEventInfo,
} from "@/lib/server/participant-store";
import { isValidSlug } from "@/lib/server/validation";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const { slug } = await context.params;
  if (!isValidSlug(slug)) {
    return jsonNoStore({ error: "Convite inválido." }, { status: 404 });
  }

  const event = await getPublicEventInfo(slug);
  if (!event) {
    return jsonNoStore({ error: "Convite não encontrado ou expirado." }, { status: 404 });
  }

  const token = req.cookies.get(COOKIE_NAMES.participantSession(slug))?.value;
  const self = await getParticipantSelfView(slug, token);

  if (!self) {
    return jsonNoStore({
      authenticated: false,
      event,
    });
  }

  return jsonNoStore({
    authenticated: true,
    event,
    participant: {
      participantId: self.participantId,
      participantName: self.participantName,
      approvalStatus: self.approvalStatus,
      eventStatus: self.eventStatus,
      hasOpened: self.hasOpened,
      children: self.children,
    },
  });
}
