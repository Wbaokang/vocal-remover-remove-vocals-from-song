# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-08 · 上线流程保持现状：每次修改质检通过后自动上线，不做「先停在预览等确认再发布」。 — owner's words: "如果当前方式对token消耗影响不大就不改了" — why: Owner asked whether waiting for their confirmation before publishing would save tokens; explained publishing itself costs almost nothing since build+QA already ran regardless. Owner said if token impact is minimal, don't change it. (from dijiang:turn_818a18aa05d444d683f0)

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-08 · QA keeps finding: route-1:jtbd-e2e-failed:tool-spec:vocal-remover:sample:single-song:acceptance_failed:vocal-remover:single-song: "[data-tool-output]" data-state=null — why: it blocked 5 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 5×] (from run_cb822e9a-aa5)
- 2026-12-07 · QA keeps finding: real-use-run:vocal-remover: the tool showed its error state 19.2 s after the start with 2 x come-up-for-air.mp3 (5.4 MB, 224.1 s) ("Separation stopped before it finished. Press the button to try again." — why: it blocked 5 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 5×] (from run_5d13edf2-837)

## Lessons
- 2026-12-08 · Owner reads browser-native control chrome (file-input "no file chosen" line, required-field validation popups, autofill labels) as the site "having Chinese". On this English site: hide native file inputs with Tailwind sr — why: Owner filed orq_r1v161mf1k / orq_rat8axd1xb / orq_r1tvdclf4n (2026-12-08) after seeing Chinese-locale browser chrome on the upload area and contact form; P25 in the site principles now records the rule that every visible surface, including browser-rendered UI, (from run_26c3da43-ddb)
- 2026-12-05 · 本轮 Cloudflare 渲染浏览器池连续六轮全部占用（site_browser_busy），首页首屏草稿从未能绘制；草稿已完成并通过自检，存在 render_draft 编辑目标中。 — why: 下次设计/构建运行可直接以空 edits 重发 render_draft（pages:/，states: ready, working, result, result-playing）出图，无需重写草稿；若池仍占用属平台侧问题，勿改草稿。 (from run_f39b746a-6e5-design)
