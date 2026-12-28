import type { Metadata } from "next";
import { PageShell, Section } from "@/components/PageShell";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy Policy · FOREAI" };

export default function PrivacyPage() {
  return (
    <PageShell
      title={
        <>
          Privacy <em className="text-terracotta">Policy</em>
        </>
      }
      intro="What FOREAI collects, why, and the choices you have."
      updated="December 19, 2026"
    >
      <Section n={1} title="What we collect">
        <ul>
          <li>
            <strong>Account details:</strong> your name and email, and your password (stored only as a one-way hash) or your Google account
            details if you sign in with Google.
          </li>
          <li>
            <strong>Your use of FOREAI:</strong> your chats with the assistant (your messages and its replies), the listings you save, and counts
            of AI messages and tokens used, so we can apply your plan’s limits.
          </li>
          <li>
            <strong>Subscription details:</strong> your plan and billing status. Card details are entered on Stripe’s page and never reach our servers.
          </li>
          <li>
            <strong>Technical data:</strong> cookies that keep you signed in and protect forms, and basic server logs.
          </li>
        </ul>
        <p>You can browse listings without an account, and we don’t ask for any personal details to do so.</p>
      </Section>
      <Section n={2} title="How we use it">
        <ul>
          <li>To run your account and sign you in</li>
          <li>To provide search and the AI features, and apply plan limits</li>
          <li>To process subscriptions and send receipts</li>
          <li>To keep the service secure and fix problems</li>
        </ul>
        <p>We don’t sell your personal information.</p>
      </Section>
      <Section n={3} title="Who we share it with">
        <p>We share data only with the services that help us run FOREAI:</p>
        <ul>
          <li>Stripe, to take payments</li>
          <li>Google, if you choose to sign in with Google</li>
          <li>DeepSeek, which powers our AI features (see “AI features” below)</li>
          <li>Our hosting and database providers</li>
        </ul>
        <p>We may also share information if the law requires it.</p>
      </Section>
      <Section n={4} title="AI features">
        <p>
          Our AI features are powered by DeepSeek, a company based in China. When you use them, the following is sent to DeepSeek to produce
          the result:
        </p>
        <ul>
          <li>
            <strong>Ask FOREAI search box:</strong> the sentence you type. This works without an account, and we don’t save the sentence.
          </li>
          <li>
            <strong>Ask AI about this property:</strong> your question, the listing’s details and the text of its public documents, which can
            include names that appear in public notices. We don’t save your question or the answer.
          </li>
          <li>
            <strong>Assistant chat:</strong> your message, recent messages from the same chat, and details of the listings found for you. We
            save the chat so you can return to it.
          </li>
        </ul>
        <p>
          We don’t send DeepSeek your name, email address or account ID. Anything you type is sent as written, so please don’t include
          personal or sensitive information. DeepSeek handles what it receives under its own privacy policy.
        </p>
        <p>AI answers can be wrong. Check important points with the original source.</p>
      </Section>
      <Section n={5} title="Cookies">
        <p>
          We use cookies that are needed to keep you signed in and to protect forms from forgery. We don’t use advertising cookies.
        </p>
      </Section>
      <Section n={6} title="How long we keep it">
        <p>We keep your account details, chats and usage records while your account is open. You can delete any chat yourself, at any time. When your account is deleted we remove your chats and personal details, except what we must keep for legal or accounting reasons.</p>
      </Section>
      <Section n={7} title="Your choices">
        <p>
          You can ask to see, correct or delete the personal information we hold about you by emailing <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.
        </p>
      </Section>
      <Section n={8} title="Children">
        <p>FOREAI isn’t meant for anyone under 18, and we don’t knowingly collect their information.</p>
      </Section>
      <Section n={9} title="Changes">
        <p>If we change this policy we’ll update the date above, and tell members by email if the change is significant.</p>
      </Section>
      <Section n={10} title="Contact">
        <p>
          Questions about this policy: <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.
        </p>
      </Section>
    </PageShell>
  );
}
