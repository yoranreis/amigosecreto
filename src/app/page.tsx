import Image from "next/image";
import Link from "next/link";
import { BrandMark, HairlineDivider } from "@/components/atelier/BrandMark";
import {
  ArrowRightIcon,
  GiftBoxIcon,
  InviteEnvelopeIcon,
  ShieldLockIcon,
} from "@/components/atelier/AtelierIcons";

export default function HomePage() {
  return (
    <main className="relative flex min-h-dvh flex-col justify-between px-6 safe-top safe-bottom sm:px-10">
      {/* Top Atelier Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-3">
          <BrandMark className="text-champagne" size={32} />
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-champagne-light">
            Atelier Secreto
          </span>
        </div>

        <Link
          href="/organizador"
          className="atelier-ghost-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-semibold uppercase tracking-[0.14em]"
        >
          <ShieldLockIcon size={15} className="text-champagne" />
          <span>Organizador</span>
        </Link>
      </header>

      {/* Editorial Centerpiece with Visual Preview */}
      <section className="mx-auto my-auto flex w-full max-w-4xl flex-col items-center py-10 text-center">
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:text-left">
          {/* Left Copy Column */}
          <div className="flex flex-col items-center lg:col-span-6 lg:items-start">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-champagne">
              <GiftBoxIcon size={15} />
              <span>Edição de Natal · Sigilo Criptográfico</span>
            </p>

            <h1 className="mt-4 font-serif text-5xl font-medium leading-[1.06] tracking-[-0.02em] text-ivory sm:text-6xl">
              O segredo é{" "}
              <span className="italic font-semibold text-champagne-light">
                a magia.
              </span>
            </h1>

            <HairlineDivider className="my-6 lg:justify-start" />

            <p className="max-w-lg text-sm font-normal leading-relaxed text-ivory/85 sm:text-base">
              Transforme o sorteio do seu amigo secreto em uma abertura de
              presente memorável. Sem cadastros extensos, sem vazamentos ao
              organizador e com revelação privada em 3D.
            </p>

            <div className="mt-8 flex w-full max-w-sm flex-col items-center gap-4 sm:max-w-none sm:flex-row lg:justify-start">
              <Link
                href="/organizador"
                className="atelier-cta inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-full px-8 text-xs font-bold uppercase tracking-[0.16em] sm:w-auto"
              >
                <span>Criar ou gerenciar evento</span>
                <ArrowRightIcon size={16} />
              </Link>
            </div>
          </div>

          {/* Right Museum Visual Preview */}
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-champagne/35 bg-emerald-dark/60 p-2 shadow-[0_28px_64px_-16px_rgba(2,12,9,0.85)]">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-champagne/25">
                <Image
                  src="/images/atelier-gift-preview.jpg"
                  alt="Prévia da caixa de presente de veludo esmeralda com laço dourado e selo do Atelier"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-emerald-dark/75 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-left">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-champagne-light atelier-text-legible">
                    Abertura Tridimensional
                  </span>
                  <span className="rounded-full border border-champagne/40 bg-emerald-dark/75 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ivory backdrop-blur-md">
                    Mobile-First 3D
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Three Tactile Editorial Pillars with Bespoke Icons */}
        <div className="mt-14 grid w-full grid-cols-1 gap-6 border-t border-champagne/22 pt-8 text-left sm:grid-cols-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-champagne/35 bg-champagne/12 text-champagne-light">
                <InviteEnvelopeIcon size={16} />
              </span>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-champagne-light">
                01 · Convite Único
              </p>
            </div>
            <p className="text-xs leading-relaxed text-ivory/80">
              Um único link coletivo onde cada convidado assina seu nome (e
              filhos, opcional) recebendo acesso privado automático.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-champagne/35 bg-champagne/12 text-champagne-light">
                <ShieldLockIcon size={16} />
              </span>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-champagne-light">
                02 · Sigilo Real
              </p>
            </div>
            <p className="text-xs leading-relaxed text-ivory/80">
              Atribuições criptografadas no servidor. Nem o organizador vê quem
              tirou quem, horários ou quem já revelou.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-champagne/35 bg-champagne/12 text-champagne-light">
                <GiftBoxIcon size={16} />
              </span>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-champagne-light">
                03 · Abertura 3D
              </p>
            </div>
            <p className="text-xs leading-relaxed text-ivory/80">
              Uma caixa de presente interativa revela o nome sorteado com balões
              e confetes em um cartão pessoal inesquecível.
            </p>
          </div>
        </div>
      </section>

      {/* Footer note */}
      <footer className="mx-auto w-full max-w-5xl border-t border-champagne/15 pt-5 text-center">
        <p className="text-xs text-ivory/65">
          Recebeu um convite? Abra diretamente o link enviado pelo organizador
          do seu grupo.
        </p>
      </footer>
    </main>
  );
}
