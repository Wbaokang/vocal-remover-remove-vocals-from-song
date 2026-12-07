// The legal pages (privacy, terms, refund) share one document layout: a
// quiet hero with the page's h1 and lede, then the approved sections in
// order, each an anchored block of prose.
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { InlineMd } from "./InlineMd";

type SectionItem = { title?: string; body?: string };
type Section = { id?: string; title?: string; body?: string; items?: (SectionItem | string)[] };
type LegalCopy = Pick<PageContent, "h1"> & { heroText?: string; sections?: Section[] };

type Props = { route: Route; content: PageContent; config: SiteConfig };

export function LegalPage({ route, content, config }: Props) {
  const copy = content as unknown as LegalCopy;
  const sections = copy.sections ?? [];
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="page-hero legal-hero">
          <div className="container">
            <h1>{copy.h1}</h1>
            {copy.heroText ? <p className="lead">{copy.heroText}</p> : null}
          </div>
        </section>
        <section className="section">
          <article className="container legal-sections">
            {sections.map((section) => (
              <section className="legal-section" id={section.id} key={section.id ?? section.title}>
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
              </section>
            ))}
          </article>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
