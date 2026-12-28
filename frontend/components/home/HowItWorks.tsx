import { GatedLink } from "../account/GatedLink";
import { SectionKicker } from "../ui/Labels";
import { ArrowRight } from "../ui/Icons";

const steps = [
  {
    n: "01",
    h: "Describe it",
    p: "Tell FOREAI what you want in plain words — budget, size, city, and whether you'd consider an auction or a bank-owned home.",
  },
  {
    n: "02",
    h: "We read the fine print",
    p: "Our AI reads every bank notice, valuation report and auction term sheet, and matches them against open-market listings.",
  },
  {
    n: "03",
    h: "Ask, then act",
    p: "Ask anything about a property and get answers that cite the document. Then follow the link to the original listing to take it further.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="border-t border-ink bg-paper">
      <div className="mx-auto max-w-page px-4 py-16 md:px-10 md:py-24">
        <SectionKicker n="§ 02">How it works</SectionKicker>
        <div className="mt-6 grid gap-10 md:grid-cols-12">
          <h2 className="display text-5xl leading-[0.95] md:col-span-4 md:text-6xl">
            Three steps.
            <br />
            <em className="text-terracotta">No</em> legalese.
          </h2>
          <ol className="md:col-span-8 md:grid md:grid-cols-3">
            {steps.map((s, i) => (
              <li
                key={s.n}
                className={`border-t border-ink py-6 md:border-t-0 md:py-0 ${i > 0 ? "md:border-l md:border-ink md:pl-6" : ""} md:pr-6`}
              >
                <span className="display block text-[88px] leading-none text-terracotta">{s.n}</span>
                <h3 className="display mt-4 text-2xl">{s.h}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">{s.p}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export function AboutBand() {
  return (
    <section id="about" className="mx-auto max-w-page px-4 py-16 md:px-10 md:py-24">
      <div className="grid items-center gap-10 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <div className="aspect-[4/5] overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1600607687644-c7171b42498f?auto=format&fit=crop&w=1200&q=80"
              alt="Sunlit interior"
              className="img-fill"
            />
          </div>
        </div>
        <div className="md:col-span-6 md:col-start-7">
          <SectionKicker n="§ 03">About</SectionKicker>
          <p className="display mt-6 text-3xl leading-[1.15] md:text-[44px]">
            Distressed property in Idaho isn&rsquo;t scarce. It&rsquo;s <em className="text-terracotta">hidden</em> —
            in legal notices, sheriff PDFs and county treasurer lists. We built FOREAI to put it all
            on one page.
          </p>
          <GatedLink href="/assistant" className="btn-ink mt-10" reason="Sign in to talk to the FOREAI assistant.">
            Start with a sentence <ArrowRight />
          </GatedLink>
        </div>
      </div>
    </section>
  );
}
