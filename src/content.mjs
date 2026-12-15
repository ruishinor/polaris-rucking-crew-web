import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../content/', import.meta.url);
const routePattern = /^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const anchorPattern = /^[a-z][a-z0-9-]*$/;
const mediaPattern = /^\/wp-content\/uploads\/20\d{2}\/\d{2}\/[A-Za-z0-9_.-]+\.(?:png|jpe?g|webp)$/i;
const addedMediaPattern = /^asset:[a-z0-9]+(?:-[a-z0-9]+)*$/;
const filePattern = /^[a-z0-9-]+\.webp$/;
const layouts = {
  'concept-mission': 'div', 'community-events': 'div', 'column': 'div', 'home-founder': 'div',
  'founder-quote': 'div', 'founder-columns': 'div', 'founder-copy': 'div', 'founder-media': 'div',
  'founder-photos': 'ul', 'concept-list': 'ul', 'home-poster': 'figure', 'home-collages': 'div',
  'testimonial-intro': 'div', 'testimonial-invitation': 'div', 'testimonial-collection': 'ul',
  'club-photos': 'div', 'support-photos': 'figure', 'support-checklist': 'ul', 'programme-photos': 'ul',
  'programme-illustration': 'figure', 'donation-providers': 'div',
  'about-story': 'div', 'about-gear': 'div', 'about-purpose': 'div', 'about-year-one': 'figure',
  'club-directory': 'div', 'club-map-preview': 'figure',
  'provider-logo': 'figure',
};
const headingLayouts = {
  'centered-heading': new Set(['h2', 'h3']),
  'programme-question': new Set(['h2', 'h3']),
};
const tags = new Set('p h2 h3 h4 ul ol li blockquote cite strong em br hr a figure figcaption table thead tbody tr th td div img'.split(' '));

export const route = path => typeof path === 'string' && routePattern.test(path);
const nonempty = value => typeof value === 'string' && value.trim() !== '';

export function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const time = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(+time) && time.toISOString().slice(0, 10) === value;
}

export function osloDay(clock = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(clock);
}

export function eventLists(pages, today) {
  if (!date(today)) throw Error('Expected the current date in Oslo as YYYY-MM-DD');
  const events = pages.filter(page => page.kind === 'event');
  const upcoming = events.filter(page => !isPastEvent(page, today))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title));
  const past = events.filter(page => isPastEvent(page, today))
    .sort((a, b) => (b.startDate ?? b.archiveYear).localeCompare(a.startDate ?? a.archiveYear)
      || a.title.localeCompare(b.title));
  return { upcoming, past };
}

export function isPastEvent(page, today) {
  return page.archiveYear !== undefined || (page.endDate ?? page.startDate) < today;
}

export function splitNode(node) {
  const [tag, ...rest] = node;
  const first = rest[0];
  if (first && typeof first === 'object' && !Array.isArray(first)) {
    return { tag, attrs: first, children: rest.slice(1) };
  }
  return { tag, attrs: {}, children: rest };
}

function safeExternal(href) {
  if (typeof href !== 'string' || /[\x00-\x20\x7f\\]/.test(href)) return false;
  if (/^mailto:[A-Za-z0-9_.+%-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(href)) return true;
  if (!href.startsWith('https://')) return false;
  try {
    const url = new URL(href);
    return !!url.hostname && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

function internalTarget(href, current) {
  const [path, anchor, extra] = href.split('#');
  if (extra !== undefined || (anchor !== undefined && !anchorPattern.test(anchor))) return null;
  if (path === '' && anchor) return [current, anchor];
  return route(path) ? [path, anchor] : null;
}

function addAnchor(id, anchors, path) {
  if (typeof id !== 'string' || !anchorPattern.test(id) || anchors.has(id)) {
    throw Error(`Unsafe or duplicate anchor on ${path}: ${id}`);
  }
  anchors.add(id);
}

function validateBlocks(page, media, anchors, links) {
  function visit(node, depth) {
    if (typeof node === 'string') return;
    if (!Array.isArray(node) || depth > 40) throw Error(`Invalid content on ${page.path}`);
    const { tag, attrs, children } = splitNode(node);
    if (!tags.has(tag)) throw Error(`Unsupported rich content element on ${page.path}: ${tag}`);
    for (const [name, value] of Object.entries(attrs)) {
      if (name === 'id') {
        addAnchor(value, anchors, page.path);
      } else if (name === 'layout' && typeof value === 'string'
        && (layouts[value] === tag || (Object.hasOwn(headingLayouts, value) && headingLayouts[value].has(tag)))) {
        continue;
      } else if (name === 'lang' && ['en', 'nb', 'nn'].includes(value)) {
        continue;
      } else if (tag === 'a' && name === 'href' && nonempty(value)) {
        links.push([page.path, value]);
      } else if (tag === 'a' && name === 'target' && value === '_blank'
        && safeExternal(attrs.href) && attrs.href.startsWith('https://')) {
        continue;
      } else if (tag === 'img' && name === 'src' && Object.hasOwn(media, value)) {
        continue;
      } else if (tag === 'img' && name === 'alt' && typeof value === 'string') {
        continue;
      } else if (['th', 'td'].includes(tag) && name === 'colspan' && Number.isInteger(value) && value > 1 && value <= 12) {
        continue;
      } else {
        throw Error(`Unsupported content attribute on ${page.path}: ${tag}.${name}`);
      }
    }
    if (tag === 'a' && (!attrs.href || !children.length)) throw Error(`Unlabeled link on ${page.path}`);
    if (tag === 'img' && (!attrs.src || typeof attrs.alt !== 'string')) throw Error(`Incomplete image on ${page.path}`);
    if (['img', 'br', 'hr'].includes(tag) && children.length) throw Error(`Unexpected children on ${page.path}`);
    for (const child of children) visit(child, depth + 1);
  }
  for (const block of page.blocks) visit(block, 0);
}

function validateMedia(media, files, canonical) {
  const seen = new Set();
  for (const [key, asset] of Object.entries(media)) {
    const migrated = mediaPattern.test(key) && asset.source === canonical + key && /^[0-9a-f]{64}$/.test(asset.sha256);
    const editorial = addedMediaPattern.test(key) && asset.source === undefined;
    if (!(migrated || editorial) || !Array.isArray(asset.variants) || !asset.variants.length) {
      throw Error(`Invalid media entry: ${key}`);
    }
    let last = 0;
    for (const { file, width, height } of asset.variants) {
      if (!filePattern.test(file) || seen.has(file) || !files.has(file)
        || !Number.isInteger(width) || width <= last || width > 1600
        || !Number.isInteger(height) || height < 1 || height > 10000) {
        throw Error(`Invalid or missing image derivative: ${file}`);
      }
      seen.add(file);
      last = width;
    }
  }
  if (seen.size !== files.size) throw Error('Unlisted media files');
}

function archivePages(pages, site, legacy) {
  const archivePaths = new Set(legacy.listed.filter(path => /^\/(category|tag|author)\//.test(path)));
  for (const page of pages.filter(item => item.kind === 'article')) {
    for (const term of page.categories) archivePaths.add(`/category/${term}/`);
    for (const term of page.tags) archivePaths.add(`/tag/${term}/`);
    archivePaths.add(`/author/${page.author.toLowerCase()}/`);
  }
  return [...archivePaths].sort().map(path => {
    const [, taxonomy, term] = path.split('/');
    const title = site.archiveLabels[path] ?? term.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
    return { path, kind: 'archive', title, description: taxonomy === 'author' ? `Read Polaris Rucking Crew articles by ${title}.` : `Browse Polaris Rucking Crew articles in the ${title} ${taxonomy === 'tag' ? 'topic tag' : 'category'}.`, blocks: [], taxonomy, term };
  });
}

export function findArticles(articles, archive) {
  const { taxonomy, term } = archive;
  if (taxonomy === 'category') return articles.filter(article => article.categories.includes(term));
  if (taxonomy === 'tag') return articles.filter(article => article.tags.includes(term));
  return articles.filter(article => article.author.toLowerCase() === term);
}

export function validate({ entries, site, legacy, media, files }) {
  if (!nonempty(site.name) || !safeExternal(site.canonical) || new URL(site.canonical).origin !== site.canonical
    || !safeExternal('mailto:' + site.email) || !nonempty(site.logo)) throw Error('Invalid site identity');
  validateMedia(media, files, site.canonical);
  if (!Object.hasOwn(media, site.logo)) throw Error('Missing site logo');
  if (site.headerLogo !== undefined && (!nonempty(site.headerLogo) || !Object.hasOwn(media, site.headerLogo))) {
    throw Error('Missing header logo');
  }
  if (site.authorPortraits !== undefined) {
    const portraits = site.authorPortraits;
    if (!portraits || typeof portraits !== 'object' || Array.isArray(portraits)
      || !Object.entries(portraits).every(([name, asset]) => nonempty(name)
        && nonempty(asset) && Object.hasOwn(media, asset))) {
      throw Error('Invalid author portraits');
    }
  }
  for (const [alias, target] of Object.entries(legacy.mediaAliases ?? {})) {
    if (!mediaPattern.test(alias) || Object.hasOwn(media, alias) || !Object.hasOwn(media, target)) {
      throw Error(`Invalid legacy image alias: ${alias}`);
    }
  }

  for (const page of entries) {
    if (!['page', 'article', 'event'].includes(page.kind) || !nonempty(page.title)
      || !nonempty(page.description) || !Array.isArray(page.blocks)
      || (page.searchTitle !== undefined && !nonempty(page.searchTitle))
      || (page.searchDescription !== undefined && !nonempty(page.searchDescription))
      || (page.published !== undefined && !date(page.published))
      || (page.image !== undefined && !Object.hasOwn(media, page.image))) {
      throw Error(`Invalid entry: ${page.path}`);
    }
    if (page.kind === 'article' && (!date(page.published) || !nonempty(page.author)
      || (page.summary !== undefined && !nonempty(page.summary))
      || (page.displayAuthor !== undefined && !nonempty(page.displayAuthor))
      || (page.titleLines !== undefined && (!Array.isArray(page.titleLines)
        || !page.titleLines.every(nonempty) || page.titleLines.join(' ') !== page.title))
      || !slugPattern.test(page.author.toLowerCase())
      || ![page.categories, page.tags].every(terms => Array.isArray(terms)
        && new Set(terms).size === terms.length && terms.every(term => typeof term === 'string' && slugPattern.test(term))))) {
      throw Error(`Invalid article metadata: ${page.path}`);
    }
    if (page.kind === 'event') {
      const dated = date(page.startDate)
        && (page.endDate === undefined || (date(page.endDate) && page.endDate >= page.startDate));
      const yearOnly = typeof page.archiveYear === 'string' && /^20\d{2}$/.test(page.archiveYear)
        && page.startDate === undefined && page.endDate === undefined;
      if (!nonempty(page.venue) || !(page.archiveYear === undefined ? dated : yearOnly)) {
        throw Error(`Invalid event dates or venue: ${page.path}`);
      }
    }
  }
  const pages = [...entries, ...archivePages(entries, site, legacy)];
  const routes = new Map();
  const anchors = new Map();
  const links = [];
  const shellAnchors = {
    '/': ['newsletter'],
    '/saturday-ruck/': ['meeting'],
    '/events/': ['upcoming', 'past'],
  };
  for (const page of pages) {
    if (!route(page.path) || routes.has(page.path) || /^\/(?:assets|media|404)(?:\/|$)/.test(page.path)) {
      throw Error(`Unsafe, reserved or duplicate path: ${page.path}`);
    }
    routes.set(page.path, page);
    const ids = new Set(['top', 'main', ...(shellAnchors[page.path] ?? [])]);
    anchors.set(page.path, ids);
    validateBlocks(page, media, ids, links);
  }
  for (const required of ['/', '/about/', '/saturday-ruck/', '/events/', '/contact/', '/blog/', '/topics/', '/cact/']) {
    if (!routes.has(required)) throw Error(`Missing page: ${required}`);
  }
  for (const path of new Set([...legacy.listed, ...Object.keys(legacy.published)])) {
    if (!routes.has(path)) throw Error(`Unreconciled legacy route: ${path}`);
  }
  for (const [source, target] of Object.entries(site.redirects)) {
    if (!route(source) || routes.has(source) || typeof target !== 'string' || !internalTarget(target, source)) {
      throw Error(`Invalid redirect: ${source}`);
    }
    links.push([source, target]);
  }
  for (const [path, source] of Object.entries(legacy.published)) {
    if (!/^[1-9][0-9]*$/.test(source.id) || !date(source.date) || routes.get(path).kind !== source.kind) {
      throw Error(`Invalid legacy source identity: ${path}`);
    }
  }
  for (const [label, href] of [...site.nav, ...site.eventNav, ...site.footer]) {
    if (!nonempty(label) || !routes.has(href)) throw Error(`Invalid navigation to ${href}`);
  }
  for (const [from, href] of links) {
    const target = internalTarget(href, from);
    if (target && anchors.has(target[0]) && (!target[1] || anchors.get(target[0]).has(target[1]))) continue;
    if (!target && safeExternal(href)) continue;
    throw Error(`Unsafe or missing link on ${from}: ${href}`);
  }
  if (!nonempty(routes.get('/').heroSubtitle) || !nonempty(routes.get('/').heroClosing)) {
    throw Error('Invalid home page content');
  }
  if (!['about', 'post', 'registration', 'credit'].every(key => nonempty(site.identity?.[key]))) {
    throw Error('Invalid footer identity');
  }
  const testimonialIds = new Set();
  if (!Array.isArray(site.homeTestimonials) || !site.homeTestimonials.length) throw Error('Missing home testimonials');
  for (const { id, title, quote, author, language } of site.homeTestimonials) {
    if (!anchors.get('/testimonials/')?.has(id) || testimonialIds.has(id)
      || ![title, quote, author].every(nonempty) || !['en', 'nb', 'nn'].includes(language)) {
      throw Error(`Invalid home testimonial: ${id}`);
    }
    testimonialIds.add(id);
  }
  if (![site.facebook, site.instagram, site.weekly.updates].every(safeExternal)
    || !['frequency', 'city', 'meeting', 'confirm', 'cost', 'gear'].every(key => nonempty(site.weekly[key]))
    || (site.weekly.notice !== undefined && !nonempty(site.weekly.notice))) {
    throw Error('Invalid weekly activity or contact information');
  }
  return { pages, routes, archives: pages.filter(page => page.kind === 'archive'),
    articles: pages.filter(page => page.kind === 'article')
      .sort((a, b) => b.published.localeCompare(a.published) || a.title.localeCompare(b.title)) };
}

export async function readContent() {
  const json = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
  const entryNames = await readdir(new URL('entries/', root), { withFileTypes: true });
  if (!entryNames.every(entry => entry.isFile() && /^[a-z0-9-]+\.json$/.test(entry.name))) {
    throw Error('Unexpected content entry file');
  }
  const mediaFiles = await readdir(new URL('media/', root), { withFileTypes: true });
  if (!mediaFiles.every(file => file.isFile())) throw Error('Unexpected media file type');
  const [entries, site, legacy, media] = await Promise.all([
    Promise.all(entryNames.map(entry => json('entries/' + entry.name))),
    json('site.json'), json('legacy.json'), json('media.json'),
  ]);
  return { entries, site, legacy, media, files: new Set(mediaFiles.map(file => file.name)) };
}
