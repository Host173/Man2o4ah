const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

const workflow = readFileSync(
  join(__dirname, '..', 'workflows', 'link-issue.yml'),
  'utf8',
);
const script = workflow.match(
  /^ {10}script: \|\r?\n((?: {12}[^\r\n]*(?:\r?\n|$)|\r?\n)*)/m,
)?.[1];
assert.ok(script, 'The issue-linking script must be tested directly');
const runScript = new async function () {}.constructor(
  'github',
  'context',
  'core',
  script.replace(/^ {12}/gm, ''),
);

async function link(body, options = {}) {
  const updates = [];
  const comments = [];
  const rest = {
    issues: {
      listForRepo() {},
      listComments() {},
      async createComment(comment) {
        comments.push(comment);
      },
    },
    pulls: {
      async update(update) {
        updates.push(update);
      },
    },
  };
  await runScript(
    {
      rest,
      async paginate(method) {
        if (method === rest.issues.listForRepo) {
          return (
            options.issues ?? [
              { number: 99, title: 'HTL-26: Reply to a review' },
            ]
          );
        }
        assert.equal(method, rest.issues.listComments);
        return options.comments ?? [];
      },
    },
    {
      repo: { owner: 'pierreofficial', repo: 'Man2o4ah' },
      payload: {
        pull_request: {
          number: 184,
          body,
          title: options.title ?? 'HTL-26: Prepare review reply storage',
          head: {
            ref: options.branch ?? 'feature/HTL-26-review-reply-model',
          },
        },
      },
    },
    { info() {} },
  );
  return { updates, comments };
}

for (const reference of [
  'Refs #99',
  'References #99',
  'rEfS #99',
  'REFERENCES: #99',
  'Refs pierreofficial/Man2o4ah#99',
  'References PIERREOFFICIAL/MAN2O4AH#99',
  'Refs https://github.com/pierreofficial/Man2o4ah/issues/99',
]) {
  test(`does not close a prerequisite with ${reference}`, async () => {
    assert.deepEqual(await link(`Storage prerequisite only.\n\n${reference}`), {
      updates: [],
      comments: [],
    });
  });
}

for (const body of [null, '', 'Implement the complete feature.\n']) {
  test(`auto-links a normal feature body ${JSON.stringify(body)}`, async () => {
    const { updates, comments } = await link(body);
    assert.deepEqual(updates, [
      {
        owner: 'pierreofficial',
        repo: 'Man2o4ah',
        pull_number: 184,
        body: `${(body ?? '').trimEnd()}\n\nCloses #99\n`.trimStart(),
      },
    ]);
    assert.deepEqual(comments, []);
  });
}

for (const reference of [
  'Refs #990',
  'References #98',
  'Refs other/Man2o4ah#99',
  'Refs https://github.com/other/Man2o4ah/issues/99',
  'Refs https://github.com/pierreofficial/Man2o4ah-extra/issues/99',
]) {
  test(`does not mistake ${reference} for the ticket's issue`, async () => {
    const { updates } = await link(reference);
    assert.equal(updates.length, 1);
    assert.equal(updates[0].body, `${reference}\n\nCloses #99\n`);
  });
}

for (const closing of [
  'Closes #99',
  'fixed #99',
  'RESOLVES #99',
  'Fixes pierreofficial/Man2o4ah#99',
  'Closes https://github.com/pierreofficial/Man2o4ah/issues/99',
  'Refs #99\n\nCloses #99',
]) {
  test(`preserves the existing closing directive ${closing}`, async () => {
    assert.deepEqual(await link(closing), { updates: [], comments: [] });
  });
}

test('preserves unrelated manually authored closing directives', async () => {
  assert.deepEqual(await link('Refs #99\n\nCloses #123'), {
    updates: [],
    comments: [],
  });
  const { updates } = await link('Closes #123');
  assert.equal(updates[0].body, 'Closes #123\n\nCloses #99\n');
});

test('uses the branch ticket before a different title ticket', async () => {
  const { updates } = await link('', { title: 'HTL-23: Another ticket' });
  assert.equal(updates[0].body, 'Closes #99\n');
});

test('falls back to the title when the branch has no ticket', async () => {
  const { updates } = await link('', { branch: 'unticketed-branch' });
  assert.equal(updates[0].body, 'Closes #99\n');
});

test('does nothing when neither branch nor title has a ticket', async () => {
  assert.deepEqual(
    await link('', { branch: 'unticketed-branch', title: 'No ticket' }),
    { updates: [], comments: [] },
  );
});

test('comments once when no issue matches, ignoring matching PR titles', async () => {
  const { updates, comments } = await link('', {
    issues: [
      { number: 200, title: 'HTL-26: A pull request', pull_request: {} },
    ],
  });
  assert.deepEqual(updates, []);
  assert.equal(comments.length, 1);
  assert.match(comments[0].body, /<!-- link-issue: no match -->/);
  assert.deepEqual(
    await link('', {
      issues: [],
      comments: [{ body: comments[0].body }],
    }),
    { updates: [], comments: [] },
  );
});
