'use strict';
const fs = require('node:fs');
const {createHash, randomUUID} = require('node:crypto');
const D = require('./data.cjs');

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const lock = D.location + '.lock';

function parseArgs(args) {
 const input = args.at(-1);
 if (input && !input.startsWith('-')) {
  if (args.length === 1) return {mode: 'legacy', input};
  if (args.length === 2 && args[0] === '--preview') return {mode: 'preview', input};
  if (args.length === 6 && args[0] === '--apply' &&
      args[1] === '--expect-base' && args[3] === '--expect-plan') {
   const digest = /^[0-9a-f]{64}$/i;
   if (!digest.test(args[2]) || !digest.test(args[4])) throw Error('Expected two 64-hex SHA-256 digests');
   return {mode: 'apply', input, base: args[2].toLowerCase(), plan: args[4].toLowerCase()};
  }
 }
 throw Error('Usage: node scripts/upsert.cjs [--preview | --apply --expect-base <sha> --expect-plan <sha>] <JSON file>');
}

function parse(bytes, label) {
 try {
  return JSON.parse(new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(bytes));
 } catch {
  throw Error('Invalid JSON in ' + label);
 }
}

function planUpdate(base, input) {
 const data = D.validate(parse(base, 'offers.json'));
 const rows = parse(input, 'input');
 const incoming = D.validate(Array.isArray(rows) ? rows : [rows]);
 const map = new Map(data.map(row => [row.id, row]));
 const changes = [];
 let added = 0, updated = 0, unchanged = 0;
 for (const row of incoming) {
  const previous = map.get(row.id);
  if (previous && previous.lastVerified > row.lastVerified) throw Error('Older verification date: ' + row.id);
  if (previous && JSON.stringify(previous) === JSON.stringify(row)) {
   unchanged++;
   continue;
  }
  if (previous) updated++;
  else added++;
  const keys = new Set([...Object.keys(previous ?? {}), ...Object.keys(row)]);
  const fields = [...keys].filter(key => !previous || !Object.hasOwn(previous, key) ||
   !Object.hasOwn(row, key) || JSON.stringify(previous[key]) !== JSON.stringify(row[key])).sort();
  changes.push({id: row.id, action: previous ? 'updated' : 'added', fields});
  map.set(row.id, row);
 }
 const merged = D.validate([...map.values()]);
 changes.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
 // A no-op preserves the original bytes, including whitespace.
 const result = changes.length ? Buffer.from(JSON.stringify(merged, null, 2) + '\n') : base;
 const plan = {
  baseSha256: sha256(base), inputSha256: sha256(input), resultSha256: sha256(result),
  counts: {added, updated, unchanged, total: merged.length}, changes
 };
 return {result, report: {...plan, planSha256: sha256(JSON.stringify(plan))}};
}

function commit(inputPath, base, input, result) {
 function checkFiles() {
  if (!fs.readFileSync(inputPath).equals(input)) throw Error('Input changed during upsert');
  if (!fs.readFileSync(D.location).equals(base)) throw Error('Base changed during upsert');
 }

 // Only a successful exclusive create grants ownership. Never reclaim a stale lock.
 const lockFd = fs.openSync(lock, 'wx', 0o600);
 let committed = false, failure;
 try {
  fs.closeSync(lockFd);
  checkFiles();
  if (result.equals(base)) return;
  const temp = D.location + '.' + randomUUID() + '.tmp';
  const fd = fs.openSync(temp, 'wx');
  let renamed = false;
  try {
   try {
    fs.writeFileSync(fd, result);
   } finally {
    fs.closeSync(fd);
   }
   checkFiles();
   fs.renameSync(temp, D.location);
   renamed = true;
   committed = true;
  } finally {
   if (!renamed) fs.unlinkSync(temp);
  }
 } catch (error) {
  failure = error;
  throw error;
 } finally {
  try { fs.unlinkSync(lock); } catch (error) {
   if (committed) throw Error('Result committed; lock cleanup failed. Verify result SHA-256 and inspect the lock before retrying: ' + error.message);
   throw Error((failure ? failure.message : 'No changes written') + '; lock cleanup failed. Inspect the lock before retrying: ' + error.message);
  }
 }
}

function main() {
 const args = parseArgs(process.argv.slice(2));
 const base = fs.readFileSync(D.location);
 const input = fs.readFileSync(args.input);
 const {result, report} = planUpdate(base, input);
 if (args.mode === 'apply') {
  if (args.base !== report.baseSha256) throw Error('Base SHA-256 mismatch');
  if (args.plan !== report.planSha256) throw Error('Plan SHA-256 mismatch');
 }
 if (args.mode !== 'preview') commit(args.input, base, input, result);
 console.log(JSON.stringify(args.mode === 'legacy' ? report.counts : report));
}

try {
 main();
} catch (error) {
 console.error(error.message);
 process.exitCode = 1;
}
