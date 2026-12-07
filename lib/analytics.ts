// The site's one event helper (owner-accounts.md): every visitor event goes
// through trackEvent, which (1) pushes the event onto window.__shipsiteEvents,
// (2) forwards it to the analytics platforms the owner connected when their
// tags are on the page, and (3) posts it to the site's own /api/_site/events.
// runtimePrivacy.analytics is "aggregate": no sid, nothing kept in the
// browser (no cookie, no storage), every event an anonymous count, and the
// ids and paths in the open — no session replay, no heatmap.

type EventProps = Record<string, unknown>;

declare global {
  interface Window {
    __shipsiteEvents?: { name: string; path: string; at: string }[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (name: string, opts?: { props?: EventProps }) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

export function trackEvent(name: string, props?: EventProps): void {
  if (typeof window === "undefined") return;
  const path = window.location.pathname;
  (window.__shipsiteEvents ??= []).push({ name, path, at: new Date().toISOString() });
  try {
    window.gtag?.("event", name, props ?? {});
    window.plausible?.(name, props ? { props } : undefined);
    window.clarity?.("event", name);
  } catch {
    // Vendor tags are best-effort; an event never breaks the page.
  }
  try {
    const body = JSON.stringify({ name, path, props: props ?? {}, occurred_at: new Date().toISOString() });
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon || !navigator.sendBeacon("/api/_site/events", blob)) {
      void fetch("/api/_site/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // The Worker answer is never awaited and never shown.
  }
}

function navigationType(): string {
  const nav = performance.getEntriesByType?.("navigation")?.[0] as PerformanceNavigationTiming | undefined;
  return nav?.type ?? "navigate";
}

// page_view on every page view, with entrance when it opens a visit (the
// referrer is empty or another host) and the navigation is not a reload.
export function trackPageView(): void {
  if (typeof window === "undefined") return;
  const ref = document.referrer;
  let otherHost = false;
  if (ref) {
    try {
      otherHost = new URL(ref).host !== window.location.host;
    } catch {
      otherHost = true;
    }
  }
  trackEvent("page_view", { entrance: (ref === "" || otherHost) && navigationType() !== "reload" });
}

// The in-memory attempt id every task event of this page load carries. It is
// never written to storage and gone when the page is.
let attemptId: string | null = null;
export function pageAttemptId(): string {
  if (!attemptId) attemptId = `a${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return attemptId;
}

// The selling funnel's one delegated listener, copied exactly from
// owner-accounts.md: every paywall shown or clicked and every price on screen
// is an event, read from the data-shipsite-* marks the cards and plans carry.
export function installShipsiteFunnel(track: (name: string, props?: EventProps) => void) {
  const state = { priceSeen: false, paywalls: new WeakSet<Element>(), cards: new WeakSet<Element>(), plans: new Map<Element, string>() };
  const block = (el: Element) => el.closest("[data-shipsite-paywall], [data-shipsite-plan], [data-tool]");
  const offerId = (el: Element) => el.getAttribute("data-shipsite-offer") || el.querySelector("[data-shipsite-offer]")?.getAttribute("data-shipsite-offer") || undefined;
  const variant = (el: Element) => el.closest("[data-variant]")?.getAttribute("data-variant") || el.closest("[data-experiment]")?.getAttribute("data-experiment") || undefined;
  const placement = (k: Element, block: Element | null) => {
    const given = k.getAttribute("data-shipsite-placement") || block?.getAttribute("data-shipsite-placement");
    if (given) return given;
    const fixed = k.closest("dialog, [role='dialog'], [class*='sheet' i], [class*='modal' i], [class*='popup' i]");
    if (fixed && getComputedStyle(fixed).position === "fixed") return "popup";
    const inTool = !!k.closest("[data-tool]");
    return /result|export|download/i.test(k.getAttribute("data-shipsite-moment") || "") && !inTool ? "result_page" : inTool ? "in_tool" : "other";
  };
  // The plan a buy link buys: its own data-product, else the tier of the plan
  // block it sits in (data-shipsite-plan, or the nearest data-product), with
  // the block's name and price as data-shipsite-plan-name / -price.
  const planOf = (a: Element): { tier?: string; name?: string; price?: number } => {
    const tier = a.getAttribute("data-product") || a.closest("[data-shipsite-plan]")?.getAttribute("data-shipsite-plan") || a.closest("[data-product]")?.getAttribute("data-product") || undefined;
    const scope = a.closest("[data-shipsite-plan]") || (tier ? a.closest(`[data-product="${tier}"], [data-product='${tier}']`) : null) || block(a);
    const name = a.getAttribute("data-shipsite-plan-name") || scope?.getAttribute("data-shipsite-plan-name") || scope?.querySelector("h1, h2, h3, h4, [data-shipsite-plan-name]")?.textContent?.trim() || undefined;
    const given = a.getAttribute("data-shipsite-plan-price") || scope?.getAttribute("data-shipsite-plan-price");
    const said = given || scope?.querySelector("[data-shipsite-plan-price]")?.textContent || scope?.textContent || "";
    const amount = /(\d+(?:\.\d+)?)/.exec(said.replace(/,/g, ""));
    const price = given && Number.isFinite(Number(given)) ? Number(given) : amount ? Number(amount[1]) : undefined;
    return { tier, name, price };
  };
  const scan = () => {
    for (const el of document.querySelectorAll("[data-shipsite-paywall]")) {
      if (!state.paywalls.has(el)) {
        state.paywalls.add(el);
        track("paywall_shown", { moment: el.getAttribute("data-shipsite-moment") || "other", offer_id: offerId(el), placement: placement(el, el), variant: variant(el) });
      }
    }
    for (const el of document.querySelectorAll("[data-shipsite-plan]")) {
      if (!state.plans.has(el)) state.plans.set(el, el.getAttribute("data-shipsite-plan") || "");
    }
    const shown = [...state.plans].filter(([el]) => el.isConnected && !el.closest("[hidden], [inert]") && getComputedStyle(el).display !== "none").map(([, tier]) => tier).filter(Boolean);
    const plan = document.querySelector("[data-shipsite-plan]:not([data-shipsite-plan=\"free\"])");
    if (!state.priceSeen && plan && !plan.closest("[data-tool]")) {
      state.priceSeen = true;
      const where = location.pathname.startsWith("/pricing") ? "pricing_page" : "paywall";
      track("price_view", { plan: plan.getAttribute("data-shipsite-plan") || undefined, where, ...(where === "pricing_page" && shown.length ? { plans_shown: shown.slice(0, 8) } : {}) });
    }
  };
  const observer = new MutationObserver(scan);
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-shipsite-paywall", "data-shipsite-plan", "data-shipsite-plan-price", "hidden", "class", "style"] });
  document.addEventListener(
    "click",
    (event) => {
      const t = event.target instanceof Element ? event.target : null;
      if (!t) return;
      const cta = t.closest("[data-shipsite-cta]");
      const link = t.closest("a[data-shipsite-checkout], a[href*='/checkout'], a[href*='buy.stripe.com'], a[href*='pay.waffo.com'], a[href*='paddle.com/checkout'], a[href*='paypal.com/checkoutnow'], a[href*='payhip.com/buy'], a[href*='lemonsqueezy.com/checkout']");
      const k = cta || (link && block(link));
      if (k) {
        const moment = k.getAttribute("data-shipsite-moment") || "other";
        const buy = link ? planOf(link) : { tier: undefined, name: undefined, price: undefined };
        track("paywall_clicked", { moment, offer_id: offerId(k), cta: cta ? cta.textContent?.trim().slice(0, 80) || undefined : undefined, tier: buy.tier, plan_name: buy.name, price: buy.price, placement: placement(k, block(k)), variant: variant(k) });
        if (link) {
          const u = new URL(link.getAttribute("href") || "", location.href);
          const entry = moment !== "other" || !!k.closest("[data-tool]");
          track("checkout_started", { plan: u.searchParams.get("plan") || link.getAttribute("data-product") || u.searchParams.get("tier") || buy.tier || undefined, tier: buy.tier, plan_name: buy.name, price: buy.price, path: u.pathname.slice(0, 120), entry, placement: placement(k, block(k)) });
        }
        return;
      }
      // Plans and cards with no mark of their own: the plan block is the
      // nearest [data-product], the card the nearest [data-tool], else the
      // section; each is reported once.
      const card = t.closest("[data-product], [data-shipsite-plan]");
      if (card) {
        const key = `plan:${card.getAttribute("data-product") || card.getAttribute("data-shipsite-plan")}`;
        if (!state.cards.has(card)) {
          state.cards.add(card);
          track("paywall_clicked", { moment: "other", cta: t.closest("button, a, summary, label, [role='button']")?.textContent?.trim().slice(0, 80) || undefined, tier: card.getAttribute("data-product") || card.getAttribute("data-shipsite-plan") || undefined, plan_name: planOf(card).name, price: planOf(card).price, placement: placement(card, block(card)) });
        }
        return;
      }
      const area = t.closest("[data-tool], main section, main [role='region']");
      if (!area || state.cards.has(area)) return;
      const control = t.closest("button, a, summary, label, [role='button'], [role='tab'], input, select");
      const typed = control instanceof HTMLInputElement && !!control.files?.length;
      if (!control || !(control.textContent || "").trim() && !typed) return;
      state.cards.add(area);
      track("paywall_clicked", { moment: "other", cta: (control.textContent || control.getAttribute("aria-label") || control.getAttribute("value") || "").trim().slice(0, 80) || undefined, placement: placement(control, block(control)) });
    },
    { capture: true, passive: true }
  );
  scan();
  return state;
}
