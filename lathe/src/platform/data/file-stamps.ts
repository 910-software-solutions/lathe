// When a data file has changed since the store last read it (LA-WBN-UC03-R03).
//
// A file's stamp is its size, mtime and ctime (nanoseconds) and inode; a stamp that differs means the file changed. A
// stamp that is the same does not always mean the file is: the kernel takes file timestamps from a clock that advances
// in ticks (coarse: 4 ms on the SDLC runners' spokes, Linux 6.1; finer on newer kernels and most dev machines), so two
// writes in one tick get the same mtime and ctime, and a same-size edit then looks unchanged. As git does for a
// "racily clean" index entry, a file whose mtime is at or after the time of the scan that last read it could have been
// written again in that same tick after the scan: its stamp can't vouch for it, so its signature carries its content
// hash, and a later write in the tick shows as a change. The scan's time is read from the same clock the timestamps
// come from (a file written for the purpose), so the rule is exact; only files touched in the tick of a scan pay for
// a hash. The data folders are assumed local: a network filesystem stamps files with its server's clock. Where the
// clock can't be read (no writable temporary folder), no stamp is trusted: every file is signed with its hash.
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** The fs calls a scan makes (tests replace them). */
export type FileReader = {
  stat(file: string): { size: bigint; mtimeNs: bigint; ctimeNs: bigint; ino: bigint };
  read(file: string): Buffer;
  /** Now, on the clock file timestamps are taken from; null when it can't be read (then every file is hashed). */
  now(): bigint | null;
};

let clockFile: string | undefined;
// The file timestamps' clock: the mtime of a file written now; null when no file can be written for it.
function fileClock(): bigint | null {
  try {
    if (!clockFile) {
      const dir = mkdtempSync(path.join(tmpdir(), 'lathe-clock-'));
      clockFile = path.join(dir, 'now');
      process.once('exit', () => rmSync(dir, { recursive: true, force: true }));
    }
    writeFileSync(clockFile, '');
    return statSync(clockFile, { bigint: true }).mtimeNs;
  } catch {
    clockFile = undefined;
    return null;
  }
}

export const nodeFiles: FileReader = {
  stat: (file) => statSync(file, { bigint: true }),
  read: (file) => readFileSync(file),
  now: fileClock,
};

/**
 * A scan's signatures of files, by path, and the time it ran (on the timestamps' clock; null when unknown).
 * `signatures` is what to compare with the previous scan's kept signatures: equal strings mean an unchanged file.
 * `keep` is what to keep for the next scan: the same, except that a file the previous scan signed with its hash, which
 * this scan read again and found unchanged and which is no longer racy, is kept by its stamp alone, so that it is not
 * read again on every later scan.
 */
export type Scan = { at: bigint | null; signatures: Map<string, string>; keep: Map<string, string> };

/**
 * Signs the files now: size, mtime, ctime and inode, and, for a file whose mtime is at or after `since` (the time of
 * the scan that last read the files) or this scan's own time, its content hash too. Two signatures of a file differ
 * when it changed; they can also differ when it didn't (a file signed with its hash where the previous scan, without
 * a readable clock, could not tell), which costs a re-read and never misses a change.
 *
 * `previous` is the previous scan's kept signatures. A file the previous scan signed with its hash and whose stamp
 * has not changed since is read again even when it is no longer racy, since its stamp alone can't show an edit made
 * in that scan's tick: when its content is the same, its signature is the previous one (unchanged), and it is kept by
 * its stamp from now on; when it differs, it shows as changed.
 */
export function signFiles(files: Iterable<string>, since: bigint | null, reader: FileReader = nodeFiles, previous?: ReadonlyMap<string, string>): Scan {
  const at = reader.now();
  // No clock, now or at the last scan: no stamp can vouch for its file, so every file is hashed. Never the reverse.
  const trustNone = at === null;
  const signatures = new Map<string, string>();
  const keep = new Map<string, string>();
  const hashOf = (file: string): string => createHash('sha256').update(reader.read(file)).digest('hex');
  for (const file of files) {
    const info = reader.stat(file);
    const stamp = `${info.size}:${info.mtimeNs}:${info.ctimeNs}:${info.ino}`;
    const before = previous?.get(file);
    const vouchedBefore = before !== undefined && before.startsWith(`${stamp}:`) ? before.slice(stamp.length + 1) : undefined;
    if (trustNone || info.mtimeNs >= at || (since !== null && info.mtimeNs >= since)) {
      const signature = `${stamp}:${hashOf(file)}`;
      signatures.set(file, signature);
      keep.set(file, signature);
    } else if (vouchedBefore !== undefined) {
      const hash = hashOf(file);
      if (hash === vouchedBefore) {
        signatures.set(file, before!);
        keep.set(file, stamp);
      } else {
        signatures.set(file, `${stamp}:${hash}`);
        keep.set(file, `${stamp}:${hash}`);
      }
    } else {
      signatures.set(file, stamp);
      keep.set(file, stamp);
    }
  }
  return { at, signatures, keep };
}
