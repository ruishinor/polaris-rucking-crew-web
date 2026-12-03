import { copyFile, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { osloDay, readContent, validate } from '../src/content.mjs';
import { esc, redirect, render } from '../src/site.mjs';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>\n';
const sitemapNS = 'http://www.sitemaps.org/schemas/sitemap/0.9';

function sitemap(paths, canonical) {
  return xmlHeader + `<urlset xmlns="${sitemapNS}">\n`
    + paths.map(path => `  <url><loc>${esc(canonical + path)}</loc></url>`).join('\n') + '\n</urlset>\n';
}

function rss({ site, articles }) {
  const items = articles.map(article => `<item>
  <title>${esc(article.title)}</title>
  <link>${esc(site.canonical + article.path)}</link>
  <guid>${esc(site.canonical + article.path)}</guid>
  <pubDate>${new Date(article.published + 'T00:00:00Z').toUTCString()}</pubDate>
  <description>${esc(article.description)}</description>
  <dc:creator>${esc(article.author)}</dc:creator>
</item>`).join('\n');
  return xmlHeader + `<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>
<title>${esc(site.name)}</title><link>${esc(site.canonical + '/blog/')}</link>
<description>Articles from Polaris Rucking Crew</description><language>en</language>
${items}
</channel></rss>\n`;
}

function redirects(context) {
  const query = Object.fromEntries(Object.entries(context.legacy.published).flatMap(([path, source]) => {
    const primary = source.kind === 'article' ? 'p' : 'page_id';
    return [[`/?${primary}=${source.id}`, path], ...(source.kind === 'article' ? [] : [[`/?p=${source.id}`, path]])];
  }));
  const media = Object.fromEntries(Object.entries(context.media)
    .filter(([old]) => old.startsWith('/wp-content/uploads/'))
    .map(([old, value]) => [old, '/media/' + value.variants.at(-1).file]));
  for (const [alias, source] of Object.entries(context.legacy.mediaAliases ?? {})) media[alias] = media[source];
  return {
    canonical: context.site.canonical,
    aliases: context.site.aliases,
    paths: { ...context.site.redirects, '/feed/': '/feed.xml', ...media },
    query,
  };
}

async function writeTree(tree, context) {
  const { site, pages, files, indexable, legacy } = context;
  const rules = redirects(context);
  async function writePage(path, html) {
    const directory = new URL('.' + path, tree);
    await mkdir(directory, { recursive: true });
    await writeFile(new URL('index.html', directory), html);
  }

  await mkdir(new URL('assets/', tree));
  await mkdir(new URL('media/', tree));
  await copyFile(new URL('src/site.css', root), new URL('assets/site.css', tree));
  await copyFile(new URL('src/site.js', root), new URL('assets/site.js', tree));
  await copyFile(new URL('src/testimonials.js', root), new URL('assets/testimonials.js', tree));
  await mkdir(new URL('assets/icons/', tree));
  for (const name of ['gear', 'social-facebook', 'calendar', 'team', 'effort', 'email', 'facebook', 'instagram']) {
    await copyFile(new URL(`src/icons/${name}.png`, root), new URL(`assets/icons/${name}.png`, tree));
  }
  for (const name of ['README.md', 'OPEN-ICONIC-LICENSE.txt', 'FEATHER-LICENSE.txt']) {
    await copyFile(new URL('src/icons/' + name, root), new URL('assets/icons/' + (name === 'README.md' ? 'ATTRIBUTION.txt' : name), tree));
  }
  await mkdir(new URL('assets/fonts/', tree));
  for (const name of ['open-sans.woff2', 'oswald.woff2', 'OFL-Open-Sans.txt', 'OFL-Oswald.txt']) {
    await copyFile(new URL('src/fonts/' + name, root), new URL('assets/fonts/' + name, tree));
  }
  for (const name of files) {
    await copyFile(new URL('content/media/' + name, root), new URL('media/' + name, tree));
  }
  for (const entry of pages) await writePage(entry.path, render(entry, context));
  for (const [path, target] of Object.entries(site.redirects)) {
    await writePage(path, redirect(target, site.canonical));
  }
  await writePage('/feed/', redirect('/feed.xml', site.canonical));

  const missing = {
    path: '/404/', title: 'Page not found', kind: 'page',
    description: 'This page may have moved.',
    blocks: [['p', ['a', { href: '/' }, 'Go to the homepage'], ' or ', ['a', { href: '/contact/' }, 'contact Polaris'], '.']],
  };
  await writeFile(new URL('404.html', tree), render(missing, context));

  await writeFile(new URL('feed.xml', tree), rss(context));
  await writeFile(new URL('sitemap.xml', tree), sitemap(pages.map(page => page.path).sort(), site.canonical));
  for (const [name, paths] of Object.entries(legacy.sitemaps)) {
    if (!/^wp-sitemap(?:-[a-z0-9_-]+)?\.xml$/.test(name)) throw Error(`Unsafe sitemap filename: ${name}`);
    const contents = name === 'wp-sitemap.xml'
      ? xmlHeader + `<sitemapindex xmlns="${sitemapNS}"><sitemap><loc>${site.canonical}/sitemap.xml</loc></sitemap></sitemapindex>\n`
      : sitemap(paths.filter(path => context.routes.has(path)), site.canonical);
    await writeFile(new URL(name, tree), contents);
  }

  await writeFile(new URL('robots.txt', tree), indexable
    ? `User-agent: *\nAllow: /\nSitemap: ${site.canonical}/sitemap.xml\n`
    : 'User-agent: *\nDisallow: /\n');
  await writeFile(new URL('redirects.json', tree), JSON.stringify(rules, null, 2) + '\n');
}

export async function build({ today = osloDay(), indexable = false } = {}) {
  const data = await readContent();
  const context = { ...data, ...validate(data), today, indexable };
  // Stage first so failed validation or writes leave the last successful build usable.
  const staging = pathToFileURL((await mkdtemp(fileURLToPath(new URL('.polaris-build-', root)))) + '/');
  const tree = new URL('new/', staging);
  const previous = new URL('previous/', staging);
  const lock = new URL('.polaris-build-lock/', root);
  let preserveBackup = false;
  try {
    await mkdir(tree);
    await writeTree(tree, context);
    await mkdir(lock);
    let hasPrevious = false;
    try {
      try {
        await rename(output, previous);
        hasPrevious = true;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      try {
        await rename(tree, output);
      } catch (error) {
        if (hasPrevious) {
          preserveBackup = true;
          await rename(previous, output);
          preserveBackup = false;
        }
        throw error;
      }
    } finally {
      await rm(lock, { recursive: true });
    }
  } finally {
    if (!preserveBackup) await rm(staging, { recursive: true, force: true });
  }
  return context.pages.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== '--indexable')) {
    throw Error('Usage: node scripts/build.mjs [--indexable]');
  }
  const indexable = args.includes('--indexable');
  const count = await build({ indexable });
  console.log(`Built ${count} Polaris pages into dist/ (${indexable ? 'indexable' : 'noindex'}).`);
}
