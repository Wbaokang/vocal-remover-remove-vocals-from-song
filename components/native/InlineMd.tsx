// Renders the one markup the approved copy carries: [label](/href/) links
// inside otherwise plain body text. Server-safe, no HTML injection.
import type { ReactNode } from "react";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

export function InlineMd({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(LINK)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const [, label, href] = match;
    const external = /^https?:\/\//.test(href);
    out.push(
      <a key={key++} href={href} {...(external ? { rel: "noopener noreferrer" } : {})}>
        {label}
      </a>,
    );
    last = at + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
