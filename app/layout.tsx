import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Sans_Devanagari } from "next/font/google";
import { Providers } from "@/components/las/Providers";
import "./globals.css";

const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const plexDeva = IBM_Plex_Sans_Devanagari({
  variable: "--font-plex-deva",
  subsets: ["devanagari"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Borrow against investments · Demo",
  description:
    "Prototype: borrow against your mutual funds and shares without selling them. Simulated lender, not investment advice.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#fbf6ef",
  colorScheme: "light dark",
};

/** Applies the saved theme, text size and language before first paint, so nothing flashes. */
const BOOT = `try{var s=JSON.parse(localStorage.getItem("las-demo")).state,d=document.documentElement,t=s.theme;
if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
d.dataset.theme=t||"light";d.dataset.text=s.textSize||"normal";d.lang=s.lang||"en"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${plex.variable} ${plexDeva.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        {/* Phone column: full width on a phone, centred 430px column on desktop. */}
        <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-bg shadow-[0_0_0_1px_var(--border)]">
          <Providers>{children}</Providers>
        </div>
      </body>
    </html>
  );
}
