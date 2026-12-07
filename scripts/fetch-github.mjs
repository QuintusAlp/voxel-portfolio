// Pulls public repos for the GitHub user named in src/content.js and saves a
// snapshot to src/data/github.json. The site only ever reads the snapshot, so
// it keeps working offline and never hits GitHub's rate limit at runtime.
// If the fetch fails (no network, rate limited) the previous snapshot is kept.
// Pinned repos (one house each) come from the GraphQL API, which needs a token:
// GITHUB_TOKEN in CI, or locally `GITHUB_TOKEN=$(gh auth token) npm run fetch:github`.
// Without one, the pinned list from the previous snapshot is kept.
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

const repo = r => ({
  name: r.name,
  description: r.description ?? '',
  language: r.language,
  stars: r.stargazers_count,
  url: r.html_url,
  homepage: r.homepage || '',
  topics: r.topics ?? [],
  pushedAt: r.pushed_at,
  createdAt: r.created_at,
});

// The profile's pinned repos, in pin order, in the same shape as `repos`.
// A pinned repo can belong to someone else (a team project), so each carries its own data.
async function pinned() {
  if (!headers.Authorization) throw new Error('no GITHUB_TOKEN');
  const query = `query($login: String!) { user(login: $login) { pinnedItems(first: 6, types: REPOSITORY) { nodes { ... on Repository {
    name description url homepageUrl stargazerCount pushedAt createdAt
    primaryLanguage { name } repositoryTopics(first: 20) { nodes { topic { name } } } } } } } }`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers, body: JSON.stringify({ query, variables: { login: content.github } }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors) throw new Error(body.errors?.[0]?.message ?? `${res.status} ${res.statusText}`);
  return body.data.user.pinnedItems.nodes.map(r => repo({
    name: r.name, description: r.description, language: r.primaryLanguage?.name ?? null,
    stargazers_count: r.stargazerCount, html_url: r.url, homepage: r.homepageUrl,
    topics: r.repositoryTopics.nodes.map(t => t.topic.name), pushed_at: r.pushedAt, created_at: r.createdAt,
  }));
}

const existing = await readFile(out, 'utf8').then(JSON.parse).catch(() => null);

try {
  const user = await get(`/users/${content.github}`);
  const repos = await get(`/users/${content.github}/repos?per_page=100&sort=pushed`);
  const snapshot = {
    fetchedAt: new Date().toISOString(),
    user: { login: user.login, avatar: user.avatar_url, url: user.html_url, publicRepos: user.public_repos },
    pinned: await pinned().catch(err => {
      console.warn(`github: pinned repos not fetched (${err.message}); keeping the previous list`);
      return existing?.pinned ?? [];
    }),
    repos: repos.filter(r => !r.fork && !r.archived).map(repo),
  };
  await writeFile(out, JSON.stringify(snapshot, null, 2) + '\n');
  console.log(`github: saved ${snapshot.repos.length} repos and ${snapshot.pinned.length} pinned for ${content.github}`);
} catch (err) {
  if (!existing) {
    await writeFile(out, JSON.stringify({ fetchedAt: null, user: null, pinned: [], repos: [] }, null, 2) + '\n');
  }
  console.warn(`github: fetch failed (${err.message}); ${existing ? 'keeping the previous snapshot' : 'wrote an empty snapshot'}`);
}
