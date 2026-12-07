# Voxel portfolio

A portfolio you explore: a voxel island builds itself, then you orbit, pan and zoom around it.
Every repo pinned on the GitHub profile is a house with its name on a sign (roof colour = main language);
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

Everything personal is in `src/content.js`: bio, links, journey, which repos are hidden,
and descriptions that override GitHub's.

Projects come from GitHub. `npm run build` (or `npm run fetch:github`) saves a snapshot
to `src/data/github.json`; the site only reads that file. The houses are the repos pinned
on the profile, in pin order. GitHub only lists pins through its GraphQL API, which needs
a token: the deploy uses the workflow's `GITHUB_TOKEN`, and locally run
`GITHUB_TOKEN=$(gh auth token) npm run fetch:github`. Without a token the previous pinned
list is kept; with no pinned repos at all, `featured` in `content.js` picks the houses.
The site rebuilds daily, so a newly pinned repo gets its house within a day.

Every visit grows a new random island. It always has a house per project, the lighthouse,
the flag on the summit, the pier and boat, and the mailbox: seeds that can't fit them all
are skipped. Set `seed` in `content.js` to always show the same island, or add
`?seed=1234` to the URL.

## Deploy

`npm run build` writes a static site to `dist/`. Any static host works
(GitHub Pages, Netlify, Vercel, Cloudflare Pages).

## Credits

- Envelope sprites (`public/letter/envelope-*.png`, recoloured): [Envelope](https://opengameart.org/content/envelope) by Jordan Irwin (AntumDeluge), [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Letter paper (`public/letter/paper.webp`, resized): [Paper-Textures (seamless)](https://opengameart.org/node/24778) by Leschge, CC0.
