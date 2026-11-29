import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const COMMENT_MARKER = '<!-- man2o4ah-pr-review -->';

export function revisionKey(pr) {
  return createHash('sha256')
    .update(JSON.stringify([pr.head.sha, pr.base.sha, pr.base.ref, pr.title, pr.body]))
    .digest('hex');
}

export function assertTeamPr(pr, repository) {
  if (pr.state !== 'open' || pr.head.repo?.full_name !== repository) {
    throw new Error('Review requires an open PR from a branch in this repository');
  }
  for (const sha of [pr.head.sha, pr.base.sha]) {
    if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid PR revision');
  }
}

export function createApi(token) {
  if (!token) throw new Error('GH_TOKEN is required for GitHub evidence/publication');
  async function response(method, endpoint, body) {
    const url = new URL(endpoint, 'https://api.github.com');
    if (url.origin !== 'https://api.github.com') throw new Error('Invalid GitHub API origin');
    const result = await fetch(url, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!result.ok) {
      throw new Error(`GitHub API ${method} ${url.pathname} failed (${result.status})`);
    }
    return result;
  }
  return {
    async request(method, endpoint, body) {
      return (await response(method, endpoint, body)).json();
    },
    async pages(endpoint, field) {
      let next = `${endpoint}${endpoint.includes('?') ? '&' : '?'}per_page=100`;
      const items = [];
      while (next) {
        const result = await response('GET', next);
        const data = await result.json();
        const page = field ? data[field] : data;
        if (!Array.isArray(page)) throw new Error(`Invalid API list: ${endpoint}`);
        items.push(...page);
        next = result.headers.get('link')?.match(/<([^>]+)>;\s*rel="next"/)?.[1];
      }
      return items;
    },
  };
}

export async function snapshot(sha, directory, repositoryRoot = process.cwd()) {
  const options = { cwd: repositoryRoot, maxBuffer: 128 * 1024 * 1024 };
  const tree = execFileSync('git', ['ls-tree', '-rz', '--full-tree', sha], options)
    .toString('utf8').split('\0').filter(Boolean)
    .map((entry) => {
      const match = entry.match(/^(\d+) (\w+) ([a-f0-9]{40})\t([\s\S]+)$/);
      if (!match) throw new Error('Invalid Git tree entry');
      return { mode: match[1], type: match[2], oid: match[3], name: match[4] };
    });
  const files = tree.filter((entry) =>
    entry.type === 'blob' && ['100644', '100755'].includes(entry.mode));
  const blobs = execFileSync('git', ['cat-file', '--batch'], {
    ...options,
    input: files.map((entry) => entry.oid).join('\n') + '\n',
  });
  let offset = 0;
  for (const file of files) {
    const end = blobs.indexOf(10, offset);
    const header = blobs.subarray(offset, end).toString('ascii').split(' ');
    const size = Number(header[2]);
    if (end < offset || header[0] !== file.oid || header[1] !== 'blob' ||
        !Number.isSafeInteger(size) || size < 0 || end + size + 1 >= blobs.length) {
      throw new Error('Incomplete Git snapshot');
    }
    const target = path.resolve(directory, ...file.name.split('/'));
    if (!target.startsWith(path.resolve(directory) + path.sep)) {
      throw new Error('Snapshot path escapes its directory');
    }
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, blobs.subarray(end + 1, end + 1 + size));
    offset = end + size + 2;
  }
  return tree.filter((entry) => !files.includes(entry)).map((entry) => entry.name);
}

export function validateSummary(body) {
  if (!body.trim() || body.length > 60000 ||
      !/^### Pre-merge review:/m.test(body) ||
      !/\*\*Outcome: (Changes needed|Not ready|No blocking findings)\*\*/.test(body) ||
      !body.includes('**Validation:**') || !body.includes('**Merge gates:**') ||
      body.includes(COMMENT_MARKER) || body.includes('```')) {
    throw new Error('Copilot output does not match the required review summary');
  }
  if (/(?:github_pat_|gh[pousr]_|mongodb(?:\+srv)?:\/\/)/i.test(body)) {
    throw new Error('Possible credential in review output; comment not published');
  }
}

export async function publishReview({ repository, number, key, headSha, summary, api }) {
  validateSummary(summary);
  const prPath = `/repos/${repository}/pulls/${number}`;
  async function assertCurrent() {
    const pr = await api.request('GET', prPath);
    assertTeamPr(pr, repository);
    if (revisionKey(pr) !== key || pr.head.sha !== headSha) {
      throw new Error('PR changed since review; stale summary not published');
    }
  }
  await assertCurrent();
  const comments = await api.pages(`/repos/${repository}/issues/${number}/comments`);
  const existing = comments.find((comment) =>
    comment.user?.login === 'github-actions[bot]' && comment.body?.includes(COMMENT_MARKER));
  const body = `${summary.trim()}\n\nReviewed head: \`${headSha}\`.\n${COMMENT_MARKER}\n<!-- revision=${key} -->`;
  await assertCurrent();
  if (existing?.body === body) return existing.html_url;
  const published = existing
    ? await api.request('PATCH', `/repos/${repository}/issues/comments/${existing.id}`, { body })
    : await api.request('POST', `/repos/${repository}/issues/${number}/comments`, { body });
  const verified = await api.request('GET', `/repos/${repository}/issues/comments/${published.id}`);
  if (verified.body !== body || verified.user?.login !== 'github-actions[bot]') {
    throw new Error('Review publication could not be verified; do not blindly retry');
  }
  return verified.html_url;
}

async function prepare(repository, number, directory, api) {
  const prPath = `/repos/${repository}/pulls/${number}`;
  const pr = await api.request('GET', prPath);
  assertTeamPr(pr, repository);
  const key = revisionKey(pr);
  const [files, commits, comments, reviews, threads, checks, statuses] = await Promise.all([
    api.pages(`${prPath}/files`),
    api.pages(`${prPath}/commits`),
    api.pages(`/repos/${repository}/issues/${number}/comments`),
    api.pages(`${prPath}/reviews`),
    api.pages(`${prPath}/comments`),
    api.pages(`/repos/${repository}/commits/${pr.head.sha}/check-runs`, 'check_runs'),
    api.pages(`/repos/${repository}/commits/${pr.head.sha}/statuses`),
  ]);
  const evidenceGaps = [];
  if (files.length !== pr.changed_files) {
    throw new Error('GitHub changed-file list is incomplete; review not started');
  }
  if (commits.length !== pr.commits) {
    throw new Error('GitHub commit list is incomplete; review not started');
  }
  const commitPatches = await Promise.all(commits.map(async (commit) => ({
    sha: commit.sha,
    message: commit.commit.message,
    files: await api.pages(`/repos/${repository}/commits/${commit.sha}`, 'files'),
  })));
  const ticket = pr.head.ref.match(/^[^/]+\/([A-Z]+-\d+[a-z]?)(?:-|$)/)?.[1]
    ?? pr.title.match(/^([A-Z]+-\d+[a-z]?):/)?.[1];
  const issues = [];
  if (ticket) {
    const query = encodeURIComponent(`repo:${repository} is:issue in:title ${ticket}`);
    const matches = await api.pages(`/search/issues?q=${query}`, 'items');
    const exact = matches.filter((issue) => issue.title.startsWith(`${ticket}:`));
    if (exact.length === 1) {
      issues.push(await api.request('GET', `/repos/${repository}/issues/${exact[0].number}`));
    } else {
      evidenceGaps.push(`Ticket ${ticket}: expected one matching issue, found ${exact.length}`);
    }
  } else {
    evidenceGaps.push('No ticket key could be resolved from the branch/title');
  }
  if (checks.length === 0 && statuses.length === 0) evidenceGaps.push('No CI results available');
  for (const commit of commitPatches) {
    if (commit.files.length >= 3000) evidenceGaps.push(`Commit ${commit.sha}: GitHub's file-list limit may hide changes`);
  }

  // Fetch objects only; snapshot bytes without checkout, hooks or symlinks.
  execFileSync('git', ['fetch', '--no-tags', 'origin', pr.base.sha, pr.head.sha], { stdio: 'pipe' });
  await mkdir(directory, { recursive: true });
  for (const [name, sha] of [['base', pr.base.sha], ['head', pr.head.sha]]) {
    const omitted = await snapshot(sha, path.join(directory, name));
    if (omitted.length) evidenceGaps.push(`${name}: symlinks/submodules omitted: ${omitted.join(', ')}`);
  }
  const skillPath = path.join('.github', 'skills', 'man2o4ah-pr-review', 'SKILL.md');
  await mkdir(path.join(directory, path.dirname(skillPath)), { recursive: true });
  await copyFile(skillPath, path.join(directory, skillPath));
  const current = await api.request('GET', prPath);
  assertTeamPr(current, repository);
  if (revisionKey(current) !== key) throw new Error('PR changed while collecting evidence; wait for the newest run');
  await writeFile(path.join(directory, 'review.json'), JSON.stringify({
    repository, number, key, headSha: pr.head.sha, baseSha: pr.base.sha,
    collectedAt: new Date().toISOString(), pr, files, commitPatches,
    issues, comments, reviews, threads, checks, statuses, evidenceGaps,
    validationLimitations: ['Local application tests not run', 'CI logs and coverage artifacts not collected'],
  }, null, 2));
  console.log(`Prepared evidence for PR #${number} at ${pr.head.sha}`);
}

async function main() {
  const { GITHUB_REPOSITORY: repository, PR_NUMBER, REVIEW_DIR: directory, GH_TOKEN } = process.env;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository ?? '') ||
      !/^[1-9]\d*$/.test(PR_NUMBER ?? '') || !directory || !path.isAbsolute(directory)) {
    throw new Error('GITHUB_REPOSITORY, PR_NUMBER and an absolute REVIEW_DIR are required');
  }
  const api = createApi(GH_TOKEN);
  if (process.argv[2] === 'prepare') {
    await prepare(repository, Number(PR_NUMBER), directory, api);
  } else if (process.argv[2] === 'publish') {
    const review = JSON.parse(await readFile(path.join(directory, 'review.json'), 'utf8'));
    if (review.repository !== repository || review.number !== Number(PR_NUMBER)) {
      throw new Error('Review inputs do not match the triggering repository/PR');
    }
    const summary = await readFile(path.join(directory, 'summary.md'), 'utf8');
    const url = await publishReview({ ...review, summary, api });
    console.log(`Verified review comment: ${url}`);
  } else {
    throw new Error('Expected prepare or publish command');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}
