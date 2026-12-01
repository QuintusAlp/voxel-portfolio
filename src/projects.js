// Turns the GitHub snapshot + content.js choices into what the page shows.
import snapshot from './data/github.json';
import content from './content.js';

// Roof colour of each house = the repo's main language.
export const LANG_COLORS = {
  C: 0x3f6fb0, 'C++': 0x6a4c93, TypeScript: 0x2b8a9e, JavaScript: 0xd9a43a, Python: 0xb6463a,
  Shell: 0x5f8a3e, Lua: 0x2c3e8a, HTML: 0xd8643a, CSS: 0x8a4a9c, Makefile: 0x7a6a4a,
};
const OTHER = 0x6b6f78;
export const langColor = lang => LANG_COLORS[lang] ?? OTHER;
export const hex = n => `#${n.toString(16).padStart(6, '0')}`;

export function getProjects() {
  const hidden = new Set(content.hidden.map(n => n.toLowerCase()));
  const repos = (snapshot.repos ?? [])
    .filter(r => !hidden.has(r.name.toLowerCase()))
    .map(r => ({ ...r, blurb: content.blurbs[r.name] || r.description || 'No description yet.' }));
  const byName = new Map(repos.map(r => [r.name.toLowerCase(), r]));
  const featured = content.featured.map(n => byName.get(n.toLowerCase())).filter(Boolean).slice(0, 8);
  const rest = repos.filter(r => !featured.includes(r));

  const counts = {};
  for (const r of repos) if (r.language) counts[r.language] = (counts[r.language] ?? 0) + 1;
  const languages = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name, repos]) => ({ name, repos }));

  return { featured, rest, languages, user: snapshot.user, fetchedAt: snapshot.fetchedAt };
}
