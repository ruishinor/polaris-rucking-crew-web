import { eventLists, findArticles, splitNode } from './content.mjs';

export const policy = "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'";
export const securityHeaders = {
  'Content-Security-Policy': policy + "; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

export function esc(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function link(label, href, className = '') {
  return `<a href="${esc(href)}"${className ? ` class="${className}"` : ''}>${esc(label)}</a>`;
}

function navigation(items, path, label) {
  return `<nav aria-label="${esc(label)}">${items.map(([text, href]) =>
    `<a href="${esc(href)}"${path === href ? ' aria-current="page"' : ''}>${esc(text)}</a>`).join('')}</nav>`;
}

function image(key, context, { alt = '', eager = false, sizes = '(max-width: 760px) 92vw, 760px' } = {}) {
  const { variants } = context.media[key];
  const primary = variants.find(item => item.width >= 900) ?? variants.at(-1);
  const srcset = variants.map(item => `/media/${item.file} ${item.width}w`).join(', ');
  return `<img src="/media/${primary.file}" srcset="${srcset}" sizes="${esc(sizes)}" width="${primary.width}" height="${primary.height}" alt="${esc(alt)}" decoding="async"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
}

function imageUrl(key, context) {
  const { variants } = context.media[key];
  return '/media/' + (variants.find(item => item.width >= 900) ?? variants.at(-1)).file;
}

function rich(node, context, founderTitle) {
  if (typeof node === 'string') return esc(node);
  const { tag, attrs, children } = splitNode(node);
  if (tag === 'img') return image(attrs.src, context, { alt: attrs.alt });
  const attributes = Object.entries(attrs).map(([name, value]) =>
    ` ${name === 'layout' ? 'class' : name}="${esc(value)}"`).join('');
  if (tag === 'br' || tag === 'hr') return `<${tag}${attributes}>`;
  const title = attrs.layout === 'founder-copy' && founderTitle ? `<h1>${esc(founderTitle)}</h1>` : '';
  const contents = children.map(child => rich(child, context, founderTitle)).join('');
  const markup = `<${tag}${attributes}>${title}${contents}</${tag}>`;
  // Tables may scroll inside the reading column at large text sizes.
  if (tag === 'table') return `<div class="table-scroll" role="region" aria-label="Table" tabindex="0">${markup}</div>`;
  return markup;
}

const prettyDate = date => new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(new Date(date));

function dated(date) {
  return `<time datetime="${date}">${prettyDate(date)}</time>`;
}

function eventDate(page) {
  if (page.endDate && page.endDate !== page.startDate) {
    return `${dated(page.startDate)} to ${dated(page.endDate)}`;
  }
  return dated(page.startDate);
}

function byline(page) {
  const author = link(page.author, '/author/' + page.author.toLowerCase() + '/');
  return `<p class="byline">By ${author} · ${dated(page.published)}</p>`;
}

function header(context, path) {
  const { site } = context;
  const mainLinks = navigation(site.nav, path, 'Main navigation');
  const eventLinks = navigation(site.eventNav, path, 'Event pages');
  return `<header class="site-header"><div class="wrap header-layout">
    <a class="brand" href="/">${esc(site.name)}</a>
    <div class="desktop-nav">${mainLinks}
      <details class="event-menu"><summary aria-label="More event pages"><span class="chevron" aria-hidden="true"></span></summary>
      ${eventLinks}</details>
    </div>
    <details class="mobile-nav">
      <summary aria-label="Main menu"><span class="menu-lines" aria-hidden="true"></span></summary>
      <div class="mobile-menu-items">${mainLinks}${eventLinks}</div>
    </details>
  </div></header>`;
}

function icon(name) {
  return `<span class="icon icon-${name}" aria-hidden="true"></span>`;
}

function socialLink(name, label, href) {
  return `<a href="${esc(href)}" aria-label="${esc(label)}">${icon(name)}</a>`;
}

function footer(context, path) {
  const { site } = context;
  const email = 'mailto:' + site.email;
  return `<footer class="site-footer"><div class="wrap footer-layout">
    <section><h2>About</h2><p>${esc(site.identity.about)}</p><p>${link('Read more about Polaris', '/about/')}</p></section>
    <section><h2>Navigation</h2>${navigation(site.footer, path, 'More from Polaris')}</section>
    <section><h2>Contact Info</h2>
      <p>Operations: ${esc(site.weekly.city)}<br>HQ/Post: ${esc(site.identity.post)}</p>
      <p>E-mail: ${link(site.email, email)}</p><p>Org.nr: ${esc(site.identity.registration)}</p>
    </section>
    <nav class="footer-social" aria-label="Email and social media">
      ${socialLink('email', 'Email Polaris', email)}
      ${socialLink('facebook', 'Polaris on Facebook', site.facebook)}
      ${socialLink('instagram', 'Polaris on Instagram', site.instagram)}
    </nav>
  </div>
  <div class="footer-credit"><div class="wrap">
    <p>© ${esc(context.today.slice(0, 4))} ${esc(site.name)}. All rights reserved.<br>Developed by ${esc(site.identity.credit)}.</p>
    <a class="back-to-top" href="#top" aria-label="Back to top"><span class="chevron" aria-hidden="true"></span></a>
  </div></div></footer>`;
}

function layout(page, body, context) {
  const { site, indexable } = context;
  const title = page.path === '/' ? site.name + ' – The Saturday Ruck. Just Show Up.' : (page.path === '/about/' ? 'About' : page.title) + ' | ' + site.name;
  const canonical = site.canonical + page.path;
  const featured = site.canonical + imageUrl(page.image ?? site.logo, context);
  const noindex = !indexable || page.path === '/404/';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${esc(policy)}">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="${noindex ? 'noindex,nofollow' : 'index,follow'}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(page.description)}">
${page.path === '/404/' ? '' : `<link rel="canonical" href="${esc(canonical)}">`}
<meta property="og:type" content="${page.kind === 'article' ? 'article' : 'website'}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(featured)}">
${page.kind === 'article' ? `<meta property="article:published_time" content="${page.published}">` : ''}
<link rel="alternate" type="application/rss+xml" title="Polaris articles" href="/feed.xml">
<link rel="icon" type="image/webp" href="${imageUrl(site.logo, context)}">
<link rel="stylesheet" href="/assets/site.css">
${page.path === '/' ? '<script src="/assets/testimonials.js" defer></script>' : ''}
</head>
<body id="top" class="${page.path === '/' ? 'homepage' : page.path === '/about/' ? 'interior about-page' : 'interior'}">
<a class="skip" href="#main">Skip to content</a>
${header(context, page.path)}
<main id="main" tabindex="-1">${body}</main>
${footer(context, page.path)}
</body>
</html>
`;
}

function weekly(context) {
  const { site } = context;
  const info = site.weekly;
  const notice = info.notice ? `<p class="callout activity-notice">${esc(info.notice)}</p>` : '';
  return `${notice}<section id="meeting" class="weekly" aria-label="Saturday Ruck details">
    <div class="weekly-cell"><h2>When and where</h2><p><strong>${esc(info.frequency)} · ${esc(info.city)}</strong></p>
    <p>${esc(info.meeting)}</p><p>${esc(info.confirm)}</p></div>
    <div class="weekly-cell"><h2>What to bring</h2><p>${esc(info.gear)}</p></div>
    <div class="weekly-cell"><h2>Who can join</h2><p>${esc(info.cost)}</p>
    <p>${link('Ask the crew', '/contact/')}</p></div>
  </section>`;
}

function cards(pages, context) {
  return `<ul class="cards" role="list">${pages.map(page => `<li class="card">
  ${page.image ? `<div class="card-photo">${image(page.image, context, { sizes: '(max-width: 560px) 92vw, (max-width: 890px) 45vw, 380px' })}</div>` : ''}
  <div class="card-copy">
  ${page.kind === 'article' ? `<p class="card-date">${dated(page.published)}</p>` : ''}
  ${page.kind === 'event' ? `<p class="card-date">${eventDate(page)} · ${esc(page.venue)}</p>` : ''}
  <h3>${link(page.title, page.path)}</h3><p>${esc(page.description)}</p>
  </div></li>`).join('')}</ul>`;
}

function testimonials(site) {
  const count = site.homeTestimonials.length;
  return `<section class="home-testimonial wrap" aria-labelledby="home-quote" data-carousel>
  <h2 id="home-quote">Testimonials</h2>
  <div class="testimonial-stage">
    <button type="button" class="testimonial-arrow previous" data-step="-1" aria-label="Previous testimonial" hidden><span class="chevron" aria-hidden="true"></span></button>
    <div class="testimonial-slides">
    ${site.homeTestimonials.map(({ title, quote, language, author, id }, index) => `<div class="testimonial" data-slide
      role="group" aria-label="Testimonial ${index + 1} of ${count}">
      <h3 lang="${esc(language)}">${esc(title)}</h3>
      <blockquote lang="${esc(language)}">${esc(quote)}</blockquote>
      <p>${link('Read the full testimonial', '/testimonials/#' + id)}</p>
      <p class="testimonial-author">– ${esc(author)}</p>
    </div>`).join('')}
    </div>
    <button type="button" class="testimonial-arrow next" data-step="1" aria-label="Next testimonial" hidden><span class="chevron" aria-hidden="true"></span></button>
  </div>
  <div class="testimonial-positions" role="group" aria-label="Choose a testimonial" hidden>
    ${site.homeTestimonials.map(({ author }, index) => `<button type="button" data-position="${index}" aria-label="Testimonial by ${esc(author)}"></button>`).join('')}
  </div>
  <p class="sr-only" aria-live="polite" data-status></p>
  </section>`;
}

function joinSteps(site) {
  const info = site.weekly;
  return `<section class="wrap home-join" aria-labelledby="home-join-title">
    <h2 id="home-join-title" class="sr-only">How to join the Saturday Ruck</h2>
    ${info.notice ? `<p class="callout activity-notice">${esc(info.notice)}</p>` : ''}
    <ol class="join-steps" role="list">
      <li>${icon('gear')}<h3>Step 1:<br>Bring the Basics</h3><p>${esc(info.gear)}</p></li>
      <li>${icon('social-facebook')}<h3>Step 2:<br>Follow on Social Media</h3>
        <p>Check Facebook for event changes or ${link('ask the crew', '/contact/')}.</p>
        ${link('Polaris on Facebook', info.updates, 'button')}
      </li>
      <li>${icon('calendar')}<h3>Step 3:<br>Show Up Saturday</h3>
        <p>Sign-up is optional. Just show up.</p>
        <p>${esc(info.meeting)} ${esc(info.cost)}</p>
        ${link('Saturday meeting details', '/saturday-ruck/#meeting', 'button')}
      </li>
    </ol>
  </section>`;
}

function home(page, context) {
  const { site } = context;
  return `<section class="home-hero">
    <div class="hero-photo">${image(page.image, context, { alt: page.imageAlt, eager: true,
      sizes: '(max-width: 767px) 820px, 1792px' })}</div>
    <div class="hero-copy">
      <h1>${esc(page.title)}</h1>
      <div class="hero-message"><p><strong>${esc(page.heroSubtitle)}</strong></p><p>${esc(page.description)}<br>${esc(page.heroClosing)}</p></div>
      <div class="actions"><a class="button" href="/saturday-ruck/">Join the Saturday Ruck<span aria-hidden="true">&nbsp; →</span></a></div>
    </div>
  </section>
  ${testimonials(site)}
  ${joinSteps(site)}
  <div class="home-history">${page.blocks.map(block => rich(block, context)).join('\n')}</div>
  <section id="newsletter" class="home-updates">
    <div class="wrap"><h2>Updates &amp; Event Notices</h2>
    <p>Check the latest notices for changes to Saturday rucks and news about special events.</p>
    <div class="actions">${link('See event notices', '/events/', 'button')}${link('Contact the crew', '/contact/')}</div></div>
  </section>`;
}

function events(context) {
  const { upcoming, past } = eventLists(context.pages, context.today);
  return `<div class="wrap listing event-listing">
    <section id="upcoming"><h2>Upcoming special events</h2>${upcoming.length
      ? cards(upcoming, context) : '<p class="event-status">There are no upcoming special events on the calendar.</p>'}</section>
    <section id="past"><h2>Latest past events</h2>${past.length ? cards(past, context) : '<p>There are no past events on the calendar yet.</p>'}
    <p>The <a href="/cact/">Community Asset Capability Test</a> page preserves the published programme for May 2026.</p></section>
    <section class="callout"><h2>The Saturday Ruck</h2><p>${esc(context.site.weekly.frequency)} in Oslo. ${esc(context.site.weekly.cost)}</p>
    ${link('Saturday meeting details', '/saturday-ruck/', 'button')}</section>
    <section><h2>About the special events</h2><p><a href="/polaris-way/">The Polaris Way</a> is the crew’s annual team ruck.</p></section>
  </div>`;
}

function archive(page, context) {
  const articles = findArticles(context.articles, page);
  return `<div class="wrap listing"><section><h2>Articles</h2>${articles.length ? cards(articles, context)
    : '<p>There are no published articles here.</p>'}
  <p><a href="/topics/">Browse article topics</a> · <a href="/blog/">All articles</a></p></section></div>`;
}

function topics(context) {
  return `<div class="wrap listing">${[['category', 'Categories'], ['tag', 'Tags']].map(([taxonomy, label]) =>
    `<section><h2>${label}</h2><ul class="chips" role="list">${context.archives
      .filter(page => page.taxonomy === taxonomy && findArticles(context.articles, page).length)
      .map(page => `<li>${link(page.title, page.path)}</li>`).join('')}</ul></section>`).join('')}</div>`;
}

function articleLinks(page, context) {
  const topicLinks = (type, terms) => terms.map(term => {
    const target = context.routes.get(`/${type}/${term}/`);
    return `<li>${link(target.title, target.path)}</li>`;
  }).join('');
  return `<section class="article-topics"><h2>Article topics</h2>
  <ul class="chips" role="list">${topicLinks('category', page.categories)}${topicLinks('tag', page.tags)}</ul>
  <p><a href="/blog/">All articles</a></p></section>`;
}

function intro(page) {
  return `<div class="wrap page-intro"><div class="reading-width">
    ${page.kind === 'article' ? '<p class="eyebrow"><a href="/blog/">Articles</a></p>' : ''}
    ${page.kind === 'event' ? '<p class="eyebrow"><a href="/events/">Events</a></p>' : ''}
    <h1>${esc(page.title)}</h1>
    ${page.path === '/about/' ? '' : `<p class="lede">${esc(page.description)}</p>`}
    ${page.kind === 'article' ? byline(page) : ''}
  </div></div>`;
}

function prose(page, context) {
  const body = page.blocks.map(block => rich(block, context)).join('\n');
  const { site, today } = context;
  const isPast = page.kind === 'event' && (page.endDate ?? page.startDate) < today;
  const eventInfo = page.kind === 'event'
    ? `<p class="callout"><strong>${isPast ? 'Past event' : 'Event date'}</strong> · ${eventDate(page)} · ${esc(page.venue)}</p>` : '';
  const isHistoricProgramme = page.path === '/polaris-way/' || page.path === '/cact/';
  const archiveNote = isHistoricProgramme ? `<p class="callout">This is the 2026 programme. ${link('See current activities', '/events/')}.</p>` : '';
  const contact = page.path === '/contact/' ? `<p>${link(site.email, 'mailto:' + site.email, 'button')}</p><p>You can also reach us on ${link('Instagram', site.instagram)} or ${link('Facebook', site.facebook)}.</p>` : '';
  const support = page.path === '/funding-and-support/' ? `<p class="callout">${link('Contact Polaris', '/contact/')} for current ways to contribute equipment, storage space or financial support.</p>` : '';
  const weekInfo = page.path === '/saturday-ruck/' ? `${weekly(context)}<p>For activity changes, ${link('ask the crew', '/contact/')} or check ${link('Polaris on Facebook', site.weekly.updates)}.</p>` : '';
  const leadPhoto = page.image && !JSON.stringify(page.blocks).includes(JSON.stringify(page.image))
    ? `<figure class="feature-photo">${image(page.image, context, { alt: page.imageAlt ?? '' })}</figure>` : '';
  const photos = page.path === '/video-gallery/' ? ' video-gallery' : '';
  return `<div class="wrap"><div class="prose${photos}">${eventInfo}${archiveNote}${contact}${support}${weekInfo}${leadPhoto}${body}
  ${page.kind === 'article' ? articleLinks(page, context) : ''}</div></div>`;
}

export function render(page, context) {
  if (page.path === '/') return layout(page, home(page, context), context);
  if (page.path === '/about/' && page.blocks.some(block => splitNode(block).attrs.layout === 'founder-columns')) {
    const content = page.blocks.map(block => rich(block, context, page.title)).join('\n');
    return layout(page, `<div class="wrap about-body">${content}</div>`, context);
  }
  const sections = {
    '/events/': () => events(context),
    '/blog/': () => `<div class="wrap listing"><section><div class="section-heading"><h2>All articles</h2><a href="/topics/">Browse topics</a></div>
      ${cards(context.articles, context)}<p><a href="/feed.xml">Article RSS feed</a></p></section></div>`,
    '/topics/': () => topics(context),
  };
  const content = sections[page.path]?.() ?? (page.kind === 'archive' ? archive(page, context) : prose(page, context));
  return layout(page, intro(page) + content, context);
}

export function redirect(target, canonical) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><link rel="canonical" href="${esc(canonical + target)}">
<meta http-equiv="refresh" content="0;url=${esc(target)}"><title>Page moved | Polaris Rucking Crew</title>
</head><body><main><h1>Page moved</h1><p>${link('Continue to the page', target)}</p></main></body></html>\n`;
}
