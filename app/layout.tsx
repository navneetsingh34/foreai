import type { Metadata } from "next";
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/fraunces/opsz-italic.css";
import "@fontsource-variable/inter-tight/index.css";
import "./globals.css";
import { AccountProvider } from "@/components/account/AccountProvider";
import { ConfirmProvider } from "@/components/ui/ConfirmProvider";
import { SavedProvider } from "@/components/saved/SavedProvider";

export const metadata: Metadata = {
  title: "FOREAI — Foreclosure, auction & open-market homes, found by AI",
  description:
    "Foreclosure, bank-owned and open-market property listings across Idaho, gathered from different websites in one place. Describe what you want; FOREAI finds it.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <body>
        <AccountProvider>
          <ConfirmProvider>
            <SavedProvider>{children}</SavedProvider>
          </ConfirmProvider>
        </AccountProvider>
      </body>
    </html>
  );
}
