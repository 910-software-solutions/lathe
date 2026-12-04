// Each change is one work item: it is made on the branch wi/<work item id>, every commit on that branch names it in a
// `Work-Item: <id>` trailer and is signed off by its author, and it lands on main as one squash commit whose title
// carries a Conventional Commits type (LA-STD-ENGINEERING-R01), so each release's notes group themselves. This checks
// them, from four places:
//   node lathe/scripts/check-commits.ts --message-file <file>   the commit-msg hook (.githooks/commit-msg), on main
//   node lathe/scripts/check-commits.ts --title "<title>"       the planned squash title, from scripts/ci.sh's Squash title step
//   node lathe/scripts/check-commits.ts --branch "<name>"       a work item's branch name, from scripts/ci.sh's Commits step
//   node lathe/scripts/check-commits.ts --range <base>...<head> [--work-item <id>]
//                                 every commit the branch adds, from the same step; with --work-item each must name that one
// It prints what it refuses with its reason and exits 1 when anything is refused, 2 on a wrong call.
import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The types a title may open with; `spec` is a change to the spec's records alone (data/*.jsonl). */
export const TYPES = ['feat', 'fix', 'perf', 'refactor', 'docs', 'test', 'build', 'ci', 'chore', 'revert', 'spec'] as const;

/** The trailer that names a commit's work item, written exactly so and read in any case, as git reads trailer keys. */
export const WORK_ITEM_TRAILER = 'Work-Item';

/** A work item's ID: a UUID in its lowercase hyphenated form, 36 characters. Any UUID version is taken, since work
 * items moved over from tasks keep their old IDs. */
const WORK_ITEM_ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;

/** The one branch a work item has: wi/ and its full ID, nothing more. */
const WORK_ITEM_BRANCH = new RegExp(`^wi/${WORK_ITEM_ID.source}$`);

const SCOPE = /^\([a-z0-9]+(?:-[a-z0-9]+)*\)$/;

/** Why a commit title is refused, or null when it is `type(scope)!: summary`: the scope optional, lowercase words
 * joined by hyphens, and `!` a breaking change. */
export function titleProblem(title: string): string | null {
  const typed = /^([a-zA-Z]+)(\([^)]*\))?(!)?:(.*)$/.exec(title);
  if (!typed) return `it opens with no type: write type(scope): summary, the type one of ${TYPES.join(', ')}`;
  const [, type, scope, , rest] = typed;
  if (!(TYPES as readonly string[]).includes(type)) return `"${type}" is not a type: use one of ${TYPES.join(', ')}`;
  if (scope !== undefined && !SCOPE.test(scope)) return `the scope ${scope} must be lowercase words joined by hyphens`;
  if (!/^ \S/.test(rest)) return 'the colon must be followed by one space and the summary';
  return null;
}

/** A commit message's title: its first line that is neither blank nor a comment git strips. */
export function messageTitle(message: string): string {
  return message.split('\n').find((line) => line.trim() !== '' && !line.startsWith('#'))?.trim() ?? '';
}

/** Is this exactly a work item's ID? */
export function isWorkItemId(value: string): boolean {
  return new RegExp(`^${WORK_ITEM_ID.source}$`).test(value);
}

/** Why a branch's name is refused, or null when it is a work item's branch, `wi/<work item id>`. */
export function branchProblem(branch: string): string | null {
  if (WORK_ITEM_BRANCH.test(branch)) return null;
  return 'a work item\'s branch is wi/<work item id>, the full ID in lowercase and nothing after it';
}

const TRAILER = /^([A-Za-z0-9][A-Za-z0-9-]*): *(.*?)\s*$/;

/** A commit message's trailers: the `Key: value` lines of its last paragraph, when that paragraph is not its title.
 * Comment lines git strips are left out, so a message file reads as the commit will. */
export function messageTrailers(message: string): { key: string; value: string }[] {
  const lines = message.split('\n').filter((line) => !line.startsWith('#'));
  const paragraphs = lines.join('\n').trim().split(/\n\s*\n/);
  if (paragraphs.length < 2) return [];
  return paragraphs[paragraphs.length - 1].split('\n').flatMap((line) => {
    const trailer = TRAILER.exec(line);
    return trailer ? [{ key: trailer[1], value: trailer[2] }] : [];
  });
}

/** One commit as the range check reads it. */
export interface Commit {
  sha: string;
  /** `Name <email>`, as git records the author. */
  author: string;
  message: string;
}

/** Why a commit is refused, each reason on its own: it must name its work item, and carry a `Signed-off-by:` naming its
 * author (the Developer Certificate of Origin). It names its work item in a `Work-Item:` trailer, or, until the merge
 * queue writes that trailer on main, with the full ID in its subject, as the commit contract allows during the
 * transition. On a work item's branch it must name that work item (`workItem`); on a batch's, a conflict fix names each
 * work item it touches, one trailer line each. Empty when it passes. */
export function commitProblems(commit: Commit, workItem?: string): string[] {
  const trailers = messageTrailers(commit.message);
  const problems: string[] = [];
  const items = trailers.filter(({ key }) => key.toLowerCase() === WORK_ITEM_TRAILER.toLowerCase());
  for (const { key, value } of items) {
    if (!isWorkItemId(value)) problems.push(`'${key}: ${value}' is not a full work item ID (a lowercase UUID, 36 characters)`);
  }
  const named = [...items.map(({ value }) => value), ...(messageTitle(commit.message).match(new RegExp(WORK_ITEM_ID.source, 'g')) ?? [])];
  if (named.length === 0) problems.push(`no '${WORK_ITEM_TRAILER}: <id>' trailer`);
  else if (workItem !== undefined && !named.includes(workItem)) problems.push(`no '${WORK_ITEM_TRAILER}: ${workItem}', the branch's work item`);
  if (!trailers.some(({ key, value }) => key === 'Signed-off-by' && value === commit.author)) problems.push(`no 'Signed-off-by: ${commit.author}'`);
  return problems;
}

/** The commits a range adds, merges left out, read from git: `base...head` lists those on head's side alone. */
function readCommits(range: string): Commit[] | string {
  const list = spawnSync('git', ['rev-list', '--no-merges', ...(range.includes('...') ? ['--right-only'] : []), range], { encoding: 'utf8' });
  if (list.status !== 0) return `Cannot list the commits in ${range}: ${list.stderr.trim()}`;
  return list.stdout.split('\n').filter(Boolean).map((sha) => {
    const [author, message] = spawnSync('git', ['log', '-1', '--format=%an <%ae>%x00%B', sha], { encoding: 'utf8' }).stdout.split('\0');
    return { sha, author, message };
  });
}

function checkRange(range: string, workItem?: string): number {
  const commits = readCommits(range);
  if (typeof commits === 'string') {
    console.error(commits);
    return 2;
  }
  let failed = 0;
  for (const commit of commits) {
    const problems = commitProblems(commit, workItem);
    const line = `${commit.sha.slice(0, 9)} ${messageTitle(commit.message)}`;
    if (problems.length === 0) console.log(`ok   ${line}`);
    else {
      failed++;
      console.error(`FAIL ${line}: ${problems.join('; ')}`);
    }
  }
  if (failed === 0) {
    console.log(`All ${commits.length} commits name their work item and are signed off.`);
    return 0;
  }
  console.error(
    `${failed} of ${commits.length} commits refused. Commit with 'git commit -s --trailer "${WORK_ITEM_TRAILER}: <id>"'. ` +
      `To fix the branch's commits, reword them and run 'git rebase --signoff'. See CONTRIBUTING.md.`,
  );
  return 1;
}

function main(args: string[]): number {
  const [flag, value] = args;
  if (flag === '--range' && value) {
    if (args.length === 2) return checkRange(value);
    if (args[2] === '--work-item' && args[3] && isWorkItemId(args[3]) && args.length === 4) return checkRange(value, args[3]);
    console.error('Usage: node lathe/scripts/check-commits.ts --range <base>...<head> [--work-item <full work item id>]');
    return 2;
  }
  if (flag === '--branch' && value !== undefined) {
    const problem = branchProblem(value.trim());
    if (problem === null) return 0;
    console.error(`The branch names no work item:\n  ${value}\n  ${problem}`);
    return 1;
  }
  let title: string;
  if (flag === '--message-file' && value) title = messageTitle(readFileSync(value, 'utf8'));
  else if (flag === '--title' && value !== undefined) title = value.trim();
  else {
    console.error('Usage: node lathe/scripts/check-commits.ts --message-file <file> | --title "<title>" | --branch <name> | --range <base>...<head>');
    return 2;
  }
  const problem = titleProblem(title);
  if (problem === null) return 0;
  console.error(`The title carries no type (type(scope)!: summary):\n  ${title}\n  ${problem}`);
  return 1;
}

// Compared as real paths, so a call through a symlinked folder runs the check instead of passing silently.
if (realpathSync(process.argv[1] ?? '.') === realpathSync(fileURLToPath(import.meta.url))) process.exit(main(process.argv.slice(2)));
