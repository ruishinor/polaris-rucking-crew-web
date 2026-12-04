# Current checkpoint

The integrated static replacement was merged in [PR #2](https://github.com/ruishinor/polaris-rucking-crew-web/pull/2). The homepage, About and site-wide layout revisions are on `migration/restore-legacy-layout`. This branch is local while the GitHub repository remains linked to Vercel and deployment is outside the authorization. A local build produces 55 content and archive pages. Run `npm run dev` for local review.

Local verification includes deterministic rebuilds, content and pathname validation, saved sitemap parity, internal links, image derivatives, legacy redirects, HTTP 404, keyboard navigation, and Chromium journeys on desktop and mobile. See the [visual verification](../design-qa.md) and PR for the exact results. GitHub Actions passed for the foundation on `main`. Checks for the layout revision ran locally.

The review branch restores the owner-supplied Funding and Privacy copy and includes the 2025 Polaris Way archive, Events dropdown, event interest links, and article credits.

The Home page pairs the collages below the mission. Its community collage uses the published artwork with a CSS glow because the named image and placement reference were unavailable in the workspace. About groups the founder, story and gear copy in one column, with the Year One poster alongside it and one subdued community collage beside the final section. The compact Ruck Clubs map preview has a load button and a direct provider link. The two event programmes and Privacy Policy have independently expandable sections. Testimonials, Blog, Funding & Support and Privacy Policy have visible mastheads.

The Saturday Ruck reuses the owner-supplied Pixel Forest cover on the event card and activity page. The Volunteering header uses the group photo supplied as `Skjermbilde 2026-12-04 094517.png` in the same ZIP. Both covers are served as responsive WebP variants.

The page audit passed `npm run build`, all 11 `npm test` checks, and `tests/browser.py` in Chromium at 1440, 820, 390 and 320 CSS pixels. Local checks covered the shared event cover, About collage count and opacity, independent keyboard disclosures with scripts disabled, and map loading with a mocked provider response. The 40 Privacy Policy headings and paragraphs were preserved verbatim.

Standard interior pages now use one template for header and content alignment. The 55-page build and all 11 Node tests passed. Chromium checked shared geometry at four widths, with axe checks at desktop and phone widths. A separate measurement sweep confirmed the ten pictured routes align at eight widths from 320 to 1440 CSS pixels.

The navigation follows the owner's dark reference with white condensed type and a Home link. The current-page marker and the accent on solid headers share the same red. The mobile menu closes with Escape and returns focus to the toggle. Text-only headers fit their content, and mobile photo headers place readable copy beneath a shallow image crop. At 390 CSS pixels, the Events header measures 144 pixels tall, down from 248.

Home uses the 798 × 546 photo from the owner's `home-header.zip`, served in two WebP sizes. Special Events follows The Community in the first column, and Sponsors & Funding sits alongside on wider screens. The new Home is about 730 CSS pixels shorter at a viewport width of 1440. Article cards lead with their titles and bylines, and the review capped the line length of long desktop paragraphs.

The final review built all 55 pages and passed all 11 Node tests. The Chromium sweep checked every page at 320, 390, 820 and 1440 CSS pixels for horizontal overflow and image loading. It found no issues. Automated axe checks on all pages at 390 and 1440 reported no violations in the selected WCAG A and AA rules.

The navbar uses the supplied crew logo beside the crew name and tagline. The entire lockup links to Home. Article headings and cards use the supplied circular Alexander Holf portrait, the display author, an estimated reading time based on 225 words per minute, and the publication date. The build and all 11 Node tests passed. Chromium confirmed the previous nav height at eight widths from 320 to 1920 CSS pixels and verified all eight article bylines at desktop and phone widths.

The navbar now has about 12.5% less space above and below its contents, and the tagline is centered under the crew name. The owner's recording showed the desktop links wrapping while the heading font loaded. The site preloads its fonts and uses a width-adjusted navbar fallback. Chromium held the fonts during navigation at nine widths from 320 to 1920 CSS pixels and confirmed the navbar kept its height and the desktop menu stayed on one row. Chromium's browser journeys with axe and all 11 Node tests passed. The owner recorded the issue in Edge on Windows, and verification ran in Chromium on Linux.

The desktop navbar and homepage hero follow the owner's 80% zoom reference at normal zoom. The full desktop menu appears from 1152 CSS pixels at default font settings. The tagline shares the crew name's horizontal center. About opens with the two supplied founder photos and shows the two photos from the replacement `how-much-weight-really.zip` above the weight section. Desktop keeps two columns and both founder photos fit in the opening view at 320 and 390 CSS pixels. Chromium compared the previous and current home geometry at widths corresponding to the reference and checked navbar geometry with the web fonts loaded and blocked. A clean local build renders 55 pages.

The two smaller source artifacts and live public reads establish the available migration coverage. The two larger archives exceed the transfer limit. Full source reconciliation and isolated backup restoration remain open. The owner still needs to confirm the meeting details, photo and testimonial permissions, donation and subscription continuity, old custom-domain email, and provider-specific release requirements. See the [inventory](migration-inventory.md), [roadmap](10-roadmap/checkpoint.md) and [cutover runbook](cutover.md).

This work produced a local, noindex build. No public hosting, domain, DNS, email, or production changes were made.
