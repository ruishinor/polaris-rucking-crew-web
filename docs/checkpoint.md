# Current checkpoint

The integrated static replacement was merged in [PR #2](https://github.com/ruishinor/polaris-rucking-crew-web/pull/2). The homepage, About and site-wide layout revisions are on `migration/restore-legacy-layout`. This branch is local while the GitHub repository remains linked to Vercel and deployment is outside the authorization. A local build produces 54 content and archive pages from the reviewed public migration. Run `npm run dev` for local review.

Local verification includes deterministic rebuilds, content and pathname validation, saved sitemap parity, internal links, image derivatives, legacy redirects, HTTP 404, keyboard navigation, and Chromium journeys on desktop and mobile. See the [visual verification](../design-qa.md) and PR for the exact results. GitHub Actions passed for the foundation on `main`. Checks for the layout revision ran locally.

The current revision fixes the Events dropdown, restores the on-demand Ruck Clubs map and verified funding links, and adds event previews with email interest links. The original public event URLs are preserved.

The two smaller source artifacts and live public reads establish the available migration coverage. The two larger archives exceed the transfer limit. Full source reconciliation and isolated backup restoration remain open. The owner still needs to confirm the meeting details, photo and testimonial permissions, donation and subscription continuity, old custom-domain email, and provider-specific release requirements. See the [inventory](migration-inventory.md), [roadmap](10-roadmap/checkpoint.md) and [cutover runbook](cutover.md).

This work produced a local, noindex build. No public hosting, domain, DNS, email, or production changes were made.
