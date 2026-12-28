import { AuthShell } from "@/components/account/AuthShell";

// Shared by /login, /signup and /forgot-password. Because the layout stays mounted while moving
// between them, the shell can animate the switch instead of reloading the whole page.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell>{children}</AuthShell>;
}
