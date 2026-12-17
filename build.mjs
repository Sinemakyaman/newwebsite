// Tüm metin content.json içindedir. "verified": false olan kayıt sitede GİZLİDİR (build hangilerini gizlediğini yazar).
// Sayfalar: / , /hakkimda/ , /deneyim/ , /konusmalar/ , /yayinlar/ , /yazilar/ , /iletisim/ , 404
// Sıfır bağımlılıklı statik site üreticisi: data/content.json + Sanity -> dist/ (TR + EN)
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { renderTalks, validateTalkDates } from './lib/talks.mjs';
import { fetchPosts, blocksToHtml } from './lib/sanity.mjs';

const fail = (msg) => { console.error('HATA: ' + msg); process.exit(1); };
const warn = (msg) => console.warn('UYARI: ' + msg);

let c;
try { c = JSON.parse(readFileSync('data/content.json', 'utf8')); }
catch (e) { fail('data/content.json okunamadı veya geçerli JSON değil. Ayrıntı: ' + e.message); }

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const p = (t, cls) => (t ? `<p${cls ? ` class="${cls}"` : ''}>${esc(t)}</p>` : '');
const rv = (i = 0) => `reveal" style="--i:${i}`;

// ---------- Tarih ve site adresi ----------
const today = process.env.BUILD_TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
const rawUrl = process.env.SITE_URL || c.site.url
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null);
const siteUrl = rawUrl ? rawUrl.replace(/\/+$/, '').replace(/^(?!https?:\/\/)/, 'https://') : null;
const abs = (path) => `${siteUrl}/${String(path).replace(/^\//, '')}`;
if (!siteUrl) warn('Site adresi bilinmiyor: canonical, og:url, og:image ve sitemap.xml üretilmedi.');

// ---------- Görünürlük ----------
const hidden = [];
const vis = (arr, where) => (arr || []).filter((x) => {
  if (x && x.verified !== false) return true;
  if (x) hidden.push(`${where}: ${x.name || x.role || x.event || x.title || '?'}`);
  return false;
});

const trTalks = vis(c.talks, 'talks');
const dateErrors = validateTalkDates(trTalks);
if (dateErrors.length) fail('Etkinlik tarihleri hatalı:\n  - ' + dateErrors.join('\n  - '));

const posts = await fetchPosts();

// ---------- Dil verisi birleştirici ----------
function getLangData(lang) {
  if (lang === 'en' && c.en) {
    const en = c.en;
    const mergedPages = {
      ...en.site.pages,
      posts: en.site.pages.posts || {
        path: '/en/posts/',
        nav: 'Articles',
        title: `Articles — ${c.site.name}`,
        h1: 'Articles',
        description: 'Essays and perspectives on change leadership and transformation.',
        intro: 'Essays and perspectives on change leadership and transformation.',
      },
    };
    return {
      lang: 'en',
      otherLang: 'tr',
      switchLabel: 'TR',
      site: { ...c.site, ...en.site, pages: mergedPages },
      ui: { ...c.ui, ...en.ui },
      identity: {
        ...c.identity,
        title: en.identity?.title ?? c.identity.title,
        org: en.identity?.org ?? c.identity.org,
        positioning: en.identity?.positioning ?? c.identity.positioning,
        question: en.identity?.question ?? c.identity.question,
        photo: c.identity.photo ? { ...c.identity.photo, alt: en.identity?.photoAlt ?? c.identity.photo.alt } : null,
        aboutPhoto: c.identity.aboutPhoto ? { ...c.identity.aboutPhoto, alt: en.identity?.aboutPhotoAlt ?? c.identity.aboutPhoto.alt } : null,
      },
      highlights: en.highlights || c.highlights,
      bio: en.bio || c.bio,
      experience: (en.experience || c.experience).map((item, idx) => ({ ...c.experience[idx], ...item, verified: true })),
      certificates: en.certificates || c.certificates,
      education: en.education || c.education,
      recognition: (en.recognition || c.recognition).map((item, idx) => ({ ...c.recognition[idx], ...item })),
      community: (en.community || c.community).map((item, idx) => ({ ...c.community[idx], ...item })),
      talks: trTalks.map((t, idx) => ({
        ...t,
        event: en.talks?.[idx]?.event || t.event,
        title: en.talks?.[idx]?.title !== undefined ? en.talks[idx].title : t.title,
        role: en.talks?.[idx]?.role !== undefined ? en.talks[idx].role : t.role,
      })),
      media: vis(c.media, 'media').map((m, idx) => ({
        ...m,
        name: en.media?.[idx]?.name || m.name,
        kind: en.media?.[idx]?.kind !== undefined ? en.media[idx].kind : m.kind,
        date: en.media?.[idx]?.date !== undefined ? en.media[idx].date : m.date,
        text: en.media?.[idx]?.text !== undefined ? en.media[idx].text : m.text,
        linkLabel: en.media?.[idx]?.linkLabel || m.linkLabel,
        type: en.media?.[idx]?.type || m.type,
      })),
      expertise: en.expertise || c.expertise,
      gallery: vis(c.gallery, 'gallery').map((g, idx) => ({ ...g, alt: en.gallery?.[idx]?.alt || g.alt })),
    };
  }

  return {
    lang: 'tr',
    otherLang: 'en',
    switchLabel: 'EN',
    site: {
      ...c.site,
      pages: {
        ...c.site.pages,
        posts: c.site.pages.posts || {
          path: '/yazilar/',
          nav: 'Yazılar',
          title: `Yazılar — ${c.site.name}`,
          h1: 'Yazılar',
          description: `${c.identity.name} tarafından kaleme alınan yazılar ve değerlendirmeler.`,
          intro: 'Değişim liderliği, kültür ve dönüşüm üzerine yazılar.',
        },
      },
    },
    ui: c.ui,
    identity: c.identity,
    highlights: c.highlights,
    bio: c.bio,
    experience: vis(c.experience, 'experience'),
    certificates: vis(c.certificates, 'certificates'),
    education: {
      academic: vis(c.education.academic, 'education.academic'),
      programs: vis(c.education.programs, 'education.programs'),
    },
    recognition: vis(c.recognition, 'recognition'),
    community: vis(c.community, 'community'),
    talks: trTalks,
    media: vis(c.media, 'media'),
    expertise: vis(c.expertise, 'expertise'),
    gallery: vis(c.gallery, 'gallery'),
  };
}

// ---------- Simgeler ----------
const ICONS = {
  linkedin: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9.5 5 2.5-5 2.5z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/></svg>',
};

const li = c.links.linkedin.verified !== false && c.links.linkedin.url;
const sub = c.links.substack.verified !== false && c.links.substack.url;
const yt = c.links.youtube.verified !== false && c.links.youtube.url;
const mail = c.links.email.verified !== false && c.links.email.value;
const shortUrl = (u) => u.replace(/^https?:\/\/(www\.)?/, '');
const ogOk = c.site.ogImage && existsSync(`public/${c.site.ogImage}`);
const OG_W = 1200, OG_H = 630;
const NAV_KEYS = ['about', 'experience', 'talks', 'media', 'posts', 'contact'];

function buildLang(lang) {
  const d = getLangData(lang);
  const { ui, identity: id, site } = d;
  const PAGES = site.pages;
  const homePath = PAGES.home.path;

  const switchUrl = (key) => {
    const other = getLangData(d.otherLang);
    return other.site.pages[key]?.path || other.site.pages.home.path;
  };

  const ext = (url, label, sr) =>
    `<a class="more" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}${sr ? `<span class="sr-only">: ${esc(sr)}</span>` : ''}</a>`;
  const entry = ({ t, s, m, b = '', tag = 'h3' }) =>
    `<li class="entry"><div><${tag}>${esc(t)}</${tag}>${p(s, 'sub')}${b}</div>${m ? `<span class="meta">${esc(m)}</span>` : ''}</li>`;
  const list = (items, cls = '') => (items.length ? `<ul class="entries${cls ? ' ' + cls : ''}">${items.join('')}</ul>` : '');
  const group = (label) => `<h3 class="group">${esc(label)}</h3>`;

  const pic = (ph, sizes, { eager = false } = {}) => {
    if (!ph) return '';
    const fb = ph.fallback || 760;
    const ok = ph.widths.every((w) => existsSync(`public/${ph.base}-${w}.webp`)) && existsSync(`public/${ph.base}-${fb}.jpg`);
    if (!ok) return '';
    const srcset = ph.widths.map((w) => `/${ph.base}-${w}.webp ${w}w`).join(', ');
    return `<picture><source type="image/webp" srcset="${srcset}" sizes="${sizes}"><img src="/${ph.base}-${fb}.jpg" width="${ph.width}" height="${ph.height}" alt="${esc(ph.alt)}" ${eager ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"'}></picture>`;
  };

  const btn = (href, label, cls = '', extra = '') => `<a class="btn${cls ? ' ' + cls : ''}" href="${esc(href)}"${extra}>${esc(label)}</a>`;
  const linkedinBtn = (cls = '') => (li ? btn(li, ui.ctaLabel, cls, ' target="_blank" rel="noopener"') : '');
  const textLink = (href, label) => `<a class="text-link" href="${esc(href)}">${esc(label)}</a>`;

  const talksBlock = (mode) => {
    if (!d.talks.length) return { html: '', has: false };
    const r = renderTalks(d.talks, ui, today, mode);
    return { html: `<div class="talks-root" data-talks="${mode}" data-sig="${r.signature}">${r.html}</div>`, has: true };
  };
  const talksData = () => `<script type="application/json" id="talks-data">${JSON.stringify({ talks: d.talks, ui: { upcoming: ui.upcoming, past: ui.past, open: ui.open } }).replace(/</g, '\\u003c')}</script>`;

  const section = ({ id: sid, tone = 'cream', title, body, intro = '', cls = '' }) =>
    body ? `<section id="${sid}" class="sec ${tone} ${cls}" aria-labelledby="${sid}-h"><div class="wrap">`
      + `<header class="sec-head ${rv()}"><h2 id="${sid}-h">${esc(title)}</h2>${intro}</header>${body}</div></section>` : '';

  const mediaTile = (lvl) => (m, i) => `<li class="tile ${rv(i)}"><div class="tile-icon">${ICONS[m.icon] || ICONS.play}</div>`
    + `<p class="tile-type">${esc(m.type)}</p><${lvl} class="tile-h">${esc(m.name)}</${lvl}>${p(m.kind, 'tile-kind')}${m.date ? p(m.date, 'tile-date') : ''}${p(m.text)}`
    + `${m.link ? ext(m.link, m.linkLabel || ui.open, m.name) : ''}</li>`;

  const expRows = (items) => `<ol class="exp-rows">${items.map((e, i) => `<li class="exp-row ${rv(i)}">`
    + `<div class="exp-when"><p class="exp-org">${esc(e.org)}</p>${e.period ? `<p class="exp-period">${esc(e.period)}</p>` : ''}</div>`
    + `<div class="exp-what"><h3>${esc(e.role)}</h3>${p(e.summary)}</div></li>`).join('')}</ol>`;

  const cta = () => `<section class="sec navy cta" aria-labelledby="cta-h"><div class="wrap cta-in"><div class="${rv()}">`
    + `<h2 id="cta-h">${esc(ui.contactHeading)}</h2></div><div class="cta-actions ${rv(1)}">`
    + `${li ? btn(li, 'LinkedIn', '', ' target="_blank" rel="noopener"') : ''}`
    + `${mail ? btn(`mailto:${mail}`, lang === 'en' ? 'Email' : 'E-posta', 'ghost-light') : ''}</div></div></section>`;

  const facts = (d.highlights || []).length
    ? `<div class="wrap band"><ul class="facts">${d.highlights.map((h) => `<li><strong>${esc(h.text)}</strong>${h.detail ? `<span>${esc(h.detail)}</span>` : ''}</li>`).join('')}</ul></div>` : '';

  function homeBody() {
    const q = esc(id.question);
    const hero = `<section class="hero navy" aria-labelledby="hero-h"><div class="wrap hero-grid">
      <div class="hero-text">
        <h1 id="hero-h"><span class="sr-only">${esc(id.name)}: </span>${q}</h1>
        <div class="hero-by"><span class="gold-rule" aria-hidden="true"></span><p class="hero-name">${esc(id.name)}</p><p class="hero-role">${esc(id.title)}${id.org ? `, ${esc(id.org)}` : ''}</p></div>
        ${p(id.positioning, 'hero-intro')}
        <div class="hero-cta">${linkedinBtn()}${btn(PAGES.about.path, ui.heroSecondary, 'ghost-light')}</div>
      </div>
      ${id.photo ? `<figure class="hero-photo photo">${pic(id.photo, '(min-width: 961px) 440px, 100vw', { eager: true })}</figure>` : ''}
    </div></section>`;

    const about = d.bio.length ? `<section id="ozet" class="sec cream about-sec" aria-labelledby="ozet-h"><div class="wrap about-grid">
      ${id.aboutPhoto ? `<figure class="about-photo photo ${rv()}">${pic(id.aboutPhoto, '(min-width: 961px) 420px, 90vw')}</figure>` : ''}
      <div class="about-text ${rv(1)}"><h2 id="ozet-h">${esc(ui.aboutTitle)}</h2><span class="gold-rule" aria-hidden="true"></span>
        ${p(d.bio[0], 'lead')}${d.bio[2] ? p(d.bio[2]) : ''}${textLink(PAGES.about.path, ui.aboutMore)}</div></div></section>` : '';

    const exp = section({ id: 'deneyim-ozet', tone: 'white', title: ui.selectedExperience, body: expRows(d.experience) + `<p class="sec-more ${rv()}">${textLink(PAGES.experience.path, ui.allExperience)}</p>` });
    const exper = d.expertise.length ? section({ id: 'uzmanlik', tone: 'navy', title: ui.expertiseTitle,
      body: `<ul class="exp-grid">${d.expertise.map((x, i) => `<li class="${rv(i)}"><h3>${esc(x.title)}</h3>${p(x.text)}</li>`).join('')}</ul>` }) : '';

    const tb = talksBlock('featured');
    const talkSec = tb.has ? section({ id: 'konusmalar-ozet', tone: 'cream', title: ui.featuredTalks,
      body: tb.html + `<p class="sec-more ${rv()}">${textLink(PAGES.talks.path, ui.allTalks)}</p>` }) : '';

    const mediaSec = d.media.length ? section({ id: 'yayinlar-ozet', tone: 'white', title: ui.featuredMedia,
      body: `<ul class="tiles">${d.media.map(mediaTile('h3')).join('')}</ul><p class="sec-more ${rv()}">${textLink(PAGES.media.path, ui.allMedia)}</p>` }) : '';

    const gal = d.gallery.length ? section({ id: 'fotograflar', tone: 'cream', title: ui.galleryTitle,
      body: `<div class="gallery">${d.gallery.map((g, i) => `<figure class="photo g-${g.kind} ${rv(i)}">${pic(g, g.kind === 'wide' ? '(min-width: 961px) 700px, 92vw' : '(min-width: 961px) 440px, 92vw')}</figure>`).join('')}</div>` }) : '';

   return hero + facts + exper + talkSec + mediaSec + cta() + (tb.has ? talksData() : '');}

  const pageHead = (pg) => `<section class="page-head navy"><div class="wrap">
    <nav class="crumbs" aria-label="${esc(ui.breadcrumb)}"><ol><li><a href="${homePath}">${esc(ui.homeLabel)}</a></li><li aria-current="page">${esc(pg.nav)}</li></ol></nav>
    <h1>${esc(pg.h1)}</h1><span class="gold-rule" aria-hidden="true"></span>${pg.intro ? p(pg.intro, 'page-intro') : ''}</div></section>`;

  function aboutBody() {
    const shortLabel = lang === 'en' ? 'Short biography' : 'Kısa biyografi';
    const longLabel = lang === 'en' ? 'Full biography' : 'Uzun biyografi';
    const bio = d.bio.length
      ? `<section class="sec cream" aria-label="${esc(PAGES.about.h1)}"><div class="wrap about-full">
        ${id.aboutPhoto ? `<figure class="about-photo photo sticky ${rv()}">${pic(id.aboutPhoto, '(min-width: 961px) 420px, 90vw', { eager: true })}</figure>` : ''}
        <div class="prose ${rv(1)}">
          <h2 id="kisa-biyografi">${esc(shortLabel)}</h2>
          ${p(d.bio[0], 'lead')}
          <h2 id="uzun-biyografi" style="margin-top:2em;">${esc(longLabel)}</h2>
          ${d.bio.map((x) => p(x)).join('')}
          <p class="prose-links">${textLink(PAGES.experience.path, ui.allExperience)}${textLink(PAGES.talks.path, ui.allTalks)}${textLink(PAGES.media.path, ui.allMedia)}${li ? ext(li, ui.linkedinLabel) : ''}</p></div></div></section>` : '';

    const certItem = (x) => {
      const badgeImg = x.badge && existsSync(`public${x.badge}`)
        ? `<img class="cert-badge" src="${esc(x.badge)}" alt="${esc(x.name)}" width="64" height="64" loading="lazy" decoding="async">`
        : '';
      const verifyLabel = lang === 'en' ? 'Verify' : 'Doğrula';
      const verifyLink = x.verifyUrl ? `<div class="cert-verify">${ext(x.verifyUrl, verifyLabel, x.name)}</div>` : '';
      return `<li class="entry cert-entry">${badgeImg}<div><h3>${esc(x.name)}</h3>${p(x.detail, 'sub')}${verifyLink}</div></li>`;
    };

    const certSec = section({ id: 'sertifikalar', tone: 'white', title: ui.certsTitle,
      body: `<ul class="entries cols">${d.certificates.map(certItem).join('')}</ul>` });
      

    const eduBody = (d.education.academic.length ? group(ui.academicLabel) + list(d.education.academic.map((x) => entry({ t: x.name, m: x.meta, tag: 'h4' }))) : '')
      + (d.education.programs.length ? group(ui.programsLabel) + list(d.education.programs.map((x) => entry({ t: x.name, s: x.org, tag: 'h4' })), 'cols') : '');
    const edu = section({ id: 'egitim', tone: 'cream', title: ui.educationTitle, body: eduBody });

    const recBody = (d.recognition.length ? group(ui.recognitionLabel) + list(d.recognition.map((x) =>
      entry({ t: x.name, m: x.date, tag: 'h4', b: p(x.detail) + (x.link ? ext(x.link, x.linkLabel || ui.open, x.name) : '') }))) : '')
      + (d.community.length ? group(ui.communityLabel) + list(d.community.map((x) => entry({ t: x.name, s: x.detail, m: x.date, tag: 'h4' }))) : '');
    const rec = section({ id: 'taninirlik', tone: 'white', title: ui.recognitionTitle, body: recBody });

    return pageHead(PAGES.about) + bio + certSec + edu + rec + cta();
  }

  function experienceBody() {
    const tl = `<ol class="tl">${d.experience.map((e, i) => `<li class="tl-item${e.current ? ' current' : ''} ${rv(i)}">
      <div class="tl-meta"><p class="tl-org">${esc(e.org)}</p>${e.period ? `<p class="tl-period">${esc(e.period)}</p>` : ''}${e.current ? `<p class="tl-tag">${esc(ui.currentRole)}</p>` : ''}</div>
      <div class="tl-card"><h2>${esc(e.role)}</h2>${p(e.summary)}${e.points?.length ? `<ul class="points">${e.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div></li>`).join('')}</ol>`;
    return pageHead(PAGES.experience) + `<section class="sec cream" aria-label="${esc(PAGES.experience.h1)}"><div class="wrap">${tl}</div></section>` + cta();
  }

  function talksBody() {
    const tb = talksBlock('full');
    return pageHead(PAGES.talks) + (tb.has ? `<section class="sec cream" aria-label="${esc(PAGES.talks.h1)}"><div class="wrap">${tb.html}</div></section>` + talksData() : '') + cta();
  }

  function mediaBody() {
    return pageHead(PAGES.media) + (d.media.length ? `<section class="sec white" aria-label="${esc(PAGES.media.h1)}"><div class="wrap"><ul class="tiles big">${d.media.map(mediaTile('h2')).join('')}</ul></div></section>` : '') + cta();
  }

 function contactBody() {
    const rows = [
      li && { name: ui.linkedinLabel, url: li },
      sub && { name: ui.substackLabel + ': From Strategy to Adoption', url: sub },
      mail && { name: ui.emailLabel + ': ' + mail, url: `mailto:${mail}` },
    ].filter(Boolean);

    const isEn = lang === 'en';
    const formHtml = `
      <form class="contact-form" id="contact-form" data-email="${esc(mail || 'cereneryilmaz34@gmail.com')}">
        <div>
          <label for="cf-name">${isEn ? 'Full Name' : 'Ad Soyad'}</label>
          <input type="text" id="cf-name" name="name" required placeholder="${isEn ? 'Your name' : 'Adınız ve soyadınız'}">
        </div>
        <div>
          <label for="cf-email">${isEn ? 'Email' : 'E-posta'}</label>
          <input type="email" id="cf-email" name="email" required placeholder="${isEn ? 'you@example.com' : 'ornek@eposta.com'}">
        </div>
        <div>
          <label for="cf-message">${isEn ? 'Message' : 'Mesaj'}</label>
          <textarea id="cf-message" name="message" required placeholder="${isEn ? 'How can we collaborate?' : 'Mesajınızı buraya yazabilirsiniz...'}"></textarea>
        </div>
        <div>
          <button type="submit" class="btn">${isEn ? 'Send message' : 'Mesaj gönder'}</button>
        </div>
        <p class="form-status" id="form-status" aria-live="polite"></p>
      </form>`;

    return pageHead(PAGES.contact) + `<section class="sec cream" aria-label="${esc(PAGES.contact.h1)}"><div class="wrap contact-grid">
      <div class="${rv()}"><p class="lead">${esc(ui.contactHeading)}</p>${formHtml}</div>
      <div class="${rv(1)}"><h2 class="sm">${esc(ui.elsewhere)}</h2>${list(rows.map((r) => entry({ t: r.name, tag: 'h3', b: ext(r.url, r.url.startsWith('mailto:') ? mail : shortUrl(r.url), r.name) })))}</div></div></section>`;
  }
  

  const postTitle = (post) => (lang === 'en' ? (post.titleEn || post.titleTr) : (post.titleTr || post.titleEn)) || (lang === 'en' ? 'Untitled' : 'Başlıksız Yazı');
  const postExcerpt = (post) => (lang === 'en' ? (post.excerptEn || post.excerptTr) : (post.excerptTr || post.excerptEn)) || '';
  const postBodyBlocks = (post) => (lang === 'en' ? (post.bodyEn?.length ? post.bodyEn : post.bodyTr) : (post.bodyTr?.length ? post.bodyTr : post.bodyEn));
  const postUrl = (slug) => `${PAGES.posts.path}${slug}/`;

 const postLinkedIn = (post) => {
    const u = post.linkedinUrl && /^https?:\/\//i.test(post.linkedinUrl.trim()) ? post.linkedinUrl.trim() : '';
    return u;
  };

  function postsListBody() {
    const readLabel = ui.readArticle || (lang === 'en' ? 'Read article' : 'Yazıyı oku');
    const linkedinLabel = lang === 'en' ? 'Read on LinkedIn' : 'LinkedIn’de oku';
    const emptyLabel = ui.noArticles || (lang === 'en' ? 'No published articles yet.' : 'Henüz yayınlanmış bir yazı bulunmuyor.');

    const cards = posts.length
      ? `<ul class="entries">${posts.map((post) => {
          const liUrl = postLinkedIn(post);
          const coverThumb = post.coverUrl
            ? `<figure class="photo post-thumb"><img src="${esc(post.coverUrl)}" alt="${esc(postTitle(post))}" loading="lazy"></figure>`
            : '';
          const actionLink = liUrl
            ? ext(liUrl, linkedinLabel, postTitle(post))
            : textLink(postUrl(post.slug), readLabel);

          return `<li class="entry"><div>${coverThumb}<h3>${esc(postTitle(post))}</h3>${p(postExcerpt(post), 'sub')}${actionLink}</div>${post.publishedAt ? `<span class="meta">${esc(post.publishedAt.slice(0, 10))}</span>` : ''}</li>`;
        }).join('')}</ul>`
      : p(emptyLabel);

    return pageHead(PAGES.posts) + `<section class="sec cream" aria-label="${esc(PAGES.posts.h1)}"><div class="wrap">${cards}</div></section>` + cta();
  }

  function postDetailHtml(post, otherUrl) {
    const title = postTitle(post);
    const bodyHtml = blocksToHtml(postBodyBlocks(post), esc);
    const dateStr = post.publishedAt ? post.publishedAt.slice(0, 10) : '';
    const liUrl = postLinkedIn(post);
    const liLink = liUrl ? ext(liUrl, lang === 'en' ? 'Open on LinkedIn' : 'LinkedIn’de aç', title) : '';
    const backLabel = ui.backToArticles || (lang === 'en' ? '← Back to all articles' : '← Tüm yazılara dön');
    const cover = post.coverUrl ? `<figure class="photo"><img src="${esc(post.coverUrl)}" alt="${esc(title)}" loading="eager"></figure>` : '';

    const body = `<section class="page-head navy"><div class="wrap">
      <nav class="crumbs" aria-label="${esc(ui.breadcrumb)}"><ol>
        <li><a href="${homePath}">${esc(ui.homeLabel)}</a></li>
        <li><a href="${PAGES.posts.path}">${esc(PAGES.posts.nav)}</a></li>
        <li aria-current="page">${esc(title)}</li>
      </ol></nav>
      <h1>${esc(title)}</h1>${dateStr ? p(dateStr, 'page-intro') : ''}</div></section>
      <section class="sec cream"><div class="wrap prose">${cover}${bodyHtml}<p class="prose-links">${textLink(PAGES.posts.path, backLabel)}</p></div></section>
      ${cta()}`;

    return layoutWithMeta(`${title} — ${site.name}`, postExcerpt(post) || PAGES.posts.description, otherUrl, body);
  }

  const headTags = () => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="${esc(site.themeColor)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/cormorant-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/hanken-grotesk-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css">
<script>document.documentElement.className+=' js'</script>`;

  const seoTags = (title, desc, key) => {
    const pg = PAGES[key];
    const url = siteUrl && pg ? abs(pg.path) : null;
    const big = siteUrl && ogOk;
    return `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${url ? `<link rel="canonical" href="${esc(url)}">\n` : ''}<meta property="og:type" content="${key === 'home' || key === 'about' ? 'profile' : 'website'}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:locale" content="${esc(site.locale)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
${url ? `<meta property="og:url" content="${esc(url)}">\n` : ''}${big ? `<meta property="og:image" content="${esc(abs(site.ogImage))}">
<meta property="og:image:width" content="${OG_W}">
<meta property="og:image:height" content="${OG_H}">
<meta property="og:image:alt" content="${esc(site.ogImageAlt)}">\n` : ''}`;
  };

  const header = (key, targetSwitchUrl) => `<header class="site-header navy" id="top">
    <div class="wrap bar">
      <a class="brand" href="${homePath}">${esc(id.name)}</a>
      <nav id="site-nav" class="site-nav" aria-label="${esc(ui.navLabel)}">${NAV_KEYS.map((k) => `<a href="${PAGES[k].path}"${k === key ? ' aria-current="page"' : ''}>${esc(PAGES[k].nav)}</a>`).join('')}</nav>
      <div class="bar-actions">
        <a class="lang-link" href="${esc(targetSwitchUrl)}">${esc(d.switchLabel)}</a>
        ${li ? `<a class="icon-link" href="${esc(li)}" target="_blank" rel="noopener" aria-label="${esc(ui.linkedinAria)}">${ICONS.linkedin}</a>` : ''}
        <button class="menu-btn" id="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav" data-open="${esc(ui.menu)}" data-close="${esc(ui.menuClose)}"><span class="menu-icon" aria-hidden="true"></span><span class="menu-label">${esc(ui.menu)}</span></button>
      </div>
    </div>
  </header>`;

  const footer = (targetSwitchUrl) => `<footer class="foot navy"><div class="wrap foot-grid">
    <div><p class="foot-brand">${esc(id.name)}</p><p class="foot-role">${esc(id.title)}${id.org ? `, ${esc(id.org)}` : ''}</p></div>
    <nav aria-label="${esc(ui.exploreTitle)}"><h2 class="foot-h">${esc(ui.exploreTitle)}</h2><ul>${NAV_KEYS.map((k) => `<li><a href="${PAGES[k].path}">${esc(PAGES[k].nav)}</a></li>`).join('')}</ul></nav>
    <div><h2 class="foot-h">${esc(ui.elsewhere)}</h2><ul>
      ${li ? `<li><a href="${esc(li)}" target="_blank" rel="noopener">${esc(ui.linkedinLabel)}</a></li>` : ''}${sub ? `<li><a href="${esc(sub)}" target="_blank" rel="noopener">${esc(ui.substackLabel)}</a></li>` : ''}${yt ? `<li><a href="${esc(yt)}" target="_blank" rel="noopener">${esc(ui.youtubeLabel)}</a></li>` : ''}${mail ? `<li><a href="mailto:${esc(mail)}">${esc(mail)}</a></li>` : ''}<li><a href="${esc(targetSwitchUrl)}">${esc(d.switchLabel)}</a></li></ul></div>
    <p class="foot-copy">${esc(site.footer)}</p></div></footer>`;

  const layoutWithMeta = (title, desc, targetSwitchUrl, body, key = 'posts') => `<!doctype html>
<html lang="${esc(site.lang)}">
<head>
${headTags()}
${seoTags(title, desc, key)}
</head>
<body>
<a class="skip" href="#main">${esc(ui.skip)}</a>
${header(key, targetSwitchUrl)}
<main id="main" tabindex="-1">
${body}
</main>
${footer(targetSwitchUrl)}
<script src="/site.js" defer></script>
</body>
</html>`;

  const layout = (key, body) => layoutWithMeta(PAGES[key].title, PAGES[key].description, switchUrl(key), body, key);

  const bodies = {
    home: homeBody(),
    about: aboutBody(),
    experience: experienceBody(),
    talks: talksBody(),
    media: mediaBody(),
    posts: postsListBody(),
    contact: contactBody(),
  };

  for (const [k, b] of Object.entries(bodies)) {
    const outPath = PAGES[k].path;
    const html = layout(k, b);
    if (outPath === '/') writeFileSync('dist/index.html', html);
    else {
      mkdirSync(`dist${outPath}`, { recursive: true });
      writeFileSync(`dist${outPath}index.html`, html);
    }
  }

  const otherPostsBase = getLangData(d.otherLang).site.pages.posts.path;
  for (const post of posts) {
    if (!post.slug) continue;
    const dir = `dist${PAGES.posts.path}${post.slug}`;
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/index.html`, postDetailHtml(post, `${otherPostsBase}${post.slug}/`));
  }
}

// ---------- Çıktıyı üret ----------
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
if (existsSync('public')) cpSync('public', 'dist', { recursive: true });
cpSync('styles.css', 'dist/styles.css');
writeFileSync('dist/site.js', `var renderTalks = ${renderTalks.toString()};\n${readFileSync('client.js', 'utf8')}`);
writeFileSync('dist/404.html', `<!doctype html><html lang="tr"><head>${head404()}</head><body><header class="site-header navy"><div class="wrap bar"><a class="brand" href="/">Ceren Eryılmaz</a></div></header><main id="main" class="notfound"><div class="wrap"><p class="nf-code">404</p><h1>Sayfa bulunamadı</h1><p><a class="btn" href="/">Ana sayfaya dön</a></p></div></main></body></html>`);
writeFileSync('dist/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#102A43"/><text x="32" y="43" font-family="Georgia,serif" font-size="30" text-anchor="middle" fill="#C5A46D">CE</text></svg>`);

function head404() {
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>404 — Ceren Eryılmaz</title><link rel="stylesheet" href="/styles.css">`;
}

buildLang('tr');
buildLang('en');

console.log(`Yazılar: ${posts.length} adet çekildi (TR + EN üretildi).`);
console.log('Build tamam: dist/ (TR ve /en/ hazır)');