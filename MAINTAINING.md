# 赛博鸡蛋 · 网站维护

以下步骤仅适用于源码仓库。网站构建会按当天日期重新生成快照。复现发布包时请使用对应版本签入的文件，直接按 README 打包。

## 本地运行

Node.js 18+，没有运行时依赖。

```sh
npm run build
npm test
npm run serve
# http://127.0.0.1:18767/
```

本地静态服务只监听 127.0.0.1。前端 no-login、无外部分析、无支付、无代领券，仅本机浏览器收藏。静态 HTML 支持禁用 JavaScript 后阅读全部条目，增强交互提供搜索、类别、状态、对象、领取节奏、费用、资源形式、排序及关注。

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
- 记录有明确截止且过期时自动归为 expired；超过30天未核验在展示层转为 unknown；保留历史以避免旧优惠误传。禁止重复 IDs 和倒退核验日期。重复 upsert 相同记录为无操作。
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

## International directory

The English website lives at `/en/`. It defaults to documented records with explicit international scope. The region selector is independent of the language. Saved IDs use the existing browser key in both locales. The Saved view includes every region and status and supports side-by-side comparison of two or more matching records.

- Keep source evidence in `offers.json`. English summaries in `translations.en.json` are keyed by stable ID. Provide provider, title, benefit, eligibility gate, cost, terms, example and one label per original source in the same order. The build always takes the URLs and dates directly from the original.
- Run `node scripts/english.cjs` to list records needing review and their current fingerprints. Review the complete record, URLs, source order and regional scope before copying a fingerprint into the translation. Never refresh fingerprints in bulk. SHA-256 covers the canonical record including source labels, source URLs, status and deadline. Only rank and lastVerified are excluded so routine rechecks preserve reviewed wording.
- Missing, partial or mismatched translations use original links and an explicit pending notice. Region and costs are unknown. Ended records stay ended. Other records await review. The exact region descriptions in `scripts/english.cjs` require separate review. Unrecognized regions stay outside the international filter.
- The English feed at `/en/data.json` is website-specific and reports status at build time. The CLI and MCP continue to use only the Chinese v1 snapshot at `/data.json`. Both sitemaps are advertised in robots.txt and carry reciprocal language links.
- `candidates.json` contains evidence notes for human review only. The build does not import it. Keep it outside published assets and the offline package.

Run `npm run build` followed by `npm test`. For browser checks, use the existing preview command and run `PW_PATH=/path/to/playwright node scripts/ui-smoke.cjs` on a host where Chrome can launch. The suite defaults to Playwright’s installed Chrome channel. It also runs `scripts/ui-international.cjs` against local assets with network access disabled, including JavaScript-disabled pages in both languages. It inspects provider links without opening them.
