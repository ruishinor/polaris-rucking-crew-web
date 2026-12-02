# Migration roadmap and release gates

- M0: establish canonical governance, scope and migration plan; reconcile GitHub state.
- M1: implement portable static website foundation with accessible navigation, newcomer journey, route/content model and repeatable tests.
- M2: secure source recovery: WordPress WXR, full database and files backup stored outside Git; enumerate published pages, posts, event/custom types, media, redirects, feeds, metadata and integrations. Confirm ownership, export integrity and restoration. Public inventory is not a complete backup.
- M3: migrate approved original text, media, articles, calendar, directory, volunteer and support pages; verify all legacy paths and editorial accuracy. Preserve old event dates as archives. Check rights and testimonial consent; do not import private records.
- M4: decide subscriptions, comments and contact continuity; validate actual processing, hosting region, retention, privacy notice, consent requirements and external destinations. No silent removal of functioning features at cutover.
- M5: integrated acceptance: build, URL/link parity, mobile and desktop browser review, keyboard, accessibility, images, metadata, performance, error pages and rollback. Confirm editor maintenance workflow.
- M6: owner-approved release only: verify contract deadline, renewal and registrar ownership for both domains, DNS zone and email records, target hosting, TLS, redirects, backups, rollback and smoke checks. No Vercel, DNS, registrar or cancellation changes in current assignment.

Each gate needs revision-bound evidence. A partial candidate or successful build is not a completed migration. Work on independent tasks when blocked; revisit when prerequisites change.
