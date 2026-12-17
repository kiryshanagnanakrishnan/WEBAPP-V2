import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// San Francisco sur les appareils Apple ; Inter, la plus proche, n'est téléchargée que sur les autres.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], preload: false });

// Adresse publique du site, pour les images de partage : SITE_URL si elle est définie,
// sinon le domaine de production fourni par Vercel.
const DOMAINE_VERCEL = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const ADRESSE =
  process.env.SITE_URL || (DOMAINE_VERCEL ? `https://${DOMAINE_VERCEL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(ADRESSE),
  applicationName: "Bascule",
  appleWebApp: { capable: true, title: "Bascule", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: { type: "website", locale: "fr_FR", siteName: "Bascule" },
  twitter: { card: "summary_large_image" },
  title: "Bascule : vos études valent-elles leur prix ?",
  description:
    "Comparez deux parcours d'études avec les salaires officiels InserSup, calculez l'année où une école se rembourse et testez votre reste à vivre ville par ville.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

/** Applique le thème enregistré avant le premier affichage, pour éviter un flash. */
const THEME = `try{var t=localStorage.getItem("bascule:theme");if(t!=="clair"&&t!=="sombre")t=matchMedia("(prefers-color-scheme: dark)").matches?"sombre":"clair";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="clair"}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
