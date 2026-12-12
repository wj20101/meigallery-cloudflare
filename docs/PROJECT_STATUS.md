# 项目状态

更新于 2026-12-12。

本文件只记录当前状态。历史变更以 Git、PR、tag 和 `docs/releases/` 为准。

## 2026-12-12 独立发布候选 v0.5.9

- 候选基于线上 `v0.5.8`，包含公开详情状态透传、归因和限流去重、首页请求优化、每日维护补跑、日报事务重建、访客关联索引和兼容依赖升级。未包含开发线单独维护的 App、账本、营销后台或原型。
- 开发 D1 已独立应用 `0123–0127`，原有 74 条记录完整，其他 48 项待迁移未动。四表关联查询读取从 4,606 行降至 236 行。候选在本地从 67 条升级到 72 条，只有这五项新增迁移。生产仍为 `49aa5240`，未发布候选。[开发验证与发布范围](releases/v0.5.9-candidate.md)

## 2026-12-02 本地生产候选

- 在框架升级及注册补偿索引候选 `670113e2` 上完成联系方式恢复、公开缩略图条件请求和构建依赖修复。候选沿用生产基线的独立 `0121` 迁移。生产发布另行安排。
- 已对齐开发主线 `401cfdbc` 的修复。生产基线的 Web 代理需额外转发 `If-None-Match`，才能由 API 校验浏览器的原图或 WebP 标签。
- `0063`、`0064` 的历史契约用例各自验证到对应的迁移边界。独立的全库契约继续核对生产候选包含 `0001–0066` 和唯一的 `0121`，开发主线另行核对完整连续编号。
- 构建依赖已切换到 npm 正式发布的 `tar@8.0.5`。旧 Git 源的包元数据仍在公告范围内，且源码编译会引入 8 项上游开发依赖告警。新锁文件的完整和生产依赖审计均为 0 项。空存储冻结安装与官方 tar 发布包逐文件比对一致。[安全公告](https://github.com/advisories/GHSA-25mm-r35j-6hgm) · [正式发行](https://github.com/isaacs/node-tar/releases/tag/v8.0.5)
- 已对齐开发主线 `527897f` 的构建修复。原生安装器完整等待归档写盘，支持本地、公开和认证下载，连接中断可重试，更新失败会还原附属文件。两条 Miniflare 链使用 sharp 0.35.6 和 ws 8.23.1。候选同步到 pnpm 10.34.9、Playwright 1.65.2、Workers 类型 5.20261201.1，Node 最低版本与 Nuxt 对齐。[安装及追踪回归](../scripts/node-pre-gyp-archive.test.mjs)
- 先前在本地连通 Web、API、D1 和 R2，原图重新校验由 131,072 字节降为 304 空响应，替换原图与恢复 WebP 分别返回新内容，会员图返回 403。本轮依赖升级后再次通过类型检查、构建、两个 Worker 模拟打包及 1,302 项回归，包括 API 896 项、Web 单元 298 项、共享包 13 项、脚本及迁移 39 项、Chromium 56 项。CI 的 Node 设置步骤已升至 `actions/setup-node@v7`。

## 2026-12-01 注册补偿历史索引

- 已将历史事实核对统一为按账号查找，正式迁移 `0121_registration_recovery_user_index.sql` 与开发主线共用。现有主线已分配 0067 至 0120，生产基线上的独立索引发布沿用相同文件名，由 Wrangler 记录迁移。

## 2026-12-01 生产基线框架补丁

- 缩略图转换暂时失败时，原图回退响应最多缓存 60 秒并要求过期后重新验证。成功变体和明确关闭转换的原图继续缓存七天。网站代理通过响应流转发二进制内容。
- 静态检查使用的 `globals` 已更新到 17.15.0。

- 已对齐开发分支验证过的 Wrangler、Miniflare、Vitest 及其锁文件。12 月 1 日重新审计，本分支生产及完整依赖树均为 0 项公告。

- 已将注册转化补偿改为每批最多检查 100 个账号，按已检查范围推进，按天回扫旧区间。兼容线上 0066 结构及旧数字游标，空闲时只从游标末尾查找新增账号。
- 本地 0066 结构的 400 个已补齐账号中，原查询读取 80,600 行。修复后分四个窗口共读 2,800 行，到尾后再执行只读 2 行。

- 已修复经 Web Service Binding 访问公开缩略图时的回源地址，并把点赞、取消点赞与人气计数合并为单次 D1 事务。两个修复均沿用现有数据结构。

- 已基于线上 `f34f2b9` 更新 Hono 与 Nuxt，并同步 Vue、Vue Router、Nuxt UI 和 Tailwind CSS 的同主版本依赖。此次补丁独立于开发分支的 D1 迁移。
- 已更新构建链 glob 与 minimatch 的版本约束，并重算兼容的传递依赖。与基线相比，生产依赖树的 6 项严重、44 项高危、48 项中危及 14 项低危公告均已清除（按 2026-12-01 npm 公告快照）。
- 补丁分支已通过 API 895 项、Web 297 项、共享包 13 项及浏览器 52 项回归，前后端类型检查、两个 Worker 模拟打包和本地 workerd 的 Service Binding 续期验证通过。

## 技术栈

- pnpm monorepo。
- Web：Nuxt 4、Tailwind CSS v4、Nuxt UI v4，部署为 Cloudflare Worker。
- API：Hono，部署为独立 Cloudflare Worker。
- 数据与运行资源：Cloudflare D1、R2、Queues、Turnstile。
- 不使用 Cloudflare Pages。

## 已有能力

- 公开图库、标签、搜索、案例、首页广告和联系方式。
- 已修复个人中心遗留的“关于我们”入口。个人中心按后台开关、标题及站内地址展示规则入口，旧书签 `/about` 通过 HTTP 301 跳转至公开规则页 `/rules`。
- 注册、登录、邮箱验证、用户中心、会员状态和后台手动会员管理。
- 图库、媒体、标签、用户、会员、设置、联系方式、广告、案例、导入任务和审计后台。
- Telegram 只提供外部导入 API，不内置 Bot。
- 一方数据分析、来源、邀请码、有效联系、转化趋势和后台看板。
- SEO 设置、sitemap、robots、结构化数据和 production 校验。

## 独立 App 产品设计

- App 1.0 当前只处于产品、交互和客户确认资料阶段，尚未创建 KMP 工程、App 专用 API 或数据库 migration。
- 已完成移动端 49 页和管理后台 43 页的页面级产品设计。
- 已按客户于 2026-07-28 确认的规格完成重构：92 个 Page ID 全部使用独立默认原型，54 个 P0 页面各补充一个关键状态，共 146 张 1600 × 1000 原型图。
- 已生成 `docs/app/MEIGALLERY_APP_1_0_DEVELOPMENT_REQUIREMENTS.md`，作为研发、测试与验收的 App 1.0 唯一开发需求基线；文档覆盖当前范围、未来兼容方向、非功能要求、技术基线、92 页逐页规格、146 张原型引用、需求追踪、DoR 与 DoD。
- 已生成 `docs/app/APP_DETAILED_FUNCTION_PROTOTYPE_SPEC.md`，逐页覆盖角色、前置、入口、结构、交互、业务规则、数据权限、状态和验收。
- 已重建两份客户 DOCX：产品需求确认书完整覆盖业务需求并内嵌 162 张图，逐页交互设计确认册精确内嵌 146 张逐页原型。
- 最终 MD 与两份 DOCX 已通过 92 个 Page ID、146 个原型、41 个 App 1.0 产品需求编号和 92 个逐页追踪键的一致性校验。
- 两份 DOCX 已通过压缩包完整性、图片替代文本、表格表头、无障碍审计和干净目录全页渲染目检；LibreOffice 基准渲染分别为 163 页和 138 页，无空白页、图片缺失、内容错位或裁切。
- 逐页原型清单、SHA-256、14 组功能联系表和设计 QA 证据位于 `docs/app/assets/page-prototypes/` 与 `docs/app/interactive-prototype/design-qa.md`。
- 详细实施规格见 `docs/superpowers/specs/2026-07-28-app-detailed-prd-prototype-docx-design.md`。

## 通用广告归因

- 唯一业务事实：`Contact`、`CompleteRegistration`。
- 唯一事实表：`attribution_conversion_facts`。
- 一条事实最多属于 Meta、TikTok、Google 中的一个 provider。
- `fbclid`、`ttclid`、Google click ID 或后台受管投放链接决定唯一平台；普通 UTM 不决定平台。
- 没有新来源时继承 30 天内最近一次有效广告来源；自然流量没有历史来源时不加载 Pixel。
- 跨平台信号冲突或来源不可信时只记录站内事实，不向任何广告平台发送。
- Browser 与 Server 共用 external event ID，支持同平台去重。
- SSR 在页面可交互前通过一次来源解析响应初始化当前来源 Pixel；Contact 外链在原生导航前只进入一次 Browser 队列，API 使用 `keepalive` 保存同一编号的事实与 Server 投递；不存在独立联系 Beacon、响应后补发或第二条事实链路。
- Meta、TikTok、Google 使用独立凭证、目标映射、Queue 和 DLQ。
- 平台凭证由 `AD_PLATFORM_CREDENTIAL_MASTER_KEY_CURRENT` 加密，管理端不回显明文。
- Test Event Code 只用于单次同步连接测试，不持久化，也不进入正式事件。
- 平台连接只保留连接、Browser、Server 三个开关，不存在 rollout、验证 Workflow 或发布门禁。
- 后台分析、Session 明细和 CSV 中的有效联系与注册只读取 `attribution_conversion_facts`；有效联系使用 `contact_conversion` 只读投影，点击表只表示非转化行为点击。
- `0065_analytics_conversion_truth.sql` 清除历史重复转化计数并补齐事实时间索引；`0066_contact_fact_analytics_cleanup.sql` 删除旧 Contact 行为副本、旧派生聚合并建立防回写约束。两者均不修改现有 Pixel、Token、Delivery 或平台回执。
- `0066` 及对应运行时收口当前已在 `dev` 本地通过定向测试、类型检查和全新 D1 升级验证，尚未推送或部署 production。

## 归因瘦身

当前归因运行时已收口到 `packages/api`：

- 删除独立 Attribution Worker。
- 删除 owner、epoch、cutover、bridge、shadow 和代理 API。
- 删除独立业务 Outbox 和验证工作流。
- 删除按比例 rollout。
- 删除 Git commit 与归因运行时绑定。
- 删除后台 verification/revision/rollout 交互。
- 删除地区判断、营销授权页、Banner、Consent Cookie、授权 API 和地区策略表。
- 删除前端 `adAttributionState` 放行字段；服务端优先信任加密来源上下文，Cookie 偶发缺失时只允许同一来源路由器根据当前官方 click ID 或 active 受管广告链接恢复平台，始终拒绝客户端直接声明 provider。
- 用户注册运行时已停止读写废弃的 `conversion_external_id`；生产运行时独立发布并通过 smoke 后，再以单独 contract migration 删除旧列与索引，避免把停写和删列混入同一发布。
- 浏览器由单一 adapter registry 保证同一时刻只激活一个平台；平台变化或变为空时整页刷新。
- 连接读取改为 connection、bindings、credential 三张表直接查询。
- 连接内部 Outbox 作用域创建后保持稳定，保存配置不会使排队事件失效。
- `0060_attribution_control_plane_cleanup.sql` 清理 production 中旧控制面表和写入冻结 trigger，同时保留事实、投递、加密 Outbox、回执、故障和质量数据。
- `0061_attribution_source_router_cleanup.sql` 物理删除 consent、region、rollout、mode、revision 和冗余 provider 字段，并原值保留现有连接、最新加密凭证、事实、投递与 Outbox。
- `0062_attribution_runtime_garbage_cleanup.sql` 删除旧连接配置产生的质量快照和无读取方的 usage 表，不触碰业务事实或有效平台配置。
- `0063_attribution_tracking_source_contract.sql` 物理删除推广来源的旧 `link_proof` 列，逐字段保留全部来源及其状态、UTM、平台绑定和审计信息。

详细契约见 `docs/AD_PLATFORM_ARCHITECTURE.md`。

## 来源路由精简发布状态

- 来源路由精简已发布到 production，不存在关闭全部 Pixel 的中间版本。
- Meta、TikTok、Google、UTM、自然流量、冲突来源和最近来源继承均由同一来源路由器处理。
- D1 migration 保留有效连接、最新凭证、业务事实、Delivery、Outbox 和平台隔离约束。
- 发布验收以来源隔离、同事件 ID、类型检查、受影响 Worker 构建和 production smoke 为准，不在文档固化易过期的测试数量。

## 环境

- production：`meigallery-web`、`meigallery-api`、`meigallery-db`。
- dev：独立 Worker、D1、R2，不绑定广告 Queue，不请求真实平台。
- production 平台连接和实时质量以后台“归因”页面为准；文档不记录易过期的开关、比例、测试码或 commit。

## 发布

- PR CI 执行完整 lint、测试、覆盖率、Playwright、类型检查和构建。
- production 只允许从干净 `main` 手动发布。
- API/Web 可以按影响范围独立部署：

```bash
./scripts/deploy.sh production api
./scripts/deploy.sh production web
./scripts/deploy.sh production all
```

- API/Web commit 只用于观察，不要求相同，也不参与归因放行。
- 运行数据异常会产生警告，但不能阻止修复版本发布。
- 紧急故障先用最小改动恢复受影响 Worker，再完成完整复盘和相邻风险检查。

## 验证入口

```bash
corepack pnpm test:scripts
corepack pnpm --filter @meigallery/api exec tsc --noEmit
corepack pnpm --filter @meigallery/web exec nuxt build
node scripts/verify-production.mjs all
corepack pnpm verify:seo:production
```

## 规划

- 使用真实广告流量继续观察 Meta、TikTok、Google 的 Browser/Server 配对与平台质量。
- 广告花费、campaign、ad set 和 ad 维度导入不属于 Pixel/Server API 同步范围。
- Cloudflare Stream 和完整 zip 异步导入仍待实现。

## 文档入口

- `AGENTS.md`：开发和分支规范。
- `docs/TECHNICAL_SPEC.md`：API、Schema、权限和安全契约。
- `docs/AD_PLATFORM_ARCHITECTURE.md`：归因架构。
- `docs/DEPLOYMENT.md`：Cloudflare 资源和发布流程。
- `docs/GIT_WORKFLOW.md`：分支、PR、tag 和 commit。
- `docs/UI_DATA_ANALYTICS_DASHBOARD.md`：数据分析口径。
- `docs/TELEGRAM_IMPORT_API.md`：外部导入 API。
- `docs/SEO_CONFIGURATION.md`：SEO 配置。
