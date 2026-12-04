# Architecture

The static-first decision is recorded in [ADR 0001](decisions/0001-static-first.md). The Node.js standard library validates content and generates complete documents. A static file server can serve the result. Organizers edit individual entry files and shared settings in Git. The generated site has no database or application server dependency. A local script adds the homepage carousel controls. All four quotes remain readable when the script is unavailable. The original Open Sans and Oswald fonts are served locally, with their [OFL notices](../src/fonts).

- [Content validation](../src/content.mjs) checks entry metadata, route and anchor uniqueness, allowed rich content, taxonomy membership, media and link destinations. [Rendering](../src/site.mjs) escapes text and attributes.
- Standard interior pages, event programmes and archives use one header and content frame. The [stylesheet](../src/site.css) defines shared widths and insets. Text headers size to their content, and photo headers place the text below the image on smaller screens. [Site settings](../content/site.json) supply the same navigation links to the desktop and mobile menus.
- [The build](../scripts/build.mjs) stages and replaces `dist/` and generates clean routes, a sitemap, an RSS feed, 404 markup and compatibility rules. It groups events using the Oslo date at build time. The default output is noindex.
- [The local server](../scripts/serve.mjs) serves an index of build output files, sets browser security headers, supports legacy redirects and serves the error document with HTTP 404.
- [Recovery tooling](../scripts/migration/recover.py) reads the WXR and checksummed public capture without extracting or executing legacy code. Its Python dependencies are isolated from the site and its normal build.

## Security and privacy

The trust boundary starts at the WXR, captured HTML, public media, and Git content changes. These are inputs to the recovery or build tools. The recovery tool rejects unexpected ZIP members and XML DTDs, turns legacy markup into a limited content representation, and only decodes known photo formats with size limits. The build rejects unknown tags and attributes, unsafe links and paths, then serializes safe text. Generated pages include a restrictive CSP and load images and CSS from the same origin. Forms, tracking, comments, account data and executable WordPress material are excluded. GitHub Actions use pinned actions and read-only repository contents.

Photos are re-encoded without embedded EXIF, ICC or XMP metadata. Their pixels can still identify people or places. The source context, rights of original photos, testimonial permissions and any historic personal information need ongoing editorial review. Public contact sends the visitor to their mail client. Hosting logs and inbox handling still require a real policy and retention rules. Use the [cutover runbook](cutover.md) for header and privacy qualification.

The Ruck Clubs page is the only route that permits an external frame in its CSP. Its map preview is served locally. A same-origin script creates the sandboxed My Ruck Club frame on request, and the direct link remains available without scripts. The event programme Q&As and Privacy Policy sections use native disclosures that work with scripts disabled. Funding providers and event services open by link.
