import Link from "next/link";
import { BrandMark, HairlineDivider } from "@/components/atelier/BrandMark";

export default function HomePage() {
  return (
    <main className="relative flex min-h-dvh flex-col justify-between px-6 safe-top safe-bottom sm:px-10">
      {/* Top Atelier Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between pt-2">
        <div className="flex items-center gap-3">
          <BrandMark className="text-champagne" size={30} />
          <span className="text-[11px] font-medium uppercase tracking-[0.26em] text-champagne/90">
            Atelier Secreto
          </span>
        </div>

        <Link
          href="/organizador"
          className="atelier-ghost-btn inline-flex min-h-[44px] items-center rounded-full px-5 text-xs font-medium uppercase tracking-[0.16em]"
        >
          Organizador
        </Link>
      </header>

      {/* Editorial Centerpiece */}
      <section className="mx-auto my-auto flex w-full max-w-2xl flex-col items-center py-12 text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-champagne">
          Edição de Natal · Sigilo Criptográfico
        </p>

        <h1 className="mt-5 font-serif text-5xl font-light leading-[1.06] tracking-[-0.015em] text-ivory sm:text-6xl md:text-7xl">
          O segredo é{" "}
          <span className="italic text-champagne-light">a magia.</span>
        </h1>

        <HairlineDivider className="my-7" />

        <p className="max-w-lg text-sm leading-relaxed text-ivory/75 sm:text-base">
          Transforme o sorteio do seu amigo secreto em um momento de abertura
          de presente. Sem cadastros extensos, sem vazamentos ao organizador e
          com revelação individual protegida de ponta a ponta.
        </p>

        <div className="mt-10 flex w-full max-w-sm flex-col items-center gap-4 sm:max-w-none sm:flex-row sm:justify-center">
          <Link
            href="/organizador"
            className="atelier-cta inline-flex min-h-[52px] w-full items-center justify-center rounded-full px-8 text-xs font-semibold uppercase tracking-[0.18em] sm:w-auto"
          >
            Criar ou gerenciar evento
          </Link>
        </div>

        {/* Subtle quiet editorial pillars — no SaaS card clutter */}
        <div className="mt-16 grid w-full max-w-2xl grid-cols-1 gap-6 border-t border-champagne/20 pt-8 text-left sm:grid-cols-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-champagne">
              01 · Convite Único
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ivory/65">
              Um link coletivo onde cada convidado assina seu nome e recebe sua
              identidade privada automaticamente.
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-champagne">
              02 · Sigilo Real
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ivory/65">
              Atribuições criptografadas no servidor. Nem o organizador vê quem
              tirou quem ou quem já revelou.
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-champagne">
              03 · Abertura 3D
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ivory/65">
              Uma caixa tridimensional criada para celulares revela o nome
              sorteado em um cartão pessoal inesquecível.
            </p>
          </div>
        </div>
      </section>

      {/* Footer note */}
      <footer className="mx-auto w-full max-w-5xl border-t border-champagne/12 pt-5 text-center">
        <p className="text-[11px] tracking-wide text-ivory/45">
          Recebeu um convite? Abra diretamente o link enviado pelo organizador
          do seu grupo.
        </p>
      </footer>
    </main>
  );
}
