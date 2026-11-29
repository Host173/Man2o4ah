import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { COMMENT_MARKER, assertTeamPr, createApi, publishReview, revisionKey, snapshot, validateSummary } from './copilot-pr-review.mjs';

const repository = 'pierreofficial/Man2o4ah';
const pr = {
  state: 'open', title: 'PLT-03: AI setup', body: 'Review automation',
  head: { sha: 'a'.repeat(40), repo: { full_name: repository } },
  base: { sha: 'b'.repeat(40), ref: 'develop' },
};
const summary = `### Pre-merge review: PLT-03 @ aaaaaaa
**Outcome: Not ready**

No blocking issues found in the reviewed changes.
**Validation:** CI pending; Local tests not run.
**Merge gates:** Required CI and team leader approval pending.`;

function fixture(comments = [], latest = pr) {
  const writes = [];
  const published = { id: 99, user: { login: 'github-actions[bot]' }, html_url: 'https://github.com/example#issuecomment-99' };
  return {
    writes,
    api: {
      async pages() { return comments; },
      async request(method, endpoint, body) {
        if (method === 'GET' && endpoint.endsWith('/pulls/123')) return latest;
        if (method === 'GET') return published;
        writes.push({ method, endpoint, body });
        published.body = body.body;
        return published;
      },
    },
  };
}

function options(api, current = pr) {
  return { repository, number: 123, key: revisionKey(current), headSha: current.head.sha, summary, api };
}

test('creates one verified bot comment, ignoring another reviewer with the same marker', async () => {
  const { api, writes } = fixture([{ id: 10, user: { login: 'a-teammate' }, body: COMMENT_MARKER }]);
  const url = await publishReview(options(api));
  assert.equal(writes.length, 1);
  assert.equal(writes[0].method, 'POST');
  assert.match(writes[0].body.body, /Reviewed head: `a{40}`/);
  assert.equal(url, 'https://github.com/example#issuecomment-99');
});

test('metadata edit at the same SHA re-reviews and updates the existing bot comment', async () => {
  const changed = { ...pr, title: 'PLT-03: Edited acceptance criteria', body: 'Changed scope' };
  assert.notEqual(revisionKey(changed), revisionKey(pr));
  const { api, writes } = fixture([{ id: 10, user: { login: 'github-actions[bot]' }, body: COMMENT_MARKER }], changed);
  await publishReview(options(api, changed));
  assert.equal(writes.length, 1);
  assert.equal(writes[0].method, 'PATCH');
  assert.equal(writes[0].endpoint, `/repos/${repository}/issues/comments/10`);
});

test('an identical repeated summary does not create or edit a second comment', async () => {
  const first = fixture();
  const url = await publishReview(options(first.api));
  const second = fixture([{
    id: 99, user: { login: 'github-actions[bot]' },
    body: first.writes[0].body.body, html_url: url,
  }]);
  assert.equal(await publishReview(options(second.api)), url);
  assert.equal(second.writes.length, 0);
});

test('rejects both stale commits and stale metadata before writing', async () => {
  for (const latest of [
    { ...pr, head: { ...pr.head, sha: 'c'.repeat(40) } },
    { ...pr, body: 'New acceptance criteria' },
  ]) {
    const { api, writes } = fixture([], latest);
    await assert.rejects(publishReview(options(api)), /stale summary not published/);
    assert.equal(writes.length, 0);
  }
});

test('checks for changes again after fetching existing comments', async () => {
  const { api, writes } = fixture();
  api.pages = async () => {
    api.request = async () => ({ ...pr, title: 'Changed during publication' });
    return [];
  };
  await assert.rejects(publishReview(options(api)), /stale summary not published/);
  assert.equal(writes.length, 0);
});

test('rejects closed PRs and fork branches', () => {
  assert.throws(() => assertTeamPr({ ...pr, state: 'closed' }, repository), /open PR/);
  assert.throws(() => assertTeamPr({ ...pr, head: { ...pr.head, repo: { full_name: 'fork/Man2o4ah' } } }, repository), /open PR/);
});

test('does not publish malformed output or credential-shaped content', async () => {
  for (const output of ['', 'Tests passed!', `${summary}\nmongodb+srv://example.invalid`, `${summary}\ngithub_pat_example`]) {
    const { api, writes } = fixture();
    await assert.rejects(publishReview({ ...options(api), summary: output }), /summary|credential/);
    assert.equal(writes.length, 0);
  }
  assert.doesNotThrow(() => validateSummary(summary));
});

test('surfaces publication failure and never retries a possibly completed write', async () => {
  const { api, writes } = fixture();
  const request = api.request;
  api.request = async (method, endpoint, body) => {
    if (method !== 'GET') {
      writes.push({ method, endpoint, body });
      throw new Error('Connection interrupted');
    }
    return request(method, endpoint, body);
  };
  await assert.rejects(publishReview(options(api)), /Connection interrupted/);
  assert.equal(writes.length, 1);
});

test('collects every API page and rejects API failures explicitly', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(String(url));
    return calls.length === 1
      ? new Response(JSON.stringify([{ id: 1 }]), { headers: { link: '<https://api.github.com/items?page=2>; rel="next"' } })
      : new Response(JSON.stringify([{ id: 2 }]));
  });
  const api = createApi('test-placeholder');
  assert.deepEqual(await api.pages('/items'), [{ id: 1 }, { id: 2 }]);
  assert.equal(calls.length, 2);
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 403 }));
  await assert.rejects(api.request('GET', '/items'), /failed \(403\)/);
});

test('snapshot preserves exact file bytes but does not materialize symlinks', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'copilot-review-snapshot-'));
  const output = path.join(root, 'snapshot');
  const git = (args, options = {}) => execFileSync('git', args, { cwd: root, ...options });
  try {
    git(['init', '--quiet']);
    git(['config', 'core.autocrlf', 'false']);
    const bytes = Buffer.from([0, 10, 255, 13]);
    await writeFile(path.join(root, 'data.bin'), bytes);
    await writeFile(path.join(root, 'empty.txt'), '');
    git(['add', 'data.bin', 'empty.txt']);
    const linkOid = git(['hash-object', '-w', '--stdin'], { input: '/proc/self/environ' }).toString().trim();
    git(['update-index', '--add', '--cacheinfo', `120000,${linkOid},unsafe-link`]);
    git(['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--quiet', '-m', 'snapshot fixture']);
    const sha = git(['rev-parse', 'HEAD']).toString().trim();
    assert.deepEqual(await snapshot(sha, output, root), ['unsafe-link']);
    assert.deepEqual(await readFile(path.join(output, 'data.bin')), bytes);
    assert.equal((await readFile(path.join(output, 'empty.txt'))).length, 0);
    await assert.rejects(readFile(path.join(output, 'unsafe-link')), { code: 'ENOENT' });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
