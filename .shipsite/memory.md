# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
_(none yet)_

## Lessons
- 2026-12-05 · 本轮 Cloudflare 渲染浏览器池连续六轮全部占用（site_browser_busy），首页首屏草稿从未能绘制；草稿已完成并通过自检，存在 render_draft 编辑目标中。 — why: 下次设计/构建运行可直接以空 edits 重发 render_draft（pages:/，states: ready, working, result, result-playing）出图，无需重写草稿；若池仍占用属平台侧问题，勿改草稿。 (from run_f39b746a-6e5-design)
