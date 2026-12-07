// The FAQ block: native details/summary, one style site-wide.
import { InlineMd } from "./InlineMd";

export type FaqItem = { question: string; answer: string };

export function Faq({ title, items, id = "faq", band = false, intro }: { title?: string; items: FaqItem[]; id?: string; band?: boolean; intro?: string }) {
  if (!items.length) return null;
  return (
    <section className={`section${band ? " section-band" : ""}`} id={id}>
      <div className="container">
        {title ? <h2>{title}</h2> : null}
        {intro ? (
          <p className="prose">
            <InlineMd text={intro} />
          </p>
        ) : null}
        <div className="faq-list">
          {items.map((item) => (
            <details className="faq-item" key={item.question}>
              <summary>{item.question}</summary>
              <p>
                <InlineMd text={item.answer} />
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
