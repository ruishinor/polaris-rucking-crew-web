# Polaris Rucking Crew website

Private migration project for https://polarisruckingcrew.com/ and .no. Read [AGENTS.md](AGENTS.md), [scope](docs/scope.md), [architecture](docs/architecture.md) and [checkpoint](docs/checkpoint.md).

## Local candidate

Node 22 or newer; no package installation required. Run `npm test` and `npm run build` from a fresh checkout. Serve the generated `dist/` directory using a local static server (for example `python -m http.server 8000 --directory dist`) and open http://localhost:8000/. Remove or move the previous generated dist manually before rebuilding; the build refuses an existing output directory.

Content in `content/pages.json` is draft summary material, not the original WordPress archive. All pages are deliberately noindex and marked as development previews. Do not deploy or point DNS at this candidate. No live deployment, domain transfer or hosting cancellation is authorized.
