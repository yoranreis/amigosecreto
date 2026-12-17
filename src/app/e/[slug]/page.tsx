import { cookies } from "next/headers";
import Link from "next/link";
import { BrandMark, HairlineDivider } from "@/components/atelier/BrandMark";
import { ParticipantExperience } from "@/components/participant/ParticipantExperience";
import { COOKIE_NAMES } from "@/lib/server/keys";
import {
  getParticipantSelfView,
  getPublicEventInfo,
} from "@/lib/server/participant-store";
import { isValidSlug } from "@/lib/server/validation";

export const dynamic = "force-dynamic";

interface EventPageProps {
  params: Promise<{ slug: string }>;
}

export default async function EventPage({ params }: EventPageProps) {
  const { slug } = await params;

  if (!isValidSlug(slug)) {
    return <InvalidInviteView />;
  }

  let event = null;
  try {
    event = await getPublicEventInfo(slug);
  } catch {
    return <InvalidInviteView />;
  }

  if (!event) {
    return <InvalidInviteView />;
  }

  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(COOKIE_NAMES.participantSession(slug))?.value;
  let selfView = null;
  try {
    selfView = await getParticipantSelfView(slug, sessionToken);
  } catch {
    selfView = null;
  }

  return (
    <ParticipantExperience
      initialEvent={event}
      initialParticipant={selfView}
    />
  );
}

function InvalidInviteView() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center safe-top safe-bottom">
      <BrandMark className="text-champagne" size={34} />
      <p className="mt-6 text-[10px] uppercase tracking-[0.28em] text-champagne">
        Convite Indisponível
      </p>
      <h1 className="mt-2 font-serif text-4xl font-normal text-ivory">
        Este convite não foi encontrado.
      </h1>
      <HairlineDivider className="my-6" />
      <p className="max-w-sm text-xs leading-relaxed text-ivory/70">
        Verifique se o link foi copiado por completo ou confirme com o
        organizador se o evento ainda está dentro do prazo de validade de 30
        dias.
      </p>
      <Link
        href="/"
        className="atelier-ghost-btn mt-8 inline-flex min-h-[46px] items-center rounded-full px-6 text-xs uppercase tracking-[0.16em]"
      >
        Voltar ao início
      </Link>
    </main>
  );
}
