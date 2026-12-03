# Hosting-independent cutover runbook

This is the handoff for a future owner-authorized release. The repository builds a directory of static files and does not require WordPress or a particular host.

## Before accepting a host or cancelling PRO ISP

1. Confirm the expiry date and exactly which website, DNS, registration and email services the current agreement covers. Verify who owns both domains, their registrar accounts, renewal settings, recovery contacts and control of the authoritative nameservers.
2. Export a protected copy of both DNS zones. Inventory existing A, AAAA, CNAME, CAA, MX, TXT and DNSSEC settings. Preserve mailbox, forwarding and catch-all arrangements and all email authentication records. Test inbound and outbound mail separately and confirm who monitors the old custom-domain address and the published Gmail address.
3. Verify the full backup can be decrypted and restored into a private isolated WordPress instance. Retain WXR, approved media originals, database and files in owner-controlled storage outside Git. Keep prior DNS values, credentials, a release artifact and the ability to restore the former service. Document the archive custodian and recovery access.
4. Obtain editorial approval for the Saturday meeting details, historical events, photos, testimonial permissions and support options. Decide whether to retire or re-establish subscriptions and comments. Review the privacy notice with the actual controller, contact handling, hosting logs, retention and external services. Existing subscriber data requires a separate authorized handling process.
5. Confirm accessibility obligations and test with assistive technology. The Norwegian regulator includes voluntary associations when their Norway-facing website is a main channel for ordinary activities. That description appears to fit Polaris. Check the applicable private or voluntary sector minimum criteria with the owner. WCAG 2.2 AA remains the engineering target. [Norwegian regulator’s scope and requirements](https://www.uutilsynet.no/regelverk/kva-seier-forskrifta/153)
6. Select a host that supports HTTPS for both existing domains, static directory indexes, redirects with path and query matching, and a custom HTTP 404. Review region, logs, uptime, costs, recovery, ownership and access before purchasing or authorizing a cutover.

## Stage and qualify the build

- Build from the approved Git revision with `npm test` and `npm run build`. Serve only `dist/` and keep staging access restricted. A noindex directive is only a crawler instruction.
- Serve `/path/` from `/path/index.html`. Normalize slashless versions with a permanent redirect. Map the entries in `dist/redirects.json` to permanent redirects, including old media and query-based WordPress paths. The generated HTML fallback serves known page redirects on simple hosts. Media redirects, query matching and the HTTP 404 status need host configuration. Disable directory listings and serve `404.html` with status 404 for unmatched URLs.
- Issue and test TLS for `polarisruckingcrew.com` and `polarisruckingcrew.no`, plus supported www aliases. Configure the aliases to redirect to the .com canonical host while retaining the requested path and query. Verify any old URL can reach its specific destination without looping.
- Set response headers for the public asset. Use the CSP in [site.mjs](../src/site.mjs) with `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, a referrer policy and a permissions policy. Match the route-specific `frame-src https://www.myruck.club` on `/ruck-clubs/` so the response header and HTML policy both allow the requested map. Consider HSTS only after verifying HTTPS on the selected host and affected names. Ensure MIME types, caching, error responses and the sitemap match the release. Confirm the future host's privacy and logging behavior.
- Smoke-test the home, first Saturday journey, article and event archives, one historical event, external video and directory links, representative legacy redirects, RSS, XML sitemap, image loading and error pages. Check keyboard, screen readers, mobile layouts and zoom on representative devices. Test outbound and inbound email separately.

## Owner-authorized cutover and rollback

Record the revision, artifact checksum, prior and proposed DNS records, contact for the cutover, verification window and rollback target. Reserve enough overlap with PRO ISP to verify rollback before cancellation. For the approved public release, build with `npm run build -- --indexable` and verify both the host headers and the built robots directives allow indexing only on the canonical public site.

Change only approved web-serving records during the scheduled window. Confirm HTTPS, aliases and preserved routes from an external network before announcing release. Track availability, certificate expiry, broken inbound paths and successful inbox delivery. If a critical path, HTTPS or email fails, restore the previous artifact or approved web records, validate both domains and mail again, and document the incident. Keep renewal, access review, backup restoration and periodic visitor checks assigned to a named association maintainer.
