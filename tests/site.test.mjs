import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { allowVercelIndexing, build } from '../scripts/build.mjs';
import { vercelConfig } from '../scripts/vercel-config.mjs';
import { preview } from '../scripts/serve.mjs';
import { eventLists, findArticles, osloDay, readContent, validate } from '../src/content.mjs';
import { esc, render } from '../src/site.mjs';

const data = await readContent();
const context = { ...data, ...validate(data), today: '2026-12-03' };
const output = new URL('../dist/', import.meta.url);
const read = path => readFile(new URL(path, output), 'utf8');

test('published source routes, dates, authors and taxonomy resolve', () => {
  assert.equal(Object.keys(data.legacy.published).length, 22);
  assert.equal(context.articles.length, 8);
  for (const [path, source] of Object.entries(data.legacy.published)) {
    const page = context.routes.get(path);
    assert.equal(page.kind, source.kind);
    if (source.content !== 'replacement') assert.equal(page.published, source.date);
  }
  for (const path of data.legacy.listed) assert.ok(context.routes.has(path), path);
  const author = context.routes.get('/author/ruishinor/');
  assert.ok(findArticles(context.articles, author).some(page => page.path === '/philosophy-of-discomfort/'));
});

test('all pages render one h1, a main landmark, canonical metadata and no active legacy markup', () => {
  for (const page of context.pages) {
    const html = render(page, context);
    const headings = [...html.matchAll(/<h1\b[^>]*>(.*?)<\/h1>/gs)];
    assert.equal(headings.length, 1, page.path);
    assert.ok(headings[0][1].replace(/<[^>]+>/g, '').includes(esc(page.title)), page.path);
    assert.match(html, /<main id="main"/);
    assert.match(html, /name="robots" content="noindex,nofollow"/);
    assert.ok(html.includes(`rel="canonical" href="${context.site.canonical + page.path}"`), page.path);
    assert.doesNotMatch(html, /<(?:iframe|form|object|embed)\b/i);
    const scripts = ['<script src="/assets/site.js" defer>'];
    if (page.path === '/') scripts.push('<script src="/assets/testimonials.js" defer>');
    assert.deepEqual(html.match(/<script\b[^>]*>/gi)?.filter(tag => tag !== '<script type="application/ld+json">') ?? [], scripts, page.path);
  }
});

test('search and share metadata stays distinct and faithful to each public route', () => {
  const titles = new Set();
  const descriptions = new Set();
  const expectCanonical = context.site.canonical;
  for (const page of context.pages) {
    const html = render(page, { ...context, indexable: true });
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)">/)?.[1];
    assert.ok(title && !titles.has(title), page.path);
    assert.ok(description && !descriptions.has(description), page.path);
    titles.add(title);
    descriptions.add(description);
    assert.ok(html.includes(`property="og:title" content="${title}"`), page.path);
    assert.ok(html.includes(`property="og:description" content="${description}"`), page.path);
    assert.ok(html.includes(`property="og:url" content="${expectCanonical + page.path}"`), page.path);
    const featured = html.match(/<meta property="og:image" content="([^"]+)">/)?.[1];
    assert.ok(featured?.startsWith(expectCanonical + '/media/'), page.path);
    assert.ok(context.files.has(featured.split('/').at(-1)), page.path);
    assert.ok(html.includes('name="robots" content="index,follow"'), page.path);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)];
    assert.equal(ld.length, page.kind === 'article' || page.path === '/' ? 1 : 0, page.path);
    if (!ld.length) continue;
    const data = JSON.parse(ld[0][1]);
    assert.equal(data['@context'], 'https://schema.org');
    const [org, article] = data['@graph'];
    assert.equal(org['@type'], 'Organization');
    assert.equal(org.url, expectCanonical + '/');
    assert.equal(org.name, context.site.name);
    if (page.kind !== 'article') { assert.equal(article, undefined); continue; }
    assert.equal(article['@type'], 'BlogPosting');
    assert.equal(article.headline, page.title);
    assert.equal(article.datePublished, page.published);
    assert.equal(article.author.name, page.displayAuthor ?? page.author);
    assert.equal(article.publisher['@id'], org['@id']);
    assert.deepEqual(article.image, [featured]);
    assert.equal(article.mainEntityOfPage, expectCanonical + page.path);
    assert.equal(article.description, page.searchDescription ?? page.description);
  }
  assert.match(render(context.routes.get('/'), context), /<title>Polaris Rucking Crew \| Free weekly rucking in Oslo<\/title>/);
  const payload = '</script><script>alert(1)</script>';
  const page = { ...context.articles[0], searchDescription: payload };
  const html = render(page, context);
  assert.doesNotMatch(html, /<script>alert/);
  const fragment = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
  assert.equal(JSON.parse(fragment)['@graph'][1].description, payload);
});

test('unsafe, reserved and duplicate paths are rejected', () => {
  for (const path of ['/', '/../', '//example.com/', '/x%2f/', '/Uppercase/', '/media/', '/404/']) {
    assert.throws(() => validate({ ...data, entries: [...data.entries, { ...data.entries[0], path }] }),
      /Unsafe, reserved or duplicate path/);
  }
});

test('unsafe content, duplicate anchors and missing destinations are rejected', () => {
  for (const blocks of [
    [['script', 'invalid']],
    [['p', { style: 'invalid' }, 'Text']],
    [['div', { layout: 'untrusted-layout' }, 'Text']],
    [['p', { id: 'main' }, 'Invalid duplication']],
    [['a', { href: 'javascript:invalid' }, 'Link']],
    [['a', { href: '//example.com/' }, 'Link']],
    [['a', { href: 'https://www.facebook.com@example.com/' }, 'Link']],
    [['a', { href: '/missing/' }, 'Link']],
    [['a', { href: '/about/#absent' }, 'Link']],
    [['img', { src: '/media/unknown.webp', alt: 'Missing' }]],
  ]) {
    const entries = [...data.entries, { path: '/test-content/', kind: 'page', title: 'Test', description: 'Test', blocks }];
    assert.throws(() => validate({ ...data, entries }));
  }
});

test('content, attribute and metatag text is escaped', () => {
  const text = '<b>A & "B"</b>';
  const page = { ...context.routes.get('/about/'), title: text, description: text, blocks: [['p', text]] };
  const html = render(page, context);
  assert.ok(html.includes(`<h1>${esc(text)}</h1>`));
  assert.ok(html.includes(`content="${esc(text)}"`));
  assert.doesNotMatch(html, /<b>A/);
});

test('first visit details and a published email pathway are available without embeds', () => {
  const page = render(context.routes.get('/saturday-ruck/'), context);
  for (const phrase of ['Every Saturday', 'Participation is free', 'available to borrow', 'track 18', '/contact/']) {
    assert.ok(page.includes(phrase), phrase);
  }
  assert.match(page, /aria-current="page"/);
  assert.match(render(context.routes.get('/contact/'), context), /href="mailto:polarisruckingcrew@gmail.com"/);
  const html = render(context.routes.get('/events/'), context);
  assert.match(html, /No upcoming|There are no upcoming/i);
  assert.match(html, /id="past"[\s\S]*2026/);
});

test('home restores attributed testimonials, joining steps and paired sections', () => {
  const home = render(context.routes.get('/'), context);
  const collection = render(context.routes.get('/testimonials/'), context);
  assert.match(home, /class="concept-mission"|id="mission" class="concept-mission"/);
  assert.match(home, /class="community-events"[\s\S]*The Community[\s\S]*id="specialevents"[\s\S]*Special Events[\s\S]*id="sponsorship"/);
  assert.match(home, /class="join-steps"/);
  assert.match(home, /href="\/saturday-ruck\/#meeting"/);
  assert.match(home, /alt="Polaris in 2025: 50 Saturdays rucked, 152 hours/);
  for (const { id, author } of context.site.homeTestimonials) {
    assert.ok(home.includes(`/testimonials/#${id}`));
    assert.ok(home.includes(esc(author)));
    assert.ok(collection.includes(`id="${id}"`));
  }
  const about = render(context.routes.get('/about/'), context);
  assert.match(about, /class="founder-columns"><ul class="founder-photos"[^>]*>[\s\S]*?<\/ul><div class="founder-copy"><h1>The Founder<\/h1>/);
  assert.match(about, /class="about-story"><ul class="founder-photos"[^>]*>[\s\S]*?<\/ul><h2>Building The Tribe<\/h2>/);
  assert.match(about, /class="founder-media"><h2>But how much weight, really\?<\/h2>/);
});

test('event dates use Oslo days and include a multi-day event through its last day', () => {
  assert.equal(osloDay(new Date('2026-06-27T22:30:00Z')), '2026-06-28');
  const legacy = context.routes.get('/event/the-polaris-way-earn-your-patch/');
  const earlier = context.routes.get('/event/the-polaris-way-earn-your-patch-2025/');
  const multi = { ...legacy, path: '/event/multi/', startDate: '2026-08-10', endDate: '2026-08-12' };
  assert.deepEqual(eventLists([legacy, multi], '2026-08-12'), { upcoming: [multi], past: [legacy] });
  assert.deepEqual(eventLists([legacy, multi], '2026-08-13'), { upcoming: [], past: [multi, legacy] });
  assert.deepEqual(eventLists([earlier, legacy], '2026-12-04'), { upcoming: [], past: [legacy, earlier] });
  assert.equal(earlier.startDate, undefined);
  assert.throws(() => eventLists([], '2026-02-31'), /Expected the current date/);
});

async function allFiles(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(entry => entry.isDirectory()
    ? allFiles(new URL(entry.name + '/', directory), prefix + entry.name + '/')
    : [prefix + entry.name]));
  return files.flat().sort();
}

async function fileHashes() {
  return Promise.all((await allFiles(output)).map(async path => [path, createHash('sha256')
    .update(await readFile(new URL(path, output))).digest('hex')]));
}

test('repeat builds are byte-for-byte stable and drop stale output', async () => {
  await build({ today: context.today, indexable: true });
  assert.match(await read('index.html'), /name="robots" content="index,follow"/);
  assert.match(await read('robots.txt'), /Sitemap: https:\/\/polarisruckingcrew\.com\/sitemap\.xml/);
  assert.match(await read('404.html'), /name="robots" content="noindex,nofollow"/);
  await build({ today: context.today });
  const first = await fileHashes();
  await writeFile(new URL('stale-test-output.html', output), 'old page');
  await build({ today: context.today });
  assert.deepEqual(await fileHashes(), first);
  assert.match(await read('robots.txt'), /Disallow: \//);
});

test('Vercel configuration covers the built legacy manifest and restricts indexing', async () => {
  const manifest = JSON.parse(await read('redirects.json'));
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.deepEqual(config, vercelConfig(manifest), 'regenerate vercel.json from the source manifest');
  const rules = new Map(config.redirects.map(rule => {
    assert.equal(rule.permanent, true);
    const cond = rule.has?.[0];
    return [cond ? `${rule.source}?${cond.key}=${cond.value.eq}` : rule.source, rule.destination];
  }));
  assert.equal(rules.size, config.redirects.length);
  for (const [from, to] of Object.entries({ ...manifest.paths, ...manifest.query })) {
    if (from.startsWith('/?') && to === '/') assert.ok(!rules.has(from), from);
    else assert.equal(rules.get(from), to, from);
  }
  assert.equal(rules.get('/?p=2231'), '/earned-in-effort-not-measured-in-numbers/');
  assert.equal(rules.get('/?page_id=605'), '/about/');
  assert.equal(rules.get('/events/list/'), '/events/');
  assert.equal(rules.get('/wp-content/uploads/2026/07/polaris-way-lineup-2.png'),
    '/media/polaris-way-lineup-2-4d0ada65-1600.webp');
  assert.deepEqual(config.headers, [{
    source: '/(.*)',
    missing: [{ type: 'host', value: { eq: 'polarisruckingcrew.com' } }],
    headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
  }]);
  for (const env of [{}, { VERCEL_ENV: 'production' },
    { VERCEL_ENV: 'preview', POLARIS_ALLOW_INDEXING: '1' },
    { VERCEL_ENV: 'production', POLARIS_ALLOW_INDEXING: 'true' }]) {
    assert.equal(allowVercelIndexing(env), false);
  }
  assert.equal(allowVercelIndexing({ VERCEL_ENV: 'production', POLARIS_ALLOW_INDEXING: '1' }), true);
});

test('built internal links, fragments and responsive media resolve', async () => {
  const files = new Set(await allFiles(output));
  const xml = await read('sitemap.xml');
  assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).sort(),
    [...context.routes.keys()].map(path => context.site.canonical + path).sort());
  const pages = new Map();
  for (const route of context.routes.keys()) {
    const html = await read(route.slice(1) + 'index.html');
    assert.ok(xml.includes(`<loc>${context.site.canonical + route}</loc>`), route);
    pages.set(route, html);
  }
  for (const [path, html] of pages) {
    for (const [, attribute] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      if (!attribute.startsWith('/') && !attribute.startsWith('#')) continue;
      const [destination, id] = attribute.split('#');
      const to = destination || path;
      assert.ok(pages.has(to) || files.has(to.slice(1)), `${path} → ${attribute}`);
      if (id) assert.ok(pages.get(to)?.includes(`id="${id}"`), `${path} → ${attribute}`);
    }
    for (const [, candidates] of html.matchAll(/srcset="([^"]+)"/g)) {
      for (const image of candidates.split(', ')) assert.ok(files.has(image.split(' ')[0].slice(1)), image);
    }
  }
  const feed = await read('feed.xml');
  assert.equal([...feed.matchAll(/<item>/g)].length, context.articles.length);
  assert.match(await read('wp-sitemap.xml'), /<sitemapindex /);
});

test('preview handles legacy redirects, media, headers and real 404 responses', async t => {
  const server = await preview();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const local = `http://127.0.0.1:${server.address().port}`;
  const readRoute = path => fetch(local + path, { redirect: 'manual' });
  for (const [path, target] of [
    ['/about', '/about/'],
    ['/about/testimonials/', '/testimonials/'],
    ['/?page_id=662', '/blog/'],
    ['/?p=2231', '/earned-in-effort-not-measured-in-numbers/'],
    ['/?page_id=605', '/about/'],
    ['/event/cact/', '/cact/'],
    ['/events/saturday-ruck/', '/saturday-ruck/'],
    ['/events/polaris-way/', '/polaris-way/'],
    ['/feed/', '/feed.xml'],
  ]) {
    const response = await readRoute(path);
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), target);
  }
  for (const [path, type] of [
    ['/assets/site.js', 'text/javascript; charset=utf-8'],
    ['/assets/testimonials.js', 'text/javascript; charset=utf-8'],
    ['/assets/icons/calendar.png', 'image/png'],
  ]) {
    const response = await readRoute(path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), type);
    await response.arrayBuffer();
  }
  for (const path of ['/?p=8', '/?page_id=8']) {
    const home = await readRoute(path);
    assert.equal(home.status, 200);
    assert.equal(home.headers.get('location'), null);
    await home.arrayBuffer();
  }
  const original = await readRoute(data.site.logo);
  assert.equal(original.status, 308);
  const image = await readRoute(original.headers.get('location'));
  assert.equal(image.headers.get('content-type'), 'image/webp');
  await image.arrayBuffer();
  const missing = await readRoute('/this-route-does-not-exist/');
  assert.equal(missing.status, 404);
  assert.match(missing.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.doesNotMatch((await readRoute('/events/')).headers.get('content-security-policy'), /frame-src/);
  assert.match((await readRoute('/ruck-clubs/')).headers.get('content-security-policy'),
    /frame-src https:\/\/www\.myruck\.club; frame-ancestors 'none'/);
  assert.equal(missing.headers.get('x-robots-tag'), 'noindex, nofollow');
  const notFound = await missing.text();
  assert.match(notFound, /Page not found/);
  assert.doesNotMatch(notFound, /rel="canonical"/);
  assert.equal((await readRoute('/.git/config')).status, 404);
  assert.equal((await fetch(local, { method: 'POST' })).status, 405);
});
