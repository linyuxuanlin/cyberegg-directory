# 赛博鸡蛋 · Cyber Egg

独立的硬件研发资源索引。收集官方可追溯的打样减免、样品、配购和赞助，解释适用身份、首领/复领、运费、税费、实际资格与限制，不以“免费”作为一概承诺。

站点：https://cyberegg.wiki-power.com/
公开源码：https://github.com/linyuxuanlin/cyberegg-directory

## Local CLI and MCP

**Cyber Egg v0.2.1** provides offline, read-only access to published maker benefit rules. The private npm package `cyberegg-directory@0.2.1` has no runtime dependencies. Use the GitHub release archive or pack the matching source locally. There is no npm registry publication.

The tools never contact vendors, access accounts, write files, redeem coupons or place orders. Cite the record's official sources and verification date. Check current eligibility, stock, shipping, taxes and checkout total with the provider before acting. Never promise free checkout or present `unknown` or `expired` results as active.

### Verify and install locally

Use Node.js 18+ and npm. Put `cyberegg-directory-0.2.1.tgz` and `cyberegg-directory-0.2.1.tgz.sha256` together. The following macOS/Linux shell example works from any writable directory. Replace the first path with the absolute directory holding both files. On Linux you can substitute `sha256sum -c` for `shasum -a 256 -c`.

```sh
assets="/absolute/path/to/release"
archive=cyberegg-directory-0.2.1.tgz
(cd "$assets" && shasum -a 256 -c "$archive.sha256") &&
  egg=$(mktemp -d "$PWD/cyberegg-local.XXXXXX") &&
  npm install --prefix "$egg" --offline --ignore-scripts --no-audit --no-fund --no-save "$assets/$archive" &&
  printf 'Installed in %s\n' "$egg"
```

Continue only after the checksum and install succeed. Keep the printed absolute directory as `egg` for later shells. This fresh directory belongs to the caller. No global install, repository checkout, build, registry access or PATH change is needed.

### Query the included snapshot

```sh
cli="$egg/node_modules/.bin/cyberegg"
"$cli" info
"$cli" search '{"category":"PCB","audience":"personal","status":"all"}'
"$cli" get jlc-cnc-monthly
"$cli" search '{"status":"expired"}'
```

The v0.2.1 archive includes a **fixed** schema v1 snapshot of 23 public records. Both `generatedOn` and the latest `lastVerified` are **2026-12-30** (Asia/Shanghai). Check individual records for earlier dates. No automatic refresh occurs.

| What to check | SHA-256 |
| --- | --- |
| Exact bytes of bundled `public/data.json` | `6ed68f71e8fb5d9fdac715e6306de5ae338cf84485c95d235f79eadd9b85a55f` |
| `info` → `contentHash` | `d6bfc070fa4bd2b1583e46c8643857f12764d13350d7b8a76dee6c9e6e412e14` |

The content digest covers normalized public records sorted by stable ASCII ID. Changing only the build date leaves it unchanged. Expect `integrity` to be `content-digest-matches` for the bundle. Older v1 files without a digest report `legacy-no-digest`. Checksums detect differences. They provide no signature or proof of current vendor terms.

`info`, `search` and `get` calculate effective status on the local clock's Shanghai date (`asOf`). Results may change as records age. A passed deadline makes a record expired. Otherwise an active record last verified more than 30 days ago becomes unknown. Search defaults to effective `active` and may return zero matches. Use `status` values `all`, `unknown` or `expired` to review other records. Additional filters are `query`, `category`, `audience`, `type`, `payment`, `cadence`, `limit` (1 to 100) and `offset` (0 to 1000). See the bundled `public/ai-tool.json` for accepted values.

### Compare two local snapshots

Only comparison requires a previous snapshot. None is bundled. Supply absolute paths to trusted public v1 files saved separately. Never pass credentials or private files. Omit `--snapshot` to use the included data. Put options before the command.

```sh
"$cli" --previous /absolute/path/previous.json compare
"$cli" --snapshot /absolute/path/current.json info
"$cli" --snapshot /absolute/path/current.json --previous /absolute/path/previous.json compare
```

The previous file's date must be no later than the current file's. The comparison reports additions, removals, changed fields and status aging using the two snapshot dates. Removal alone cannot establish that a vendor ended an offer.

### Connect a local MCP client

Use the absolute path printed by the following command in place of the example command below. The client must be able to find Node.js.

```sh
printf '%s\n' "$egg/node_modules/.bin/cyberegg-mcp"
```

```json
{
  "mcpServers": {
    "cyberegg": {
      "command": "/absolute/path/to/cyberegg-local.XXXXXX/node_modules/.bin/cyberegg-mcp",
      "args": []
    }
  }
}
```

Alternatively, use the absolute path to the Node executable as `command` and the absolute path to `node_modules/cyberegg-directory/bin/mcp.cjs` inside the install directory as the first argument. Append optional `--snapshot` and `--previous` flags and their absolute paths at startup. For example, with the installed bin use `"args": ["--previous", "/absolute/path/previous.json"]`. Restart the server after changing files.

The stdio server identifies itself as `{"name":"cyberegg","version":"0.2.1"}` in `initialize`. It offers four read-only tools. Tool arguments cannot select files or fetch URLs.

| CLI | MCP tool | Example arguments |
| --- | --- | --- |
| `info` | `get_snapshot_info` | `{}` |
| `search` | `search_maker_benefits` | `{"category":"PCB","status":"all"}` |
| `get` | `get_maker_benefit` | `{"id":"jlc-cnc-monthly"}` |
| `compare` | `compare_maker_snapshots` | `{}` with `--previous` configured |

### Reproduce the archive from source

Use the clean v0.2.1 release source root with its checked-in public files. The website build regenerates dated files independently. Skip that build when reproducing the archive. The reference toolchain is Node.js 22.22.1 and npm 10.9.4.

```sh
npm pack --offline --ignore-scripts
shasum -a 256 cyberegg-directory-0.2.1.tgz
```

Compare the result with the trusted release checksum. The [website maintenance guide](MAINTAINING.md) and maintenance scripts are available only in the source tree.

## 许可和隐私

代码 MIT；本站原创摘要可按 CC BY 4.0 引用并注明 赛博鸡蛋/Cyber Egg 和原始官方来源。厂商商标、条款、活动及外部页面不在本站许可范围。无账号、购买、返利或联系人收集。仅公开事实和项目用途示例。
