# Voxel portfolio

A portfolio you explore: a voxel island builds itself, then you orbit, pan and zoom around it.
Every featured GitHub repo is a house with its name on a sign (roof colour = main language);
click a house to open the repo. The lighthouse carries a **Profile** sign and opens the GitHub
profile. The nav bar flies the camera to each place: About (lighthouse), Projects (village, with
◀ ▶ to step through houses), Skills (summit flag), Journey (pier and boat), Contact (mailbox).
**Sunset** switches the time of day.

## Run it

```bash
npm install
npm run dev
```

## Edit the content

Everything personal is in `src/content.js`: bio, links, journey, which repos get a
house (`featured`, max 8), which are hidden, and descriptions that override GitHub's.

Projects come from GitHub. `npm run build` (or `npm run fetch:github`) saves a snapshot
to `src/data/github.json`; the site only reads that file. Set `GITHUB_TOKEN` if you hit
the API rate limit.

`seed` picks the island. If an island can't fit every featured house, the site steps to
the next seed that does (the footer shows which one it used).

## Deploy

`npm run build` writes a static site to `dist/`. Any static host works
(GitHub Pages, Netlify, Vercel, Cloudflare Pages).

## Credits

- Envelope sprites (`public/letter/envelope-*.png`, recoloured): [Envelope](https://opengameart.org/content/envelope) by Jordan Irwin (AntumDeluge), [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Letter paper (`public/letter/paper.webp`, resized): [Paper-Textures (seamless)](https://opengameart.org/node/24778) by Leschge, CC0.
