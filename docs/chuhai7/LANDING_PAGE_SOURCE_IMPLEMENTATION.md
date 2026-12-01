# 落地页模板运行时源码实施记录

> 文档状态：`Production Integration Stage A v0.2`
>
> 实施日期：2026-08-30
>
> 源码位置：`packages/shared`、`packages/api`、`packages/web`；参考原型保留于 `prototypes/chuhai7-template-runtime/`
>
> 适用范围：63 个研究模板、12 类原创蓝图、统一组件运行时和双端预览

## 1. 实施结论

2026-12-01 已修复草稿与公开版本隔离。公开标题、正文和时间取自同一冻结版本，网站代理支持条件请求。复制请求按用户操作复用幂等键，D1 在同一事务里登记结果、创建草稿及记录审计，并在后续复制时分批回收过期键。

使用两份实际 Worker 构建包在本地验证，保存新草稿后网站仍返回原公开响应，重复读取得到带相同 ETag 和缓存策略的无正文 304。Chromium 表单测试确认，相同内容重试使用同一键，改标题再次提交会生成新键。

第三次复核修复了编辑和列表行为。保存响应只确认提交时的文档，等待期间的修改可以接着保存。模板复制仅使用有写权限的活动工作区，列表读取失败后可以重试。草稿列表按更新时间和 ID 翻页，只读取摘要，过时请求的结果不会覆盖当前筛选。

已经从可运行参考原型推进到正式 monorepo 的 Stage A 控制面源码，而不再只有研究文档、截图或独立 React 演示：

- 63/63 个“全部模板”研究条目均进入模板目录；
- 63 个模板编号和 63 个预览编号均唯一；
- 12/12 类蓝图按既定 `6 + 14 + 14 + 4 + 4 + 3 + 2 + 3 + 6 + 4 + 2 + 1` 覆盖；
- 37 个 canonical component 类型进入单一注册表；
- `mobile_column` 与 `responsive_full` 均有真实 Web/移动渲染；
- 公开来源只保留模板编号、预览编号、结构信号和 12 位源码哈希前缀，不保存或分发目标站页面源码；
- 页面品牌、文案、图片、人员、商品、评价、渠道和合规规则全部为我方原创示例。
- 63 项目录已通过 Hono 管理 API 和 Nuxt 后台完整呈现，支持 Web/移动端同文档预览与 JSON 配置源码查看；
- D1 空表、工作区权限、草稿版本、幂等复制、乐观锁保存和审计写入已进入正式代码；
- 公开渲染、发布和所有外部副作用继续由 feature flag 关闭。

该版本证明“同类功能可以自行建设”，但不声称取得目标站私有后端、专有数据、广告审核经验、域名信誉、客户数据或模板版权。

## 2. 源码交付物

### 2.1 正式 monorepo Stage A

| 路径 | 职责 |
| --- | --- |
| `packages/shared/src/types/marketing-landing-page.ts` | 37 类组件、页面文档、链接目标、模板 manifest 和结构/发布校验 |
| `packages/shared/src/constants/marketing-template-catalog.ts` | 63 项 clean-room 目录、12 蓝图、原创主题/文案/组件配置 |
| `packages/api/migrations/0120_marketing_landing_page_stage_a.sql` | 9 张空表、索引、不可变版本和页面指针约束 |
| `packages/api/src/services/marketing-landing-pages.ts` | 目录、工作区、复制、草稿读取/保存、公开冻结版本读取服务 |
| `packages/api/src/routes/marketing.ts` | admin+ 管理 API、512 KiB 有界 JSON 读取和默认关闭的公开 API |
| `packages/web/app/components/marketing/MarketingLandingPageRenderer.vue` | Nuxt 统一安全响应式渲染器，不使用 `v-html` |
| `packages/web/app/pages/admin/marketing/templates/index.vue` | 63 项全量模板库、筛选、双端预览、源码和复制入口 |
| `packages/web/app/pages/admin/marketing/pages/` | 草稿列表、设置、revision 保存、源码和校验工作台 |
| `packages/web/public/marketing-assets/` | 四张原创 SVG 主视觉 |

### 2.2 保留的独立参考原型

| 路径 | 职责 |
| --- | --- |
| `prototypes/chuhai7-template-runtime/src/App.jsx` | 模板工作台、搜索筛选、视图切换、双端预览和安全拦截 |
| `prototypes/chuhai7-template-runtime/src/data/templateCatalog.js` | 63 项研究元数据、12 蓝图、主题和页面文档生成器 |
| `prototypes/chuhai7-template-runtime/src/runtime/contracts.js` | `LandingPageDocument`、组件实例、`LinkTarget` 和运行时校验 |
| `prototypes/chuhai7-template-runtime/src/runtime/componentRegistry.jsx` | 37 个组件注册项、渲染器、属性校验和交互状态 |
| `prototypes/chuhai7-template-runtime/src/runtime/LandingPageRenderer.jsx` | 文档验证、Hero/Body 编排和组件调度 |
| `prototypes/chuhai7-template-runtime/src/styles.css` | 工作台、页面主题、两种布局和响应式规则 |
| `prototypes/chuhai7-template-runtime/public/assets/` | 四张原创 16:10 示例主视觉 |
| `prototypes/chuhai7-template-runtime/tests/runtime.test.mjs` | 63/12 覆盖、唯一性、风险分类和链接安全测试 |
| `prototypes/chuhai7-template-runtime/design-qa.md` | 双端视觉、交互、无障碍和 12 蓝图浏览器 QA |

## 3. 运行时设计

### 3.1 单一页面文档

每个模板实例生成一个 `LandingPageDocument`：

```text
模板追踪元数据
  + blueprintId
  + layoutProfile
  + theme tokens
  + policy / publishChecks
  + ordered components[]
```

文档不允许保存任意 HTML、内联脚本或事件代码。组件只能引用注册表类型，链接只能使用结构化 `LinkTarget`。

### 3.2 结构化链接

当前支持：

- `none`：只产生本地预览事件；
- `anchor`：滚动至合法组件 ID；
- `external`：只允许 `https:`；
- `channel`：受控通讯渠道；
- `download`：引用受管资产 ID。

`javascript:`、`data:`、无效组件 ID 和无效资产 ID 会被校验器拒绝。预览模式进一步拦截真实外跳、下载和渠道联系。

### 3.3 组件注册表

注册表覆盖实施规范中的行动、媒体、内容、商业、数据、社交、流程、叠层、表单、互动、访问和布局能力。每个注册项至少声明：

- 稳定组件类型；
- 中文标签和分组；
- P0/P1/P2 实现优先级；
- React 参考渲染器；
- 属性校验入口；
- Lucide 图标。

目前 37 个类型全部可在“组件注册表”视图查看；12 类蓝图实际使用的组件均已实现可见渲染器。

## 4. 63 个模板如何进入源码

63 个模板没有被复制为 63 份 JSX 页面，而是由以下数据组合生成：

```text
研究行(sequence/templateId/previewId/layout/signals/hash)
  → 查找所属 Blueprint
  → 分配原创主题与资产
  → 生成标准组件序列
  → 附加风险级别与发布阻断检查
  → LandingPageRenderer 渲染
```

这样可以保持完整覆盖，同时避免 63 套重复代码。模板列表可按编号、预览编号、标题、蓝图和布局筛选，并可查看每项完整 JSON。

## 5. 已实现的蓝图能力

| 蓝图 | 源码中的主要可运行能力 |
| --- | --- |
| BP-01 | 原创人物资料、渠道分类、安全联系拦截 |
| BP-02 | 服务商品目录、五类 FAQ、交付步骤、价格/授权披露 |
| BP-03 | 合法职位信息、薪资地点、申请步骤和申请表单 |
| BP-04 | 公开专业标签、授权人物资料与隐私发布检查 |
| BP-05 | 三步问卷、进度、选择、解释性结果和重置 |
| BP-06 | 动态字段、浏览器校验、同意项、本地成功态和重置 |
| BP-07 | 接受/拒绝/重置声明，并明确不代替服务端权限 |
| BP-08 | 版本、平台、来源、变更记录和下载安全拦截 |
| BP-09 | 模拟指标、数据来源、方法披露和风险说明 |
| BP-10 | 明示概率、参与成本、确定性本地演示和发布检查 |
| BP-11 | 企业能力视频位、服务目录和企业询价入口 |
| BP-12 | 作者、正文、来源和经授权的示例评价 |

## 6. Web 与移动端

### `mobile_column`

- 桌面预览使用中性背景和居中 520px 页面栏；
- 移动预览宽度按 390px 设计；
- Hero、卡片、表单、步骤、指标和页脚改为单列；
- 不产生横向滚动。

### `responsive_full`

- 桌面使用内容容器和双列 Hero；
- 容器小于 620px 时通过 container query 切换为移动结构；
- 图片、按钮、卡片和文字层级在两端保持一致语义。

所有交互遵守 `prefers-reduced-motion`，可见按钮在移动 QA 中没有小于 32×32 的触控目标。

## 7. 原创资产与复制边界

四张主视觉分别覆盖商品咨询、创作者资料、招聘团队和企业/艺术空间，均为本项目独立制作的原创 SVG 插图。源码中明确禁止：

- 把目标站截图切片当作模板素材；
- 下载并打包目标站图片、视频、字体或 Logo；
- 复制目标站文案、评价、商品、联系方式或品牌；
- 获取或猜测目标站私有后端源码；
- 将年龄门、口令门或前端 Cloak 当成真实权限；
- 建设广告审核规避能力。

## 8. 验证结果

### Stage A 正式接入验证

- Shared 21/21：63/12/37 覆盖、蓝图精确数量、文档校验、危险链接、外部媒体、CSS token 注入、超深 JSON 和任意 HTML/事件属性拒绝测试通过；
- API 1,107/1,107：模板目录、D1 工作区、幂等复制、revision 冲突、审计、production 默认关闭和 migration 序列测试通过；
- Web 305/305：63 个模板全部由 Vue 渲染器实际挂载，组件数量逐项一致；表单、问卷、声明门和概率互动均通过无网络副作用测试；
- D1：`0120` 已在隔离本地数据库执行 21 条语句成功，确认 9 张表与 6 个触发器；
- 完整迁移链仍在既有 `0103` 对已删除 `analytics_conversion_actions` 的引用处中断，该问题早于 `0120` 且须独立处理；
- 脚本 72/72、ESLint 零警告、API TypeScript、Shared TypeScript、Nuxt/Vue TypeScript 与 Nuxt Cloudflare Worker 生产构建通过。

### 自动测试

`npm test`：9/9 通过，包括：

- 63 个模板、12 个蓝图和唯一编号；
- 12 蓝图精确覆盖数；
- clean-room 元数据、主题、风险和组件完整性；
- 高风险蓝图不会降级为低风险；
- `javascript:` / `data:` 等危险链接阻断；
- Sites-ready 静态资产与 SPA fallback 测试。

### 构建

`npm run build` 通过，生成：

- `dist/client/index.html`；
- 前端 CSS/JS 产物；
- `dist/server/index.js`；
- `dist/.openai/hosting.json`。

### 浏览器 QA

- 1440×900 和 390×844 均无横向溢出；
- FAQ、问卷、表单、声明门和安全拦截完成实际点击验证；
- 12 类代表模板全部渲染且运行时错误数为 0；
- 控制台无 error 或 warning；
- 来源模板 57 与原创模板 57 完成同视口对照并据此调整第一屏结构；
- 最终记录见原型目录 `design-qa.md`，结论为 `passed`。

## 9. 当前边界

Stage A 已进入正式仓库，但仍不是可公开投放的完整生产落地页平台，尚未包含：

- 经过治理表审批并固化的生产模板版本；
- 完整顺序式组件增删、拖拽、属性面板和多人编辑器；
- Hono 发布、审批、回滚和发布任务执行 API；
- R2/Stream 资产上传、处理、签名访问和发布截图；
- Queues 发布编译、Webhook 投递和截图任务；
- Analytics Engine 聚合和正式归因接入；
- Cloudflare for SaaS 自定义域名；
- 广告平台凭证、专有审核规则、客户数据或真实运营内容。

## 10. 正式接入建议

1. `[已完成 Stage A]` 把参考合同转换为 `packages/shared` 的 TypeScript 页面文档、组件和校验合同；
2. `[已完成 Stage A]` 建立 Nuxt 安全渲染器、63 项后台模板库和草稿工作台；
3. `[已完成 Stage A]` 在 Hono 中实现工作区、模板复制、草稿版本、乐观锁、权限和审计 API；
4. `[下一阶段]` 先修复既有完整 migration 链阻断，再按部署编排执行 `0119` 与 `0120`，不得直接远端跳号；
5. `[下一阶段]` 使用 R2 保存版本化产物、Queues 处理发布编译，完成审批、冻结版本、激活和回滚；
6. 由服务端验证受保护操作，并把所有后台修改写入审计日志；
7. 继续复用 `packages/api` 和 `attribution_conversion_facts` 唯一归因事实入口；
8. 对 63 个原创配置自动生成 Web/移动截图并进入发布门禁；
9. 高风险蓝图保持默认关闭，只有在产品、法务、合规和安全批准后才能进入生产。
