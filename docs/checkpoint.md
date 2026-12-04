# Current checkpoint

The integrated static replacement was merged in [PR #2](https://github.com/ruishinor/polaris-rucking-crew-web/pull/2). The homepage, About and site-wide layout revisions are on `migration/restore-legacy-layout`. This branch is local while the GitHub repository remains linked to Vercel and deployment is outside the authorization. A local build produces 55 content and archive pages. Run `npm run dev` for local review.

Local verification includes deterministic rebuilds, content and pathname validation, saved sitemap parity, internal links, image derivatives, legacy redirects, HTTP 404, keyboard navigation, and Chromium journeys on desktop and mobile. See the [visual verification](../design-qa.md) and PR for the exact results. GitHub Actions passed for the foundation on `main`. Checks for the layout revision ran locally.

The current revision restores the owner-supplied Funding and Privacy copy, adds a static map preview and 2025 Polaris Way archive, and updates the requested layouts, artwork and article credits. The Events dropdown, on-demand map and event interest links remain available.

The two smaller source artifacts and live public reads establish the available migration coverage. The two larger archives exceed the transfer limit. Full source reconciliation and isolated backup restoration remain open. The owner still needs to confirm the meeting details, photo and testimonial permissions, donation and subscription continuity, old custom-domain email, and provider-specific release requirements. See the [inventory](migration-inventory.md), [roadmap](10-roadmap/checkpoint.md) and [cutover runbook](cutover.md).

This work produced a local, noindex build. No public hosting, domain, DNS, email, or production changes were made.
