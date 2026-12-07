// The home page: the tool-first hero band (headline, one lede, the working
// vocal remover) followed by the approved sections in their content order:
// how it works, formats and limits, free vs paid, FAQ, and the closing band
// that leads back to the tool.
import type { AssetPlanEntry, Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { Faq } from "./Faq";
import { InlineMd } from "./InlineMd";
import { Media } from "./Media";
import { VocalRemoverTool } from "./VocalRemoverTool";

type SectionItem = { title?: string; body?: string };
type Section = {
  id?: string;
  title?: string;
  body?: string;
  items?: (SectionItem | string)[];
  steps?: string[];
};
type HomeCopy = Pick<PageContent, "h1"> & {
  heroText?: string;
  sections?: Section[];
  faq?: { question: string; answer: string }[];
  ctas?: { label: string; href: string }[];
};

type Props = { route: Route; content: PageContent; config: SiteConfig };

function assetFor(config: SiteConfig, route: string, sectionId: string | null): AssetPlanEntry | undefined {
  return config.assetPlan?.find((a) => a.route === route && (sectionId === null ? a.role === "hero-subject" : a.sectionId === sectionId));
}

function itemTitle(item: SectionItem | string): string {
  return typeof item === "string" ? item : (item.title ?? "");
}
function itemBody(item: SectionItem | string): string {
  return typeof item === "string" ? "" : (item.body ?? "");
}

function HomeSection({ section, copy, config, ui }: { section: Section; copy: HomeCopy; config: SiteConfig; ui: ReturnType<typeof uiStringsFor> }) {
  const media = section.id ? assetFor(config, "/", section.id) : undefined;
  switch (section.id) {
    case "tool":
      return (
        <section className="section section-band" id="the-vocal-remover">
          <div className="container">
            <h2>{section.title}</h2>
            <p className="prose">
              <InlineMd text={section.body ?? ""} />
            </p>
            <ul className="point-cards">
              {(section.items ?? []).map((item) => (
                <li key={itemTitle(item)} className="point-card">
                  <h3>{itemTitle(item)}</h3>
                  <p>
                    <InlineMd text={itemBody(item)} />
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      );
    case "how-it-works":
      return (
        <section className="section" id="how-it-works">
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
    case "formats-and-limits":
      return (
        <section className="section section-band" id="formats-and-limits">
          <div className="container">
            <h2>{section.title}</h2>
            <p className="prose">
              <InlineMd text={section.body ?? ""} />
            </p>
            <div className={media ? "split formats-split" : undefined}>
              <ul className="point-cards">
                {(section.items ?? []).map((item) => (
                  <li key={itemTitle(item)} className="point-card">
                    <h3>{itemTitle(item)}</h3>
                    <p>
                      <InlineMd text={itemBody(item)} />
                    </p>
                  </li>
                ))}
              </ul>
              {media ? <Media asset={media} /> : null}
            </div>
          </div>
        </section>
      );
    case "free-vs-paid":
      return (
        <section className="section" id="free-vs-paid">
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
    case "faq":
      return <Faq title={section.title} items={copy.faq ?? []} id="faq" band />;
    case "try-it":
      return (
        <section className="section" id="try-it">
          <div className="container">
            <div className="closing-band">
              <h2>{section.title}</h2>
              <p>
                <InlineMd text={section.body ?? ""} />
              </p>
              <a className="btn btn-primary" href="#tool">
                {copy.ctas?.[0]?.label ?? ui.removeVocals}
              </a>
            </div>
          </div>
        </section>
      );
    default:
      return (
        <section className="section" id={section.id}>
          <div className="container">
            <h2>{section.title}</h2>
            <p className="prose">
              <InlineMd text={section.body ?? ""} />
            </p>
          </div>
        </section>
      );
  }
}

export function HomePage({ route, content, config }: Props) {
  const ui = uiStringsFor(config.language);
  const copy = content as unknown as HomeCopy;
  const sections = copy.sections ?? [];
  const hero = assetFor(config, "/", null);

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="hero-band" id="tool">
          <div className="container hero-grid">
          <h1>{copy.h1}</h1>
          <div className="hero-copy">
            {copy.heroText ? <p className="lead">{copy.heroText}</p> : null}
              {hero ? (
                <div className="hero-strip">
                  <img
                    src="/images/derived/hero-singer.w960.webp"
                    srcSet="/images/derived/hero-singer.w480.webp 480w, /images/derived/hero-singer.w960.webp 960w"
                    sizes="500px"
                    alt={hero.alt}
                    fetchPriority="high"
                    decoding="async"
                  />
                </div>
              ) : null}
            </div>
            <VocalRemoverTool ui={ui} />
          </div>
        </section>
        {sections.map((section) => (
          <HomeSection key={section.id} section={section} copy={copy} config={config} ui={ui} />
        ))}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
