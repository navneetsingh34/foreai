import type { Metadata } from "next";
import { PageShell, Section } from "@/components/PageShell";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Contact · FOREAI" };

export default function ContactPage() {
  return (
    <PageShell
      title={
        <>
          Contact <em className="text-terracotta">us</em>
        </>
      }
      intro="Questions about your account, billing or how FOREAI works? Email us."
    >
      <Section title="Email">
        <p>
          <a href={`mailto:${SITE.supportEmail}`} className="display text-3xl md:text-4xl">
            {SITE.supportEmail}
          </a>
        </p>
        <p>We usually reply within two business days.</p>
      </Section>
      <Section title="About a property">
        <p>
          FOREAI doesn’t sell or manage any property and can’t answer questions about a particular sale. Use the <strong>View original listing</strong>{" "}
          button on the property page to reach the original listing.
        </p>
      </Section>
      <Section title="What we can help with">
        <ul>
          <li>Your account and signing in</li>
          <li>Plans, billing and cancelling a subscription</li>
          <li>A listing that looks wrong or out of date</li>
          <li>Privacy requests, such as deleting your account</li>
        </ul>
      </Section>
    </PageShell>
  );
}
