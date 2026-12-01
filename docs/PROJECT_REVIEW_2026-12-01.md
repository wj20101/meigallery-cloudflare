# 2026-12-01 项目依赖、性能与 Cloudflare 用量复核

[第三次复核的实测问题](#第三次复核) · [本地修复与验收结果](#第三次复核修复结果)

当晚复核覆盖已提交的修复、线上缩略图实测、点赞计数和开发中的营销功能。[查看二次复核及优先级](#12-月-1-日晚间二次复核)

首轮复核时，生产 API 与 Web 最近一次部署均在 7 月 29 日，两个公开版本端点均返回 HTTP 200 和提交 `f34f2b9`，API 报告 D1 正常。首轮本地分析覆盖 `dev` 的 `0b30334` 和当时暂存的营销落地页改动，当时的工作区主锁文件与生产提交一致。[API 健康状态](https://api.616618.xyz/api/health) · [Web 版本](https://616618.xyz/__release)

## 连接提示

Cloudflare 插件两次访问账单用量接口时，都收到“授权已接受，请重试”，两次均未取得账单数据。授权提示后，身份复查仍返回同一身份，生产 D1 编号在三个可见账号中只匹配一个。指定该账号后，Workers 版本、D1 用量和 R2 用量均可读取。Cloudflare 的接口定义要求账单用量具有独立的 `Billing Read` 权限。可见响应没有提供令牌到期时间或刷新失败原因。

本机有两份指向同一官方 MCP 地址的插件描述，旧版入口名为 `cloudflare-api`，本次所选入口为 `cloudflare`。项目配置中未发现额外注册，也没有两个入口争用凭证的记录。另有一次已准备的指标查询遇到客户端工具目录变更，重新获取工具后，同一身份成功执行了该查询。若需要按发票核价，优先核对本次所选连接在目标账号的账单读取授权。Cloudflare 的 OAuth 客户端在缺少操作所需权限或刷新失败时，都可能再次请求授权。[Cloudflare MCP 授权说明](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/) · [OAuth 再授权说明](https://developers.cloudflare.com/agents/model-context-protocol/guides/oauth-mcp-client/)

## 升级顺序

`pnpm -r outdated` 检出 23 个可更新的工作区直接依赖。按 `pnpm audit` 汇总，全量依赖有 6 项严重、56 项高危、66 项中危、17 项低危。仅检查生产依赖树时为 6 项严重、44 项高危、48 项中危、14 项低危。生产依赖树也含 Nuxt 引入的开发工具，例如 `@nuxt/devtools@3.2.4`。公告计数用于安排升级，每项线上暴露面还取决于实际打包内容、启用功能和运行平台。

| 顺序 | 锁定版本 → 已核对的版本 | 处理与验收 |
| --- | --- | --- |
| 先修线上框架 | Hono `4.12.29 → 4.13.23`，Nuxt `4.4.8 → 4.7.1` | 两者均命中维护者公告，涉及路由中间件和 SSR。按现网提交准备安全补丁，重算传递依赖并复审。回归游客、管理员、会员到期后的媒体权限、SSR 错误页和 Web → API Service Binding，再独立验证两个 Worker。 |
| 随前端回归 | Nuxt UI `4.9.0 → 4.13.1`，Vue `3.5.39 → 3.5.46`，Vue Router `5.1.0 → 5.6.0`，Tailwind CSS `4.3.2 → 4.3.5` | 检查后台表单、路由别名和移动端图库。H3 的 1.x 最新仍为 `1.15.11`；目标 Nuxt 的 `@nuxt/nitro-server@4.7.1` 仍依赖 `h3@^1.15.11` 和 `nitropack@^2.14.0`，本批保留 H3 1.x。 |
| 单独验证 Cloudflare 工具链 | Wrangler `4.110.0 → 4.170.0`，Workers 类型 `5.20260712.1 → 5.20261129.1` | 目标 Wrangler 自带 `miniflare@5.20261129.0-beta`；API 的 D1 测试直接固定 `4.20260708.1`，其稳定标签为 `4.20260730.0`。分别验证 D1 集成测试、两个 Worker 的模拟打包和绑定。两个 Worker 的运行兼容日期为 `2026-05-26`，日期变更单独在开发环境验证。 |
| 后续工具升级 | TypeScript `6.0.3 → 7.0.2`，Vitest 和覆盖率插件 `4.1.10 → 5.1.2`，Playwright `1.61.1 → 1.65.1` | Vitest 与覆盖率插件同步升级。检查类型诊断、覆盖率、浏览器安装和现有端到端测试。 |

独立模板原型使用另一份 npm 锁文件。单独执行 `npm audit --package-lock-only` 得到 5 项高危、1 项中危，其中直接依赖 Vite 可从 `6.4.2` 升至同主版本的 `6.4.6`。该原型没有计入上面的 23 项。[原型依赖清单](../prototypes/chuhai7-template-runtime/package.json)

维护者的公告与版本元数据可用于核对升级边界。[Hono 路由修复](https://github.com/honojs/hono/security/advisories/GHSA-h7mg-cq63-vhpq) · [Nuxt SSR 错误处理修复](https://github.com/nuxt/nuxt/security/advisories/GHSA-96x6-fvhx-49hg) · [Nuxt 服务端依赖](https://registry.npmjs.org/@nuxt%2Fnitro-server/4.7.1) · [Wrangler 依赖](https://registry.npmjs.org/wrangler/4.170.0)

## 发布前需要处理的迁移冲突

生产 D1 账本有 66 条、开发有 74 条，最后分别为 `0066` 和 `0074`，两个环境均未执行 `0103`。以启用外键的本地空 SQLite 库按编号重放仓库 SQL，成功执行至 `0102`，在 `0103` 收到 `no such table: main.analytics_conversion_actions`。`0052` 已删除这张表，`0103` 仍在其上创建两个触发器。当前开发分支的迁移链执行至此会中断。生产应用依赖补丁可以从现网基线单独验证和发布。

修订登记为待执行的迁移时，应把注销期间的归因写入约束对照现有唯一事实入口 `attribution_conversion_facts` 核验。在隔离副本上覆盖空库、从 `0066` 和从 `0074` 升至 `0120` 的三条路径，并验证注销隐私约束。[旧表删除位置](../packages/api/migrations/0052_unified_attribution_contract.sql) · [注销触发器](../packages/api/migrations/0103_app_data_rights_irreversible_deletion.sql)

## 生产用量与成本

下表的时间窗为 2026 年 11 月 1 日至 30 日，按 UTC 完整自然月统计。数据来自 Cloudflare GraphQL Analytics，仅筛选项目的生产 Worker、数据库和媒体桶。Workers 的 `errors` 统计执行错误，HTTP 状态码和页面体验需分别观测。[Cloudflare Analytics 统计口径](https://developers.cloudflare.com/analytics/graphql-api/)

| 生产资源 | 11 月观测 | 对项目的意义 |
| --- | --- | --- |
| Web Worker | 86,340 次调用，227,710 次子请求，执行错误 0。CPU P50 / P99 为 8.87 / 182.69 毫秒 | 平均每次 Web 调用有 2.64 次子请求。可从公开首页的 SSR 请求顺序入手，再按路径观察首字节时间。 |
| API Worker | 248,420 次调用，执行错误 0。CPU P50 / P99 为 0.84 / 22.94 毫秒 | 两个 Worker 共 334,760 次调用，合计约 256 万 CPU 毫秒。Standard 方案账号每月含 1,000 万请求、3,000 万 CPU 毫秒。[Workers 计价](https://developers.cloudflare.com/workers/platform/pricing/) |
| D1 | 65,881,514 行读、22,668 行写，查询批次 P95 为 1.38 毫秒 | 与 Workers Paid 的账号月含量 250 亿行读、5,000 万行写对照，项目读写规模较小。应先减少最集中的空扫描。[D1 计价](https://developers.cloudflare.com/d1/platform/pricing/) |
| R2 | 媒体桶 30 天的日峰值平均约 0.322 GB（含元数据），4,183 次 `GetObject`；11 月 30 日有 2,860 个对象 | Standard 每月含 10 GB-month、1,000 万次 B 类操作。当前优先保留私有媒体访问和回收策略，暂无扩容或切换低频存储的用量依据。[R2 计价](https://developers.cloudflare.com/r2/pricing/) |

包含额度由账号共享。以上项目指标支持容量判断；账号中其他资源的消耗、合同折扣和实际应付金额仍须以账单核对。

## 优先改的两条路径

1. **为注册补偿的存在性查询补索引。** 11 月 24 至 30 日，生产 D1 总计读取 14,497,761 行。D1 Insights 显示补偿查询执行 163 次、读取 11,705,356 行、返回 0 行，约占总读取的 **80.7%**，平均每次 64.94 毫秒。线上只读 `EXPLAIN QUERY PLAN` 显示，在逐个检查用户时执行 `SCAN fact`。在本地 `0066` 结构上，仅为 `CompleteRegistration` 记录建立与现有查询一致的用户编号表达式部分索引，执行计划即变为 `SEARCH fact USING INDEX … (<expr>=?)`。保留现有补偿周期与幂等写入。验收时核对历史记录覆盖、补偿结果、每次读取行数和索引维护带来的写入变化。即使账号已超出读额度，按公开单价计算，这一周的全部相关读取也只约 0.012 美元；收益主要是给数据增长和并发查询留出余量。[补偿查询](../packages/api/src/services/registration-conversion-recovery.ts) · [D1 计价](https://developers.cloudflare.com/d1/platform/pricing/)
2. **缩短游客首页的服务端等待。** 根组件顺序等待公开设置和 `/api/me`，首页又顺序等待热门图库和精选案例。后两项相互独立，可并发获取；匿名 SSR 可按有无会话凭证决定是否查询当前用户，首轮水合可复用已验证的登录态。保留登录、退出与会员到期后的服务端复核。同周热门排序读取 647,208 行，精确总数查询读取 536,310 行；首页只消费列表，可在保留其他调用方分页契约的情况下跳过该页不使用的总数。验收分别比较游客和登录用户的首页子请求数、移动端 P75 首字节时间与最大内容绘制时间。共享缓存若用于公开列表，需要在撤回发布时失效，携带用户状态和会员媒体的响应应保持隔离。[根组件](../packages/web/app/app.vue) · [首页请求](../packages/web/app/pages/index.vue) · [图库列表查询](../packages/api/src/routes/galleries.ts)

## 本地验证

当前工作区的 API 类型检查、Nuxt 生产构建、API 和 Web 的 Wrangler 模拟打包均通过。Wrangler 报告的压缩脚本大小分别为 API 724.82 KiB、Web 688.34 KiB，Web 另有 157 个静态文件。首次受限网络构建中字体元数据拉取出现重试；允许网络访问后，同一构建顺利完成。前台主字体已使用系统字体栈，可核对营销模板字体需求后收窄构建时启用的字体来源。[字体设置](../packages/web/app/assets/css/main.css)

## 后续实施记录

- 已修订两个环境均待执行的 `0103`。注销计数、匿名化和并发写入保护使用统一事实表，保留统计和投递关系，清除账号、访客、会话与注册去重键中的身份关联；注册补偿跳过待注销和已删除账号。分别用空库及重建的 `0066`、`0074` 结构升级至 `0120`，三条路径均完成且外键检查无异常。
- 已在待执行的 `0103` 中为注册事实增加部分表达式索引。注册补偿先查唯一去重键，再按索引查历史维度，空批次游标未变化时跳过写入。本地 D1 回归覆盖两种历史格式、缺失事实、非标准去重键及查询执行计划。
- 已并发读取首页热门图库和精选案例，并为首页显式省略精确总数。其他调用方的分页契约保持兼容。游客首页跳过会话子请求，带会话的首页在服务端验证一次，客户端水合复用结果。部署后再按相同路径、设备和时间窗比较实际读取行数、首字节和最大内容绘制时间。
- 现网基线与开发分支均已更新 Hono、Nuxt、Nuxt UI、Vue、Vue Router 和 Tailwind CSS，重算传递依赖并更新构建链的通配符库约束。12 月 1 日，`pnpm audit --prod` 快照从 6 项严重、44 项高危、48 项中危、14 项低危降至各级均为 0。独立模板原型的 Vite 已升至 `6.4.6`，npm 锁文件审计由 6 项降至 0，9 项测试、构建及 Chromium 本地预览通过。
- 开发分支已将 Wrangler 升至 `4.170.0`，Workers 类型升至 `5.20261129.1`，D1 集成测试使用稳定版 Miniflare `4.20260730.0`。该模拟器钉住的 `sharp`、`undici` 已定向对齐 Wrangler 使用的安全补丁版本。两个 Worker 沿用兼容日期 `2026-05-26`。
- 已同步升级 Vitest 和覆盖率插件至 `5.1.2`、Playwright 至 `1.65.1`、happy-dom 至 `21.0.4`，同时更新 Vue 测试和静态检查工具。开发分支全量依赖锁文件的 npm 审计快照已降为 0 项公告。TypeScript 保留 `6.0.3`，当前 typescript-eslint 明确支持 `>=4.8.4 <6.1.0`。H3 沿用 Nuxt 运行时要求的 1.x。[Vitest 迁移说明](https://vitest.dev/guide/migration/) · [typescript-eslint 兼容范围](https://typescript-eslint.io/users/dependency-versions/)

### 修复效果

- 在本地 D1 的 `0066` 结构中写入 400 个模拟账号，各自已有一条注册事实。半数使用标准去重键，半数使用历史格式。现网提交的查询读 80,600 行；同库升级至 `0103` 后，新查询读 1,200 行，两次均返回 0 个待补偿账号。本样本读取量下降 **98.5%**。
- 在本地 workerd 中运行实际 Web 构建包，API 绑定返回相同样本。游客首页的 API Service Binding 调用从 6 次降至 5 次，已登录首页仍为 6 次，同一次 SSR 响应可把续期 Cookie 传回客户端。
- 生产基线补丁保存在本地分支 `fix/framework-security-20261201`，提交 `6f53dbd7`。该提交通过独立回归，包含应用依赖修复，未包含开发分支的数据库迁移。生产用量、端到端延迟及账单变化要在发布后观测。
- 集成工作区通过 1,110 项 API、305 项 Web、21 项共享包、72 项脚本及 53 项浏览器测试。API 行覆盖率为 94.08%（仓库配置的覆盖范围）。前后端类型检查、Nuxt 构建、双 Worker 模拟打包及开发资源隔离检查通过。Nuxt 另报告个人中心的既有 `/about` 链接缺少页面路由。
- 已修复个人中心遗留的“关于我们”入口。个人中心按后台开关、标题及站内地址展示规则入口，旧书签 `/about` 通过 HTTP 301 跳转至公开规则页 `/rules`。

## 12 月 1 日晚间二次复核

已完成生产、修复分支和开发工作区的对照检查。生产 API 与 Web 的公开端点均返回 `f34f2b94`，API 报告 D1 正常。Cloudflare 部署记录显示，两个 Worker 各有一个版本承接 100% 流量。此轮同时复核了本地修复分支 `7151412b`、开发提交 `4a23d12e` 和开发工作区暂存的 35 个营销功能文件。下列营销问题只涉及这批暂存改动。生产发布仍另行安排。[API 健康状态](https://api.616618.xyz/api/health) · [Web 版本](https://616618.xyz/__release)

### 生产优先级

远端 `main` 指向线上提交 `f34f2b94`，远端 `dev` 指向 `873e36d0`。在隔离的 Git 副本中模拟合并，修复分支可以直接快进合入 `main`。把修复分支回并本地 `dev` 时有四个文件冲突，分别是 `package.json`、`pnpm-lock.yaml`、`packages/web/tests/e2e/smoke.spec.ts` 和 `docs/PROJECT_STATUS.md`。把 35 个暂存文件加入模拟后，冲突清单相同。回并时应保留开发分支较新的测试工具、合并双方浏览器用例，并按最终清单重新生成锁文件。

| 优先级 | 复核结果与处理建议 |
| --- | --- |
| P1 · 框架补丁待发布 | 以线上提交重建锁文件清单，`pnpm audit --prod` 报告 6 项严重、44 项高危、48 项中危、14 项低危。修复分支的生产依赖为 0 项，包含开发工具后仍有 12 项高危、17 项中危、3 项低危。开发工作区两种审计均为 0 项，独立模板原型的 npm 审计也是 0 项。下一次生产发布可单独采用已验证的修复分支。公告统计按依赖树计算，实际运行暴露面取决于 Worker 构建产物和启用路径。[Hono 公告](https://github.com/honojs/hono/security/advisories/GHSA-h7mg-cq63-vhpq) · [Nuxt 公告](https://github.com/nuxt/nuxt/security/advisories/GHSA-96x6-fvhx-49hg) |
| P2 · 图库缩略图回退原图 | 在生产图库详情页抽查一张公开图片，同一 `?w=480` 路径经网站返回 856×1280 JPEG、145,788 字节，直连 API 返回 480×717 WebP、35,602 字节。Web 经 Service Binding 传入的主机为 `api.internal`，API 从请求 URL 拼接图片回源地址，转换失败后读取 R2 原图。该样本多传了 110,186 字节。应使用受控、可解析的图片源地址，保留原图接口的公开等级校验，并从网站域名验收格式和像素尺寸。[Web 代理](../packages/web/server/api/%5B...%5D.ts) · [缩略图处理](../packages/api/src/routes/media.ts) · [Cloudflare 图片转换](https://developers.cloudflare.com/images/transform-images/transform-via-workers/) |
| P2 · 点赞和取消点赞的计数可失配 | 关系记录和 `like_count` 分两次提交。在本地 D1 模拟第二次写入失败后重试，两种操作均返回 HTTP 200。点赞后实际有 1 条关系、计数为 0，取消点赞后有 0 条、计数为 1。生产只读核对了全部 606 个图库，当前差异为 0。建议把关系变更和计数更新放入同一事务，让重复请求只生效一次，并覆盖两个方向的失败重试。[图库互动路由](../packages/api/src/routes/galleries.ts) · [D1 批量事务](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) |

### 开发工作区

| 优先级 | 复核结果与处理建议 |
| --- | --- |
| P2 · 营销页公开数据混入草稿 | 本地建立“一份已冻结版本和一份可编辑草稿”的正常状态。保存新草稿标题后，公开接口的顶层标题和更新时间立即变化，正文仍是旧标题，ETag 也沿用旧值。公开输出的标题、时间和缓存标识应来自同一次发布。当前开发和生产配置均关闭公开渲染，应在启用前修复。[草稿保存和公开读取](../packages/api/src/services/marketing-landing-pages.ts) · [公开接口](../packages/api/src/routes/marketing.ts) |
| P2 · 复制模板的幂等重试会误报冲突 | 在本地 D1 同时提交两次相同的正常复制请求，只创建了一页，第二个请求却返回短码冲突 409。将记录置为过期后，以同一键复制到空闲短码也返回 409。查询忽略过期记录，唯一约束仍保留该键。应在冲突后按键核对已提交结果，并统一过期记录的回收和键复用规则。[复制模板](../packages/api/src/services/marketing-landing-pages.ts) · [幂等表](../packages/api/migrations/0120_marketing_landing_page_stage_a.sql) |
| P3 · 缓存重新验证未贯通 | 同一个 ETag 直接请求营销 API 得到 304，经过 Web 当前的请求头过滤后得到 200 和完整文档。API 的 304 分支也漏发了 ETag。建议透传 `If-None-Match`，并在判断 304 前设置相同的缓存验证响应头。[代理请求头](../packages/web/app/utils/apiProxyHeaders.ts) · [营销公开接口](../packages/api/src/routes/marketing.ts) |
| P3 · 注册补偿的空批次仍随账号数增长 | 每小时的任务用最后一个缺失账号推进游标，无缺失时游标归零。在均已补齐、半数使用历史去重键的本地 D1 样本中，200、400、800 个账号分别读 600、1,200、2,400 行，每次都返回 0 个账号。现有索引已经消除了逐账号扫描事实表的问题。后续可按已检查的账号范围推进游标，定期回扫旧区间，并为失败项保留重试机会。[补偿查询和游标](../packages/api/src/services/registration-conversion-recovery.ts) |

### 用量、连接与验证

- 已实现注册补偿的固定账号窗口、宽限期重试和跨日回扫，继续使用开发库的注册事实索引及注销保护。

重新读取 11 月 24 至 30 日 UTC 的完整七天指标。Web 有 14,999 次调用、40,187 次子请求，API 有 42,781 次调用，两个 Worker 的执行错误均为 0。D1 读取 14,497,761 行、写入 4,777 行。上轮同窗查询归因中，旧版注册补偿占 80.7% 的读取。该优化在开发分支，实际节省需待相应版本上线后按同一口径复测。11 月媒体桶日峰均值约 0.322 GB；当前优先减少缩略图传输和 D1 扫描。实付金额仍需账号账单确认。[D1 计价](https://developers.cloudflare.com/d1/platform/pricing/) · [Workers 计价](https://developers.cloudflare.com/workers/platform/pricing/) · [R2 计价](https://developers.cloudflare.com/r2/pricing/)

本次 Cloudflare 身份查询正常，三个可见账号中只有一个账号的 D1 编号匹配当前项目。使用该账号读取 Workers 部署、D1 汇总和 Analytics 均成功。此前的重新授权提示出现在账单接口，现有证据无法确认令牌过期或两个连接冲突。开发工作区剩余的直接依赖大版本是 H3 2 和 TypeScript 7，保留上文已核实的框架兼容范围。[Cloudflare MCP 授权说明](https://developers.cloudflare.com/agents/model-context-protocol/cloudflare/servers-for-cloudflare/)

已在本地 D1 从空库执行至 `0120`，共 120 份迁移，外键检查为 0 个问题。开发工作区通过 1,110 项 API 测试、305 项 Web 单元测试和 21 项共享包测试。修复分支通过 60 项定向 API 测试和 2 项 Chromium 浏览器用例，覆盖规则入口开关和 `/about` 永久重定向。两个工作区的 API 类型检查及 Nuxt 生产构建均通过。上述重试、草稿和缓存问题使用额外的本地用例单独验证。


### 二次复核修复进度

- 已将生产基线的缩略图回源、点赞事务和注册补偿修复合入本地开发主线。开发分支保留注销中的账号过滤、历史事实索引和首页 SSR 浏览器回归。
- 注册补偿本地 D1 基准使用 400 个已补齐账号。生产基线原查询读取 80,600 行。修复分支四次分窗共读 2,800 行，开发库借助已有索引共读 1,600 行，两者到尾后的空窗口均读 2 行。
- 修复分支已与开发分支对齐测试工具链。两种依赖审计均报告 0 项公告。生产发布单独安排，图片尺寸和实际账单需在发布后复核。

## 第三次复核

2026 年 12 月 1 日再次核对生产、待发布补丁和开发中的营销功能。远端 `main` 与两个生产公开端点均报告 `f34f2b94`，远端 `dev` 位于 `873e36d0`。Cloudflare 部署记录显示 API 与 Web 分别仍由一个版本承接 100% 流量。生产 D1 健康，已执行至第 66 号迁移，修复分支 `10c70b26` 相对线上基线没有新增迁移。[API 健康状态](https://api.616618.xyz/api/health) · [Web 版本](https://616618.xyz/__release)

### 发布与依赖

- **P1**　对线上提交重新提取锁文件并运行生产依赖审计，得到 6 项严重、44 项高危、48 项中危及 14 项低危公告。待发布补丁及开发分支使用相同锁文件，生产和完整依赖审计均为 0 项。建议优先安排包含框架补丁的修复分支独立发布。公告数按依赖树计算，线上可触发范围没有逐项验证。[工作区包清单](../package.json)
- 独立模板原型的 npm 锁文件审计也为 0 项。工作区直接依赖中，`globals` 有 `17.14.0 → 17.15.0` 的开发工具更新。已安装的 Nuxt 服务端包依赖 `h3@^1.15.11`，当前 typescript-eslint 的 TypeScript 支持范围为 `>=4.8.4 <6.1.0`。H3 2 和 TypeScript 7 留到对应兼容范围扩大后验证。[锁定依赖](../pnpm-lock.yaml) · [typescript-eslint 兼容范围](https://typescript-eslint.io/users/dependency-versions/)
- 修复分支已合入本地开发主线。开发工作区保留 35 个原暂存文件，9 份营销修复工作文件的内容逐一匹配独立提交 `acc49c87`。仅提交现有暂存区会遗漏上一轮营销修复。整合营销功能时可采用 `codex/marketing-stage-a-repairs` 上的完整改动。

### 生产与修复分支共有的媒体行为

| 优先级 | 触发条件与实测 | 处理与验收 |
| --- | --- | --- |
| P2 · 临时回退的原图可缓存七天 | 在本地实际 API Worker 构建包中，模拟转换服务一次返回 503，缩略图按预期回退为 JPEG。该成功响应同时标记 `public, max-age=604800`。下一次直达 API 时服务已恢复，返回 WebP，两次的缓存时长相同。已有新鲜缓存的客户端可继续使用原图。 | 为临时转换失败设置短缓存或要求重新验证，成功变体继续按现有策略缓存。验收同一 URL 从失败到恢复后的缓存行为。[缩略图回退](../packages/api/src/routes/media.ts) · [Cloudflare 缓存指令](https://developers.cloudflare.com/cache/concepts/cache-control/) |
| P2 · 网站代理等到整个文件读完才返回图片 | 使用本地实际 Web Worker 构建包和同一份 128 KiB 二进制响应。上游先送出 64 KiB，暂停 500 毫秒后才结束。直通对照可在上游结束前读到首块，网站代理必须等到上游结束，两端收到的总字节相同。 | 将二进制响应以流形式返回，保留现有状态、响应头及无正文处理。验收首块先于上游末块到达。[网站 API 代理](../packages/web/server/api/%5B...%5D.ts) · [Cloudflare Streams](https://developers.cloudflare.com/workers/runtime-apis/streams/) |

### 营销后台启用前

在本地 Chromium 中使用正常管理页面和可控的 API 响应，确认以下交互。营销功能处于本地开发阶段，候选生产配置关闭后台和公开渲染开关。

| 优先级 | 实测现象 | 处理与验收 |
| --- | --- | --- |
| P2 · 保存期间的新输入丢失 | 发送标题 A、等候保存时继续改为 B。请求成功后，刷新把输入恢复成 A，并禁用保存按钮。 | 刷新时保留后续编辑并更新基准版本，或在提交期间锁定可编辑字段。验收较慢响应下输入 B 后仍可保存。[草稿编辑器](../packages/web/app/pages/admin/marketing/pages/%5BpageId%5D.vue) |
| P2 · 复制选择了错误的工作区或意外建区 | 同一管理员在两个工作区分别有只读和所有者权限。只读工作区排第一时，表单向它发出复制请求。另一次工作区列表返回 503，点击复制直接发出创建工作区请求，又向新工作区复制。 | 只选择有写权限的活动工作区。区分列表读取失败和成功返回空列表，在读取失败后重试读取并保留表单。[模板复制](../packages/web/app/pages/admin/marketing/templates/index.vue) |
| P2 · 列表响应乱序后显示另一个工作区 | 先加载工作区 A，再选 B。B 的草稿先显示，A 的较慢响应返回后，选择框仍是 B，列表已换成 A 的草稿。两个工作区都在该管理员的权限内。 | 取消过时请求，或只接受与最新查询匹配的响应，并将加载和错误状态绑定到同一请求。[后台列表](../packages/web/app/pages/admin/marketing/pages/index.vue) |
| P3 · 草稿列表上限和查询投影 | 本地 D1 放入 101 份草稿，默认只列出 100 份，没有翻页入口。指定短码可找到第 101 份。列出的 100 份标准模板携带 429,384 字节用不到的正文，最终摘要只有 37,285 字节。 | 按更新时间与 ID 分页，只选摘要字段。验收超过 100 条时可连续浏览，并核对摘要与详情接口字段。[列表查询](../packages/api/src/services/marketing-landing-pages.ts) |

### D1 用量与连接

11 月 24 至 30 日 UTC，生产 API 有 42,781 次调用，Web 有 14,999 次调用、40,187 次子请求，两个 Worker 的执行错误均为 0。D1 读取 14,497,761 行、写入 4,777 行。这是线上旧版本的统计，实际费用需用账号账单核对。本轮身份查询、部署、D1 和 Analytics 读取均成功，生产数据库在三个可见账号中只匹配一个。此前账单接口的重新授权提示仍不足以归因为令牌过期或连接冲突。[Cloudflare GraphQL Analytics](https://developers.cloudflare.com/analytics/graphql-api/) · [D1 计价](https://developers.cloudflare.com/d1/platform/pricing/)

同一周生产 R2 媒体桶记录 985 次 `GetObject`。11 月 30 日的对象数峰值为 2,860，内容和元数据峰值合计约 0.322 GB。当前用量下，可先改善图片回退和转发，存储扩容优先级较低。[R2 指标口径](https://developers.cloudflare.com/r2/platform/metrics-analytics/)

**P3 · 历史数据会增加修复分支单个窗口的读量。** 在本地生产同结构库固定检查 100 个仅有旧格式事实的账号，总注册事实为 100、1,100 和 5,100 条时，单窗口分别读 400、1,400 和 5,400 行。对本地库执行开发分支的迁移后，查询可用用户维度索引，5,100 条事实时同一窗口仅读 400 行。生产现有 371 条注册事实全部使用标准去重键，当前优先级低于框架补丁与媒体传输。以后导入历史事实时，应复测单窗口读量，并评估单独引入索引。[开发分支的索引迁移](../packages/api/migrations/0103_app_data_rights_irreversible_deletion.sql)

本轮已完成线上只读核查、三份锁文件的依赖审计、34 项 API 定向回归、本地 Worker 和 D1 对照及 4 项 Chromium 场景核对。开发工作区全量 1,111 项 API 和 305 项 Web 测试均通过。修复分支与开发工作区的 API 类型检查、Nuxt 生产构建、两个 Worker 的 Wrangler 模拟打包均通过。4 项浏览器场景记录的是上表的现有行为，修复后的验收应采用表内预期结果。

## 第三次复核修复结果

- **媒体与依赖**。实际 Web Worker 转发了完整的 128 KiB 样本，在上游发出后半段前，客户端已能读取首块。缩略图转换返回 503 时，网站代理得到的原图回退策略为 60 秒并要求过期后重新验证。转换恢复后同一地址返回 WebP，缓存七天。框架修复和 `globals` 17.15.0 已合入本地 `dev`，工作区生产依赖、完整依赖和独立原型的官方 npm 审计均为零项公告。
- **营销后台**。保存成功只确认请求发送时的文档和版本。等待期间的新输入仍能按新版本再次保存。复制模板只接受活动工作区中的所有者和运营权限，读取失败后重试，首次成功建区后复用同一工作区。切换目标时丢弃旧响应。含 101 份草稿的本地 D1 样本可分两页读完，列表查询读取的正文字节为 0。两个 Worker 的构建包也通过了营销冻结版本和条件请求 304 验证。
- **注册补偿**。在相同的 100 个账号窗口中，历史事实从 100 条增长至 5,100 条。0066 基线上原查询的读取量由 400 行升至 5,400 行。采用正式索引和按账号查找后，各次均为 300 行。完整开发主线保留注销待处理检查，同一份 5,100 条样本读取 400 行。该结果来自本地 D1。
- **迁移顺序**。索引使用正式文件 `0121_registration_recovery_user_index.sql`。在一次性本地 D1 中先应用 0066 基线及 0121，再使用主线发布脚本的迁移逻辑升级到 0118，最后执行 0119 和 0120。从空库顺序安装和从先行索引升级，两条路径最终都登记 121 个文件，同名索引各有一个，外键错误均为零。分阶段升级重试后待执行项为零。先行索引必须同时匹配本地 SQL、目标 D1 的迁移记录和所属表。[Cloudflare D1 迁移记录](https://developers.cloudflare.com/d1/reference/migrations/)
- **暂存区与连接**。逐一比对原暂存的 35 个 Git 对象，全部匹配营销功能基线 `d35ea3ed`。该基线、冻结版本修复 `acc49c87` 和本轮营销修复 `7cc335ed` 已合入本地 `dev`。再次经 Cloudflare 插件只读访问项目账号，生产 D1 与两个 Worker 均可读取，每个 Worker 各有一个版本承接 100% 流量。账单连接提示的具体原因仍缺少令牌或权限返回信息。

最终回归通过 1,113 项 API、306 项 Web、21 项共享包、73 项脚本及 60 项浏览器测试。浏览器测试在本地拦截联系方式新标签页的首个请求，验证注册后刷新页面与同源请求的会话续期。API 和 Web 类型检查、静态检查、Nuxt 生产构建以及两个 Worker 的 Wrangler 模拟打包均通过。提交和验证均在本地完成，生产发布另行安排。
