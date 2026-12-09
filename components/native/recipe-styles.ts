// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
export const recipeStyles: string = `
:root{
  --background:#F4F7F6;--surface:#FFFFFF;--text:#122220;--accent:#0E6B66;--accent-deep:#0B4F4B;
  --secondary:#E0A32E;--muted:#5A6B68;--line:#D8E0DE;--radius:14px;
  --font-head:'Sora',system-ui,sans-serif;--font-body:'Inter',system-ui,sans-serif;
  --band:#EAF1F0;--drop:#F0F6F5;--chip-amber-bg:#FAF0DA;--chip-amber-ink:#7A5A12;
  --bad:#B3261E;--bad-soft:#FBEAE8;--on-deep:#E7F0EF;--deep-line:rgba(231,240,239,.28);
  --space-1:8px;--space-2:14px;--space-3:22px;--space-4:34px;--space-5:56px;--space-6:88px;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--background);color:var(--text);font-family:var(--font-body);font-size:17px;line-height:1.6}
h1,h2,h3{font-family:var(--font-head);font-weight:700;line-height:1.14;letter-spacing:-0.015em;text-wrap:balance;margin:0 0 .5em}
h1{font-size:clamp(2.05rem,4.2vw,3.35rem)}
h2{font-size:clamp(1.5rem,2.6vw,2.05rem)}
h3{font-size:1.12rem}
p,li,figcaption{text-wrap:pretty}
p{max-width:72ch;margin:0 0 1em}
a{color:var(--accent);text-underline-offset:3px}
a:hover{color:var(--accent-deep)}
main a{text-decoration:underline}
img{max-width:100%;height:auto;display:block}
:focus-visible{outline:3px solid var(--secondary);outline-offset:2px;border-radius:4px}
.container{max-width:1120px;margin:0 auto;padding:0 24px}
.skip-link{position:absolute;left:0;top:0;transform:translateY(-110%);background:var(--accent-deep);color:#fff;padding:12px 20px;z-index:60;border-radius:0 0 10px 0;font-weight:600;text-decoration:none}
.skip-link:focus{transform:none;color:#fff}

/* ---------- chrome ---------- */
.site-header{background:var(--surface)}
.site-header .bar{display:flex;align-items:center;gap:28px;min-height:64px}
.brand{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:var(--text);font-family:var(--font-head);font-weight:700;font-size:1.06rem;letter-spacing:-0.01em;min-height:44px}
.brand img{width:30px;height:30px;display:block}
.brand:hover{color:var(--accent-deep)}
.site-nav{display:flex;align-items:center;gap:6px;margin-right:auto}
.site-nav a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:10px;color:var(--text);text-decoration:none;font-weight:500;font-size:.98rem}
.site-nav a:hover{background:var(--band);color:var(--accent-deep)}
.site-nav a[aria-current="page"]{color:var(--accent-deep);font-weight:700;background:var(--band)}
.header-cta{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:12px;background:var(--accent);color:#fff;font-weight:600;font-size:.95rem;text-decoration:none;white-space:nowrap}
.header-cta:hover{background:var(--accent-deep);color:#fff}
.header-cta:active{transform:translateY(1px)}
.menu-button{display:none;align-items:center;justify-content:center;min-width:44px;min-height:44px;border:1.5px solid var(--line);border-radius:10px;background:var(--surface);color:var(--text);cursor:pointer;padding:0 12px;gap:8px;font:600 .95rem var(--font-body)}
.menu-button:hover{border-color:var(--accent);background:var(--band)}
.phone-menu{display:none}
.site-footer{background:var(--accent-deep);color:var(--on-deep);margin-top:var(--space-5)}
.footer-grid{display:grid;grid-template-columns:minmax(220px,1.2fr) repeat(2,minmax(140px,.6fr));gap:34px;padding:var(--space-5) 0 var(--space-4)}
.footer-brand{display:flex;flex-direction:column;gap:12px;font-size:.95rem}
.footer-brand img{width:34px;height:34px}
.footer-brand p{margin:0;color:var(--on-deep);max-width:34ch;font-size:.95rem}
.footer-group h2{font-size:.85rem;letter-spacing:.02em;color:#fff;margin:0 0 12px;font-family:var(--font-body);font-weight:700}
.footer-group ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.footer-group a{display:inline-flex;align-items:center;min-height:44px;color:var(--on-deep);text-decoration:none;font-size:.95rem}
.footer-group a:hover{color:#fff;text-decoration:underline}
.footer-legal{display:flex;flex-wrap:wrap;gap:8px 24px;align-items:center;justify-content:space-between;padding:0 0 var(--space-3);font-size:.85rem;color:var(--on-deep)}
.footer-legal p{margin:0;font-size:.85rem;color:var(--on-deep)}
a.free-credit{color:var(--on-deep);text-decoration:underline;font-size:.85rem}
a.free-credit:hover{color:#fff}
@media (max-width:760px){
  .site-header .bar{gap:12px}
  .site-nav{display:none}
  .site-header .header-cta{display:none}
  .menu-button{display:inline-flex;margin-left:auto}
  .brand span{max-width:46vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .phone-menu{display:block}
  .phone-menu a{display:flex;align-items:center;min-height:48px;color:var(--text);text-decoration:none;font-weight:600;border-radius:10px;padding:0 10px}
  .phone-menu a:hover{background:var(--band)}
  .phone-menu a[aria-current="page"]{color:var(--accent-deep);background:var(--band)}
  .footer-grid{grid-template-columns:1fr 1fr;gap:26px;padding:var(--space-4) 0 var(--space-3)}
  .footer-brand{grid-column:1 / -1}
}

/* ---------- hero band + tool ---------- */
.hero-band{background:var(--accent-deep);color:var(--on-deep);padding:52px 0 60px}
.hero-grid{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,15fr);gap:20px 44px;align-items:start}
.hero-grid>h1{grid-column:1 / -1;max-width:24ch;margin-bottom:0}
.hero-band h1{color:#fff;margin-bottom:16px}
.hero-band .lead{color:#fff;font-size:1.13rem;line-height:1.55;max-width:33rem;margin:0 0 18px}
.hero-points{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px;font-size:.95rem;color:var(--on-deep)}
.hero-points li{display:flex;gap:10px;align-items:flex-start}
.hero-points svg{flex:none;margin-top:5px}
.tool-card{background:var(--surface);color:var(--text);border-radius:var(--radius);padding:26px}
.tool-card h2{font-size:1.05rem;margin:0 0 12px;font-family:var(--font-body);font-weight:700;letter-spacing:0}
@media (max-width:900px){
  .hero-band{padding:30px 0 42px}
  .hero-grid{display:flex;flex-direction:column;gap:22px}
  .hero-grid .hero-copy{display:contents}
  .hero-grid h1{order:1}
  .hero-grid .lead{order:2;margin-bottom:0}
  .hero-grid .tool-card{order:3}
  .hero-grid .hero-points{order:4}
  .tool-card{padding:18px}
}

/* ---------- the tool ---------- */
.dropzone{border:2px dashed var(--accent);border-radius:12px;min-height:212px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;background:var(--drop)}
.dropzone.dragover{background:#E3EFED;border-color:var(--accent-deep);border-style:solid}
.dropzone .drop-title{font-weight:600;font-size:1.02rem;margin:0}
.dropzone .drop-hint{color:var(--muted);font-size:.86rem;margin:0;max-width:40ch}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 24px;border:0;border-radius:12px;font:600 1rem var(--font-body);cursor:pointer;text-decoration:none;white-space:nowrap}
.btn-primary{background:var(--accent);color:#fff}
.btn-primary:hover{background:var(--accent-deep);color:#fff}
.btn-primary:active{transform:translateY(1px);background:#093F3C}
.btn-primary[aria-disabled="true"],.btn-primary:disabled{opacity:.48;cursor:default}
.btn-primary[aria-disabled="true"]:hover,.btn-primary:disabled:hover{background:var(--accent)}
.btn-primary[aria-disabled="true"]:active,.btn-primary:disabled:active{transform:none;background:var(--accent)}
.btn-secondary{background:var(--surface);color:var(--accent);border:2px solid var(--accent)}
.btn-secondary:hover{background:#EAF1F0;color:var(--accent-deep);border-color:var(--accent-deep)}
.btn-secondary:active{background:#DCE9E7}
.btn-quiet{background:none;border:0;color:var(--accent);text-decoration:underline;min-height:32px;cursor:pointer;font:500 .95rem var(--font-body);padding:0 4px}
.btn-quiet:hover{color:var(--accent-deep)}
.btn-block{width:100%}
.file-input{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.file-list{list-style:none;margin:14px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}
.file-row{display:flex;align-items:center;gap:10px;background:var(--drop);border-radius:10px;padding:9px 12px;font-size:.92rem}
.file-row .file-name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:46%}
.file-row .file-meta{color:var(--muted);font-size:.84rem;white-space:nowrap}
.file-row .file-remove{margin-left:auto;display:inline-flex;align-items:center;justify-content:center;min-width:32px;min-height:32px;border:0;border-radius:8px;background:transparent;color:var(--muted);cursor:pointer}
.file-row .file-remove:hover{background:#E3EFED;color:var(--bad)}
.file-remove svg{display:block}
.tool-notes{display:flex;flex-direction:column;gap:4px;margin-top:12px}
.tool-notes p{margin:0;font-size:.84rem;color:var(--muted)}
.rights-note{font-size:.84rem;color:var(--muted);margin:12px 0 0}
.tool-error{display:flex;gap:10px;align-items:flex-start;background:var(--bad-soft);color:var(--bad);border-radius:10px;padding:12px 14px;font-size:.92rem;margin-top:14px}
.tool-error p{margin:0;color:var(--bad);font-size:.92rem}
.tool-actions{margin-top:16px;display:flex;flex-direction:column;gap:10px}
.vocal-limit{margin-top:14px;background:var(--surface);color:var(--text);border:1px solid var(--line);border-left:4px solid var(--secondary);border-radius:10px;padding:14px 16px;display:flex;flex-direction:column;gap:8px}
.vocal-limit p{margin:0;font-size:.92rem}
.vocal-limit .vocal-limit-pro{color:var(--muted);font-size:.88rem}
.vocal-limit .btn{align-self:flex-start;min-height:44px;margin-top:2px}
.progress-wrap{display:flex;flex-direction:column;gap:8px}
.progress-stage{font-size:.92rem;font-weight:600;color:var(--accent-deep);margin:0}
progress.bar{width:100%;height:10px;border:0;border-radius:999px;background:var(--band);overflow:hidden}
progress.bar::-webkit-progress-bar{background:var(--band);border-radius:999px}
progress.bar::-webkit-progress-value{background:var(--accent);border-radius:999px;transition:width .3s ease}
progress.bar::-moz-progress-bar{background:var(--accent);border-radius:999px}

/* ---------- results ---------- */
.tool-output{display:flex;flex-direction:column;gap:18px}
.tool-output:not(:empty){margin-top:20px}
.song-result{background:var(--surface);border-radius:12px;padding:18px;background:var(--drop)}
.song-result .song-head{display:flex;align-items:baseline;gap:10px;margin-bottom:6px;flex-wrap:wrap}
.song-result .song-name{font-weight:700;font-size:.98rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60%}
.song-result .song-len{color:var(--muted);font-size:.84rem}
.song-result .song-state{margin-left:auto;font-size:.8rem;font-weight:700;color:var(--accent-deep)}
.stem-lane{display:flex;align-items:center;gap:12px;padding:12px 0 4px;flex-wrap:wrap}
.stem-lane + .stem-lane{border-top:1px solid var(--line)}
.chip{display:inline-flex;align-items:center;padding:4px 12px;border-radius:999px;font-size:.82rem;font-weight:700;white-space:nowrap}
.chip-karaoke{background:#DCE9E7;color:var(--accent-deep)}
.chip-acapella{background:var(--chip-amber-bg);color:var(--chip-amber-ink)}
.stem-lane .wave{flex:1 1 160px;height:46px;min-width:120px;display:block}
.stem-karaoke .wave{color:var(--accent)}
.stem-acapella .wave{color:var(--secondary)}
.wave .played{opacity:.38}
.play-button{flex:none;display:inline-flex;align-items:center;justify-content:center;width:46px;height:46px;border:0;border-radius:50%;background:var(--accent);color:#fff;cursor:pointer}
.play-button:hover{background:var(--accent-deep)}
.play-button:active{transform:scale(.96)}
.play-button svg{display:block}
.stem-acapella .play-button{background:var(--secondary);color:#3D2E07}
.stem-acapella .play-button:hover{background:#C98F1D}
.download-link{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:0 16px;border:2px solid var(--accent);border-radius:10px;color:var(--accent);font-weight:600;font-size:.9rem;text-decoration:none;background:var(--surface);white-space:nowrap}
.download-link:hover{background:#EAF1F0;color:var(--accent-deep);border-color:var(--accent-deep)}
.download-link:active{background:#DCE9E7}
.stem-acapella .download-link{border-color:#C98F1D;color:#7A5A12}
.stem-acapella .download-link:hover{background:var(--chip-amber-bg);border-color:#B27F14;color:#6B4E0E}
.result-enter{animation:lane-in .5s cubic-bezier(.3,0,.2,1) both}
@keyframes lane-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}

/* ---------- cloud lane (paid, coming soon) ---------- */
.cloud-tool{background:var(--surface);border:1.5px solid var(--line);border-radius:var(--radius);padding:24px;display:flex;flex-direction:column;gap:10px;margin-top:var(--space-3)}
.cloud-tool-head{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
.cloud-tool-head h3{margin:0;font-size:1.1rem}
.cloud-tool-lede{margin:0;color:var(--muted);font-size:.95rem;max-width:64ch}
.cloud-tool-points{margin:0;padding-left:1.2em;display:flex;flex-direction:column;gap:4px;font-size:.92rem}
.cloud-tool-note{margin:6px 0 0;background:var(--band);border-radius:10px;padding:12px 14px;font-size:.88rem;color:var(--accent-deep)}

/* ---------- page sections ---------- */
.section{padding:var(--space-5) 0}
.section-band{background:var(--surface)}
.section h2{margin-bottom:14px;max-width:72ch}
.section .section-lede{color:var(--muted);font-size:1.02rem;max-width:64ch;margin-bottom:22px}
.split{display:grid;grid-template-columns:7fr 5fr;gap:44px;align-items:center}
.split .media img{border-radius:var(--radius);width:100%}
.formats-split{align-items:start}
.formats-split .point-cards{grid-template-columns:1fr;margin-top:0}
.formats-split .media img{aspect-ratio:4/3;object-fit:cover}
.split figcaption{font-size:.82rem;color:var(--muted);margin-top:8px}
.steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:20px;counter-reset:step}
.steps li{display:grid;grid-template-columns:44px 1fr;gap:14px;align-items:start}
.steps .step-n{width:44px;height:44px;border-radius:50%;background:var(--accent);color:#fff;display:flex;align-items:center;justify-content:center;font:700 1.05rem var(--font-head)}
.steps h3{margin:0 0 4px;font-size:1.04rem}
.steps p{margin:0;color:var(--muted);font-size:.96rem}
.point-cards{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));gap:18px;margin:26px 0 0}
.point-card{background:var(--surface);border-radius:var(--radius);padding:22px}
.section-band .point-card{background:var(--background)}
.point-card h3{margin:0 0 8px;font-size:1.02rem}
.point-card p{margin:0;color:var(--muted);font-size:.94rem}
.plans{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;align-items:stretch}
@media(max-width:1020px){.plans{grid-template-columns:repeat(2,1fr)}}
.plan-card{position:relative;background:var(--surface);border-radius:var(--radius);padding:26px;border-top:6px solid var(--line);display:flex;flex-direction:column;gap:10px}
.plan-card.recommended{border-top-color:var(--accent)}
.plan-flag{position:absolute;top:-13px;left:22px;background:var(--accent);color:#fff;font:700 .78rem var(--font-head);padding:5px 12px;border-radius:999px}
.plan-card .plan-name{font:700 1.3rem var(--font-head);margin:0;line-height:1.25}
.plan-card .plan-price{font:700 2.15rem var(--font-head);letter-spacing:-0.02em;margin:0;line-height:1.1}
.plan-card .plan-price strong{font:inherit}
.plan-card .plan-period{font:600 .95rem var(--font-body);color:var(--muted);letter-spacing:0}
.plan-card .plan-terms{margin:0;color:var(--muted);font-size:.85rem;line-height:1.5}
.plan-card .plan-body{margin:0;font-size:.95rem;line-height:1.55}
.plan-card .plan-tag{color:var(--muted);font-size:.95rem;font-weight:500;letter-spacing:0}
.plan-card ul{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:8px;font-size:.94rem}
.plan-card ul li{display:flex;gap:9px;align-items:flex-start}
.plan-card ul svg{flex:none;margin-top:5px}
.plan-card .plan-cta{margin-top:auto;padding-top:14px}
.plan-card .coming-chip{margin-top:auto;align-self:flex-start}
.coming-chip{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:12px;background:var(--band);color:var(--muted);font-weight:600;font-size:.95rem}
.plan-note{margin-top:16px;color:var(--muted);font-size:.9rem}
.table-scroll{overflow-x:auto;border-radius:12px}
table.compare{width:100%;border-collapse:collapse;background:var(--surface);border-radius:12px;overflow:hidden;min-width:680px}
table.compare caption{text-align:left;font-size:.85rem;color:var(--muted);padding:0 0 10px}
table.compare th,table.compare td{padding:13px 16px;text-align:left;border-bottom:1px solid var(--line);font-size:.95rem;vertical-align:top}
table.compare thead th{background:var(--band);font-family:var(--font-head);font-size:.92rem}
table.compare tbody th{font-weight:600;color:var(--text);min-width:150px}
table.compare tbody tr:last-child th,table.compare tbody tr:last-child td{border-bottom:0}
.faq-list{display:flex;flex-direction:column;gap:6px;max-width:60rem}
.faq-item{padding:8px 0}
.faq-item summary{cursor:pointer;font-weight:600;font-size:1.02rem;min-height:44px;display:flex;align-items:center;gap:10px;list-style:none;border-radius:10px;padding:4px 8px;margin-left:-8px}
.faq-item summary::-webkit-details-marker{display:none}
.faq-item summary::before{content:"+";flex:none;width:28px;height:28px;border-radius:8px;background:var(--band);color:var(--accent-deep);display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:1.1rem}
.faq-item[open] summary::before{content:"–"}
.faq-item summary:hover{background:var(--band)}
.faq-item p{margin:6px 0 10px 46px;color:var(--muted);font-size:.96rem}
.closing-band{background:var(--accent-deep);border-radius:var(--radius);color:#fff;padding:44px 40px;display:flex;align-items:center;gap:28px;flex-wrap:wrap}
.closing-band h2{color:#fff;margin:0;font-size:clamp(1.4rem,2.4vw,1.9rem)}
.closing-band p{color:var(--on-deep);margin:0;max-width:46ch}
.closing-band .btn{margin-left:auto;background:#fff;color:var(--accent-deep)}
.closing-band .btn:hover{background:var(--band);color:var(--accent-deep)}
.legal-hero{padding:var(--space-5) 0 0}
.legal-hero .lead{color:var(--muted);font-size:1.06rem;max-width:64ch}
.legal-sections{display:flex;flex-direction:column;gap:var(--space-4);padding:var(--space-4) 0 0;max-width:76ch}
.legal-sections h2{font-size:1.3rem;margin-bottom:8px}
.legal-sections p{color:#2A3B38;font-size:.99rem}
.legal-sections ul{color:#2A3B38;font-size:.99rem;padding-left:22px;display:flex;flex-direction:column;gap:6px}
.page-hero{padding:var(--space-5) 0}
.page-hero .lead{color:var(--muted);font-size:1.08rem;max-width:62ch;margin-bottom:0}
@media (max-width:900px){
  .split{grid-template-columns:1fr;gap:24px}
  .point-cards{grid-template-columns:1fr}
  .plans{grid-template-columns:1fr}
  .closing-band{padding:30px 24px}
  .closing-band .btn{margin-left:0;width:100%}
  .section{padding:var(--space-4) 0}
  .btn{min-height:52px}
  .hero-band .btn{min-height:52px}
}

/* ---------- contact ---------- */
.contact-grid{display:grid;grid-template-columns:7fr 5fr;gap:44px;align-items:start}
@media (max-width:900px){.contact-grid{grid-template-columns:1fr;gap:28px}}
.contact-form{background:var(--surface);border-radius:var(--radius);padding:26px;display:flex;flex-direction:column;gap:16px}
.field label{display:block;font-weight:600;font-size:.95rem;margin-bottom:6px}
.field .hint{font-size:.84rem;color:var(--muted);margin:4px 0 0}
.input{width:100%;min-height:46px;padding:10px 12px;border:1.5px solid var(--line);border-radius:10px;background:var(--surface);color:var(--text);font:400 1rem var(--font-body)}
textarea.input{min-height:140px;resize:vertical}
.input::placeholder{color:var(--muted)}
.input:hover{border-color:var(--accent)}
.input:focus{border-color:var(--accent);outline:3px solid rgba(224,163,46,.45)}
.form-status{margin:0;font-size:.92rem;font-weight:600;min-height:24px}
.form-status.ok{color:var(--accent-deep)}
.form-status.err{color:var(--bad)}
.mini-cards{display:flex;flex-direction:column;gap:14px}
.mini-card{background:var(--surface);border-radius:12px;padding:18px 20px}
.mini-card h3{margin:0 0 6px;font-size:1rem}
.mini-card p{margin:0;color:var(--muted);font-size:.93rem}

@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}

/* ---------- measured fixes (build round 4) ---------- */
.visually-hidden{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.site-header{position:sticky;top:0;z-index:40}
summary.menu-button{list-style:none}
summary.menu-button::-webkit-details-marker{display:none}
@media (max-width:760px){
  .phone-menu{margin-left:auto;padding:0;background:none}
  .menu-button{margin-left:0}
  .phone-menu .phone-nav{display:none}
  .phone-menu[open] .phone-nav{display:block;position:absolute;top:100%;left:0;right:0;background:var(--surface);padding:6px 24px 18px;box-shadow:0 18px 40px rgba(11,79,75,.22);max-height:calc(100dvh - 64px);overflow-y:auto}
  .phone-menu .phone-cta{display:flex;margin-top:10px;justify-content:center;color:#fff}
  .phone-menu .phone-cta:hover{background:var(--accent-deep);color:#fff}
}
.hero-grid>*{min-width:0}
.hero-strip{margin-top:18px;border-radius:var(--radius);overflow:hidden}
.hero-strip img{width:100%}
.dropzone-icon{color:var(--accent)}
.dropzone .dropzone-hint{color:var(--muted);font-size:.86rem;max-width:42ch;white-space:pre-line}
.dropzone .choose-file{pointer-events:none;min-height:44px;margin-top:4px}
.file-row .file-name{min-width:0}
.file-row .file-size{color:var(--muted);font-size:.84rem;white-space:nowrap}
.progress-bar{width:100%;height:10px;border-radius:999px;background:var(--band);overflow:hidden}
.progress-fill{height:100%;background:var(--accent);border-radius:999px;transition:width .25s ease}
.stem-lane .lane-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;width:100%}
.lane-time{color:var(--muted);font-size:.84rem;font-variant-numeric:tabular-nums;white-space:nowrap}
.stem-lane .wave-canvas{flex:1 1 160px;height:46px;min-width:120px;display:block;cursor:pointer;border-radius:6px}
.stem-karaoke .wave-canvas{--lane-played:var(--accent);--lane-rest:rgba(14,107,102,.28)}
.stem-acapella .wave-canvas{--lane-played:#C98F1D;--lane-rest:rgba(201,143,29,.28)}
.wav-note{font-size:.8rem}
@media (max-width:900px){
  .hero-strip{order:5;margin-top:0}
}
@media (max-width:640px){
  .hero-band h1{font-size:1.8rem}
  .hero-grid{gap:0}
  .hero-grid .tool-column{margin-top:18px}
  .hero-points{margin-top:20px}
  .hero-strip{margin-top:22px}
}
`;
