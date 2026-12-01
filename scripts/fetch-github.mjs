// Pulls public repos for the GitHub user named in src/content.js and saves a
// snapshot to src/data/github.json. The site only ever reads the snapshot, so
// it keeps working offline and never hits GitHub's rate limit at runtime.
// If the fetch fails (no network, rate limited) the previous snapshot is kept.
import { writeFile, readFile } from 'node:fs/promises';
import content from '../src/content.js';

const out = new URL('../src/data/github.json', import.meta.url);
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'voxel-portfolio-build' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function get(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${res.statusText}`);
  return res.json();
}

try {
  const user = await get(`/users/${content.github}`);
  const repos = await get(`/users/${content.github}/repos?per_page=100&sort=pushed`);
  const snapshot = {
    fetchedAt: new Date().toISOString(),
    user: { login: user.login, avatar: user.avatar_url, url: user.html_url, publicRepos: user.public_repos },
    repos: repos.filter(r => !r.fork && !r.archived).map(r => ({
      name: r.name,
      description: r.description ?? '',
      language: r.language,
      stars: r.stargazers_count,
      url: r.html_url,
      homepage: r.homepage || '',
      topics: r.topics ?? [],
      pushedAt: r.pushed_at,
      createdAt: r.created_at,
    })),
  };
  await writeFile(out, JSON.stringify(snapshot, null, 2) + '\n');
  console.log(`github: saved ${snapshot.repos.length} repos for ${content.github}`);
} catch (err) {
  const existing = await readFile(out, 'utf8').catch(() => null);
  if (!existing) {
    await writeFile(out, JSON.stringify({ fetchedAt: null, user: null, repos: [] }, null, 2) + '\n');
  }
  console.warn(`github: fetch failed (${err.message}); ${existing ? 'keeping the previous snapshot' : 'wrote an empty snapshot'}`);
}
