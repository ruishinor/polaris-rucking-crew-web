export function redirects(context) {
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
