'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const original = {
 id: 'z', provider: 'Example', title: 'Old', category: 'PCB', status: 'active',
 type: 'sample', payment: 'unknown', cadence: 'first', audience: ['personal'],
 region: 'CN', benefit: 'Sample', gate: 'Registration', cost: 'Check', terms: 'Terms',
 example: 'Example', deadline: null, lastVerified: '2024-02-29', sourceUpdated: null,
 rank: 1, source: [{label: 'Official', url: 'https://example.org/'}]
};
const other = {...original, id: 'b'};
const update = {...original, title: 'Corrected', cost: 'Shipping'};
const added = {...original, id: 'a'};
const base = JSON.stringify([original, other]) + '\r\n';
const input = JSON.stringify([update, other, added]);
const result = JSON.stringify([update, other, added], null, 2) + '\n';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const plan = {
 baseSha256: sha(base), inputSha256: sha(input), resultSha256: sha(result),
 counts: {added: 1, updated: 1, unchanged: 1, total: 3},
 changes: [
  {id: 'a', action: 'added', fields: Object.keys(added).sort()},
  {id: 'z', action: 'updated', fields: ['cost', 'title']}
 ]
};
const expected = {...plan, planSha256: sha(JSON.stringify(plan))};
const preview = ['--preview', 'input.json'];
const legacy = ['input.json'];
const apply = p => ['--apply', '--expect-base', p.baseSha256, '--expect-plan', p.planSha256, 'input.json'];

function fixture(name, check) {
 test(name, () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cyberegg-upsert-'));
  const file = name => path.join(cwd, name);
  const write = (name, bytes) => fs.writeFileSync(file(name), bytes);
  const read = name => fs.readFileSync(file(name), 'utf8');
  const state = () => Object.fromEntries(fs.readdirSync(cwd).filter(n => n !== 'scripts')
   .map(n => [n, fs.readFileSync(file(n))]));
  function run(args, error, expectedState) {
   const before = state();
   const preload = fs.existsSync(file('hook.cjs')) ? ['--require', './hook.cjs'] : [];
   const p = spawnSync(process.execPath, [...preload, 'scripts/upsert.cjs', ...args], {cwd, encoding: 'utf8'});
   assert.ifError(p.error);
   assert.equal(p.status, error ? 1 : 0, p.stderr);
   if (error || args[0] === '--preview') assert.deepEqual(state(), expectedState ?? before);
   if (error) {
    assert.equal(p.stdout, '');
    assert.match(p.stderr, error);
    return;
   }
   assert.equal(p.stderr, '');
   const report = JSON.parse(p.stdout);
   assert.equal(p.stdout, JSON.stringify(report) + '\n');
   return report;
  }
  try {
   fs.mkdirSync(file('scripts'));
   for (const name of ['upsert.cjs', 'data.cjs']) {
    fs.copyFileSync(path.join(__dirname, name), file('scripts/' + name));
   }
   write('offers.json', base);
   write('input.json', input);
   check({run, read, write, state});
  } finally {
   fs.rmSync(cwd, {recursive: true, force: true});
  }
 });
}

// Detect even transient lock or temp creation, independently of cleanup.
const forbidWrites = `
 const fs = require('node:fs');
 const open = fs.openSync;
 fs.openSync = (file, flags, ...rest) => {
  if (flags !== 'r') throw Error('unexpected write');
  return open(file, flags, ...rest);
 };
 fs.writeFileSync = fs.renameSync = fs.unlinkSync = () => { throw Error('unexpected write'); };
`;

fixture('preview is read-only, stable and binds exact bytes, sorted IDs and fields', ({run, write}) => {
 write('hook.cjs', forbidWrites);
 for (let i = 0; i < 2; i++) assert.equal(JSON.stringify(run(preview)), JSON.stringify(expected));
});

for (const rows of [[], [original]]) {
 fixture('no-op preserves noncanonical bytes for ' + rows.length + ' incoming rows', ({run, write, state}) => {
  write('input.json', JSON.stringify(rows));
  const before = state();
  const p = run(preview);
  assert.deepEqual(p.counts, {added: 0, updated: 0, unchanged: rows.length, total: 2});
  assert.deepEqual(p.changes, []);
  assert.equal(p.resultSha256, sha(base));
  assert.deepEqual(run(apply(p)), p);
  assert.deepEqual(state(), before);
 });
}

fixture('matching guarded apply writes precisely the previewed result and preserves unrelated files', ({run, read, write, state}) => {
 write('offers.json.tmp', 'unrelated');
 const before = state();
 const p = run(preview);
 assert.deepEqual(run(apply(p)), expected);
 assert.equal(sha(read('offers.json')), p.resultSha256);
 assert.deepEqual(state(), {...before, 'offers.json': Buffer.from(result)});
 run(apply(p), /Base SHA-256 mismatch/);
});

fixture('wrong plan or base fails before lock creation', ({run, write}) => {
 write('hook.cjs', forbidWrites);
 run(apply({...expected, planSha256: '0'.repeat(64)}), /Plan SHA-256 mismatch/);
 run(apply({...expected, baseSha256: '0'.repeat(64)}), /Base SHA-256 mismatch/);
});

fixture('missing, invalid, duplicate or mixed flags cannot select legacy mode', ({run, write}) => {
 write('hook.cjs', forbidWrites);
 const args = apply(expected);
 for (const bad of [[], ['--apply'], ['--apply', 'input.json'], ['--preview', ...args],
  [...args, 'input.json'], ['--expect-base', expected.baseSha256, 'input.json'],
  ['--apply', '--expect-base', expected.baseSha256, 'input.json'],
  ['--apply', '--expect-plan', expected.planSha256, 'input.json'],
  ['--apply', '--expect-base', expected.baseSha256, '--expect-base', expected.baseSha256, 'input.json'],
  apply({...expected, baseSha256: 'a'.repeat(63)}), apply({...expected, planSha256: 'x'.repeat(64)})]) {
  run(bad, /Usage|64-hex/);
 }
});

for (const [label, changed] of [
 ['same-day correction', JSON.stringify([{...original, title: 'Newer correction'}, other])],
 ['unexpected new ID in base', JSON.stringify([original, other, {...added, id: 'extra'}])],
 ['changed unrelated ID in base', JSON.stringify([original, {...other, id: 'c'}])],
 ['base whitespace only', base + ' ']
]) {
 fixture('rejects stale preview after ' + label, ({run, write}) => {
  const p = run(preview);
  write('offers.json', changed);
  run(apply(p), /Base SHA-256 mismatch/);
  assert.notEqual(run(preview).planSha256, p.planSha256);
 });
}

for (const [label, changed] of [
 ['extra ID', JSON.stringify([update, other, added, {...added, id: 'extra'}])],
 ['different ID', JSON.stringify([update, other, {...added, id: 'different'}])],
 ['different field', JSON.stringify([{...update, gate: 'New'}, other, added])],
 ['different value', JSON.stringify([{...update, title: 'Another'}, other, added])],
 ['input whitespace only', input + '\n']
]) {
 fixture('rejects changed input with ' + label, ({run, write}) => {
  const p = run(preview);
  write('input.json', changed);
  run(apply(p), /Plan SHA-256 mismatch/);
  assert.notEqual(run(preview).planSha256, p.planSha256);
 });
}

for (const [label, invalid, error] of [
 ['taxonomy', {...added, category: ['PCB']}, /Invalid taxonomy/],
 ['invalid date', {...added, deadline: '2024-02-30'}, /Date invalid/],
 ['source newer than verification', {...added, sourceUpdated: '2024-03-01'}, /Date invalid/],
 ['older verification', {...original, lastVerified: '2024-02-28'}, /Older verification/],
 ['duplicate ID', other, /Duplicate/]
]) {
 fixture('rejects entire batch on ' + label, ({run, write}) => {
  write('input.json', JSON.stringify([{...other, title: 'Valid change'}, invalid]));
  for (const args of [preview, apply(expected), legacy]) run(args, error);
 });
}

fixture('malformed input and duplicate baseline fail without output or writes', ({run, write}) => {
 for (const bad of ['', '[{', Buffer.from([0xff])]) {
  write('input.json', bad);
  for (const args of [preview, apply(expected), legacy]) run(args, /Invalid JSON/);
 }
 write('input.json', input);
 write('offers.json', JSON.stringify([original, original]));
 for (const args of [preview, apply(expected), legacy]) run(args, /Duplicate/);
});

fixture('legacy single record preserves counts, replacement and no-op behavior', ({run, write, read, state}) => {
 write('input.json', JSON.stringify(update));
 assert.deepEqual(run(legacy), {added: 0, updated: 1, unchanged: 0, total: 2});
 assert.equal(read('offers.json'), JSON.stringify([update, other], null, 2) + '\n');
 const before = state();
 assert.deepEqual(run(legacy), {added: 0, updated: 0, unchanged: 1, total: 2});
 assert.deepEqual(state(), before);
});

fixture('both writers respect existing lock, preview needs no lock', ({run, write}) => {
 write('offers.json.lock', 'held by another writer');
 assert.deepEqual(run(preview), expected);
 for (const args of [apply(expected), legacy]) run(args, /EEXIST.*offers.json.lock/);
});

for (const [file, bytes, error] of [
 ['offers.json', base, /Base changed during upsert/],
 ['input.json', input, /Input changed during upsert/]
]) {
 fixture('both writers preserve a competing edit to ' + file + ' after staging', ({run, write, state}) => {
  // Inject an edit synchronously so the race test has no timing assumptions.
  write('hook.cjs', `
   const fs = require('node:fs'), write = fs.writeFileSync;
   fs.writeFileSync = (...args) => {
    write(...args);
    if (!fs.existsSync('offers.json.lock')) throw Error('missing lock');
    write('${file}', '[]');
   };
  `);
  for (const args of [apply(expected), legacy]) {
   write(file, bytes);
   run(args, error, {...state(), [file]: Buffer.from('[]')});
  }
 });
}

fixture('partial temp write is discarded on error', ({run, write}) => {
 write('hook.cjs', `
  const fs = require('node:fs'), write = fs.writeFileSync;
  fs.writeFileSync = (fd, bytes) => {
   write(fd, bytes.subarray(0, 10));
   throw Error('simulated disk full');
  };
 `);
 for (const args of [apply(expected), legacy]) run(args, /simulated disk full/);
});

fixture('rename failure cleans up only the writer’s own lock and temp', ({run, write}) => {
 write('offers.json.foreign.tmp', 'untouched');
 write('hook.cjs', `
  const fs = require('node:fs'), path = require('node:path');
  fs.renameSync = (from, to) => {
   if (path.dirname(from) !== path.dirname(to) || !fs.existsSync(from)) throw Error('bad staging');
   throw Error('simulated rename failure');
  };
 `);
 for (const args of [apply(expected), legacy]) run(args, /simulated rename failure/);
});


fixture('post-commit lock cleanup failure reports committed result and preserves the lock', ({run, write, state}) => {
 write('hook.cjs', `
  const fs = require('node:fs'), unlink = fs.unlinkSync;
  fs.unlinkSync = file => {
   if (file.endsWith('offers.json.lock')) throw Error('simulated lock cleanup failure');
   return unlink(file);
  };
 `);
 const before = state();
 run(apply(expected), /Result committed; lock cleanup failed.*Verify result SHA-256/, {
  ...before, 'offers.json': Buffer.from(result), 'offers.json.lock': Buffer.alloc(0)
 });
});
