import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";

/** Header, title and footer shared by the About, Contact, Privacy and Terms pages. */
export function PageShell({ title, intro, updated, children }: { title: React.ReactNode; intro?: string; updated?: string; children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-page px-4 py-10 md:px-10 md:py-16">
        <h1 className="display text-5xl leading-[0.95] md:text-7xl">{title}</h1>
        {intro && <p className="mt-5 max-w-2xl text-lg text-muted">{intro}</p>}
        {updated && <p className="label mt-4 text-muted">Last updated {updated}</p>}
        <div className="mt-12 max-w-3xl">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}

/** A numbered legal section. */
export function Section({ n, title, children }: { n?: number; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-ink/25 py-8 first:border-t-0 first:pt-0">
      <h2 className="display text-2xl md:text-3xl">
        {n && <span className="mr-3 text-terracotta">{n}.</span>}
        {title}
      </h2>
      <div className="mt-3 space-y-3 leading-relaxed text-ink/85 [&_a]:underline [&_a]:decoration-terracotta [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc">{children}</div>
    </section>
  );
}
