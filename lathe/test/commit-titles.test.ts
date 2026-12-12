// LA-STD-ENGINEERING-R01 (the commit-msg hook and lathe/scripts/check-commits.ts, LA-CHK-TOOL01): each change is made
// on its work item's branch, wi/<id>, whose every commit names that work item and is signed off, and lands on main as
// one squash commit whose title carries a Conventional Commits type. Its rules on titles, branches and
// commits, its entry points (--title, as scripts/ci.sh passes it, --message-file, --branch and --range), and the
// commit-msg hook and a branch's commits in temporary git repos made here, which get their author from the environment,
// read no machine git config and set core.hooksPath in their own config only.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { branchProblem, commitProblems, isWorkItemId, messageTitle, messageTrailers, titleProblem } from '../scripts/check-commits.ts';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCRIPT = path.join(REPO, 'lathe', 'scripts', 'check-commits.ts');
const GIT_ENV = {
  ...process.env,
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Owner',
  GIT_AUTHOR_EMAIL: 'owner@example.com',
  GIT_COMMITTER_NAME: 'Owner',
  GIT_COMMITTER_EMAIL: 'owner@example.com',
};
const temps: string[] = [];
afterAll(() => temps.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function temp() {
  const dir = mkdtempSync(path.join(tmpdir(), 'lathe-commits-'));
  temps.push(dir);
  return dir;
}
function git(cwd: string, ...args: string[]) {
  return spawnSync('git', args, { cwd, env: GIT_ENV, encoding: 'utf8' });
}
function check(cwd: string, ...args: string[]) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, env: GIT_ENV, encoding: 'utf8' });
}

describe('LA-STD-ENGINEERING-R01-T01 the squash commit a change lands on main with carries a type', () => {
  it('passes typed titles, with or without a scope and a breaking mark', () => {
    for (const title of [
      'feat(journeys): a journey runs from a trigger to a result',
      'fix: the Graph frames the focus',
      'spec(graph): the walk test starts in Test planning',
      'feat(server)!: drop the old route',
      'refactor(local-network): one serving use case',
      'chore(main): release 6.1.0',
    ]) expect(titleProblem(title), title).toBeNull();
  });

  it('refuses a title with no type, an unknown type, a bad scope or no summary, each with its reason', () => {
    expect(titleProblem('Merge 241-generators (four more Adds generated)')).toMatch(/opens with no type/);
    expect(titleProblem("Merge branch 'main' into 243-typed-commits")).toMatch(/opens with no type/);
    expect(titleProblem('Stability: the walk starts from Test planning')).toMatch(/"Stability" is not a type/);
    expect(titleProblem('feature: something')).toMatch(/"feature" is not a type/);
    expect(titleProblem('Fix: capitalized')).toMatch(/"Fix" is not a type/);
    expect(titleProblem('feat(Journeys): upper-case scope')).toMatch(/scope \(Journeys\)/);
    expect(titleProblem('feat:no space')).toMatch(/one space/);
    expect(titleProblem('feat: ')).toMatch(/one space/);
    expect(titleProblem('')).toMatch(/opens with no type/);
  });

  it('reads a message\'s title past blank lines and the comments git strips', () => {
    expect(messageTitle('\n# Squash commit -- not updating HEAD\nfix: the title\n\n* A branch commit\n')).toBe('fix: the title');
  });

  it('--title and --message-file pass a typed title and refuse an untyped one, naming it', () => {
    const dir = temp();
    expect(check(dir, '--title', 'docs: the README says how to enable the hook').status).toBe(0);
    const refused = check(dir, '--title', 'Add the hook');
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain('Add the hook');
    const file = path.join(dir, 'COMMIT_EDITMSG');
    writeFileSync(file, 'ci: check PR titles\n\n* Stability: a free-form branch commit\n');
    expect(check(dir, '--message-file', file).status).toBe(0);
    writeFileSync(file, 'Check PR titles\n');
    expect(check(dir, '--message-file', file).status).toBe(1);
    expect(check(dir).status).toBe(2);
  });

  it('the commit-msg hook refuses an untyped title on main and lets a branch\'s commits be free-form', () => {
    const repo = temp();
    mkdirSync(path.join(repo, 'lathe', 'scripts'), { recursive: true });
    cpSync(SCRIPT, path.join(repo, 'lathe', 'scripts', 'check-commits.ts'));
    cpSync(path.join(REPO, '.githooks'), path.join(repo, '.githooks'), { recursive: true });
    expect(git(repo, 'init', '--quiet', '--initial-branch=main').status).toBe(0);
    expect(git(repo, 'config', 'core.hooksPath', '.githooks').status).toBe(0);
    expect(git(repo, 'add', '.').status).toBe(0);

    const untyped = git(repo, 'commit', '--quiet', '-m', 'Add the check');
    expect(untyped.status).not.toBe(0);
    expect(untyped.stderr).toContain('Add the check');
    expect(git(repo, 'commit', '--quiet', '-m', 'build: add the check').status).toBe(0);

    expect(git(repo, 'switch', '--quiet', '-c', 'work').status).toBe(0);
    expect(git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'Stability: a free-form branch commit').status).toBe(0);
    expect(git(repo, 'switch', '--quiet', 'main').status).toBe(0);
    expect(git(repo, 'merge', '--quiet', '--squash', 'work').status).toBe(0);
    expect(git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'Squash work').status).not.toBe(0);
    expect(git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'test(graph): squash work\n\n* Stability: a free-form branch commit').status).toBe(0);
    expect(git(repo, 'log', '--format=%s', 'main').stdout).toBe('test(graph): squash work\nbuild: add the check\n');
  });
});

describe('LA-STD-ENGINEERING-R01-T02 a work item\'s branch is wi/<id>, and each of its commits names the work item and is signed off', () => {
  const ID = '01a23f60-1111-7aaa-8bbb-0123456789ab';
  const OTHER = '01a23f61-2222-7ccc-8ddd-0123456789cd';
  const AUTHOR = 'Owner <owner@example.com>';
  const signed = (body: string) => ({ sha: 'abc', author: AUTHOR, message: `fix: a thing\n\n${body}\n` });

  it('knows a full work item ID of any UUID version, lowercase, and nothing shorter or longer', () => {
    expect(isWorkItemId(ID)).toBe(true);
    expect(isWorkItemId('01a23f49-2daa-4117-9596-28183256d288')).toBe(true);
    for (const id of [ID.toUpperCase(), ID.slice(1), `${ID}0`, ID.replace(/-/g, ''), '01a23f60', 'TASK-COST', '']) expect(isWorkItemId(id), id).toBe(false);
  });

  it('passes the branch wi/<id> alone, and refuses a slug, another prefix, a short ID or no ID', () => {
    expect(branchProblem(`wi/${ID}`)).toBeNull();
    for (const branch of [`wi/${ID}-dark-mode`, `${ID}`, `feat/${ID}`, 'wi/01a23f60', `wi/${ID.toUpperCase()}`, 'ci/work-item-lifecycle']) {
      expect(branchProblem(branch), branch).toMatch(/wi\/<work item id>/);
    }
  });

  it('reads trailers from the last paragraph only, past the comments git strips, and none from a title alone', () => {
    expect(messageTrailers(`fix: a\n\nThe body.\n\nWork-Item: ${ID}\nSigned-off-by: ${AUTHOR}\n# a comment\n`)).toEqual([
      { key: 'Work-Item', value: ID },
      { key: 'Signed-off-by', value: AUTHOR },
    ]);
    expect(messageTrailers(`Work-Item: ${ID}`)).toEqual([]);
    expect(messageTrailers(`fix: a\n\nWork-Item: ${ID}\n\nThe body comes last.`)).toEqual([]);
  });

  it('passes a commit naming its work items with its author\'s sign-off, the key in any case, and names each thing a commit lacks', () => {
    expect(commitProblems(signed(`Work-Item: ${ID}\nSigned-off-by: ${AUTHOR}`))).toEqual([]);
    expect(commitProblems(signed(`work-item: ${ID}\nSigned-off-by: ${AUTHOR}`))).toEqual([]);
    expect(commitProblems(signed(`Work-Item: ${ID}\nWork-Item: ${OTHER}\nSigned-off-by: ${AUTHOR}`))).toEqual([]);
    expect(commitProblems(signed(`Signed-off-by: ${AUTHOR}`))).toEqual(["no 'Work-Item: <id>' trailer"]);
    expect(commitProblems(signed(`Work item: ${ID}\nSigned-off-by: ${AUTHOR}`))).toEqual(["no 'Work-Item: <id>' trailer"]);
    expect(commitProblems(signed(`Work-Item: ${ID}`))).toEqual([`no 'Signed-off-by: ${AUTHOR}'`]);
    expect(commitProblems(signed(`Work-Item: ${ID}\nSigned-off-by: Someone Else <else@example.com>`))).toEqual([`no 'Signed-off-by: ${AUTHOR}'`]);
    expect(commitProblems(signed(`Work-Item: 01a23f60\nSigned-off-by: ${AUTHOR}`))[0]).toMatch(/is not a full work item ID/);
    expect(commitProblems({ sha: 'abc', author: AUTHOR, message: 'fix: a title alone\n' })).toHaveLength(2);
  });

  it('on a work item\'s branch, refuses a commit that names only another work item, and takes one naming it among others', () => {
    expect(commitProblems(signed(`Work-Item: ${ID}\nSigned-off-by: ${AUTHOR}`), ID)).toEqual([]);
    expect(commitProblems(signed(`Work-Item: ${OTHER}\nWork-Item: ${ID}\nSigned-off-by: ${AUTHOR}`), ID)).toEqual([]);
    expect(commitProblems(signed(`Work-Item: ${OTHER}\nSigned-off-by: ${AUTHOR}`), ID)).toEqual([`no 'Work-Item: ${ID}', the branch's work item`]);
    expect(commitProblems(signed(`Work-Item: ${OTHER}\nSigned-off-by: ${AUTHOR}`))).toEqual([]);
  });

  it('on a batch\'s branch, takes the merge queue\'s squash commit with any well-formed sign-off, and still refuses one with none', () => {
    const BOT = '910conveyor[bot] <362544645+910conveyor[bot]@users.noreply.github.com>';
    const squash = (body: string) => ({ sha: 'abc', author: BOT, message: `fix: a thing\n\n${body}\n` });
    expect(commitProblems(squash(`Work-Item: ${ID}\nAttestation: ${OTHER}\nSigned-off-by: ${AUTHOR}\nCo-authored-by: Agent <agent@example.com>`), undefined, true)).toEqual([]);
    expect(commitProblems(squash(`Work-Item: ${ID}\nWork-Item: ${OTHER}\nSigned-off-by: ${AUTHOR}\nSigned-off-by: Else <else@example.com>`), undefined, true)).toEqual([]);
    expect(commitProblems(squash(`Work-Item: ${ID}\nAttestation: ${OTHER}`), undefined, true)).toEqual(["no 'Signed-off-by: Name <email>'"]);
    expect(commitProblems(squash(`Work-Item: ${ID}\nCo-authored-by: ${AUTHOR}`), undefined, true)).toEqual(["no 'Signed-off-by: Name <email>'"]);
    for (const value of ['', 'Owner', '<owner@example.com>', 'Owner <owner>', 'Owner owner@example.com']) {
      expect(commitProblems(squash(`Work-Item: ${ID}\nSigned-off-by: ${value}`), undefined, true), value).toEqual(["no 'Signed-off-by: Name <email>'"]);
    }
    expect(commitProblems(squash(`Signed-off-by: ${AUTHOR}`), undefined, true)).toEqual(["no 'Work-Item: <id>' trailer"]);
    // Off a batch, the sign-off must still be the author's.
    expect(commitProblems(squash(`Work-Item: ${ID}\nSigned-off-by: ${AUTHOR}`))).toEqual([`no 'Signed-off-by: ${BOT}'`]);
  });

  it('takes the full ID in the subject in place of the trailer, as the commit contract allows until the trailer is written on main', () => {
    const subject = (title: string) => ({ sha: 'abc', author: AUTHOR, message: `${title}\n\nSigned-off-by: ${AUTHOR}\n` });
    expect(commitProblems(subject(`fix: a thing (${ID})`))).toEqual([]);
    expect(commitProblems(subject(`fix: a thing (${ID})`), ID)).toEqual([]);
    expect(commitProblems(subject(`fix: a thing (${OTHER})`), ID)).toEqual([`no 'Work-Item: ${ID}', the branch's work item`]);
    expect(commitProblems(subject('fix: a thing (01a23f60)'))).toEqual(["no 'Work-Item: <id>' trailer"]);
    expect(commitProblems({ sha: 'abc', author: AUTHOR, message: `fix: a thing\n\nThe body names ${ID}.\n\nSigned-off-by: ${AUTHOR}\n` })).toEqual(["no 'Work-Item: <id>' trailer"]);
  });

  it('--branch and --range check a branch in a git repo, leaving out main\'s commits and merges', () => {
    const repo = temp();
    expect(git(repo, 'init', '--quiet', '--initial-branch=main').status).toBe(0);
    expect(git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'build: start').status).toBe(0);
    expect(git(repo, 'switch', '--quiet', '-c', `wi/${ID}`).status).toBe(0);
    expect(git(repo, 'commit', '--quiet', '--allow-empty', '-s', '--trailer', `Work-Item: ${ID}`, '-m', 'Stability: free-form').status).toBe(0);
    expect(check(repo, '--branch', `wi/${ID}`).status).toBe(0);
    expect(check(repo, '--branch', 'work').status).toBe(1);
    const passed = check(repo, '--range', `main...wi/${ID}`);
    expect(passed.status, passed.stderr).toBe(0);
    expect(passed.stdout).toContain('All 1 commits');

    expect(git(repo, 'commit', '--quiet', '--allow-empty', '--trailer', `Work-Item: ${ID}`, '-m', 'unsigned').status).toBe(0);
    const refused = check(repo, '--range', 'main...HEAD');
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain("unsigned: no 'Signed-off-by: Owner <owner@example.com>'");
    expect(refused.stderr).toContain('1 of 2 commits refused');
    expect(check(repo, '--range', 'main...nowhere').status).toBe(2);

    // Main moves on and is merged in: main's commits and the merge stay out of the range.
    expect(git(repo, 'switch', '--quiet', 'main').status).toBe(0);
    expect(git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'build: main moves on').status).toBe(0);
    expect(git(repo, 'switch', '--quiet', `wi/${ID}`).status).toBe(0);
    expect(git(repo, 'reset', '--quiet', '--hard', 'HEAD~1').status).toBe(0);
    expect(git(repo, 'merge', '--quiet', '--no-ff', '-m', 'Merge main', 'main').status).toBe(0);
    const merged = check(repo, '--range', 'main...HEAD', '--work-item', ID);
    expect(merged.status, merged.stderr).toBe(0);
    expect(merged.stdout).toContain('All 1 commits');
    expect(git(repo, 'commit', '--quiet', '--allow-empty', '-s', '--trailer', `Work-Item: ${OTHER}`, '-m', 'another item').status).toBe(0);
    const another = check(repo, '--range', 'main...HEAD', '--work-item', ID);
    expect(another.status).toBe(1);
    expect(another.stderr).toContain(`another item: no 'Work-Item: ${ID}', the branch's work item`);
    expect(check(repo, '--range', 'main...HEAD', '--work-item', 'short').status).toBe(2);
  }, 60_000);
});

describe('LA-STD-ENGINEERING-R01-T03 scripts/ci.sh\'s Commits and Squash title steps check what the checker hands them, and fail when they cannot tell what to check', () => {
  const ID = '01a23f60-1111-7aaa-8bbb-0123456789ab';
  const OTHER = '01a23f61-2222-7ccc-8ddd-0123456789cd';
  const TITLE_ENV = { SDLC_TITLE: '', SDLC_BRANCH: '', SDLC_BASE: '' };

  /** A repo with scripts/ci.sh and the commit checker, main with one commit, and a work item's branch with one signed commit. */
  function repoWithBranch() {
    const repo = temp();
    mkdirSync(path.join(repo, 'lathe', 'scripts'), { recursive: true });
    mkdirSync(path.join(repo, 'scripts'), { recursive: true });
    cpSync(SCRIPT, path.join(repo, 'lathe', 'scripts', 'check-commits.ts'));
    cpSync(path.join(REPO, 'scripts', 'ci.sh'), path.join(repo, 'scripts', 'ci.sh'));
    writeFileSync(path.join(repo, '.gitignore'), 'ci-result.md\nci-logs/\n');
    git(repo, 'init', '--quiet', '--initial-branch=main');
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'build: start');
    git(repo, 'switch', '--quiet', '-c', `wi/${ID}`);
    git(repo, 'commit', '--quiet', '--allow-empty', '-s', '--trailer', `Work-Item: ${ID}`, '-m', 'free-form');
    return repo;
  }
  const ci = (repo: string, env: Record<string, string>, ...args: string[]) =>
    spawnSync('bash', ['scripts/ci.sh', ...args], { cwd: repo, env: { ...GIT_ENV, PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`, ...TITLE_ENV, ...env }, encoding: 'utf8' });

  it('checks the branch and base the checker hands it on a detached tree, or the branch checked out, and a batch\'s commits for any work items', () => {
    const repo = repoWithBranch();
    const main = git(repo, 'rev-parse', 'main').stdout.trim();
    expect(ci(repo, {}, '--only', 'Commits').status).toBe(0);
    git(repo, 'switch', '--quiet', '--detach');
    expect(ci(repo, { SDLC_BRANCH: `wi/${ID}`, SDLC_BASE: main }, '--only', 'Commits').status).toBe(0);
    expect(ci(repo, { SDLC_BRANCH: `wi/${OTHER}`, SDLC_BASE: main }, '--only', 'Commits').status).toBe(1);
    const noBase = ci(repo, { SDLC_BRANCH: `wi/${ID}` }, '--only', 'Commits');
    expect(noBase.status).toBe(1);
    expect(noBase.stdout).toContain('without SDLC_BASE');
    git(repo, 'commit', '--quiet', '--allow-empty', '-s', '--trailer', `Work-Item: ${OTHER}`, '-m', 'conflict fix');
    expect(ci(repo, { SDLC_BRANCH: 'conveyor-build/batch-7', SDLC_BASE: main }, '--only', 'Commits').status).toBe(0);
    git(repo, 'switch', '--quiet', '-c', 'conveyor/batch-7');
    expect(ci(repo, {}, '--only', 'Commits').status).toBe(0);
    git(repo, 'switch', '--quiet', '-c', 'batch/lathe-1');
    expect(ci(repo, {}, '--only', 'Commits').status).toBe(1);
  }, 60_000);

  it('on a batch, takes squash commits the queue\'s app authors with the branch\'s sign-off, and refuses one with none or naming no work item', () => {
    const repo = repoWithBranch();
    const main = git(repo, 'rev-parse', 'main').stdout.trim();
    const BOT = { GIT_AUTHOR_NAME: '910conveyor[bot]', GIT_AUTHOR_EMAIL: '1+910conveyor[bot]@users.noreply.github.com' };
    const squash = (message: string) => spawnSync('git', ['commit', '--quiet', '--allow-empty', '-m', message], { cwd: repo, env: { ...GIT_ENV, ...BOT }, encoding: 'utf8' });
    git(repo, 'switch', '--quiet', '-c', 'conveyor-build/batch-8', main);
    squash(`fix(graph): a node keeps its place\n\nWork-Item: ${ID}\nSigned-off-by: Owner <owner@example.com>`);
    squash(`docs: a page\n\nWork-Item: ${OTHER}\nSigned-off-by: Owner <owner@example.com>\nCo-authored-by: Agent <agent@example.com>`);
    const batch = { SDLC_BRANCH: 'conveyor-build/batch-8', SDLC_BASE: main };
    const passed = ci(repo, batch, '--only', 'Commits', '--only', 'Squash title');
    expect(passed.status, passed.stdout).toBe(0);
    expect(ci(repo, { ...batch, SDLC_BASE: 'HEAD' }, '--only', 'Commits').status).toBe(1);
    git(repo, 'branch', 'signed');
    squash(`feat: unsigned\n\nWork-Item: ${ID}`);
    const unsigned = ci(repo, batch, '--only', 'Commits');
    expect(unsigned.status).toBe(1);
    expect(unsigned.stdout).toContain("feat: unsigned: no 'Signed-off-by: Name <email>'");
    git(repo, 'reset', '--quiet', '--hard', 'signed');
    squash('feat: no work item\n\nSigned-off-by: Owner <owner@example.com>');
    expect(ci(repo, batch, '--only', 'Commits').status).toBe(1);
  }, 60_000);

  it('fails on a detached HEAD with no work item, on main when asked for, and on a branch that is no work item\'s', () => {
    const repo = repoWithBranch();
    git(repo, 'switch', '--quiet', '--detach');
    const detached = ci(repo, {}, '--only', 'Commits');
    expect(detached.status).toBe(1);
    expect(detached.stdout).toContain('HEAD is detached and SDLC_BRANCH is not set');
    git(repo, 'switch', '--quiet', 'main');
    expect(ci(repo, {}, '--only', 'Commits').status).toBe(1);
    git(repo, 'switch', '--quiet', '-c', 'ci/work');
    expect(ci(repo, {}, '--only', 'Commits').status).toBe(1);
  }, 60_000);

  it('checks the squash title from --title or SDLC_TITLE, and fails when asked for with neither', () => {
    const repo = repoWithBranch();
    expect(ci(repo, { SDLC_TITLE: 'fix(graph): a node keeps its place' }, '--only', 'Squash title').status).toBe(0);
    expect(ci(repo, { SDLC_TITLE: 'A node keeps its place' }, '--only', 'Squash title').status).toBe(1);
    expect(ci(repo, {}, '--only', 'Squash title', '--title', 'docs: a title').status).toBe(0);
    const none = ci(repo, {}, '--only', 'Squash title');
    expect(none.status).toBe(1);
    expect(none.stdout).toContain('No title to check');
  }, 60_000);

  it('on a batch with no title given, checks every squash commit\'s title, and fails on an untyped one', () => {
    const repo = repoWithBranch();
    const main = git(repo, 'rev-parse', 'main').stdout.trim();
    git(repo, 'switch', '--quiet', '-c', 'conveyor/batch-9', main);
    git(repo, 'commit', '--quiet', '--allow-empty', '-s', '--trailer', `Work-Item: ${ID}`, '-m', 'fix(graph): a node keeps its place');
    git(repo, 'commit', '--quiet', '--allow-empty', '-s', '--trailer', `Work-Item: ${OTHER}`, '-m', 'chore: tidy');
    const batch = { SDLC_BRANCH: 'conveyor/batch-9', SDLC_BASE: main };
    const passed = ci(repo, batch, '--only', 'Squash title');
    expect(passed.status, passed.stdout).toBe(0);
    expect(ci(repo, { ...batch, SDLC_BASE: '' }, '--only', 'Squash title').status).toBe(1);
    expect(ci(repo, { ...batch, SDLC_BASE: 'HEAD' }, '--only', 'Squash title').status).toBe(1);
    expect(ci(repo, { ...batch, SDLC_TITLE: 'A node keeps its place' }, '--only', 'Squash title').status).toBe(1);
    git(repo, 'commit', '--quiet', '--allow-empty', '-s', '--trailer', `Work-Item: ${ID}`, '-m', 'A node keeps its place');
    const untyped = ci(repo, batch, '--only', 'Squash title');
    expect(untyped.status).toBe(1);
    expect(untyped.stdout).toContain('A node keeps its place: it opens with no type');
    expect(ci(repo, {}, '--only', 'Squash title').status).toBe(1);
  }, 60_000);
  it('refuses an --only name that matches no step, and every check in sdlc.yaml names a step of it', () => {
    const script = readFileSync(path.join(REPO, 'scripts', 'ci.sh'), 'utf8');
    const steps = new Set([...script.matchAll(/\bstep "([^"]+)"/g)].map((match) => match[1]));
    const runs = [...readFileSync(path.join(REPO, 'sdlc.yaml'), 'utf8').matchAll(/^\s*(?:run|setup): (.*)$/gm)].map((match) => match[1]);
    expect(runs.length).toBeGreaterThan(10);
    for (const run of runs.filter((line) => line.startsWith('scripts/ci.sh --only'))) {
      for (const [, quoted, bare] of run.matchAll(/--only (?:"([^"]+)"|(\S+))/g)) expect(steps, run).toContain(quoted ?? bare);
    }
    const repo = repoWithBranch();
    const typo = ci(repo, {}, '--only', 'Comits');
    expect(typo.status).toBe(2);
    expect(typo.stdout).toContain('--only named no step of this mode: "Comits"');
    expect(ci(repo, {}, '--browser', '--only', 'Knip').status).toBe(2);
  }, 60_000);
});
