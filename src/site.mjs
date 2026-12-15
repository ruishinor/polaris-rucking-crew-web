import { eventLists, findArticles, isPastEvent, splitNode } from './content.mjs';

export const policy = "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'";
const clubMapOrigin = 'https://www.myruck.club';

export function pagePolicy(path) {
  return path === '/ruck-clubs/' ? policy + '; frame-src ' + clubMapOrigin : policy;
}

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

function navigation(items, path, label, eventMenu = '') {
  return `<nav aria-label="${esc(label)}">${items.map(([text, href]) => {
    const anchor = `<a href="${esc(href)}"${path === href ? ' aria-current="page"' : ''}>${esc(text)}</a>`;
    return href === '/events/' && eventMenu ? `<div class="event-nav-item">${anchor}${eventMenu}</div>` : anchor;
  }).join('')}</nav>`;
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

const layoutImageSizes = {
  'founder-photos': '(max-width: 767px) 45vw, (max-width: 1290px) 24vw, 300px',
  'programme-photos': '(max-width: 1290px) 46vw, 585px',
  'programme-illustration': '(max-width: 520px) 90vw, 448px',
  'donation-providers': '(max-width: 570px) 42vw, 250px',
};

function rich(node, context, founderTitle, imageOptions) {
  if (typeof node === 'string') return esc(node);
  const { tag, attrs, children } = splitNode(node);
  if (tag === 'img') return image(attrs.src, context, { ...imageOptions, alt: attrs.alt });
  const listRole = tag === 'ul' && ['founder-photos', 'programme-photos', 'support-checklist', 'testimonial-collection'].includes(attrs.layout)
    ? ' role="list"' : '';
  const attributes = Object.entries(attrs).map(([name, value]) =>
    ` ${name === 'layout' ? 'class' : name}="${esc(value)}"`).join('')
    + (attrs.target === '_blank' ? ' rel="noopener noreferrer"' : '');
  if (tag === 'br' || tag === 'hr') return `<${tag}${attributes}>`;
  const title = attrs.layout === 'founder-copy' && founderTitle ? `<h1>${esc(founderTitle)}</h1>` : '';
  if (attrs.layout === 'testimonial-collection') {
    return `<ul${attributes}${listRole}>${children.filter(Array.isArray).map(item => quoteCard(item, context)).join('')}</ul>`;
  }
  const startsWithFounderPhotos = attrs.layout === 'founder-columns'
    && Array.isArray(children[0]) && splitNode(children[0]).attrs.layout === 'founder-photos';
  const photoSizes = layoutImageSizes[attrs.layout];
  const photoOptions = photoSizes ? { ...imageOptions, sizes: photoSizes } : imageOptions;
  const contents = children.map((child, index) => startsWithFounderPhotos && index === 0
    ? rich(child, context, founderTitle, { eager: true })
    : rich(child, context, founderTitle, photoOptions)).join('');
  const markup = `<${tag}${attributes}${listRole}>${title}${contents}</${tag}>`;
  // Tables may scroll inside the reading column at large text sizes.
  if (tag === 'table') return `<div class="table-scroll" role="region" aria-label="Table" tabindex="0">${markup}</div>`;
  if (attrs.layout === 'club-map-preview') return `<div class="club-map-control">${markup}
    <button type="button" class="button" data-club-map="${clubMapOrigin}/#/" aria-expanded="false" aria-controls="club-map-panel" hidden>Load the map</button>
  </div>`;
  return markup;
}

function standardPage(page, context, body, { className = '', deck = page.description, cover = page.image } = {}) {
  const photo = cover ? image(cover, context, {
    alt: page.imageAlt, eager: true, sizes: '(max-width: 640px) calc(100vw - 3.5rem), (max-width: 1290px) 90vw, 1180px',
  }) : '';
  return `<article class="wrap boxed prose standard-page${className ? ` ${className}` : ''}">
    <header class="page-hero${photo ? ' page-photo-hero' : ''}">${photo}<div class="page-hero-copy">
      <h1>${esc(page.title)}</h1>${deck ? `<p>${esc(deck)}</p>` : ''}</div></header>
    <div class="page-body">${body}</div>
  </article>`;
}

const prettyDate = date => new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(new Date(date));

function dated(date) {
  return `<time datetime="${date}">${prettyDate(date)}</time>`;
}

function eventDate(page) {
  if (page.archiveYear) return esc(page.archiveYear);
  if (page.endDate && page.endDate !== page.startDate) {
    return `${dated(page.startDate)} to ${dated(page.endDate)}`;
  }
  return dated(page.startDate);
}

const articleDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});
const wordsPerMinute = 225;
const wordSegmenter = new Intl.Segmenter('en', { granularity: 'word' });

function readingText(node) {
  if (typeof node === 'string') return node;
  return splitNode(node).children.map(readingText).join(' ');
}

function articleReadingMinutes(blocks) {
  let count = 0;
  for (const segment of wordSegmenter.segment(blocks.map(readingText).join(' '))) {
    if (segment.isWordLike) count += 1;
  }
  return Math.max(1, Math.ceil(count / wordsPerMinute));
}

function byline(page, context) {
  const author = page.displayAuthor ?? page.author;
  const portraits = context.site.authorPortraits ?? {};
  const portrait = Object.hasOwn(portraits, author) ? image(portraits[author], context, { sizes: '42px' }) : '';
  return `<p class="byline">${portrait}<span class="byline-copy">
    <span class="byline-name">${esc(author)}</span>
    <span class="byline-details"><span>${articleReadingMinutes(page.blocks)} min read</span>
      <span aria-hidden="true">·</span> <time datetime="${page.published}">${articleDate.format(new Date(page.published))}</time></span>
  </span></p>`;
}

function displayTitle(page) {
  return page.titleLines ? page.titleLines.map(esc).join(' <br>') : esc(page.title);
}

function header(context, path) {
  const { site } = context;
  const logo = image(site.headerLogo ?? site.logo, context, {
    eager: true, sizes: '(width < 72em) 40px, 58px',
  });
  const eventLinks = navigation(site.eventNav, path, 'Event pages');
  const eventMenu = `<details class="event-menu"><summary aria-label="More event pages"><span class="chevron" aria-hidden="true"></span></summary>
      <div class="event-menu-links">${eventLinks}</div></details>`;
  return `<header class="site-header"><div class="header-layout">
    <a class="brand" href="/" aria-label="${esc(site.name)} home">${logo}
      <span class="brand-copy"><span class="brand-name">${esc(site.name)}</span>
        <span class="brand-tagline">ADVERSITY | TEAMWORK | BELONGING</span></span></a>
    <div class="desktop-nav">${navigation(site.nav, path, 'Main navigation', eventMenu)}</div>
    <details class="mobile-nav">
      <summary aria-label="Main menu"><span class="menu-lines" aria-hidden="true"></span></summary>
      <div class="mobile-menu-items">${navigation(site.nav, path, 'Main navigation')}${eventLinks}</div>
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
    <section><h2>About</h2><p>${esc(site.identity.about)} ${link('Read more about Polaris', '/about/')}.</p></section>
    <section><h2>Navigation</h2>${navigation(site.footer, path, 'More from Polaris')}</section>
    <section><h2>Contact Info</h2>
      <p>Operations: ${esc(site.weekly.city)}<br>HQ/Post: ${esc(site.identity.post)}</p>
      <p>E-mail:<br>${link(site.email, email)}</p><p>Org.nr: ${esc(site.identity.registration)}</p>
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

function searchMetadata(page, context) {
  const { site } = context;
  const label = page.searchTitle ?? (page.path === '/about/' ? 'About' : page.title);
  const archiveLabels = { author: 'Author', category: 'Category', tag: 'Topic tag' };
  const archiveLabel = archiveLabels[page.taxonomy];
  const title = page.path === '/' ? site.name + ' | ' + label
    : (archiveLabel ? archiveLabel + ': ' : '') + label + ' | ' + site.name;
  const description = page.searchDescription ?? page.description;
  const url = site.canonical + page.path;
  const image = site.canonical + imageUrl(page.image ?? site.logo, context);
  return { title, description, url, image };
}

function linkedData(page, context, search) {
  const { site } = context;
  const publisher = site.canonical + '/#organization';
  const organization = { '@type': 'Organization', '@id': publisher, name: site.name,
    url: site.canonical + '/', logo: site.canonical + imageUrl(site.logo, context),
    sameAs: [site.facebook, site.instagram] };
  const graph = page.path === '/' ? [organization]
    : page.kind === 'article' ? [organization, { '@type': 'BlogPosting',
      '@id': search.url + '#article', mainEntityOfPage: search.url, url: search.url,
      headline: page.title, description: search.description, image: [search.image],
      datePublished: page.published, inLanguage: 'en',
      author: { '@type': 'Person', name: page.displayAuthor ?? page.author },
      publisher: { '@id': publisher } }] : [];
  if (!graph.length) return '';
  const data = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
    .replaceAll('<', '\\u003c');
  return `<script type="application/ld+json">${data}</script>`;
}

function layout(page, body, context) {
  const { site, indexable } = context;
  const search = searchMetadata(page, context);
  const { title, description, url: canonical, image: featured } = search;
  const noindex = !indexable || page.path === '/404/';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${esc(pagePolicy(page.path))}">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="${noindex ? 'noindex,nofollow' : 'index,follow'}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${page.path === '/404/' ? '' : `<link rel="canonical" href="${esc(canonical)}">`}
<meta property="og:type" content="${page.kind === 'article' ? 'article' : 'website'}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(featured)}">
<meta name="twitter:card" content="summary_large_image">
${linkedData(page, context, search)}
${page.kind === 'article' ? `<meta property="article:published_time" content="${page.published}">` : ''}
<link rel="alternate" type="application/rss+xml" title="Polaris articles" href="/feed.xml">
<link rel="icon" type="image/webp" href="${imageUrl(site.logo, context)}">
<link rel="preload" href="/assets/fonts/oswald.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/open-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<script src="/assets/site.js" defer></script>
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

function cards(pages, context, heading = 'h3', afterPreview = () => '') {
  return `<ul class="cards" role="list">${pages.map(page => `<li class="card">
  ${page.image ? `<div class="card-photo">${image(page.image, context, { alt: page.kind === 'article' ? '' : page.imageAlt ?? '', sizes: '(max-width: 560px) 92vw, (max-width: 890px) 45vw, 380px' })}</div>` : ''}
  <div class="card-copy">
  ${page.kind === 'event' ? `<p class="card-date">${eventDate(page)} · ${esc(page.venue)}</p>` : ''}
  <${heading}><a href="${esc(page.path)}">${displayTitle(page)}</a></${heading}>
  ${page.kind === 'article' ? byline(page, context) : ''}
  <p>${esc(page.summary ?? page.description)}</p>
  ${page.kind === 'article' ? categoryLinks(page, context) : ''}
  ${afterPreview(page)}
  </div></li>`).join('')}</ul>`;
}

function categoryLinks(page, context) {
  const categories = page.categories.map(term => context.routes.get(`/category/${term}/`))
    .sort((a, b) => a.title.localeCompare(b.title, 'en'));
  return `<p class="category-links">${categories.map(category => link(category.title, category.path)).join(' <span aria-hidden="true">|</span> ')}</p>`;
}

function quoteCard(item, context) {
  const { attrs, children } = splitNode(item);
  const excerpt = context.site.homeTestimonials.find(quote => quote.id === attrs.id);
  if (!excerpt) return rich(item, context);
  const heading = children.find(part => Array.isArray(part) && part[0] === 'h2');
  const quote = children.find(part => Array.isArray(part) && part[0] === 'blockquote');
  const quoteText = splitNode(quote).children.filter(part => typeof part === 'string').join('');
  const longQuote = quoteText.length > 340;
  const id = esc(attrs.id);
  const text = longQuote
    ? `<blockquote class="quote-excerpt" lang="${esc(excerpt.language)}">${esc(excerpt.quote)}</blockquote>
      <details class="quote-detail"><summary>${esc(`Read ${excerpt.author}’s full testimonial`)}</summary>
      <div id="${id}" tabindex="-1">${rich(quote, context)}</div></details>`
    : rich(quote, context);
  return `<li${longQuote ? '' : ` id="${id}"`} class="quote-card${longQuote ? '' : ' quote-card-short'}${attrs.id === 'testimonial-dag' ? ' quote-card-dag' : ''}">
    <p class="quote-author">${esc(excerpt.author)}</p>${rich(heading, context)}${text}</li>`;
}

function videoGallery(page, context) {
  const videos = page.blocks.map(block => rich(block, context, undefined, {
    sizes: '(max-width: 520px) 42vw, 213px',
  })).join('');
  return `<div class="video-gallery">${videos}</div>`;
}

function testimonialPage(page, context) {
  const intro = splitNode(page.blocks.find(block => splitNode(block).attrs.layout === 'testimonial-intro')).children;
  const invitation = splitNode(page.blocks.find(block => splitNode(block).attrs.layout === 'testimonial-invitation')).children;
  const quotes = page.blocks.find(block => splitNode(block).attrs.layout === 'testimonial-collection');
  const [title, tagline, purpose, ...background] = intro;
  const transition = background.pop();
  const [invitationTitle, invitationCopy] = invitation;
  const subtitle = splitNode(title).children.map(part => rich(part, context)).join('');
  const inviteHeading = splitNode(invitationTitle).children.filter(part => part[0] !== 'br')
    .map(part => rich(part, context)).join('');
  return standardPage(page, context, `<section class="testimonial-intro">
      <h2>${subtitle}</h2>
      ${rich(tagline, context)}${rich(purpose, context)}
      <details class="testimonial-context"><summary>Why we ruck together</summary>
        ${background.map(block => rich(block, context)).join('')}
      </details>
    </section>
    ${transition ? `<div class="testimonial-transition">${rich(transition, context)}</div>` : ''}
    ${rich(quotes, context)}
    <section class="testimonial-invitation"><h2>${inviteHeading}</h2>
      ${rich(invitationCopy, context)}
      ${link('Join the Saturday Ruck →', '/saturday-ruck/', 'button')}</section>
    <section class="testimonial-videos" id="video-gallery">
      <h2>Video Gallery</h2>${videoGallery(context.routes.get('/video-gallery/'), context)}
    </section>`, { className: 'testimonial-page' });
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
      sizes: '(max-width: 767px) max(100vw, 42rem), 100vw' })}</div>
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

function eventInterest(page, context) {
  const pastEvent = page.kind === 'event' && isPastEvent(page, context.today);
  const archivedProgramme = page.path === '/cact/' || page.path === '/polaris-way/';
  const subject = pastEvent || archivedProgramme ? 'Interest in a future edition of ' : 'Interest in ';
  const label = pastEvent || archivedProgramme ? 'Email about a future edition' : 'Email your interest';
  const href = 'mailto:' + context.site.email + '?subject=' + encodeURIComponent(subject + page.title);
  return `<a class="button" href="${esc(href)}">${label}<span class="sr-only"> · ${esc(page.title)}</span></a>`;
}

function events(page, context) {
  const { upcoming, past } = eventLists(context.pages, context.today);
  const activities = context.site.eventNav.map(([, path]) => context.routes.get(path));
  const eventCards = entries => cards(entries, context, 'h3', entry => eventInterest(entry, context));
  return standardPage(page, context, `<section class="event-overview"><h2 class="sr-only">Weekly ruck and special programmes</h2>${eventCards(activities)}</section>
    <section id="upcoming"><h2>Upcoming special events</h2>${upcoming.length
      ? eventCards(upcoming) : '<p class="event-status">There are no upcoming special events on the calendar.</p>'}
    <p>${link('Check Polaris event notices on Facebook', context.site.weekly.updates)}</p></section>
    <section id="past"><h2>Past events</h2>${past.length ? eventCards(past) : '<p>There are no past events on the calendar yet.</p>'}</section>`,
    { className: 'listing event-listing' });
}

function archive(page, context) {
  const articles = findArticles(context.articles, page);
  return archiveListing(page, articles, context);
}

function archiveListing(page, articles, context) {
  const isBlog = page.path === '/blog/';
  const directoryLink = isBlog ? link('Article RSS feed', '/feed.xml', 'archive-action') : link('All articles', '/blog/', 'archive-action');
  return standardPage(page, context, `${isBlog ? '<aside class="guest-author"><p><strong>Want to write for the Polaris Rucking Crew as a guest author?</strong> Get in touch at <a href="mailto:info@polarisruckingcrew.com">info@polarisruckingcrew.com</a>.</p></aside>' : ''}
    ${articles.length ? cards(articles, context, 'h2') : '<p>There are no published articles here.</p>'}
    <nav class="archive-tools" aria-label="Blog resources">${link('Browse topics', '/topics/', 'button')} ${directoryLink}</nav>`,
    { className: 'listing archive-listing' });
}

function topics(page, context) {
  const body = [['category', 'Categories'], ['tag', 'Tags']].map(([taxonomy, label]) =>
    `<section><h2>${label}</h2><ul class="chips" role="list">${context.archives
      .filter(page => page.taxonomy === taxonomy && findArticles(context.articles, page).length)
      .map(page => `<li>${link(page.title, page.path)}</li>`).join('')}</ul></section>`).join('');
  return standardPage(page, context, body, { className: 'listing' });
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

function article(page, context) {
  const body = page.blocks.map(block => rich(block, context)).join('\n');
  const photo = page.image ? `<div class="article-hero">${image(page.image, context, {
    alt: page.imageAlt ?? '', eager: true, sizes: '100vw',
  })}</div>` : '';
  const index = context.articles.indexOf(page);
  const previous = context.articles[index + 1];
  const next = context.articles[index - 1];
  const related = context.articles.filter(other => other !== page
    && other.categories.some(term => page.categories.includes(term))).slice(0, 3);
  return `<div class="article-page">
    <header class="article-heading"><div class="wrap">${categoryLinks(page, context)}<h1>${displayTitle(page)}</h1>${byline(page, context)}</div></header>
    ${photo}
    <article class="wrap boxed prose article-body">${body}${articleLinks(page, context)}</article>
    <div class="wrap article-nav"><nav aria-label="Adjacent articles">
      ${previous ? `<p><span>Previous article</span><br>${link(previous.title, previous.path)}</p>` : ''}
      ${next ? `<p><span>Next article</span><br>${link(next.title, next.path)}</p>` : ''}
    </nav></div>
    ${related.length ? `<section class="wrap article-related"><h2>Similar Posts</h2>${cards(related, context)}</section>` : ''}
  </div>`;
}

const pageClasses = {
  '/volunteering/': 'volunteering-page',
  '/funding-and-support/': 'funding-page',
  '/ruck-clubs/': 'club-page',
  '/privacy-policy/': 'privacy-page',
  '/cact/': 'programme cact-page',
  '/polaris-way/': 'programme polaris-way-page',
  '/saturday-ruck/': 'saturday-page',
};

function disclosureBlocks(blocks, context, useSectionHeadings) {
  const markup = [];
  let insideDisclosure = false;
  for (const block of blocks) {
    const { tag, attrs, children } = splitNode(block);
    if (insideDisclosure && (tag === 'h2' || (!useSectionHeadings && tag === 'h3'))) {
      markup.push('</div></details>');
      insideDisclosure = false;
    }
    if (useSectionHeadings ? tag === 'h2' : attrs.layout === 'programme-question') {
      const summary = rich(['summary', attrs, ...children], context);
      markup.push(`<details class="section-disclosure">${summary}<div class="disclosure-body">`);
      insideDisclosure = true;
    } else {
      markup.push(rich(block, context));
    }
  }
  if (insideDisclosure) markup.push('</div></details>');
  return markup;
}

function prose(page, context) {
  const isCact = page.path === '/cact/';
  const isPolarisWay = page.path === '/polaris-way/';
  const isHistoricProgramme = isPolarisWay || isCact;
  const isPrivacy = page.path === '/privacy-policy/';
  const blocks = isHistoricProgramme || isPrivacy
    ? disclosureBlocks(page.blocks, context, isPrivacy)
    : page.blocks.map(block => rich(block, context));
  const { site, today } = context;
  const isPast = page.kind === 'event' && isPastEvent(page, today);
  const eventInfo = page.kind === 'event'
    ? `<p class="event-status"><strong>${isPast ? 'Past event' : 'Event date'}</strong> · ${eventDate(page)} · ${esc(page.venue)}</p>` : '';
  const archiveNote = isHistoricProgramme ? `<div class="callout"><p>This is the 2026 programme. ${link('See current activities', '/events/')}.</p>
    ${eventInterest(page, context)}</div>` : '';
  const body = archiveNote + blocks.join('\n');
  const contact = page.path === '/contact/' ? `<p>${link(site.email, 'mailto:' + site.email, 'button')}</p><p>You can also reach us on ${link('Instagram', site.instagram)} or ${link('Facebook', site.facebook)}.</p>` : '';
  const weekInfo = page.path === '/saturday-ruck/' ? `<p>${eventInterest(page, context)}</p>${weekly(context)}<p>For activity changes, ${link('ask the crew', '/contact/')} or check ${link('Polaris on Facebook', site.weekly.updates)}.</p>` : '';
  if (page.kind === 'event') {
    const archivedListing = isPast && page.path === '/event/the-polaris-way-earn-your-patch/'
      ? `<p>${link('View the original June 2026 event listing on Checkin',
        'https://event.checkin.no/226431/-the-polaris-way-earn-your-patch')}</p>` : '';
    return standardPage(page, context, `${eventInfo}
      <p class="event-back">${link('← All events', '/events/')}</p>
      <p>${eventInterest(page, context)}</p>${archivedListing}
      ${page.image ? `<figure class="event-feature">${image(page.image, context, { alt: page.imageAlt })}</figure>` : ''}${body}`,
      { className: 'single-event', cover: null });
  }
  const isClubPage = page.path === '/ruck-clubs/';
  const deck = isClubPage ? 'Find a local group to ruck with in Norway and beyond.'
    : page.path === '/volunteering/' ? 'Help run weekly rucks and support special events.'
      : isCact ? 'May 2026 event programme in Oslo.' : page.description;
  const mapPanel = isClubPage ? '<div id="club-map-panel"></div>' : '';
  return standardPage(page, context, contact + weekInfo + body + mapPanel,
    { className: pageClasses[page.path], deck, cover: isCact ? null : page.image });
}

export function render(page, context) {
  if (page.path === '/') return layout(page, home(page, context), context);
  if (page.path === '/about/' && page.blocks.some(block => splitNode(block).attrs.layout === 'founder-columns')) {
    const content = page.blocks.map(block => rich(block, context, page.title)).join('\n');
    return layout(page, `<div class="wrap about-body">${content}</div>`, context);
  }
  if (page.path === '/testimonials/') return layout(page, testimonialPage(page, context), context);
  if (page.path === '/video-gallery/') return layout(page, standardPage(page, context, videoGallery(page, context)), context);
  if (page.kind === 'article') return layout(page, article(page, context), context);
  const sections = {
    '/events/': () => events(page, context),
    '/blog/': () => archiveListing(page, context.articles, context),
    '/topics/': () => topics(page, context),
  };
  const content = sections[page.path]?.() ?? (page.kind === 'archive' ? archive(page, context) : prose(page, context));
  return layout(page, content, context);
}

export function redirect(target, canonical) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><link rel="canonical" href="${esc(canonical + target)}">
<meta http-equiv="refresh" content="0;url=${esc(target)}"><title>Page moved | Polaris Rucking Crew</title>
</head><body><main><h1>Page moved</h1><p>${link('Continue to the page', target)}</p></main></body></html>\n`;
}
