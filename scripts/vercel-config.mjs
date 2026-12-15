import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readContent, validate } from '../src/content.mjs';
import { redirects } from '../src/redirects.mjs';

export function vercelConfig(manifest) {
  const canonical = new URL(manifest.canonical).hostname;
  const paths = Object.entries(manifest.paths).map(([source, destination]) => {
    if (!/^\/(?!\/)[a-zA-Z0-9/_.%~-]+$/.test(source) || source === destination) {
      throw new Error(`Unsupported Vercel redirect source: ${source}`);
    }
    return { source, destination, permanent: true };
  });
  const query = Object.entries(manifest.query).flatMap(([source, destination]) => {
    const pair = /^\/\?(p|page_id)=(\d+)$/.exec(source);
    if (!pair) throw new Error(`Unsupported Vercel query redirect: ${source}`);
    // Vercel may retain the request query. The two aliases for Home already
    // render at "/" and must not redirect back to themselves.
    if (destination === '/') return [];
    return [{
      source: '/',
      has: [{ type: 'query', key: pair[1], value: { eq: pair[2] } }],
      destination,
      permanent: true,
    }];
  });
  return {
    buildCommand: 'npm run build',
    outputDirectory: 'dist',
    trailingSlash: true,
    headers: [{
      source: '/(.*)',
      missing: [{ type: 'host', value: { eq: canonical } }],
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    }],
    redirects: [...query, ...paths],
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = await readContent();
  const { redirects: rules, ...config } = vercelConfig(redirects({ ...data, ...validate(data) }));
  const rendered = JSON.stringify(config, null, 2).slice(0, -2)
    + ',\n  "redirects": [\n'
    + rules.map(rule => '    ' + JSON.stringify(rule)).join(',\n')
    + '\n  ]\n}\n';
  const output = new URL('../vercel.json', import.meta.url);
  if (process.argv[2] === '--check') {
    if (await readFile(output, 'utf8') !== rendered) {
      throw new Error('vercel.json is out of sync. Run node scripts/vercel-config.mjs.');
    }
  } else if (process.argv.length === 2) {
    await writeFile(output, rendered);
  } else {
    throw new Error('Usage: node scripts/vercel-config.mjs [--check]');
  }
}
