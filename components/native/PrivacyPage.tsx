import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { LegalPage } from "./LegalPage";

export function PrivacyPage(props: { route: Route; content: PageContent; config: SiteConfig }) {
  return <LegalPage {...props} />;
}
