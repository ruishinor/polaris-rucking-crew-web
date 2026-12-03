# Visual verification

The reference is the public WordPress homepage and About page captured during the audit, alongside the owner’s screenshots. I compared the revised site at matching viewport sizes in Chromium. The WordPress captures used public HTML and styles with legacy scripts disabled. The owner’s screenshots show the active testimonial carousel, joining steps, and lower-page sections.

| View | Finding in the audit | Verified revision |
| --- | --- | --- |
| Homepage hero | At 820 CSS px, the 48 px title fit on one line and the button sat 132 px above the reference. | At 820 px the 70 px title wraps over two lines, the photograph uses the source framing, and the button is at y587 in both captures. The 1440 px title stays on one line and the 390 px title stays on two. |
| Testimonials and Saturday steps | The homepage showed a single shortened quote and an information strip. | Four attributed excerpts have previous and next buttons, position indicators and links to the matching full quote. The controls leave space around the text and preserve keyboard focus. All four quotes are visible without JavaScript. The three original illustrated steps use the local Saturday and contact pathways. |
| Homepage content and media | Concept and Mission and Community and Special Events had been flattened into a single column. | Both pairs are arranged side by side on desktop and stack on narrow screens. The Concept has three grouped items and the Year One poster is centered with rounded corners. Its alternative text includes the figures. |
| About | The first founder photo was below y3300 at desktop width. | Four original photos appear together in a 2×2 grid beside the founder text, with the weight discussion and Year One poster below the gallery. The gallery starts at y101 at 1440 px. |
| Updates and footer | The organization details and footer grouping had been lost. | Restored About, navigation, organization details and social columns, with light text on charcoal. The updates section uses event and contact links. |

The retained differences include the local Saturday journey and supplemental contact link, more prominent footer text, four carousel positions, and links in the updates section. The withheld testimonial, newsletter form and payment destinations remain subject to the decisions in the [migration inventory](docs/migration-inventory.md).

The local build generated 54 pages and all 11 Node tests passed. Chromium journeys passed at 1440, 820, 390 and 320 CSS px, including keyboard and direct-position carousel controls, the no-script fallback, links, and the About image grid. The axe scans reported zero WCAG-tagged violations in the representative pages at desktop and 390 px. The styled comparisons and browser tests cover these pages and states.

final result: passed
