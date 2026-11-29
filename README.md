# vinayakmokashi.github.io

Source for [vinayakmokashi.github.io](https://vinayakmokashi.github.io), Vinayak Mokashi's portfolio: ML and LLM systems that show their work.

Every figure on the site links to an evidence card with its source file and commit. The figures live in `src/data/claims.json`; the case studies are in `src/content/case-studies/`.

## Build

Requires Node 24 (see `.nvmrc`).

```bash
npm ci
npm run build              # static site in dist/
node scripts/check-site.mjs  # pre-publish checks on dist/ and the source tree
npm run preview            # serve dist/ at http://localhost:4321
```

`ask/` holds the "Ask this site" Worker (Cloudflare Workers AI). It is optional: without `PUBLIC_ASK_URL` at build time the Ask buttons stay hidden.

## License

Code: MIT (see `LICENSE`). Writing, images and photographs: © Vinayak Mokashi, all rights reserved.
