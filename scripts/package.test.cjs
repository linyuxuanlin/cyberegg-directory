'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const S = require('./snapshot.cjs');
const pkg = require('../package.json');
const descriptor = require('../public/ai-tool.json');
const root = path.resolve(__dirname, '..');

test('offline archive installs both read-only bins with the public snapshot and advertised schemas', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cyberegg package '));
  t.after(() => fs.rmSync(tmp, {recursive:true, force:true}));
  const prefix = path.join(tmp, 'install');
  const cwd = path.join(tmp, 'caller');
  fs.mkdirSync(prefix);
  fs.mkdirSync(cwd);

  function npm(args, dir) {
    const cmd = process.env.npm_execpath ? [process.execPath, process.env.npm_execpath] : ['npm'];
    const p = spawnSync(cmd[0], [...cmd.slice(1), ...args, '--offline', '--ignore-scripts',
      '--no-audit', '--no-fund', '--no-update-notifier', '--cache', path.join(tmp, args[0]+'-cache')],
      {cwd:dir, encoding:'utf8'});
    assert.ifError(p.error);
    assert.equal(p.status, 0, p.stderr);
    return p.stdout;
  }

  const [pack] = JSON.parse(npm(['pack', '--json', '--pack-destination', tmp], root));
  assert.equal(pack.filename, 'cyberegg-directory-'+pkg.version+'.tgz');
  const files = ['LICENSE', 'README.md', 'bin/cyberegg.cjs', 'bin/mcp.cjs', 'package.json',
    'public/ai-tool.json', 'public/data.json', 'public/llms.txt', 'scripts/data.cjs', 'scripts/snapshot.cjs'];
  assert.deepEqual(pack.files.map(f => f.path).sort(), files);
  npm(['install', '--prefix', prefix, '--no-save', path.join(tmp, pack.filename)], cwd);
  const installed = path.join(prefix, 'node_modules', 'cyberegg-directory');
  const manifest = require(path.join(installed, 'package.json'));
  assert.equal(manifest.name, 'cyberegg-directory');
  assert.equal(manifest.version, pkg.version);
  assert.equal(manifest.private, true);
  assert.deepEqual(manifest.bin, {cyberegg:'bin/cyberegg.cjs', 'cyberegg-mcp':'bin/mcp.cjs'});
  for (const key of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.deepEqual(manifest[key] ?? {}, {});
  }
  for (const file of files) {
    assert.deepEqual(fs.readFileSync(path.join(installed, file)), fs.readFileSync(path.join(root, file)), file);
  }
  const current = S.read(path.join(root, 'public/data.json'));
  const previous = path.join(tmp, 'synthetic previous.json');
  const priorDate = new Date(Date.parse(current.generatedOn)-86400000).toISOString().slice(0,10);
  const priorRows = current.offers.filter(r => r.lastVerified <= priorDate);
  fs.writeFileSync(previous, JSON.stringify(S.make(priorRows, priorDate)));

  function run(name, args, input = '', status = 0) {
    const bin = path.join(prefix, 'node_modules', '.bin', name);
    const p = process.platform === 'win32'
      ? spawnSync(process.execPath, [path.join(installed, manifest.bin[name]), ...args], {cwd, input, encoding:'utf8'})
      : spawnSync(bin, args, {cwd, input, encoding:'utf8'});
    assert.ifError(p.error);
    assert.equal(p.status, status, p.stderr);
    assert.ok(!p.stdout.includes(tmp) && !p.stderr.includes(tmp));
    if (status) assert.equal(p.stdout, '');
    else assert.equal(p.stderr, '');
    return status ? p.stderr : p.stdout;
  }
  const cli = (...args) => JSON.parse(run('cyberegg', args));
  const info = cli('info');
  assert.equal(info.contentHash, current.snapshot.contentHash);
  assert.equal(info.generatedOn, current.generatedOn);
  assert.equal(info.integrity, 'content-digest-matches');
  const filters = {status:'expired'};
  const expired = cli('search', JSON.stringify(filters));
  const id = 'jlccnc-black-friday-2026';
  assert.ok(expired.offers.some(r => r.id === id));
  assert.ok(expired.offers.every(r => r.effectiveStatus === 'expired'));
  assert.ok(cli('search').offers.every(r => r.effectiveStatus === 'active'));
  const detail = cli('get', id);
  assert.equal(detail.offer.effectiveStatus, 'expired');
  assert.equal(detail.offer.eligibilityConfirmed, false);
  assert.equal(detail.offer.checkoutTotalConfirmed, false);
  assert.ok(detail.offer.source.length);
  const delta = cli('--previous', previous, 'compare');
  assert.equal(delta.before.generatedOn, priorDate);
  assert.deepEqual(delta.added.map(r => r.id), current.offers.filter(r => r.lastVerified > priorDate).map(r => r.id));
  assert.match(run('cyberegg', ['compare'], '', 1), /--previous/);
  assert.match(run('cyberegg', ['search', '{"status":"invalid"}'], '', 1), /Invalid status/);

  const request = (id, method, params) => ({jsonrpc:'2.0', id, method, params});
  const call = (id, name, args = {}) => request(id, 'tools/call', {name, arguments:args});
  function mcp(args, calls) {
    const input = [request(1, 'initialize', {protocolVersion:'2025-06-18', capabilities:{},
      clientInfo:{name:'offline-test', version:'1'}}), request(undefined, 'notifications/initialized'),
      request(2, 'tools/list'), ...calls].map(q => JSON.stringify(q)).join('\n')+'\n';
    const replies = run('cyberegg-mcp', args, input).trim().split('\n').map(JSON.parse);
    assert.deepEqual(replies.map(r => r.id), [1, 2, ...calls.map(c => c.id)]);
    return replies.map(r => r.result);
  }
  const [init, list, ...results] = mcp(['--previous', previous], [
    call(3, 'get_snapshot_info'), call(4, 'search_maker_benefits', filters),
    call(5, 'get_maker_benefit', {id}), call(6, 'compare_maker_snapshots'),
    call(7, 'search_maker_benefits', {status:'invalid'}), call(8, 'get_snapshot_info', {path:previous})
  ]);
  assert.equal(descriptor.transport, 'stdio');
  assert.equal(descriptor.command, 'cyberegg-mcp');
  assert.equal(descriptor.version, pkg.version);
  assert.deepEqual(init.serverInfo, {name:'cyberegg', version:pkg.version});
  const schema = ({name, inputSchema}) => ({name, inputSchema});
  assert.equal(list.tools.length, 4);
  assert.deepEqual(list.tools.map(schema), descriptor.tools.map(schema));
  for (const tool of list.tools) {
    assert.deepEqual(tool.annotations, {readOnlyHint:true, destructiveHint:false, openWorldHint:false});
  }
  assert.deepEqual(results.map(r => r.isError), [false,false,false,false,true,true]);
  assert.deepEqual(results.slice(0,4).map(r => r.structuredContent), [info,expired,detail,delta]);
  const missing = mcp([], [call(3, 'compare_maker_snapshots')])[2];
  assert.equal(missing.isError, true);
  assert.match(missing.structuredContent.error, /--previous/);
  for (const bin of ['cyberegg', 'cyberegg-mcp']) {
    const file = path.join(tmp, bin+'-invalid.json');
    const args = ['--snapshot', file];
    if (bin === 'cyberegg') args.push('info');
    assert.match(run(bin, args, '', 1), /Cannot read snapshot/);
    fs.writeFileSync(file, tmp);
    assert.match(run(bin, args, '', 1), /Invalid JSON/);
    const bad = structuredClone(current);
    bad.offers[0].status = ['expired'];
    fs.writeFileSync(file, JSON.stringify(bad));
    assert.match(run(bin, args, '', 1), /Invalid taxonomy/);
    const canary = 'canary-synthetic-record-id';
    for (const [key, value, expected] of [
      ['status', ['expired'], 'Invalid taxonomy'], ['audience', [], 'Audience invalid'],
      ['lastVerified', 'invalid-date', 'Date invalid'], ['rank', 0, 'Rank invalid'],
      ['source', [], 'Source invalid'],
    ]) {
      const badRecord = structuredClone(current);
      badRecord.offers[0].id = canary;
      badRecord.offers[0][key] = value;
      fs.writeFileSync(file, JSON.stringify(badRecord));
      const diagnostic = run(bin, args, '', 1);
      assert.equal(diagnostic.trim(), expected);
      assert.ok(!diagnostic.includes(canary));
    }
  }
  assert.deepEqual(fs.readdirSync(cwd), []);
});
