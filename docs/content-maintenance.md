# Content maintenance

Use a GitHub branch and pull request for edits. For a short change, open the appropriate JSON file in GitHub and use its edit button. For a change to several pages or images, use a local checkout with Node.js 22 or later. The default build and preview require no dependencies.

| Task | Where to make the change |
| --- | --- |
| Correct a page or photo caption | Find its file under [content/entries](../content/entries). |
| Change the Saturday meeting time, place, gear or cost | Edit `weekly` in [site.json](../content/site.json). The home and Saturday pages use the same fields. Add an optional `notice` string for a one-off change. Remove it when the change expires. |
| Change the crew's email or social links | Edit [site.json](../content/site.json). The contact links and footer update together. |
| Update the footer's organization details | Edit `identity` in [site.json](../content/site.json). |
| Change the homepage testimonial selection | Edit `homeTestimonials` in [site.json](../content/site.json). Each entry links to the corresponding `id` in [testimonials.json](../content/entries/testimonials.json). Confirm permission for any new quote before publishing it. |
| Change navigation | Edit the label and path pairs in `nav`, `eventNav` or `footer` in [site.json](../content/site.json). |
| Publish an article | Copy an existing article file. Give it a unique path, title, description, `published` date, author, category slugs, tag slugs and body. The index, archives and feed update on build. |
| Add or update a special event | Copy an event file. Set `kind` to `event`, set `startDate` and optional `endDate` in local Oslo dates, and fill in `venue` and the event details. Put the meeting time and any registration link in the body. |
| Archive an event | Keep its file and URL. A build on the day after its last Oslo calendar day moves it to Past Events. Arrange a rebuild after scheduled events if you publish only occasionally. Remove an expired sign-up link from the event body in the same edit. |
| Change a published path | Prefer the original path. For a new page that's since moved, add the old path and target to `redirects` in [site.json](../content/site.json) and update links. The validator keeps source inventory routes in place. |

## Write the body

Each line below is a body block. Keep regular text in quotes and use JSON escaping for double quotes inside it. Headings start at `h2` since the page title supplies the first heading.

```json
[
  ["h2", "Meeting point"],
  ["p", "Bring water and ", ["strong", "sturdy shoes"], "."],
  ["p", ["a", {"href": "/contact/"}, "Ask the crew about loan gear"]],
  ["ul", ["li", "Water"], ["li", "Backpack"]]
]
```

Use `YYYY-MM-DD` for dates, a lowercase hyphenated slug and the final slash on page paths. Keep each heading or paragraph on a separate line in the source. Internal links can include a fragment when the destination supplies that ID. Use HTTPS for external links. The build reports unsupported tags, broken links, duplicate paths and missing images.

For Norwegian prose, use `{"lang": "nb"}` as the second item in the block. Use `strong` and `em` for emphasis. Raw HTML written into a string will appear as text.

## Add photographs

1. Use a photograph the crew has permission to publish. Keep the original in the private archive and verify any attribution.
2. Export a WebP image and strip embedded metadata. Provide width and height and, when useful, export a smaller derivative for mobile. Put the exported files in [content/media](../content/media).
3. Add a record to [media.json](../content/media.json) with a unique key such as `asset:december-ruck`. List the file names and pixel dimensions in `variants` from smallest to largest.
4. Add a figure to the body with a short alt description for an informative photo and a caption for context or credit. For an article lead image use the key in `image` and its description in `imageAlt`.

```json
["figure", ["img", {"src": "asset:december-ruck", "alt": "The crew walking along the waterfront"}], ["figcaption", "Saturday Ruck, Oslo. Photo by Polaris Rucking Crew."]]
```

## Preview and recover

Run `npm test` and `npm run dev`. Read the affected page in the browser, check the navigation on a narrow window, and click each changed link. Preview on a feature branch before merging. If an error reaches the main branch, open a revert pull request, validate it and rebuild the last accepted version. Keep an independent copy of the current published build and original materials for recovery.
