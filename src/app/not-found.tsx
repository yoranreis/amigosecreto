import Link from "next/link";
import { BrandMark, HairlineDivider } from "@/components/atelier/BrandMark";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center safe-top safe-bottom">
      <BrandMark className="text-champagne" size={34} />
      <p className="mt-6 text-[10px] uppercase tracking-[0.28em] text-champagne">
        Página não encontrada
      </p>
      <h1 className="mt-2 font-serif text-4xl font-light text-ivory">
        Caminho desconhecido.
      </h1>
      <HairlineDivider className="my-6" />
      <Link
        href="/"
        className="atelier-ghost-btn inline-flex min-h-[46px] items-center rounded-full px-6 text-xs uppercase tracking-[0.16em]"
      >
        Voltar ao início
      </Link>
    </main>
  );
}
