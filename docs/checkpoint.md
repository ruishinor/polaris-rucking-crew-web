# Current checkpoint

The integrated static replacement was merged in [PR #2](https://github.com/ruishinor/polaris-rucking-crew-web/pull/2). The homepage, About and site-wide layout revisions are on `migration/restore-legacy-layout`. This branch is local while the GitHub repository remains linked to Vercel and deployment is outside the authorization. A local build produces 55 content and archive pages. Run `npm run dev` for local review.

Local verification includes deterministic rebuilds, content and pathname validation, saved sitemap parity, internal links, image derivatives, legacy redirects, HTTP 404, keyboard navigation, and Chromium journeys on desktop and mobile. See the [visual verification](../design-qa.md) and PR for the exact results. GitHub Actions passed for the foundation on `main`. Checks for the layout revision ran locally.

The review branch restores the owner-supplied Funding and Privacy copy and includes the 2025 Polaris Way archive, Events dropdown, event interest links, and article credits.

The follow-up pairs the Home collages below the mission, removes the duplicate founder section, and aligns the About collages with their respective sections. The Ruck Clubs page has a photo header and labels the small map beside the club counts as a preview. The two event programmes have independently expandable Q&A entries. The Home collage uses the published artwork with a CSS glow because the named image and placement reference were unavailable in the workspace.

For the follow-up, `npm run build` generated 55 pages, `npm test` passed 11 tests, and `tests/browser.py` passed in Chromium at 1440, 820, 390, and 320 CSS pixels. The browser check covered independent keyboard toggles with JavaScript disabled and mocked the remote map response. Desktop and mobile layouts were reviewed locally.

The two smaller source artifacts and live public reads establish the available migration coverage. The two larger archives exceed the transfer limit. Full source reconciliation and isolated backup restoration remain open. The owner still needs to confirm the meeting details, photo and testimonial permissions, donation and subscription continuity, old custom-domain email, and provider-specific release requirements. See the [inventory](migration-inventory.md), [roadmap](10-roadmap/checkpoint.md) and [cutover runbook](cutover.md).

This work produced a local, noindex build. No public hosting, domain, DNS, email, or production changes were made.
