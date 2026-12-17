import type { Metadata } from "next";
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

/**
 * Dynamic link preview metadata (WhatsApp / Telegram / iMessage).
 * Exposes ONLY public event title and optional budget/date — NEVER participant names or statuses.
 */
export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidSlug(slug)) {
    return { title: "Convite Indisponível — Atelier Secreto" };
  }

  let event = null;
  try {
    event = await getPublicEventInfo(slug);
  } catch {
    event = null;
  }

  if (!event) {
    return { title: "Convite Indisponível — Atelier Secreto" };
  }

  const subtitleParts = [
    "Convite Privado de Amigo Secreto",
    event.giftBudget ? `Presente: ${event.giftBudget}` : null,
    event.eventDate || null,
  ].filter(Boolean);

  return {
    title: `${event.name} — Amigo Secreto`,
    description: subtitleParts.join(" · "),
    openGraph: {
      title: `${event.name} — Convite de Amigo Secreto`,
      description: subtitleParts.join(" · "),
      type: "website",
      locale: "pt_BR",
      images: [
        {
          url: "/images/og-preview.jpg",
          width: 1200,
          height: 630,
          alt: `${event.name} — Convite Privado de Amigo Secreto`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${event.name} — Amigo Secreto`,
      description: subtitleParts.join(" · "),
      images: ["/images/og-preview.jpg"],
    },
    robots: {
      index: false,
      follow: false,
      nocache: true,
    },
  };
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
      <BrandMark className="text-champagne" size={38} />
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-champagne">
        Convite Indisponível
      </p>
      <h1 className="mt-2 font-serif text-4xl font-medium text-ivory">
        Este convite não foi encontrado.
      </h1>
      <HairlineDivider className="my-6" />
      <p className="max-w-sm text-sm leading-relaxed text-ivory/80">
        Verifique se o link foi copiado por completo ou confirme com o
        organizador se o evento ainda está dentro do prazo de validade de 30
        dias.
      </p>
      <Link
        href="/"
        className="atelier-ghost-btn mt-8 inline-flex min-h-[48px] items-center rounded-full px-7 text-xs font-semibold uppercase tracking-[0.16em]"
      >
        Voltar ao início
      </Link>
    </main>
  );
}
