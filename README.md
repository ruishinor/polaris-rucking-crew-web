# Polaris Rucking Crew

The GitHub source for the Polaris Rucking Crew website. It builds self-contained static HTML, CSS and images with Node.js 22 or later.

## Review locally

```sh
npm run dev
```

Open [http://127.0.0.1:3000/](http://127.0.0.1:3000/). The command rebuilds the site and starts a loopback preview with the legacy redirects and a real 404 response. After editing content, restart it to refresh the preview. There is no install step for the site.

```sh
npm test
npm run build
```

The generated site is in `dist/`. A normal build asks crawlers not to index it. See [content maintenance](docs/content-maintenance.md) to edit the site, the [source inventory](docs/migration-inventory.md) to trace the migration, and the [cutover runbook](docs/cutover.md) for release prerequisites. The [checkpoint](docs/checkpoint.md) records qualification status.
