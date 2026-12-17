import { NextRequest } from "next/server";
import { jsonNoStore } from "@/lib/server/http";
import { getPublicEventInfo } from "@/lib/server/participant-store";
import { isValidSlug } from "@/lib/server/validation";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const { slug } = await context.params;
  if (!isValidSlug(slug)) {
    return jsonNoStore({ error: "Convite inválido." }, { status: 404 });
  }

  const info = await getPublicEventInfo(slug);
  if (!info) {
    return jsonNoStore({ error: "Convite não encontrado ou expirado." }, { status: 404 });
  }

  return jsonNoStore({ event: info });
}
