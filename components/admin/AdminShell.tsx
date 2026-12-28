"use client";

import Link from "next/link";
import { Logo } from "../ui/Logo";
import { FileDoc, Gauge, Grid, List, Plus, Tag, User, Users } from "../ui/Icons";
import { AdminSession, AdminUserBlock, useSessionStatus } from "./AdminSession";
import { PanelLoader } from "../ui/PanelLoader";

type Key = "dashboard" | "listings" | "drafts" | "add" | "sources" | "plans" | "usage" | "users" | "staff";

const nav: { key: Key; label: string; href: string; icon: React.ReactNode; count?: number; adminOnly?: boolean }[] = [
  { key: "dashboard", label: "Dashboard", href: "/", icon: <Grid /> },
  { key: "listings", label: "Listings", href: "/listings", icon: <List /> },
  { key: "drafts", label: "Drafts", href: "/drafts", icon: <FileDoc /> },
  { key: "add", label: "Add listing", href: "/listings/new", icon: <Plus /> },
  { key: "sources", label: "Sources", href: "/sources", icon: <FileDoc /> },
  { key: "plans", label: "Plans", href: "/plans", icon: <Tag />, adminOnly: true },
  { key: "usage", label: "AI usage", href: "/usage", icon: <Gauge />, adminOnly: true },
  { key: "users", label: "Users", href: "/users", icon: <User />, adminOnly: true },
  { key: "staff", label: "Staff", href: "/staff", icon: <Users />, adminOnly: true },
];

type ShellProps = {
  active: Key;
  title: React.ReactNode;
  kicker: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
};

export function AdminShell(props: ShellProps) {
  return (
    <AdminSession>
      <ShellLayout {...props} />
    </AdminSession>
  );
}

function ShellLayout({ active, title, kicker, actions, children }: ShellProps) {
  const { user, error } = useSessionStatus();
  const links = nav.filter((n) => !n.adminOnly || user?.role === "ADMIN");
  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-ink bg-ink text-cream lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="border-b border-cream/20 px-6 py-6">
          <Logo tone="light" />
          <p className="label mt-1 text-[10px] text-cream/50">Internal · Admin</p>
        </div>
        <nav className="flex-1 py-4">
          {links.map((n) => (
            <Link
              key={n.key}
              href={n.href}
              className={`flex items-center gap-3 border-l-2 px-6 py-3 text-sm ${
                active === n.key
                  ? "border-terracotta bg-cream/[0.06] text-cream"
                  : "border-transparent text-cream/60 hover:text-cream"
              }`}
            >
              {n.icon}
              <span className="flex-1">{n.label}</span>
              {n.count && <span className="label text-[10px] text-cream/40">{n.count}</span>}
            </Link>
          ))}
        </nav>
        <AdminUserBlock />
      </aside>

      {/* Mobile top bar */}
      <div className="border-b border-ink bg-ink text-cream lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Logo tone="light" />
          <span className="label text-[10px] text-cream/50">Admin</span>
        </div>
        <nav className="flex overflow-x-auto scrollbar-none">
          {links.map((n) => (
            <Link
              key={n.key}
              href={n.href}
              className={`shrink-0 border-b-2 px-4 py-2.5 text-sm ${
                active === n.key ? "border-terracotta" : "border-transparent text-cream/60"
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>

      <main className="min-w-0 flex-1">
        <header className="flex flex-col gap-4 border-b border-ink px-4 py-6 md:flex-row md:items-end md:justify-between md:px-10 md:py-8">
          <div>
            <p className="label text-terracotta">{kicker}</p>
            <h1 className="display mt-1 text-4xl md:text-5xl">{title}</h1>
          </div>
          {actions}
        </header>
        <div className="px-4 py-8 md:px-10">
          {error && !user ? (
            <div>
              <p className="label text-terracotta">Can&apos;t reach the API</p>
              <p className="mt-2 text-sm text-muted">{error}</p>
            </div>
          ) : user ? (
            children
          ) : (
            <PanelLoader label="Checking session…" />
          )}
        </div>
      </main>
    </div>
  );
}
