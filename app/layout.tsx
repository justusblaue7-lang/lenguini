import type { Metadata } from "next";
import { LocaleProvider } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lenguini – Sprachbildung, wissenschaftlich fundiert",
  description:
    "Wissenschaftlich fundierte Sprachbildung für Deutsch, Englisch, Spanisch und Französisch.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="de">
      <body>
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
