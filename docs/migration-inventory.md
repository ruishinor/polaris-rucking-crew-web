# WordPress migration inventory

Sources were reconciled on 3 December 2026. [The machine-readable inventory](../content/legacy.json) records source hashes, all published WordPress IDs and paths, captured sitemap entries and observed image aliases. [The media manifest](../content/media.json) records the fetched source paths, source byte hashes and derivative dimensions. The originals used for recovery stay outside Git.

| Source | What it established |
| --- | --- |
| WordPress WXR | 13 published pages, eight published posts, one published event and 124 attachment records. It also lists a form, navigation, theme configuration, draft entries, a venue and an organizer. Drafts, configuration, users and comments were excluded. Attachment records establish identity, not the presence of the bytes or permission to publish. |
| Public pages ZIP | 46 captured HTML responses and six sitemap files. All declared member hashes matched. It contains rendered public material and URLs with zero embedded media files. The rendered capture improves the About, gallery and testimonials recovery. |
| Owner-supplied Funding and Privacy HTML | Supplies the exact text of both pages. The HTML points to saved asset folders. Four funding graphics were recovered from the original public upload URLs. |
| Live public site | HTTPS public reads confirmed .com serves the site and .no redirects to .com. The events page showed the June 2026 event as past. The direct CACT event URL returned 404 and the substantive `/cact/` page remains the destination. Public asset reads supplied 36 images. |
| Public website source ZIP | Workspace transfer rejected it at the 32 MiB limit. Its member list and contents could not be inventoried. |
| Encrypted private hosting ZIP | Workspace transfer rejected it at the same limit. No decryption, restore, or inspection of private records took place. Validate the original in owner-controlled storage. |

## Feature decisions

| Area | Replacement |
| --- | --- |
| Home and Saturday Ruck | Original full-width photo, navigation, typography and blue call to action, with the original introduction, mission, founder and community text. The dedicated Saturday route brings together gear, accessibility, free attendance and e-mail contact. The homepage restores the three joining steps and pairs Concept with Mission and Community with Special Events. The meeting point and time appear on the published Year One poster and in a participant account. Confirm the recurring details with the crew before release. |
| About, founder and testimonials | Preserved the two-column founder layout, four-photo gallery, gear text and four attributed Norwegian testimonials. The homepage carousel links to the full quotes, and the testimonials page pairs cards on wider screens with disclosures for longer accounts. Withheld one testimonial with sensitive personal information until the contributor authorizes republication. Confirm rights to attributed quotes and photos. |
| Articles | All eight at their original URLs with WXR dates, credited authors, body copy, lists, quotations and captions. The Blog and archives reuse the source card excerpts, categories and responsive image grid. Article pages restore the full-width feature image and white content panel. RSS uses a generated feed with the old main feed path mapped to it. |
| Special events | Preserved the June 28 event and the 2026 Polaris Way programme, and the published CACT programme from May. CACT occurrence is unverified. Added links to Facebook event notices and the original June Checkin listing, labelled as past. Removed obsolete signup, email templates and calendar actions. The June source lists local times in the prose but uses UTC+0 in plugin metadata. The archive retains the prose times and uses calendar dates for sorting. |
| Funding and support | Preserved the owner-supplied published copy, including patch pricing, payment instructions and monthly support. Added locally served, linked Grasrotandelen, Spleis, PayPal and Liberapay graphics. The PayPal URL uses HTTPS and the Grasrotandelen QR decodes to the original Polaris organization number. Payment and fee information comes from the supplied snapshot. |
| Volunteering and contact | Retained original volunteer material. Contact uses the Gmail address published in the legacy footer. The footer also includes the original Oslo and Lillestrøm labels, organization number and development credit. Confirm inbox monitoring and continuity for the old custom-domain address separately. |
| Ruck club directory and videos | An attributed static My Ruck Club map preview is served locally. The interactive map loads in a sandboxed frame when the visitor requests it. The direct My Ruck Club link works without JavaScript. The four YouTube clips open on YouTube. |
| Resources | Replaced unrelated conference template content with links to the crew’s guides, directory and videos. |
| Newsletter, comments and privacy | Replaced signup entry point with activity updates and contact. Comment forms, subscriber records, consent banners and tracking were excluded. The original privacy policy is restored, with a note explaining feature availability and the optional map on this build. |
| Media and links | The initial recovery produced 81 WebP derivatives and 74 observed old image aliases. Later changes added the approved funding graphics and static map preview. A Medium-hosted body image remains outside the build pending rights review. Old image links in the generated redirect manifest target local derivatives. |
| Other WordPress surfaces | Plugin REST routes, administration, comments feeds and private drafts have no visitor equivalent. The site returns a useful 404 for unrecognized paths. Document any additional inbound URLs found in access logs or the full backup before release. |

The YouTube destinations and the externally hosted Medium link could not be confirmed from this environment. External link presence does not establish player availability or payment or account eligibility.

## Repeat the recovery

Use Python 3.12 with lxml 6.1.1 and Pillow 13.0.0, the versions used for this migration. lxml supplies tolerant HTML parsing and safe XML parser settings. Pillow decodes, bounds, reorients and re-encodes images. The files they produce are normal project inputs, so both can be replaced independently of the website.

Run from the repository in an isolated environment. Keep backups and the original-image directory access-controlled and outside the checkout.

```sh
umask 077
python3 scripts/migration/recover.py /private/polaris.xml /private/public-pages.zip \
  /private/recovery-review --originals /private/public-image-originals
```

Supply the approved media originals under year and month folders, matching the legacy uploads paths. If those bytes are missing and the public site is still available, `--fetch-public` allows bounded HTTPS GETs from its uploads directory without following redirects. Inspect new content and media before importing it, compare with the current entries, and run the site checks. Keep the handcrafted calendar and article index, Saturday, contact, resources, topics and privacy files already present in the project.

The importer computes provenance for the two available source files. Keep the originals and their checksums separately for byte-for-byte recovery. The exported site's consistency checks do not exercise restore of a full WordPress instance.

Treat the current entries and media manifest as the editorial source of truth after initial recovery. The later Funding and Privacy HTML, manually formatted article titles and credits, visual changes, funding graphics and 2025 event archive postdate the baseline importer inputs. Review any regeneration against those edits before replacing files.
