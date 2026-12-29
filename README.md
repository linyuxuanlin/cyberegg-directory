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

## 数据与刷新

`offers.json` 是唯一源数据，稳定 ID。每项要求 `provider,title,category,status,type,payment,cadence,audience,region,benefit,gate,cost,terms,example,deadline,lastVerified,sourceUpdated,rank,source[{label,url}]`。使用 `scripts/data.cjs` 里的枚举；日期为 YYYY-MM-DD、北京时间。仅来源为公开厂家/官方活动或官方文档。原始证据只保留官方链接和自行改写的事实，不收录私人账号、优惠券专属码、手机号、个人地址或秘密项目。

```sh
npm run refresh
node scripts/upsert.cjs /absolute/path/to/verified-record.json
npm run build
npm test
```

- refresh 输出需要复核的记录（7天未核验、待核验或日期状态变化），不自动登录、不代领、不假定网页 HTTP 200 表示活动仍有效。
- 上新/change: 读取官方最新活动条款，核对活动日期、具体资格、费用与配送，区分实际可0元/加工免运费另计/配购/审核/满减；明确区分用户自定义模型和厂商标准样件，来源无法完整核实标 unknown。lastVerified 必须是实际阅读证据的日期，不能仅探测链接便更新。
- 记录有明确截止且过期时自动归为 expired；30天未核验在展示层转为 unknown；保留历史以避免旧优惠误传。禁止重复 IDs 和倒退核验日期。重复 upsert 相同记录为无操作。
- 构建生成 22 个独立静态页面、data.json、robots.txt、sitemap.xml、llms.txt、canonical、页面结构化数据。将来每次上新部署后校验实际 live JSON 与本地一致。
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
