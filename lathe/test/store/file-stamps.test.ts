// A same-size edit in the same timestamp tick as a scan is never missed (git's racily-clean rule), and a file the
// last scan could vouch for is judged by its stamp alone, unread.
import { describe, expect, it } from 'vitest';
import { signFiles, type FileReader } from '../../src/platform/data/file-stamps.ts';

// A filesystem whose clock advances in coarse ticks: every write in a tick gets that tick's mtime and ctime.
function coarseFs() {
  let tick = 1_000_000_000n;
  let clockOk = true;
  const files = new Map<string, { text: string; mtimeNs: bigint }>();
  const reads: string[] = [];
  const reader: FileReader = {
    stat: (file) => {
      const f = files.get(file)!;
      return { size: BigInt(Buffer.byteLength(f.text)), mtimeNs: f.mtimeNs, ctimeNs: f.mtimeNs, ino: 7n };
    },
    read: (file) => { reads.push(file); return Buffer.from(files.get(file)!.text); },
    now: (): bigint | null => (clockOk ? tick : null),
  };
  return {
    reader, reads,
    write: (file: string, text: string) => files.set(file, { text, mtimeNs: tick }),
    nextTick: () => { tick += 4_000_000n; },
    breakClock: () => { clockOk = false; },
  };
}

describe('LA-WBN-UC03-R03-T03 a same-size edit in the timestamp tick of the last scan is read again; a file the last scan vouched for is judged by its stamp alone', () => {
  it('sees a same-size edit made in the tick of the last scan', () => {
    const fs = coarseFs();
    fs.write('q.jsonl', '{"title":"Burst 1"}');
    const first = signFiles(['q.jsonl'], null, fs.reader);
    fs.write('q.jsonl', '{"title":"Burst 2"}'); // same size, same tick: same mtime and ctime
    const second = signFiles(['q.jsonl'], first.at, fs.reader);
    expect(second.signatures.get('q.jsonl')).not.toBe(first.signatures.get('q.jsonl'));
    fs.write('q.jsonl', '{"title":"Burst 3"}');
    const third = signFiles(['q.jsonl'], second.at, fs.reader);
    expect(third.signatures.get('q.jsonl')).not.toBe(second.signatures.get('q.jsonl'));
  });

  it('sees no change in a file written back as it was in the same tick', () => {
    const fs = coarseFs();
    fs.write('q.jsonl', '{"title":"A"}');
    const first = signFiles(['q.jsonl'], null, fs.reader);
    fs.write('q.jsonl', '{"title":"A"}');
    expect(signFiles(['q.jsonl'], first.at, fs.reader).signatures.get('q.jsonl')).toBe(first.signatures.get('q.jsonl'));
  });

  it('judges a file last changed before the previous scan by its stamp alone, without reading it', () => {
    const fs = coarseFs();
    fs.write('q.jsonl', '{"title":"A"}');
    fs.nextTick();
    const first = signFiles(['q.jsonl'], null, fs.reader);
    fs.nextTick();
    fs.reads.length = 0;
    const second = signFiles(['q.jsonl'], first.at, fs.reader);
    expect(fs.reads).toEqual([]);
    expect(second.signatures.get('q.jsonl')).toBe(first.signatures.get('q.jsonl'));
    // A later edit in a later tick shows by its stamp.
    fs.write('q.jsonl', '{"title":"B"}');
    fs.nextTick();
    expect(signFiles(['q.jsonl'], second.at, fs.reader).signatures.get('q.jsonl')).not.toBe(second.signatures.get('q.jsonl'));
  });

  it('trusts no stamp when the timestamps\' clock can\'t be read: every file is hashed, and a same-tick edit still shows', () => {
    const fs = coarseFs();
    fs.write('q.jsonl', '{"title":"A"}');
    fs.nextTick();
    fs.nextTick();
    fs.breakClock();
    const first = signFiles(['q.jsonl'], null, fs.reader);
    expect(first.at).toBeNull();
    expect(fs.reads).toEqual(['q.jsonl']);
    fs.write('q.jsonl', '{"title":"B"}');
    const second = signFiles(['q.jsonl'], first.at, fs.reader);
    expect(second.signatures.get('q.jsonl')).not.toBe(first.signatures.get('q.jsonl'));
    fs.write('q.jsonl', '{"title":"B"}');
    expect(signFiles(['q.jsonl'], second.at, fs.reader).signatures.get('q.jsonl')).toBe(second.signatures.get('q.jsonl'));
  });
});
