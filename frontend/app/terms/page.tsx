import type { Metadata } from "next";
import { PageShell, Section } from "@/components/PageShell";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Terms & Conditions · FOREAI" };

export default function TermsPage() {
  return (
    <PageShell
      title={
        <>
          Terms &amp; <em className="text-terracotta">Conditions</em>
        </>
      }
      intro="By using FOREAI you agree to these terms. Please read them."
      updated={SITE.updated}
    >
      <Section n={1} title="What FOREAI is">
        <p>
          FOREAI is a listing directory. We gather property listings from different websites and public notices and show them in one place.
          We don’t own, sell, broker or auction any property, and we aren’t a party to any sale or transaction.
        </p>
      </Section>
      <Section n={2} title="Listings and accuracy">
        <p>
          Listing information comes from other sources and may be incomplete, out of date or wrong. Dates, prices and availability can change
          without notice. Always confirm every detail at the original listing before you rely on it. We aren’t responsible for any decision
          you make, or any sale, based on what you see on FOREAI.
        </p>
      </Section>
      <Section n={3} title="No advice">
        <p>
          Nothing on FOREAI, including the assistant’s answers, is legal, financial, tax or real estate advice. The assistant can make
          mistakes. Talk to a qualified professional before you act on a listing.
        </p>
      </Section>
      <Section n={4} title="Your account">
        <p>
          You’re responsible for your account and for keeping your password safe. Give accurate details, and tell us at once if you think
          someone else has used your account.
        </p>
      </Section>
      <Section n={5} title="Plans and payments">
        <p>
          Some features need a paid plan, and each plan has limits on assistant use. Payments are handled by Stripe. Subscriptions renew until
          you cancel, and you can cancel at any time from your account; you keep the plan until the end of the period you’ve paid for. Unless
          the law says otherwise, payments already made aren’t refunded.
        </p>
      </Section>
      <Section n={6} title="Acceptable use">
        <p>You agree not to:</p>
        <ul>
          <li>copy or scrape FOREAI in bulk, or resell its content</li>
          <li>interfere with or try to break into the service</li>
          <li>use it to harass anyone or for anything unlawful</li>
          <li>get around plan limits</li>
        </ul>
        <p>We may suspend or close accounts that break these rules.</p>
      </Section>
      <Section n={7} title="Third-party links">
        <p>Listings link to other websites. We don’t control them and aren’t responsible for their content, terms or privacy practices.</p>
      </Section>
      <Section n={8} title="Our content">
        <p>
          The FOREAI name, design and software belong to us. Listing photos and documents belong to their original owners. You may use FOREAI for
          your own personal research.
        </p>
      </Section>
      <Section n={9} title="Liability">
        <p>
          FOREAI is provided “as is”, without promises that it will be accurate, uninterrupted or error-free. To the fullest extent the law
          allows, we aren’t liable for any loss that comes from using FOREAI or relying on a listing, and our total liability to you is limited
          to the amount you paid us in the 12 months before the claim.
        </p>
      </Section>
      <Section n={10} title="Changes and law">
        <p>
          We may update these terms and will change the date above when we do; continuing to use FOREAI means you accept the new terms. These
          terms are governed by the laws of the State of {SITE.state}.
        </p>
      </Section>
      <Section n={11} title="Contact">
        <p>
          Questions about these terms: <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.
        </p>
      </Section>
    </PageShell>
  );
}
