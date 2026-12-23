import type { Metadata, Viewport } from "next";
import { Archivo, Lexend } from "next/font/google";
import { ThemeProvider } from "next-themes";
import CookieConsent from "@/components/cookie-consent";
import SessionTimeout from "@/components/auth/session-timeout";
import SettingsSync from "@/components/settings/settings-sync";
import UiSounds from "@/components/ui-sounds";
import "./globals.css";

// Lexend for everything: wide, open letters made to be easy to read. Archivo is only for the pace slider: it has a width axis
// ("wdth"), which the home page uses to squeeze and stretch the example speech with its pace
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"], preload: false });
const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://www.learn2speech.com"),
  // pages set a short title ("History") and the template adds the name: "History | Learn2Speech"
  title: { default: "Learn2Speech", template: "%s | Learn2Speech" },
  description: "Practice public speaking: record or upload a speech and get coaching on your pace, filler words and pauses.",
};

// phone status bar matches the page color in each theme; viewport-fit lets pages use the notch area
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F3F5F4" },
    { media: "(prefers-color-scheme: dark)", color: "#0C0F10" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: next-themes adds the "dark" class to <html> before React loads,
    // so React would otherwise warn that the server's <html> and the browser's don't match
    <html
      lang="en"
      className={`${lexend.variable} ${archivo.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        {/* a hidden side menu (components/workspace-menu.tsx) stays hidden from the first paint, instead of flashing */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("l2s-side-menu")==="off")document.documentElement.setAttribute("data-menu-hidden","")}catch{}` }} />
        {/* attribute="class": dark mode = a "dark" class on <html>, which globals.css listens for.
            defaultTheme="system": follow the computer's setting until someone clicks the switch. */}
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <CookieConsent />
          <UiSounds />
          {/* logs you out after 30 minutes away (shared and school computers) */}
          <SessionTimeout />
          {/* your settings follow your account; logging out goes back to light mode */}
          <SettingsSync />
        </ThemeProvider>
      </body>
    </html>
  );
}
