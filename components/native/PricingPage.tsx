// The pricing page: a conventional, scannable plans grid (free + the paused
// paid tiers marked as coming soon while sales are off), the comparison
// table, the FAQ and the billing note, rendered in the copy's own section
// order with the copy's section ids so in-page anchors resolve.
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { Faq } from "./Faq";
import { InlineMd } from "./InlineMd";
import { Media } from "./Media";

type SectionItem = { title?: string; body?: string };
type Section = {
  id?: string;
  title?: string;
  body?: string;
  items?: (SectionItem | string)[];
  table?: { columns: string[]; rows: { cells: string[] }[] };
};
type PricingCopy = Pick<PageContent, "h1"> & {
  heroText?: string;
  sections?: Section[];
  faq?: { question: string; answer: string }[];
};

type Props = { route: Route; content: PageContent; config: SiteConfig };

// Splits a plan item's approved body ("$4.99 for your first month (...), then
// $9.99/mo, or ... (save 17%). Recommended.") into the big number the buyer
// pays today, its short period, the small terms line and the description.
function splitPlanBody(body: string): { amount: string; period: string; terms: string; rest: string } {
  const m = body.match(/^\$[\d.,]+/);
  if (!m) return { amount: "", period: "", terms: "", rest: body };
  const amount = m[0];
  const after = body.slice(amount.length);
  if (after.startsWith(". ") || after === ".") {
    return { amount, period: "", terms: "", rest: after.slice(1).trim() };
  }
  const dot = after.indexOf(". ");
  const sentence = (dot > 0 ? after.slice(0, dot) : after).trim();
  const rest = (dot > 0 ? after.slice(dot + 2) : "").trim();
  let period = "";
  let terms = sentence;
  if (/^once\b/.test(sentence)) {
    period = "once";
    terms = sentence.slice(4).replace(/^[\s,]+/, "");
  } else if (/^\/mo\b/.test(sentence)) {
    period = "/mo";
    terms = sentence.slice(3).replace(/^[\s,]+/, "");
  } else if (/^for your first month\b/i.test(sentence)) {
    period = "first month";
    terms = sentence.slice("for your first month".length).replace(/^[\s,]+/, "");
  }
  return { amount, period, terms, rest };
}

function PlanCard({ item, recommended, ui }: { item: SectionItem; recommended: boolean; ui: ReturnType<typeof uiStringsFor> }) {
  const title = item.title ?? "";
  const body = item.body ?? "";
  const comma = title.indexOf(",");
  const name = (comma > 0 ? title.slice(0, comma) : title).trim();
  const tag = comma > 0 ? title.slice(comma + 1).trim() : "";
  const { amount, period, terms, rest } = splitPlanBody(body);
  const isFree = !amount || amount === "$0";
  const bodyText = rest
    .replace(/\s*\[Start free\]\([^)]*\)\.?\s*$/, "")
    .replace(/\s*Recommended\.?\s*$/, "")
    .trim();
  return (
    <div className={`plan-card${recommended ? " recommended" : ""}`}>
      {recommended ? <span className="plan-flag">{ui.recommended}</span> : null}
      <h3 className="plan-name">
                      {name}
                      {tag ? <span className="plan-tag">{`, ${tag}`}</span> : null}
                    </h3>
      {amount ? (
        <p className="plan-price">
          <strong>{amount}</strong>
          {period ? <span className="plan-period"> {period}</span> : null}
        </p>
      ) : null}
      {terms ? <p className="plan-terms">{terms}</p> : null}
      {bodyText ? (
        <p className="plan-body">
          <InlineMd text={bodyText} />
        </p>
      ) : null}
      {isFree ? (
        <a className="btn btn-primary plan-cta" href="/#tool">
          {ui.startFree}
        </a>
      ) : (
        <span className="coming-chip">{ui.comingSoon}</span>
      )}
    </div>
  );
}

function PlansSection({ section, ui }: { section: Section; ui: ReturnType<typeof uiStringsFor> }) {
  return (
    <section className="section" id="plans">
      <div className="container">
        <h2>{section.title}</h2>
        {section.body ? (
          <p className="prose">
            <InlineMd text={section.body} />
          </p>
        ) : null}
        <p className="paid-note">{ui.paidPlansNote}</p>
        <div className="plans">
          {(section.items ?? [])
            .filter((item): item is SectionItem => typeof item !== "string")
            .map((item, index) => (
              <PlanCard key={item.title ?? index} item={item} recommended={index === 1} ui={ui} />
            ))}
        </div>
      </div>
    </section>
  );
}

function ComparisonSection({ section }: { section: Section }) {
  const table = section.table;
  if (!table) return null;
  return (
    <section className="section section-band" id="comparison">
      <div className="container">
        <h2>{section.title}</h2>
        {section.body ? (
          <p className="prose">
            <InlineMd text={section.body} />
          </p>
        ) : null}
        <div className="table-scroll">
          <table className="compare">
            <thead>
              <tr>
                {table.columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, rowIndex) => (
                <tr key={row.cells[0] ?? rowIndex}>
                  <th scope="row">{row.cells[0]}</th>
                  {row.cells.slice(1).map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function NoteSection({ section, config }: { section: Section; config: SiteConfig }) {
  const media = config.assetPlan?.find((a) => a.route === "/pricing/");
  return (
    <section className="section" id="checkout-note">
      <div className={media ? "container split" : "container"}>
        <div className="split-text">
          <h2>{section.title}</h2>
          <p className="prose">
            <InlineMd text={section.body ?? ""} />
          </p>
        </div>
        {media ? <Media asset={media} /> : null}
      </div>
    </section>
  );
}

export function PricingPage({ route, content, config }: Props) {
  const ui = uiStringsFor(config.language);
  const copy = content as unknown as PricingCopy;
  const sections = copy.sections ?? [];

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="page-hero">
          <div className="container">
            <h1>{copy.h1}</h1>
            {copy.heroText ? <p className="lead">{copy.heroText}</p> : null}
          </div>
        </section>
        {sections.map((section, index) => {
          switch (section.id) {
            case "plans":
              return <PlansSection key={section.id ?? index} section={section} ui={ui} />;
            case "comparison":
              return <ComparisonSection key={section.id ?? index} section={section} />;
            case "faq":
              return <Faq key={section.id ?? index} title={section.title} intro={section.body} items={copy.faq ?? []} id="faq" band />;
            case "checkout-note":
              return <NoteSection key={section.id ?? index} section={section} config={config} />;
            default:
              return null;
          }
        })}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
