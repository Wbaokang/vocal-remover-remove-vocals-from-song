// The Acapella Extractor page: a content tool-variant page in the same family
// as the legal and pricing pages — the shared chrome, hero, section rhythm and
// prose styles — rendering the approved copy's sections, point lists and FAQ
// in order. No tool surface of its own: the free engine lives on the homepage,
// and this page's own copy points back to it and to /pricing/.
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { Faq } from "./Faq";
import { InlineMd } from "./InlineMd";

type SectionItem = { title?: string; body?: string };
type Section = { id?: string; title?: string; body?: string; items?: (SectionItem | string)[] };
type AcapellaCopy = Pick<PageContent, "h1"> & {
  heroText?: string;
  sections?: Section[];
  faq?: { question: string; answer: string }[];
};

type Props = { route: Route; content: PageContent; config: SiteConfig };

export function AcapellaExtractorPage({ route, content, config }: Props) {
  const copy = content as unknown as AcapellaCopy;
  const sections = copy.sections ?? [];
  const faq = copy.faq ?? [];
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="page-hero" id="tool">
          <div className="container">
            <h1>{copy.h1}</h1>
            {copy.heroText ? <p className="lead">{copy.heroText}</p> : null}
          </div>
        </section>
        {sections.map((section, index) => (
          <section className={`section${index % 2 === 1 ? " section-band" : ""}`} id={section.id} key={section.id ?? index}>
            <div className="container">
              <h2>{section.title}</h2>
              {section.body ? (
                <p className="prose">
                  <InlineMd text={section.body} />
                </p>
              ) : null}
              {section.items?.length ? (
                <ul className="ss-points">
                  {section.items.map((item) =>
                    typeof item === "string" ? (
                      <li key={item}>{item}</li>
                    ) : (
                      <li key={item.title}>
                        <strong>{item.title}</strong>
                        {item.body ? (
                          <>
                            {" — "}
                            <InlineMd text={item.body} />
                          </>
                        ) : null}
                      </li>
                    ),
                  )}
                </ul>
              ) : null}
            </div>
          </section>
        ))}
        {faq.length ? <Faq items={faq} id="faq" band /> : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
