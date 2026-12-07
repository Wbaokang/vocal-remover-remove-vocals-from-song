// The contact page: the form where the eye lands (the page's one job), the
// "what to write" guidance beside it, and the honest limits below.
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { ContactForm } from "./ContactForm";
import { InlineMd } from "./InlineMd";

type SectionItem = { title?: string; body?: string };
type Section = { id?: string; title?: string; body?: string; items?: (SectionItem | string)[] };
type ContactCopy = Pick<PageContent, "h1"> & { heroText?: string; sections?: Section[] };

type Props = { route: Route; content: PageContent; config: SiteConfig };

export function ContactPage({ route, content, config }: Props) {
  const ui = uiStringsFor(config.language);
  const copy = content as unknown as ContactCopy;
  const sections = copy.sections ?? [];
  const write = sections.find((s) => s.id === "what-to-write");
  const cant = sections.find((s) => s.id === "cant-help");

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

        <article>
        <section className="section" id="write">
          <div className="container contact-grid">
            <div className="contact-form-card">
              <ContactForm ui={ui} />
            </div>
            {write ? (
              <div className="contact-aside" id="what-to-write">
                <h2>{write.title}</h2>
                <p className="prose">
                  <InlineMd text={write.body ?? ""} />
                </p>
                <ul className="ss-points">
                  {(write.items ?? []).map((item) =>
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
              </div>
            ) : null}
          </div>
        </section>

        {cant ? (
          <section className="section section-band" id="cant-help">
            <div className="container">
              <h2>{cant.title}</h2>
              <p className="prose">
                <InlineMd text={cant.body ?? ""} />
              </p>
              <ul className="point-cards">
                {(cant.items ?? []).map((item) =>
                  typeof item === "string" ? (
                    <li key={item} className="point-card">
                      <p>{item}</p>
                    </li>
                  ) : (
                    <li key={item.title} className="point-card">
                      <h3>{item.title}</h3>
                      <p>
                        <InlineMd text={item.body ?? ""} />
                      </p>
                    </li>
                  ),
                )}
              </ul>
            </div>
          </section>
        ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
