# MeiGallery 生产复核 · 2026-12-12

**本次上线显著减少了注册补偿的读量和缩略图传输量。两期实付均为 0 美元，暂不建议为日常用量升级套餐。** 成功请求的尾部耗时上升，下一步先修正错误状态和重复归因调用，再验证每日维护能否在异常后恢复。

## 版本、账户和口径

- 生产为 [v0.5.8](https://github.com/wj20101/meigallery-cloudflare/tree/v0.5.8)（`49aa5240`，[发布 PR #98](https://github.com/wj20101/meigallery-cloudflare/pull/98)）。北京时间 12 月 2 日 09:05 上线，API 和 Web 各承接 100% 流量。开发线取 `3f38d0d3`，两者主锁文件相同，开发线另有独立原型。
- Cloudflare 插件只有一条启用的主连接。Wrangler 同一登录可访问三个账户，主目录缓存选中了项目账户，新工作树未选账户，非交互读取部署时报错。浏览器最初也停在另一个账户。已按域名、两个生产 Worker 和 D1 核对，用本机项目配置统一指向。两个目录共四次 Wrangler 查询的部署 ID、版本 ID、流量和时间均与插件匹配。没有证据表明需要合并云账户或重新登录。[多账户说明](DEPLOYMENT.md#多账户登录)
- 插件的[账单接口](https://developers.cloudflare.com/api/billing/usage/methods/get/)缺少 `Billing Read`，已在对应账户的控制台独立核对订阅、用量和发票。此权限提示无法说明登录过期。未扩大授权。
- 以 UTC 完整日比较 11 月 21–27 日和 12 月 5–11 日，均为周六至周五。对应北京时间两端均为 08:00，跳过发布过渡周。事故另查北京时间 12 月 2 日 09:06 至 12 月 12 日 10:30。下文事件用北京时间。
- [Workers 指标](https://developers.cloudflare.com/workers/observability/metrics-and-analytics/)取生产脚本，D1、R2 按目标资源过滤。Worker 调用包括内部请求及定时事件。耗时为 HTTP 200 的 `fetch` 请求 `requestDuration`，由微秒换算。未取得可用的访客 Web Vitals 样本和站点 TTFB 分位数，无法推断首屏加载时间。[GraphQL 自适应采样](https://developers.cloudflare.com/analytics/graphql-api/sampling/)会产生估算误差，跨层计数可能重叠。

## 优先处理

### P1 · 详情页把暂时失败显示为内容不存在

[图库详情](https://github.com/wj20101/meigallery-cloudflare/blob/49aa5240/packages/web/app/pages/gallery/%5Bslug%5D.vue#L69-L75)和[案例详情](https://github.com/wj20101/meigallery-cloudflare/blob/49aa5240/packages/web/app/pages/cases/%5Bslug%5D.vue#L24-L30)将所有请求异常都改写成 404。用户和搜索引擎因此可能把临时故障当成内容下架。现有汇总指标无法反推出其中多少次是真实缺失。

用两个版本各自构建的 Web Worker 在本机 Miniflare 中运行同一组匿名请求。API 由本机模拟，所有外部请求都由本机拦截。每版 8 个场景，共 16 个场景。

| 场景 | v0.5.8 | 开发线 |
| --- | --- | --- |
| 匿名首页 | 200，6 次内部调用，含 `/api/me` | 200，5 次，跳过会话，图库带 `includeTotal=false` |
| 无匹配页面 | 404，发起 2 次归因解析 | 404，仍发起 2 次 |
| 图库或案例详情，上游分别返回 404、429、503 | 6 个场景全部返回 404，每页 6 次调用 | 6 个场景全部返回 404，每页 5 次调用 |

建议保留 API 已明确判定的不存在或不可公开结果。限流响应保留 429 和适用的重试提示，临时故障返回可重试的 5xx，不沿用缺页缓存。两种详情都应有真实缺页、限流、上游异常、恢复成功的服务端回归。

### P1 · 资源超限集中在一分钟，错误页会再次请求归因

- 12 月 4 日 02:47，Web 共 521 次调用、2,853 次子请求，其中 6 次返回 503，Cloudflare 标为 `exceededResources`。边缘记录在图库详情路径上也出现 6 次 503。同一分钟 459 次 404 产生 2,754 次子请求，占 96.5%。另一个更繁忙的分钟有 566 次调用、993 次子请求、0 次错误。优先排查每页的调用量。现有指标不足以认定内存泄漏或某一种[运行时限制](https://developers.cloudflare.com/workers/observability/errors/)。
- 后窗 Web 的 3,626 次 404 占 56.5%，产生 6,972 次子请求和 45.6 秒 CPU，分别占 40.2% 和 27.4%。站点边缘后窗有 3,682 次 404，其中 `/gallery/` 下仅 63 次。不能全算作图库异常。
- [归因插件](../packages/web/app/plugins/ad-attribution.server.ts)对通过[路径条件](../packages/web/app/utils/marketingTrackingRoute.ts)的页面直接解析来源。本机确认无匹配页面和详情错误页都先经 Service Binding 发送一次 `PUT /api/ad-attribution`，渲染错误页时又经 [HTTP 回退](https://github.com/wj20101/meigallery-cloudflare/blob/49aa5240/packages/web/app/composables/useApi.ts#L63-L110)发送一次。有效的空来源响应仍能复现。
- 后窗 API 的 HTTP 429 为 3,837 / 19,124（20.1%），前窗为 18,255 / 54,367（33.6%）。后窗边缘记录的 Worker 发起的归因 PUT 中，估算 1,713 次 429、1,470 次 200。主域及 www 的外部请求在相同窗口未观察到 429。这些指标不能换算成真实访客受限率或归因丢失量。

建议先在 SSR 入口区分正常页面、无匹配路由和错误页。一次页面请求至多解析一次来源，内部错误页不重做解析。保留来源继承、清除和会员校验。对归因调用按发起阶段、传输方式和结果分组，核对是否集中使用同一限流计数，不直接提高阈值。用相同缺页与有效请求比例的本地负载复测 503、子请求和成功响应 P95。

### P1 · 每日维护抛出异常后缺少补跑

12 月 12 日 08:00 的 API 定时事件标为 `scriptThrewException`，不是 HTTP 请求错误。当天 08:00 至 08:05 的 D1 指标没有返回数据点，前九天相同窗口都有读写记录。08:15 至 10:30 的 10 次定时调用成功，但[生产代码](https://github.com/wj20101/meigallery-cloudflare/blob/49aa5240/packages/api/src/index.ts#L279-L386)只在 UTC 00:00 进入每日维护。后续成功不能证明当天维护完成。

生产日志采样率为 5%，未取到该次异常栈。验证码清理在后续分项异常处理之外，是一个可能中断任务的位置，具体抛错点仍未证实。复核时符合条件的待提醒记录为 0，符合清理条件的未关联访客为 6。没有足够证据认定漏发通知或日报丢失。

建议按业务日期记录各步骤开始、完成和错误类型，失败步骤可在后续调度幂等补跑。验证单步失败不阻塞其余任务，重复执行不重复通知，跨日能补齐上一日聚合。此次未重放生产任务。

### P2 · 访客清理仍会反复扫描关联表

后窗每天 08:00 至 09:00 的 D1 读量合计 1,490,839 行，占整周 46.8%。12 月 7 日和 8 日各自 08:00 的一分钟合计 1,054,006 行，占整周 33.1%。[查询统计](https://developers.cloudflare.com/d1/observability/metrics-analytics/#query-insights)中出现大范围访客清理。该语句只有稀疏样本，不能将其外推值作为实际计费行数，也不能把整个时段归因于它。

[清理逻辑](../packages/api/src/services/analytics-aggregate.ts#L91-L111)删除超出 180 天、未关联用户、无会话和事件的访客。生产索引元数据确认，`analytics_page_summaries`、`analytics_session_summaries`、`analytics_events`、`invite_registrations` 均缺少以 `visitor_id` 开头的索引。`analytics_sessions` 已有相应索引。[SQLite 外键说明](https://www.sqlite.org/foreignkeys.html#fk_indexes)解释了删除父行时的子表查找。

按生产迁移 [0064](../packages/api/migrations/0064_attribution_runtime_slimdown.sql) 的 6 张表和 13 个索引在内存 SQLite 3.50.4 中启用外键，构造 1,102 名访客，每张关联表 1,000 行。每 100 条虚拟机指令计数一次。

| 本地方案 | 近似指令数 | 结果 |
| --- | ---: | --- |
| 原始查询和索引 | 2,837,100 | 四处关联检查全表扫描 |
| 加四个子表索引 | 38,200 | 四处均按索引查找 |
| 加索引并改为相关 `NOT EXISTS` | 25,400 | 同时避免构建两个全量去重列表 |

三组均删除相同 100 行，保留相同 1,002 行，外键检查通过。指令数只说明本地工作量差异。建议在开发 D1 比较真实读写行数、索引新增写量和存储，再决定上线范围。未修改生产库。

## 性能与用量

| 生产指标 | 上线前七天 | 上线后七天 | 解读 |
| --- | ---: | ---: | --- |
| Web / API 调用 | 17,965 / 55,052 | 6,420 / 19,799 | 合计下降 64.1%，请求结构有变化 |
| Web / API HTTP 500 | 38 / 38 | 0 / 0 | 两层可能对应同一请求，不能相加 |
| 两个 Worker 合计 CPU | 521.0 秒 | 217.7 秒 | 总量下降 58.2%，每次调用均值从 7.14 升至 8.30 毫秒 |
| Web 200 数量 | 5,761 | 2,631 | 每次成功响应的子请求从 4.43 降至 3.87 |
| Web 200 P50 / P95 / P99 | 1.15 / 1.90 / 2.72 秒 | 1.32 / 2.11 / 5.07 秒 | P95 增长 10.9%，P99 增长 86.3% |
| API 200 数量 | 29,651 | 11,989 | 每次平均 CPU 从 3.41 升至 3.57 毫秒 |
| API 200 P50 / P95 / P99 | 113 / 731 / 1,061 毫秒 | 214 / 809 / 1,549 毫秒 | P95 增长 10.8% |
| Web 客户端断开 | 25（0.14%） | 72（1.12%） | 后窗站点边缘估算 74 次 499，42 次属于媒体路径。原因待查，与 Wrangler 登录分开判断 |
| D1 读取 / 写入行数 | 15,219,332 / 5,986 | 3,184,829 / 4,299 | 读取下降 79.1%，写入下降 28.2% |
| D1 读取行数 ÷ 读查询次数 | 484.17 | 195.44 | 下降 59.6%，读量改善超过流量降幅 |
| D1 批查询 P95 | 1.34 毫秒 | 1.34 毫秒 | 总体持平 |
| 注册补偿每次平均读行 / 耗时 | 71,812 / 81.08 毫秒 | 47.26 / 0.97 毫秒 | 查询样本估算读行下降 99.93% |
| 网站公开缩略图 HTTP 200 | JPEG，210 次 | WebP，168 次 | 平均响应从 126,235 降至 37,155 字节，下降 70.6% |
| 生产 R2 `GetObject` | 1,073 次，129.0 MB | 805 次，96.7 MB | 请求下降 25.0%，对象数均为 2,860 |

- 注册补偿的 [0121 索引](../packages/api/migrations/0121_registration_recovery_user_index.sql)与迁移各存在一条。生产只读核对时，超过十分钟宽限期且符合条件的账号中，缺注册事实为 0。过期 Outbox、死信和未关闭严重事件也均为 0。查询返回的候选行不等于新增注册。
- 缩略图对比限定主域和 www 下 `/api/media/*/thumbnail` 的外部成功响应。总字节从 26,509,300 降至 6,241,995。两期图片组合不同，不代表相同图片都能压缩 70.6%，也不能换算成等额存储或费用降幅。
- [开发线应用入口](../packages/web/app/app.vue#L20-L27)已按会话情况取用户并与设置并行。[首页](../packages/web/app/pages/index.vue#L40-L49)并行取图库和案例，配合[图库 API](../packages/api/src/routes/galleries.ts#L108-L126)省去精确计数。后窗图库总数查询样本约 606 行/次，其他分页调用仍需精确总数。建议独立验证这组已有改动，避免将开发线其他未发布功能一起带入生产。

## 实际账单与容量

同一生产账户的订阅显示 Workers Free 和 R2 Paid。2026 年 11 月 8 日、12 月 8 日两张已付发票均为 **US$0.00**，已出账金额差为 0 美元。12 月 8 日以后尚未出账的使用量仍需以后续发票为准。[计费用量](https://developers.cloudflare.com/billing/manage/billable-usage/)按账户和账期展示，不能按两个七天窗口拆分。

| 账户 R2 用量标签 | 存储（GB·月） | A 类操作 | B 类操作 | 显示费用 |
| --- | ---: | ---: | ---: | ---: |
| 2026 年 11 月 | 4.61 | 约 15,590 | 约 26,190 | US$0.00 |
| 2026 年 12 月 | 5.37 | 约 9,970 | 约 21,970 | US$0.00 |

- 生产媒体桶的负载与元数据合计约 0.322 GB，两个对比周容量稳定。账户存储含其他桶，[R2 标准存储](https://developers.cloudflare.com/r2/pricing/)每月包含 10 GB·月、100 万次 A 类和 1,000 万次 B 类操作。后一期的存储使用约占 53.7%，相较操作量更值得跟踪。
- 12 月 3–11 日 UTC，生产账户所有脚本单日调用峰值约 22,085 次。所有 D1 的单日读、写峰值分别约 175.6 万行、4,026 行。对照 [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) 每日 10 万请求和 [D1](https://developers.cloudflare.com/d1/platform/pricing/) 每日 500 万读行、10 万写行，暂未见日总量压力。内部调用、定时事件和实际计费请求范围不同，这些数据只用于判断量级。
- 单次资源限制和账户日总量需分别评估。优化错误页后，在相同负载下若仍出现资源超限，再按 CPU 和内存分项评估套餐与渲染方式。生产站点没有可核实的现金节省额。

## 锁定依赖

截至 12 月 12 日，主项目全量、生产依赖和独立原型三项审计均为 **0 项告警**，`tar` 高危未复现。按注册表核对 [主锁文件](../pnpm-lock.yaml) 905 个、[原型锁文件](../prototypes/chuhai7-template-runtime/package-lock.json) 47 个不同的包名与版本组合。两者合计 839 个包名，另查 pnpm，均取到元数据。按语义版本低于 `latest` 的组合分别为 397 和 24，其中同主版本分别为 233 和 23，包含传递依赖和平台可选包。不能据此把全部条目当成必须升级的直接依赖。

| 顺序 | 当前 → 建议 | 原因与验收 |
| --- | --- | --- |
| 1 | pnpm 10.34.9 → 10.34.10 | [同主版本修订](https://github.com/pnpm/pnpm/releases/tag/v10.34.10)涉及 Windows 子进程、终端输出和锁文件解析。更新 `packageManager` 及完整性摘要，复验冻结安装。 |
| 2 | Hono 4.13.23 → 4.13.24，tar 8.0.5 → 8.1.7 | [Hono 4](https://github.com/honojs/hono/releases/tag/v4.13.24)是类型修订。[tar 8](https://github.com/isaacs/node-tar/releases/tag/v8.1.7)为常规更新，保留安装器回归。 |
| 3 | Wrangler 4.170.0 → 4.173.1，Workers 类型 5.20261201.1 → 5.20261210.1 | [新 Wrangler](https://github.com/cloudflare/workers-sdk/releases/tag/wrangler%404.173.1)使用[稳定版 Miniflare 5.20261208.1](https://github.com/cloudflare/workers-sdk/releases/tag/miniflare%405.20261208.1)。当前 API 测试直接使用 4.20260730.0，Wrangler 间接使用 5.20261129.0-beta。验证 D1、R2、绑定与两个 Worker 打包后再统一。 |
| 4 | Nuxt UI 4.13.1 → 4.13.2，Vue 3.5.46 → 3.5.47，Vue Router 5.6.0 → 5.7.1 | 另有 `@vitejs/plugin-vue` 6.1.1、`vue-tsc` 3.4.1、Playwright 1.66.0、ESLint 10.17.0、`typescript-eslint` 8.75.0。分组验证 SSR、路由、浏览器和静态检查。 |
| 暂缓跨主版本 | Hono 5.0.1、H3 2.1.1、TypeScript 7.0.2 | [Hono 5](https://github.com/honojs/hono/releases/tag/v5.0.1)改变路由校验，Nitro 2.14.0 仍依赖 H3 `^1.15.11`，`typescript-eslint@8.75.0` 要求 TypeScript 低于 6.1。分别迁移。 |

[原生安装器](https://registry.npmjs.org/@mapbox%2fnode-pre-gyp/2.0.3)最新仍为 2.0.3，声明 `tar ^7.4.0`。在上游原生支持新流接口前保留[现有适配](../patches/@mapbox__node-pre-gyp@2.0.3.patch)和[归档回归](../scripts/node-pre-gyp-archive.test.mjs)。升级 Miniflare 后重新核对 [pnpm 覆盖规则](../package.json)，旧的 beta 与 `ws@8.21.0` 选择器不能覆盖新链。检查 `sharp` 0.35.6、`ws` 8.23.2、`undici` 7.30.5 / 8.14.1、`glob` 14.0.9、`minimatch` 11.0.12 的实际解析及上游兼容范围。

Nuxt 4.7.1、Tailwind CSS 4.3.5、Vitest 与覆盖率组件 5.1.2 均已对齐。原型可单独更新 Vite 8.4.2、`@vitejs/plugin-react` 6.3.1 和 `lucide-react` 1.90.0。CI 的三个 GitHub Actions 均已跟随上游 v7 主版本。

## 复核范围

- 两个版本均通过 API 类型检查和 Nuxt 构建。开发线 68 项 API、25 项 Web 和 1 项原生归档测试通过。另完成 16 个本地 SSR 场景及三组 SQLite 对照实验。回归通过与复现出缺陷分别记录，未执行全量 CI。
- 构建仍提示 CSS 配置弃用和 Nuxt 同一模块同时静态、动态导入。生产标签另有 `es2019` 目标与 BigInt 字面量的兼容提示。开发线报告的客户端总 gzip 体积为 742.76 kB，生产标签为 424.58 kB。开发线还包含大量后台页面，总体积不能当成首页下载量。
- 仅更新本机账户选择与复核、部署文档，未改业务逻辑、依赖或线上资源。未执行生产写入、发布或任务补跑。
