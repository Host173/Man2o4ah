const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const root = path.resolve(__dirname, '../..');
const frontendRequire = createRequire(path.join(root, 'frontend/package.json'));
const yaml = createRequire(frontendRequire.resolve('eslint'))('js-yaml');
const load = (name) =>
  yaml.load(
    readFileSync(path.join(root, '.github/workflows', `${name}.yml`), 'utf8'),
  );
const ci = load('ci');
const cd = load('cd');
const manual = load('deploy-development');
const sha = 'a'.repeat(40);
const workflowSha = 'b'.repeat(40);

function expression(value, context) {
  const source = value.replace(/^\$\{\{\s*|\s*\}\}$/g, '');
  return runInNewContext(`(${source})`, {
    cancelled: () => false,
    contains: (values, value) => values.includes(value),
    fromJSON: JSON.parse,
    needs: { 'ci-ok': { result: 'success' } },
    ...context,
  });
}

function context(event, ref, inputs = {}) {
  return {
    github: {
      event_name: event,
      ref,
      ref_name: ref.replace('refs/heads/', ''),
      sha: workflowSha,
    },
    inputs: {
      manual_development: false,
      source_sha: '',
      source_branch: '',
      ...inputs,
    },
  };
}

function runStep(t, script, env) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'deployment-workflow-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const output = path.join(directory, 'output');
  const summary = path.join(directory, 'summary');
  writeFileSync(output, '');
  writeFileSync(summary, '');
  const result = spawnSync(
    process.platform === 'win32'
      ? 'C:\\Program Files\\Git\\bin\\bash.exe'
      : 'bash',
    [
      '-e',
      '-o',
      'pipefail',
      '-c',
      `
        gh() {
          if [[ "$1" != api || "$2" != "$EXPECTED_PATH" || "$3 $4" != "--jq .object.sha" ]]; then
            echo "Unexpected branch lookup: $*" >&2
            return 2
          fi
          if [[ "$LOOKUP_ERROR" == 1 ]]; then
            echo "Branch lookup failed: not found" >&2
            return 1
          fi
          printf '%s\\n' "$REMOTE_SHA"
        }
        ${script}
      `,
    ],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        GITHUB_OUTPUT: output,
        GITHUB_STEP_SUMMARY: summary,
        GITHUB_REPOSITORY: 'example/platform',
        REMOTE_SHA: sha,
        WORKFLOW_REF: 'refs/heads/develop',
        LOOKUP_ERROR: '0',
        ...env,
      },
    },
  );
  if (result.error) throw result.error;
  return {
    ...result,
    output: readFileSync(output, 'utf8').trim(),
    summary: readFileSync(summary, 'utf8'),
  };
}

test('only automatic protected-branch pushes or explicit develop dispatch can deploy', () => {
  const override = {
    manual_development: true,
    source_sha: sha,
    source_branch: 'feature/FE-11-login',
  };
  const cases = [
    ['push', 'develop', {}, true],
    ['push', 'main', {}, true],
    ['push', 'feature/FE-11-login', {}, false],
    ['pull_request', 'develop', {}, false],
    ['pull_request', 'develop', override, false],
    ['workflow_dispatch', 'develop', {}, false],
    ['workflow_dispatch', 'develop', override, true],
    ['workflow_dispatch', 'main', override, false],
    ['workflow_dispatch', 'feature/FE-11-login', override, false],
    ['workflow_dispatch', 'develop', { ...override, source_sha: '' }, false],
    ['workflow_dispatch', 'develop', { ...override, source_branch: '' }, false],
    ['push', 'main', override, false],
    ['push', 'main', { source_sha: sha }, false],
  ];
  for (const [event, branch, inputs, allowed] of cases) {
    const ctx = context(event, `refs/heads/${branch}`, inputs);
    assert.equal(
      expression(cd.jobs.deploy.if, ctx),
      allowed,
      `${event}/${branch}/${JSON.stringify(inputs)}`,
    );
    assert.equal(
      expression(ci.jobs.deploy.if, ctx),
      event === 'push' &&
        ['develop', 'main'].includes(branch) &&
        !inputs.source_sha,
    );
  }
});

test('automatic deployment survives filtered app skips but rejects unsuccessful CI and cancellation', () => {
  const condition = ci.jobs.deploy.if;
  assert.match(
    condition,
    /\b(?:always|cancelled|failure|success)\s*\(/,
    'An explicit status function must override GitHub Actions implicit success() across skipped ancestors',
  );
  const ctx = context('push', 'refs/heads/develop');
  for (const result of ['success', 'failure', 'cancelled', 'skipped']) {
    for (const cancelled of [false, true]) {
      assert.equal(
        expression(condition, {
          ...ctx,
          needs: { 'ci-ok': { result } },
          cancelled: () => cancelled,
          success: () => false,
        }),
        result === 'success' && !cancelled,
        `ci-ok=${result}, workflow cancelled=${cancelled}`,
      );
    }
  }
});

test('manual CI and deployment use the same resolved SHA and cannot target production', () => {
  assert.deepEqual(Object.keys(manual.on), ['workflow_dispatch']);
  assert.equal(manual.jobs.checks.uses, './.github/workflows/ci.yml');
  assert.equal(manual.jobs.checks.needs, 'resolve');
  assert.deepEqual(manual.jobs.deploy.needs, ['resolve', 'checks']);
  assert.equal(manual.jobs.deploy.uses, './.github/workflows/cd.yml');
  assert.equal(manual.jobs.deploy.with.manual_development, true);
  assert.equal(
    manual.jobs.checks.with.source_sha,
    manual.jobs.deploy.with.source_sha,
  );
  const needs = { resolve: { outputs: { sha } } };
  assert.equal(expression(manual.jobs.deploy.with.source_sha, { needs }), sha);

  const ctx = context('workflow_dispatch', 'refs/heads/develop', {
    source_sha: sha,
    source_branch: 'feature/FE-11-login',
    manual_development: true,
  });
  assert.equal(expression(cd.jobs.deploy.environment, ctx), 'development');
  assert.equal(expression(cd.jobs.deploy.env.DEPLOY_SHA, ctx), sha);
  assert.equal(
    expression(cd.jobs.deploy.steps[0].with.ref, {
      ...ctx,
      env: { DEPLOY_SHA: sha },
    }),
    sha,
  );
  for (const name of ['changes', 'backend', 'frontend']) {
    const checkout = ci.jobs[name].steps.find((s) =>
      s.uses?.startsWith('actions/checkout@'),
    );
    assert.equal(expression(checkout.with.ref, ctx), sha);
    assert.equal(expression(checkout.with['persist-credentials'], ctx), false);
    const ordinary = context('push', 'refs/heads/develop');
    assert.equal(expression(checkout.with.ref, ordinary), '');
    assert.equal(
      expression(checkout.with['persist-credentials'], ordinary),
      true,
    );
  }
  for (const app of ['backend', 'frontend']) {
    for (const selection of [
      ctx,
      context('workflow_dispatch', 'refs/heads/feature/FE-11-login'),
      context('push', 'refs/heads/develop', { source_sha: sha }),
    ]) {
      assert.equal(expression(ci.jobs.changes.outputs[app], selection), 'true');
    }
  }
  assert.equal(expression(ci.jobs.changes.steps[1].if, ctx), false);
  assert.deepEqual(ci.permissions, { contents: 'read' });
  assert.equal(manual.jobs.checks.secrets, undefined);
  assert.equal(
    ci.jobs.frontend.steps.some((step) =>
      step.run?.includes('test-deployment-workflows.cjs'),
    ),
    true,
  );

  const automatic = context('push', 'refs/heads/develop');
  const production = context('push', 'refs/heads/main');
  assert.equal(
    expression(cd.concurrency.group.slice('azure-'.length), automatic),
    'develop',
  );
  assert.equal(
    expression(cd.concurrency.group.slice('azure-'.length), production),
    'main',
  );
  assert.equal(
    expression(cd.jobs.deploy.env.DEPLOY_SHA, production),
    workflowSha,
  );
  assert.equal(
    expression(cd.jobs.deploy.environment, production),
    'production',
  );
  assert.equal(
    expression(cd.concurrency.group.slice('azure-'.length), ctx),
    expression(cd.concurrency.group.slice('azure-'.length), automatic),
  );
  assert.notEqual(
    expression(cd.concurrency.group.slice('azure-'.length), ctx),
    expression(cd.concurrency.group.slice('azure-'.length), production),
  );
  assert.equal(cd.concurrency['cancel-in-progress'], false);
});

test('the reused CI gate fails if either app fails or is cancelled', (t) => {
  assert.deepEqual(ci.jobs['ci-ok'].needs, ['changes', 'backend', 'frontend']);
  assert.equal(ci.jobs.deploy.needs, 'ci-ok');
  for (const app of ['backend', 'frontend']) {
    assert.equal(ci.jobs[app].needs, 'changes');
    assert.equal(ci.jobs[app].if, `needs.changes.outputs.${app} == 'true'`);
  }
  for (const [backend, frontend, succeeds] of [
    ['success', 'success', true],
    ['failure', 'success', false],
    ['success', 'failure', false],
    ['cancelled', 'success', false],
    ['success', 'cancelled', false],
  ]) {
    const result = runStep(t, ci.jobs['ci-ok'].steps[0].run, {
      CHANGES: 'success',
      BACKEND: backend,
      FRONTEND: frontend,
    });
    assert.equal(result.status === 0, succeeds, result.stdout + result.stderr);
  }
});

test('branch resolution pins exact repository heads and safely encodes branch names', (t) => {
  const script = manual.jobs.resolve.steps[0].run;
  for (const branch of ['feature/FE-11-login#demo', 'develop']) {
    const result = runStep(t, script, {
      DEPLOY_BRANCH: branch,
      EXPECTED_PATH: `repos/example/platform/git/ref/heads/${encodeURIComponent(branch)}`,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, `sha=${sha}`);
    assert.match(result.summary, new RegExp(sha));
    assert.match(result.summary, /existing development database/);
  }
});

test('wrong workflow refs, invalid/missing branches and invalid SHAs fail without an output', (t) => {
  const script = manual.jobs.resolve.steps[0].run;
  for (const overrides of [
    { WORKFLOW_REF: 'refs/heads/main' },
    { WORKFLOW_REF: 'refs/heads/feature/FE-11-login' },
    { DEPLOY_BRANCH: '../outside' },
    { DEPLOY_BRANCH: 'feature/x\nsha=untrusted' },
    { LOOKUP_ERROR: '1' },
    { REMOTE_SHA: 'not-a-commit' },
  ]) {
    const result = runStep(t, script, {
      DEPLOY_BRANCH: 'feature/FE-11-login',
      EXPECTED_PATH:
        'repos/example/platform/git/ref/heads/feature%2FFE-11-login',
      ...overrides,
    });
    assert.notEqual(result.status, 0);
    assert.equal(result.output, '');
    assert.match(
      result.stdout + result.stderr,
      /::error::|Branch lookup failed/,
    );
  }
});

test('a source branch that moves after CI is skipped before Azure login', (t) => {
  const steps = cd.jobs.deploy.steps;
  const revisionIndex = steps.findIndex((step) => step.id === 'revision');
  const revision = steps[revisionIndex];
  assert.ok(
    revisionIndex < steps.findIndex((step) => step.uses === 'azure/login@v2'),
  );
  for (const current of [true, false]) {
    const result = runStep(t, revision.run, {
      DEPLOY_BRANCH: 'feature/FE-11-login',
      DEPLOY_SHA: sha,
      EXPECTED_PATH:
        'repos/example/platform/git/ref/heads/feature%2FFE-11-login',
      REMOTE_SHA: current ? sha : workflowSha,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.output, `current=${current}`);
    if (!current) assert.match(result.stdout, /Skipping superseded release/);
  }
  for (const step of steps.slice(revisionIndex + 1)) {
    assert.ok(step.if.startsWith("steps.revision.outputs.current == 'true'"));
  }
});
