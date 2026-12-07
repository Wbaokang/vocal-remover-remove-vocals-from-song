"use client";

// The site's chrome: header and footer, rendered by every page. The header is
// a client component so aria-current comes from usePathname on every page,
// not from each page passing its path. The phone menu is a <details> so it
// needs no client script of its own. The nav comes from config.nav, the
// footer's groups from config.footerGroups, and every top-level page is
// reachable from one or the other.
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

function samePath(a: string, b: string): boolean {
  const norm = (p: string) => (p.endsWith("/") ? p : `${p}/`);
  return norm(a || "/") === norm(b || "/");
}

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const ui = uiStringsFor(config.language);
  const here = usePathname() || currentPath || "/";
  const links = config.nav.map((item) => (
    <a key={item.href} href={item.href} aria-current={samePath(item.href, here) ? "page" : undefined}>
      {item.label}
    </a>
  ));
  return (
    <>
      <a className="skip-link" href="#main">
        {ui.skipToContent}
      </a>
      <header className="site-header">
        <div className="container bar">
          <a className="brand" href="/">
            <img src={config.brandLogo ?? "/brand/logo.svg"} alt="" width={34} height={34} />
            <span>{ui.brandShort}</span>
          </a>
          <nav className="site-nav" aria-label={ui.mainNavLabel}>
            {links}
          </nav>
          <a className="btn btn-secondary header-cta" href="/#tool">
            {ui.removeVocals}
          </a>
          <details className="phone-menu">
            <summary className="menu-button">{ui.menu}</summary>
            <nav
              className="phone-nav"
              aria-label={ui.mainNavLabel}
              onClick={(event) => {
                const details = (event.target as HTMLElement).closest("details");
                if (details) details.open = false;
              }}
            >
              {links}
              <a className="btn btn-primary phone-cta" href="/#tool">
                {ui.removeVocals}
              </a>
            </nav>
          </details>
        </div>
      </header>
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const ui = uiStringsFor(config.language);
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-group footer-brand">
            <a className="brand" href="/">
              <img src={config.brandLogo ?? "/brand/logo.svg"} alt="" width={30} height={30} />
              <span>{ui.brandShort}</span>
            </a>
            {config.footerNote ? <p className="footer-note">{config.footerNote}</p> : null}
          </div>
          {(config.footerGroups ?? []).map((group) => (
            <div className="footer-group" key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="footer-legal">
          <span>
            © {year} {config.brandName}
          </span>
          <a className="free-credit" href="https://shipsite.ai" rel="noopener noreferrer">
            {ui.freeCredit}
          </a>
        </div>
      </div>
    </footer>
  );
}
