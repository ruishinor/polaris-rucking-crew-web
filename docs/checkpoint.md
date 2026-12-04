# Current checkpoint

The integrated static replacement was merged in [PR #2](https://github.com/ruishinor/polaris-rucking-crew-web/pull/2). The homepage, About and site-wide layout revisions are on `migration/restore-legacy-layout`. This branch is local while the GitHub repository remains linked to Vercel and deployment is outside the authorization. A local build produces 55 content and archive pages. Run `npm run dev` for local review.

Local verification includes deterministic rebuilds, content and pathname validation, saved sitemap parity, internal links, image derivatives, legacy redirects, HTTP 404, keyboard navigation, and Chromium journeys on desktop and mobile. See the [visual verification](../design-qa.md) and PR for the exact results. GitHub Actions passed for the foundation on `main`. Checks for the layout revision ran locally.

The review branch restores the owner-supplied Funding and Privacy copy and includes the 2025 Polaris Way archive, Events dropdown, event interest links, and article credits.

The Home page pairs the collages below the mission. Its community collage uses the published artwork with a CSS glow because the named image and placement reference were unavailable in the workspace. About groups the founder, story and gear copy in one column, with the Year One poster alongside it and one subdued community collage beside the final section. The compact Ruck Clubs map preview has a load button and a direct provider link. The two event programmes and Privacy Policy have independently expandable sections. Testimonials, Blog, Funding & Support and Privacy Policy have visible mastheads.

The Saturday Ruck reuses the owner-supplied Pixel Forest cover on the event card and activity page. The Volunteering header uses the group photo supplied as `Skjermbilde 2026-12-04 094517.png` in the same ZIP. Both covers are served as responsive WebP variants.

The page audit passed `npm run build`, all 11 `npm test` checks, and `tests/browser.py` in Chromium at 1440, 820, 390 and 320 CSS pixels. Local checks covered the shared event cover, About collage count and opacity, independent keyboard disclosures with scripts disabled, and map loading with a mocked provider response. The 40 Privacy Policy headings and paragraphs were preserved verbatim.

Standard interior pages now use one template for header and content alignment. The 55-page build and all 11 Node tests passed. Chromium checked shared geometry at four widths, with axe checks at desktop and phone widths. A separate measurement sweep confirmed the ten pictured routes align at eight widths from 320 to 1440 CSS pixels.

The navigation follows the owner's dark reference with white condensed type, a Home link and a rust-colored current-page marker. The mobile menu closes with Escape and returns focus to the toggle. Text-only headers now fit their content, and mobile photo headers place readable copy beneath a shallow image crop. At 390 CSS pixels, the Events header measures 144 pixels tall, down from 248.

The two smaller source artifacts and live public reads establish the available migration coverage. The two larger archives exceed the transfer limit. Full source reconciliation and isolated backup restoration remain open. The owner still needs to confirm the meeting details, photo and testimonial permissions, donation and subscription continuity, old custom-domain email, and provider-specific release requirements. See the [inventory](migration-inventory.md), [roadmap](10-roadmap/checkpoint.md) and [cutover runbook](cutover.md).

This work produced a local, noindex build. No public hosting, domain, DNS, email, or production changes were made.
