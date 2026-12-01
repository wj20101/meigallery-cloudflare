# 2026 年 12 月 2 日项目复核

受审代码为本地开发主线 `4742bb56`。Cloudflare 部署记录显示，生产 Web 与 API 自 7 月 29 日起各由 `f34f2b94` 的一个版本承接 100% 流量。生产 D1 已执行至 `0066`，开发 D1 至 `0074`。本轮生产数据来自只读查询，重试、断线和迁移实验均使用本地数据。[上轮复核及修复记录](PROJECT_REVIEW_2026-12-01.md)

## 生产优先级

| 优先级 | 证据与影响 | 下一步 |
| --- | --- | --- |
| P1 · 发布框架修复 | 对线上提交的锁文件重新执行 `pnpm audit --prod`，得到 6 项严重、45 项高危、50 项中危、15 项低危公告。生产仍使用 Hono 4.12.29 和 Nuxt 4.4.8。数量按依赖树统计，单凭锁文件无法判断每条公告在线上的可达性。 | 现有生产候选 `670113e2` 的生产依赖复审降至 1 项高危，即下文的 `tar`。优先安排框架修复的独立生产发布。[Hono 公告](https://github.com/honojs/hono/security/advisories/GHSA-h7mg-cq63-vhpq) · [Nuxt 公告](https://github.com/nuxt/nuxt/security/advisories/GHSA-96x6-fvhx-49hg) |
| P2 · 注册补偿仍占主要读量 | 北京时间 12 月 1 日 05:00 至 12 月 2 日 05:00，补偿查询执行 28 次，读 2,010,736 行、返回 0 行，占同期生产 D1 全部 2,165,963 行读取的 **92.83%**。 | `670113e2` 在生产基线上只增加 `0121` 这项迁移。发布后按相同时窗复查每次查询的读量与补偿结果。[补偿查询](../packages/api/src/services/registration-conversion-recovery.ts) · [索引迁移](../packages/api/migrations/0121_registration_recovery_user_index.sql) · [D1 查询统计口径](https://developers.cloudflare.com/d1/observability/metrics-analytics/#query-insights) |

同一时窗，生产 API 有 10,301 次调用，Web 有 3,531 次调用、10,067 次子请求，两个 Worker 的执行错误均为 0。D1 写入 748 行。R2 媒体桶有 122 次 `GetObject`，对象数峰值 2,860，内容与元数据峰值合计约 0.322 GB。费用仍以账户账单为准。本轮部署、D1 与 Analytics 均可读取，生产数据库只匹配一个可见账户。此前账单接口要求重新授权的具体原因仍待确认。[Workers 指标](https://developers.cloudflare.com/workers/observability/metrics-and-analytics/) · [R2 指标](https://developers.cloudflare.com/r2/platform/metrics-analytics/)

## 本轮新发现

| 优先级 | 问题和复核结果 | 修复与验收要点 |
| --- | --- | --- |
| P2 · 联系方式会在接口恢复后持续消失 | 线上提交与本地的读取逻辑相同，首次失败会把空列表和“已加载”一同写入 Nuxt 状态。在本地 Chromium 中，登录页首次请求返回 503。恢复接口后从站内进入发现页，联系按钮仍消失，请求总数仍为 1。整页重载才发出第 2 次请求并显示按钮。联系站长是手动开通会员的入口。 | 只缓存成功结果，区分“已配置为空”和“暂时失败”，让页面在接口恢复后可重试。验收服务端渲染失败、客户端恢复，以及配置确实为空的情形。[联系方式状态](../packages/web/app/composables/useContactMethods.ts) · [联系入口](../packages/web/app/components/ContactPanel.vue) |
| P2 · 营销草稿保存成功但丢失回包后无法接续编辑 | 本地 D1 把草稿从第 1 版写为第 2 版，保存审计只有一条。丢弃成功响应后，原样重试收到 409。在 Chromium 中继续输入再保存，编辑器仍提交第 1 版，D1 返回的当前版本为 2。整页刷新只恢复首次成功保存的内容。开发配置开启营销后台，生产配置关闭。 | 给每次保存分配可重放的操作标识。编辑器取回原操作的确认结果时更新版本基线并保留后续输入，多人编辑产生的差异交由操作者合并。[草稿编辑器](../packages/web/app/pages/admin/marketing/pages/%5BpageId%5D.vue) · [D1 保存逻辑](../packages/api/src/services/marketing-landing-pages.ts) |
| P2 · 开发库提前应用 `0121` 会阻断备份准备 | 本地 Wrangler 真实应用 `0001–0074` 和独立 `0121`，账本共 75 条，目标索引存在。切回完整迁移目录后，Wrangler 正确列出待执行的 46 项 `0075–0120`。钱包备份准备入口要求连续 47 项，报 `WALLET1_READINESS_PENDING_MIGRATIONS_UNEXPECTED`。对照库的 47 项可进入备份步骤。远端开发库目前还未提前执行 `0121`。 | 让备份创建、清单复验和分阶段部署共用对提前迁移的账本与索引校验。保留备份和钱包迁移检查，覆盖两个合法起点。[备份准备与复验](../scripts/prepare-dev-wallet1.mjs) · [部署入口](../scripts/deploy.sh) · [分阶段迁移](../scripts/apply-staged-d1-migrations.mjs) |
| P2 · 两项新增高危依赖公告 | 北京时间 12 月 2 日 02:12 和 03:27 分别发布了 `ws` 和 `tar` 公告。本地完整依赖审计 2 项高危，生产依赖审计 1 项，独立原型审计 0 项。`ws@8.21.0` 由 Miniflare 引入。`tar@7.5.24` 经 Nuxt 的 Nitro 构建追踪链引入。两份 Worker 的 Wrangler 打包输入及源码映射均未检出这两个包，Web 也核查了 Nitro 内层映射。 | `ws` 的修复范围从 8.23.0 开始，稳定版为 8.23.1。`tar` 的修复范围从 8.0.0 开始，稳定版为 8.0.4。现用直接上游 `@mapbox/node-pre-gyp@2.0.3` 声明 `^7.4.0`，跨主版本升级须验证上游构建追踪和打包兼容性。[ws 公告](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) · [tar 公告](https://github.com/advisories/GHSA-25mm-r35j-6hgm) |
| P3 · 缩略图回退响应忽略条件请求 | 本地实际 Web、API 和 R2 连通测试中，图片转换持续返回 503。第一次取回 131,072 字节的公开原图，第二次带相同 `If-None-Match` 到达 Worker 后仍返回 200 和 131,072 字节。恢复转换后，同一地址返回 WebP。 | 在选定返回原图后校验对应的 ETag，匹配时返回 304 空响应。覆盖原图未变、原图更新、转换恢复三种情况，转换恢复时应返回新变体。[缩略图处理](../packages/api/src/routes/media.ts) · [R2 条件读取](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/#r2conditional) |
| P3 · 已应用旧版 `0120` 的库缺少分页索引 | 用 Wrangler 本地执行旧提交 `acc49c87` 的 `0120`，再换回当前迁移目录。Wrangler 只列出并执行了 `0121`。相同的无状态筛选分页查询在旧库使用临时排序，在从头执行的对照库直接使用 `idx_marketing_landing_pages_workspace_updated`。两个库的迁移文件名账本相同。 | 为已执行旧 `0120` 的库增加向前迁移，并核对部署脚本的迁移截止编号。验收两条升级路径得到同一索引和查询计划。当前远端两库均尚未执行 `0120`。[索引定义](../packages/api/migrations/0120_marketing_landing_page_stage_a.sql) · [D1 迁移记录](https://developers.cloudflare.com/d1/reference/migrations/) |

按 npm 当前稳定标签，本地直接依赖另有三个版本差异。Playwright 可由 1.65.1 升至 1.65.2。H3 2.0.8 和 TypeScript 7.0.2 属跨主版本升级，当前 Nitro 声明 H3 `^1.15.11`，现用 TypeScript 静态检查工具声明 `>=4.8.4 <6.1.0`。

## 修复前的验证范围

仓库现有 1,573 项回归全部通过，包括 API 1,113 项、Web 单元 306 项、共享包 21 项、脚本及迁移 73 项、浏览器端到端 60 项。独立原型按其锁文件构建后另有 9 项通过。ESLint、API 类型检查、Nuxt 构建和两个 Worker 的 Wrangler 模拟打包均通过。

另外用 Chromium 验证了联系入口恢复和草稿回包丢失，用本地 Wrangler 对照迁移账本与分页查询计划，用实际打包的两个 Worker 验证了缩略图传输。上述专项验证覆盖了现有回归尚未捕获的行为。

## 修复与回归

| 优先级 | 修复结果 | 验收证据 |
| --- | --- | --- |
| P2 · 联系入口 | 服务端和浏览器共享 Nuxt 请求状态，仅在失败后重试。 | 首次服务端读取返回 503 后，站内跳转可恢复入口。配置确实为空时，浏览器跳转和恢复联网后总读取数仍为 1。 |
| P2 · 草稿保存 | D1 在同一事务中写入草稿、审计与原始回执。回执绑定工作区、操作者、草稿版本、正文及说明，保留 24 小时。 | 同次并发保存只增一版，丢失回包后可重放并继续保存新输入。不同提交返回 409，编辑器保留本地修改并显示服务器版本供操作者选择。 |
| P2 · 备份与迁移 | 备份准备、清单复验和分阶段部署共用同一套校验。跳过已执行的独立索引时，同时核对 D1 账本、目标表和索引的完整定义。 | 两个本地 Wrangler D1 实例分别从 `0074` 和已额外执行 `0121` 起步，均完成备份导出、清单复验与分阶段升级，最后各有 122 条记录。Time Travel 书签在本地用固定值代入。 |
| P2 · 构建依赖 | 两个 Miniflare 版本均解析到 `ws@8.23.1`。`@mapbox/node-pre-gyp@2.0.3` 的 `tar` 固定到维护者提交 `2b84c67b`，锁文件校验归档的 SHA-512。 | 已验证原生模块打包、归档回读、本地流式安装和 Nitro 所用的 NFT 文件追踪。`tar@8` 的 Web 流 API 无法直接满足该上游的 Node 流调用。 |
| P3 · 缩略图传输 | R2 对已授权原图按 ETag 条件读取，WebP 使用独立标签。回退原图缓存 60 秒，成功转换缓存七天。 | 131,072 字节原图复验返回 304、响应体为 0 字节。原图变化以及图片转换恢复后均返回 200 和对应的新内容。 |
| P3 · 历史库分页 | 恢复初版 `0120`，通过独立的 `0122` 向前创建分页索引，部署编排同步到 `0122`。 | 历史库补齐索引后，分页查询计划由临时排序转为索引扫描。已有索引的库可重复执行同一条建索引语句。 |

完整依赖和生产依赖的 npm 审计均余一项高危 `GHSA-25mm-r35j-6hgm`。所固定的 `tar` 是维护者安全修复 `73b352e0` 的后续提交，保留旧的 Node 流接口，其包元数据仍声明 7.5.24。审计结果按原样保留。核对依赖时可同时复查提交、锁文件完整性和实际归档调用。[维护者安全修复](https://github.com/isaacs/node-tar/commit/73b352e0010d6c99794ea7374800816a46d3bdb2) · [固定源码与安全修复的差异](https://github.com/isaacs/node-tar/compare/73b352e0010d6c99794ea7374800816a46d3bdb2...2b84c67bac8cf20a9a90f12729944112c2de062e) · [tar 公告](https://github.com/advisories/GHSA-25mm-r35j-6hgm)

首次从源码安装时还会使用 `tar` 自己的开发工具。对该提交的独立 npm 锁文件审计，开发依赖有 3 项高危、4 项中危、1 项低危，排除开发依赖后为 0 项。这组结果属于上游源码构建阶段。[上游锁文件](https://github.com/isaacs/node-tar/blob/2b84c67bac8cf20a9a90f12729944112c2de062e/package-lock.json)

修复后的开发主线通过 1,580 项回归，其中 API 1,116 项、Web 单元 306 项、共享包 21 项、脚本及迁移 74 项、浏览器 63 项。独立原型按自己的锁文件构建后另通过 9 项。ESLint、三个包的类型检查、Nuxt 生产构建与两个 Worker 的 Wrangler 模拟打包均通过。实测在本地打包的 Web 和 API 之间走 Service Binding，并连通 D1 和 R2，会员图带条件头仍返回 403。生产发布另行安排。
