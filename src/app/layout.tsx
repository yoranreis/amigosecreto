import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

const baseUrl =
  process.env.APP_BASE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://amigosecreto-navy.vercel.app");

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: "O Segredo é a Magia — Atelier de Amigo Secreto",
  description:
    "Experiência digital privada para revelação de Amigo Secreto. Sigilo absoluto, sorteio criptográfico e abertura tridimensional.",
  openGraph: {
    title: "O Segredo é a Magia — Amigo Secreto Privado",
    description:
      "Abra seu convite privado e descubra seu amigo secreto em uma revelação tridimensional inesquecível.",
    type: "website",
    locale: "pt_BR",
    images: [
      {
        url: "/images/og-preview.jpg",
        width: 1200,
        height: 630,
        alt: "Caixa de presente verde esmeralda com laço dourado — O Segredo é a Magia",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "O Segredo é a Magia — Amigo Secreto Privado",
    description:
      "Experiência digital privada para revelação de Amigo Secreto com abertura 3D.",
    images: ["/images/og-preview.jpg"],
  },
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#0B2921",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${fraunces.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body className="atelier-stage font-sans text-ivory min-h-dvh selection:bg-champagne/30">
        <div
          aria-hidden="true"
          className="atelier-grain pointer-events-none fixed inset-0 z-0"
        />
        <div className="relative z-10 min-h-dvh">{children}</div>
      </body>
    </html>
  );
}
