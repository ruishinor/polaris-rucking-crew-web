import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { build } from '../scripts/build.mjs';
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
    assert.deepEqual(html.match(/<script\b[^>]*>/gi) ?? [], scripts, page.path);
  }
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
  assert.match(await read('robots.txt'), /Sitemap:/);
  await build({ today: context.today });
  const first = await fileHashes();
  await writeFile(new URL('stale-test-output.html', output), 'old page');
  await build({ today: context.today });
  assert.deepEqual(await fileHashes(), first);
  assert.match(await read('robots.txt'), /Disallow: \//);
});

test('built internal links, fragments and responsive media resolve', async () => {
  const files = new Set(await allFiles(output));
  const xml = await read('sitemap.xml');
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
  assert.match(await missing.text(), /Page not found/);
  assert.equal((await readRoute('/.git/config')).status, 404);
  assert.equal((await fetch(local, { method: 'POST' })).status, 405);
});
