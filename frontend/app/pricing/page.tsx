import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SectionKicker } from "@/components/ui/Labels";
import { PlanButton } from "@/components/PlanButton";
import { usageBullets } from "@/lib/usage";
import { formatPlanPrice, getPlans, INTERVAL_SUFFIX, type PublicPlan } from "@/lib/listings";

export const metadata: Metadata = {
  title: "Pricing · FOREAI",
  description: "Plans for tracking Idaho foreclosure auctions and bank-owned homes.",
};

export default async function PricingPage() {
  const plans = await getPlans();
  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-page px-4 py-16 md:px-10 md:py-24">
          <SectionKicker n="§ 00">Pricing</SectionKicker>
          <h1 className="display mt-6 max-w-3xl text-5xl leading-[0.95] md:text-7xl">
            Pick the plan that fits <em className="text-terracotta">how you search</em>.
          </h1>

          {plans === null ? (
            <p className="mt-12 border-l-2 border-terracotta pl-3 text-sm text-muted">
              Plans are unavailable right now. Please try again in a moment.
            </p>
          ) : plans.length === 0 ? (
            <p className="mt-12 text-muted">Plans are coming soon.</p>
          ) : (
            <div className="mt-14 grid border-t border-ink md:grid-cols-2 lg:grid-cols-3">
              {plans.map((p) => (
                <PlanCard key={p.id} plan={p} />
              ))}
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function PlanCard({ plan }: { plan: PublicPlan }) {
  const featured = !!plan.badge;
  return (
    <article
      className={`relative flex flex-col border-b border-ink p-7 md:border-r md:p-9 ${
        featured ? "bg-ink text-cream" : ""
      }`}
    >
      {plan.badge && <span className="label absolute right-0 top-0 bg-terracotta px-3 py-1.5 text-[10px] text-cream">{plan.badge}</span>}
      <h2 className="display text-3xl">{plan.name}</h2>
      {plan.tagline && <p className={`mt-2 text-[15px] ${featured ? "text-cream/70" : "text-muted"}`}>{plan.tagline}</p>}

      <p className="mt-8 flex items-baseline gap-2">
        <span className="display text-6xl leading-none">{formatPlanPrice(plan)}</span>
        {plan.priceAmount > 0 && <span className={`text-sm ${featured ? "text-cream/60" : "text-muted"}`}>{INTERVAL_SUFFIX[plan.interval]}</span>}
      </p>
      {plan.trialDays > 0 && (
        <p className="label mt-3 text-[10px] text-terracotta">{plan.trialDays}-day free trial</p>
      )}

      <ul className={`mt-8 flex-1 space-y-3 border-t pt-6 text-[15px] ${featured ? "border-cream/25" : "border-ink/20"}`}>
        {[...usageBullets(plan), ...plan.features].map((f) => (
          <li key={f} className="flex gap-3">
            <span className="text-terracotta" aria-hidden>
              §
            </span>
            <span>{f}</span>
          </li>
        ))}
      </ul>

      <PlanButton planId={plan.id} planName={plan.name} label={plan.ctaLabel || "Get started"} featured={featured} />
    </article>
  );
}
