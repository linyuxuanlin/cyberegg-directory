# 赛博鸡蛋 · Cyber Egg

独立的硬件研发资源索引。收集官方可追溯的打样减免、样品、配购和赞助，解释适用身份、首领/复领、运费、税费、实际资格与限制，不以“免费”作为一概承诺。

站点：https://cyberegg.wiki-power.com/
公开源码：https://github.com/linyuxuanlin/cyberegg-directory

## 本地运行

Node.js 18+，没有运行时依赖。

```sh
npm run build
npm test
npm run serve
# http://127.0.0.1:18767/
```

本地静态服务只监听 127.0.0.1。前端 no-login、无外部分析、无支付、无代领券，仅本机浏览器收藏。静态 HTML 支持禁用 JavaScript 后阅读全部条目，增强交互提供搜索、类别、状态、对象、领取节奏、费用、资源形式、排序及关注。


## Local CLI and MCP

The offline tools return the directory's **published rules**, not current coupon stock, personal eligibility or actual checkout totals. They perform no network requests, account access, redemption or writes. Use the official source links to independently verify any offer before spending money or submitting a design.

Install from the source package (Node.js 18+, no runtime dependencies; not published on the npm registry):

```sh
git clone https://github.com/linyuxuanlin/cyberegg-directory
cd cyberegg-directory
npm run build
npm pack
npm install -g ./cyberegg-directory-0.2.1.tgz
cyberegg info
cyberegg search '{"category":"PCB","audience":"personal","payment":"shipping_extra"}'
cyberegg get jlc-cnc-monthly
```

Search supports query, category, status (active by default, all/unknown/expired explicit), audience, type, payment, cadence, limit (1–100), offset (0–1000). Each record includes official links, raw status and current effective status, verification date, costs and limits. The bundled snapshot is only as recent as its displayed published date. Review stale and expired records separately. Download a new **public** snapshot from [data.json](https://cyberegg.wiki-power.com/data.json) yourself, save it as a distinct file, and pass the absolute path. Never use private files or credentials as snapshots.

```sh
cyberegg --snapshot /absolute/path/current.json search '{"query":"3D","status":"all"}'
cyberegg --previous /absolute/path/previous.json --snapshot /absolute/path/current.json compare
```

The original version-1 data schema remains compatible. The added `snapshot.contentHash` is SHA-256 over the normalized public records, sorted by stable ASCII ID, not over the entire file; it changes when record content changes, not just the build date. It is an integrity indicator, **not a signature** or proof that a vendor verified it. Legacy version-1 files without a digest are marked as such. Comparison reports added, removed and changed fields plus status aging between the two actual snapshot dates; deletion is not proof that a vendor ended an offer. Nothing invents a previous snapshot.

For a local MCP client that supports stdio, configure:

```json
{"mcpServers":{"cyberegg":{"command":"cyberegg-mcp","args":[]}}}
```

Or use the checkout directly with the absolute path to `bin/mcp.cjs` and command `node`. Optionally provide startup arguments `["--snapshot","/absolute/current.json","--previous","/absolute/previous.json"]`. Four read-only tools: `search_maker_benefits`, `get_maker_benefit`, `get_snapshot_info`, `compare_maker_snapshots`. The comparison tool requires a prior snapshot configured at startup; tools cannot select files, fetch URLs, or execute arbitrary instructions. Restart the process after replacing a snapshot. See the [machine-readable descriptor](https://cyberegg.wiki-power.com/ai-tool.json).

## 数据与刷新

`offers.json` 是唯一源数据，稳定 ID。每项要求 `provider,title,category,status,type,payment,cadence,audience,region,benefit,gate,cost,terms,example,deadline,lastVerified,sourceUpdated,rank,source[{label,url}]`。使用 `scripts/data.cjs` 里的枚举；日期为 YYYY-MM-DD、北京时间。仅来源为公开厂家/官方活动或官方文档。原始证据只保留官方链接和自行改写的事实，不收录私人账号、优惠券专属码、手机号、个人地址或秘密项目。

```sh
npm run refresh
node scripts/upsert.cjs --preview input.json
# 核对预览和原始记录后，分别填入该次预览的 baseSha256 和 planSha256
node scripts/upsert.cjs --apply --expect-base '<baseSha256>' --expect-plan '<planSha256>' input.json
npm run build
npm test
```

`input.json` 可包含一条完整记录或记录数组。同 ID 整条替换，新 ID 追加。预览只读，不创建锁或临时文件。`counts` 列出新增、更新、未变和合并后总数，`changes` 按 ID 排序，列出操作和排序后的顶层字段名。新增项列出全部字段。沿用原有序列化比较规则，仅调整顶层键顺序也会计为更新，此时字段列表为空。

`baseSha256`、`inputSha256`、`resultSha256` 分别对应原始 `offers.json`、输入和预计写入结果的精确字节。无变更时保留原始字节。`planSha256` 对包含这三个摘要、计数和变更清单的紧凑 JSON 计算 SHA-256。`--apply` 必须同时提供两个各含 64 个十六进制字符的摘要，重新计算匹配后才写入，成功时输出相同报告。即使仅空白变化也要重新预览和核对。摘要只校验版本，已有的同日修正和预览中出现的意外新增项仍需人工核对，原有审查流程不变。

旧式无版本保护的维护调用（legacy unguarded maintenance）`node scripts/upsert.cjs input.json` 仅为兼容保留，直接合并并输出原有计数。两种写入方式共用独占锁 `offers.json.lock`，遇到已有锁即失败，遗留锁不会自动清除。若提示结果已提交但锁清理失败，先核对当前文件摘要及锁状态，不要自动重试。有变更时先写同目录唯一临时文件，再复读输入和基线，最后原子重命名。此机制限于私有、稳定的本地工作目录中遵守同一锁的写入者，无法阻止其他进程在最后检查与重命名之间改写文件。脚本不联网、不审批、不推送、不部署。

- refresh 输出需要复核的记录（7天未核验、待核验或日期状态变化），不自动登录、不代领、不假定网页 HTTP 200 表示活动仍有效。
- 上新/change: 读取官方最新活动条款，核对活动日期、具体资格、费用与配送，区分实际可0元/加工免运费另计/配购/审核/满减；明确区分用户自定义模型和厂商标准样件，来源无法完整核实标 unknown。lastVerified 必须是实际阅读证据的日期，不能仅探测链接便更新。
- 记录有明确截止且过期时自动归为 expired；30天未核验在展示层转为 unknown；保留历史以避免旧优惠误传。禁止重复 IDs 和倒退核验日期。重复 upsert 相同记录为无操作。
- 构建生成按记录数量变化的独立静态页面、data.json、robots.txt、sitemap.xml、llms.txt、canonical、页面结构化数据。将来每次上新部署后校验实际 live JSON 与本地一致。
- 不允许脚本自动申请、购买或联系商家；符合规则的真实需求由用户本人决定是否申请。

## Browser regression

```sh
PW_PATH=/path/to/playwright node scripts/ui-smoke.cjs
# 部署后
TEST_URL=https://cyberegg.wiki-power.com/ PW_PATH=/path/to/playwright node scripts/ui-smoke.cjs
```

可选 CHROME_PATH、TEST_PROXY、SCREENSHOT_DIR。验证 1440/768/390/320 宽度、过滤/空结果/重置/关注持久化/排序/详情/来源、无 JS 静态内容和 canonical。

## 部署隔离

Cloudflare Worker 名 cyberegg-directory，独立域 cyberegg.wiki-power.com，assets-only。确认实际域名无冲突、设计与内容复审完成、完整 UI 测试通过后，再推新 repo / 部署：
```sh
npx wrangler deploy
```
Mac 若需 HTTP proxy，使用当前正常代理的明确环境变量；不要改变全局网络配置。上线后逐个验证 sitemap URL HTTP 200、data.json byte match、真实浏览器交互，才将项目加入 AI Lab。不可修改其他项目、域级 robots 规则或现有站点。

## 许可和隐私

代码 MIT；本站原创摘要可按 CC BY 4.0 引用并注明 赛博鸡蛋/Cyber Egg 和原始官方来源。厂商商标、条款、活动及外部页面不在本站许可范围。无账号、购买、返利或联系人收集。仅公开事实和项目用途示例。
