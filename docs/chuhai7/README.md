# 海外营销与落地页平台文档总索引

> 文档集状态：`Draft v0.9 / Evidence v1.1`
>
> 基线日期：2026-08-30
>
> 适用仓库：MeiGallery Cloudflare
> 建设方式：独立设计与实现，不复制第三方源码、专有数据或未授权素材

## 1. 文档集目的

本目录把 CHUHAI7 的只读研究结果转化为可评审、可估算、可实现、可测试的独立产品基线，回答三个不同问题：

1. 产品要解决什么问题、包含哪些能力、遵守哪些业务规则；
2. 在 MeiGallery 现有 Cloudflare 架构内如何实现这些能力；
3. 管理端、编辑器和公开落地页应如何设计与验收。

研究对象只提供市场和功能参考。本文档集不主张获得目标站的后端实现、历史数据、风控情报、广告平台权限、域名信誉、模板版权或运营经验。

## 2. 文档目录

| 文档 | 权威范围 | 主要读者 | 状态 |
| --- | --- | --- | --- |
| [产品需求文档](./PRODUCT_REQUIREMENTS.md) | 产品范围、角色、功能需求、业务规则、状态机、非功能要求、指标、验收标准 | 产品、运营、设计、研发、测试、合规 | `Draft v0.9` |
| [技术设计文档](./TECHNICAL_DESIGN.md) | Cloudflare 架构、数据模型、API、发布链路、安全、可观测性、测试和迁移 | 架构、后端、前端、运维、安全、测试 | `Draft v0.9` |
| [UI/UX 设计文档](./UI_UX_DESIGN.md) | 信息架构、页面规格、编辑器布局、设计系统、响应式、无障碍和设计验收 | 设计、产品、前端、测试 | `Draft v0.9` |
| [落地页功能与全量模板复核](./LANDING_PAGE_TEMPLATE_AUDIT.md) | 63 个模板清单、55+17 组件、列表、Pixel、表单、统计、域名和 QA 复核 | 产品、设计、研发、测试、合规 | `Evidence Snapshot v1.1` |
| [全量模板源码与响应式复核](./LANDING_PAGE_TEMPLATE_SOURCE_RESPONSIVE_AUDIT.md) | “全部模板”63/63 的源码摘要、Web/移动布局、断点、表单/媒体信号和逐项 QA 矩阵 | 设计、前端、测试、合规 | `Evidence Snapshot v1.1` |
| [全部模板双端视觉目录](./LANDING_PAGE_TEMPLATE_VISUAL_CATALOG.md) | 63 个模板、126 张 Web/移动快照、Figma 节点、截图哈希和最终视觉 QA | 产品、设计、前端、测试、合规 | `Visual Evidence v1.0` |
| [落地页模板 Web/移动端 UI 设计](./LANDING_PAGE_TEMPLATE_UI_DESIGN.md) | 两种布局配置、模板库/详情/预览、响应式组件、断点、无障碍和发布验收 | 设计、产品、前端、测试 | `Design Specification v1.0` |
| [落地页功能复刻与模板重建实施规范](./LANDING_PAGE_REPLICATION_SPEC.md) | 截图审计、功能等价边界、55 组件映射、12 类模板蓝图、数据合同、开发顺序和验收 | 产品、设计、研发、测试、合规 | `Implementation Specification v1.0` |
| [落地页模板运行时源码实施记录](./LANDING_PAGE_SOURCE_IMPLEMENTATION.md) | 正式 Stage A 源码、63 项配置、12 蓝图、37 组件合同、D1/Hono/Nuxt、双端预览与验证边界 | 产品、设计、研发、测试、合规 | `Production Integration Stage A v0.2` |
| [CHUHAI7 产品功能与技术全景分析](../CHUHAI7_PRODUCT_TECHNICAL_ANALYSIS.md) | 只读观察、证据标签、竞品能力、技术线索和可行性研究 | 产品、架构、合规 | `Evidence Snapshot` |

相关现有基线：

- [项目技术规格](../TECHNICAL_SPEC.md)：MeiGallery 当前 API、权限和基础设施契约；
- [广告平台归因架构](../AD_PLATFORM_ARCHITECTURE.md)：现有唯一归因事实链路；
- [部署说明](../DEPLOYMENT.md)：Workers、D1、R2 和环境发布流程；
- [项目状态](../PROJECT_STATUS.md)：当前已实现能力和规划状态。

## 3. 文档权威层级

当文档之间出现表述差异时，按下列规则处理：

1. 项目级安全、权限、部署和唯一归因事实约束，以仓库根目录 `AGENTS.md`、`docs/TECHNICAL_SPEC.md` 和 `docs/AD_PLATFORM_ARCHITECTURE.md` 为最高约束；
2. 本功能域的产品范围和业务规则，以 `PRODUCT_REQUIREMENTS.md` 为准；
3. 已确认需求的实现契约，以 `TECHNICAL_DESIGN.md` 为准；
4. 页面结构、交互和视觉验收，以 `UI_UX_DESIGN.md` 为准；模板 Web/移动端的详细布局和截图验收由 `LANDING_PAGE_TEMPLATE_UI_DESIGN.md` 补充；
5. 原始竞品分析只作为证据来源，不直接构成开发需求；
6. 落地页与模板专项复核及源码响应式矩阵是全量观察证据，不授权复制其中的源码、素材、品牌、文案或高风险业务内容；
7. 落地页复刻实施规范负责把研究编号映射到我方组件、蓝图和交付阶段，但不得覆盖产品、技术或 UI/UX 权威基线；
8. 源码实施记录中的 `packages/shared`、`packages/api`、`packages/web` 是 Stage A 当前实现事实；`prototypes/chuhai7-template-runtime/` 仍只作为 clean-room 参考运行时。所有后续实现继续遵循产品、技术、权限、审计和发布基线；
9. Cloudflare 限制、API 和安全要求以实施时的官方文档为准，不在本文档中固化易过期的价格或配额数字。

任何冲突不得通过默默选择其中一份文档解决；必须记录决策并同步修改受影响文档。

## 4. 建设范围摘要

### 4.1 纳入首个完整产品基线

- 工作空间、团队成员、角色和套餐权益；
- 顺序式落地页编辑器、版本、预览、发布、回滚和模板治理；
- 表单、线索、导出、Webhook 和数据保留；
- 多目标分流、权重/顺序策略、地域与来源规则、频控和透明阻断；
- 自定义域名、证书状态、绑定和故障诊断；
- Meta、TikTok、Google 等现有归因连接的统一入口；
- PV、UV、点击、表单、转化和数据质量分析；
- 审计日志、安全策略、通知、帮助和运营配置；
- Cloudflare Workers、D1、KV、R2、Queues、Analytics Engine、Turnstile、WAF 和 Cloudflare for SaaS 的组合架构。

### 4.2 明确不纳入

- 识别广告审核人员或检查流量；
- 向审核者和普通访客展示不一致的违规内容；
- 规避广告平台政策、年龄、知情同意、版权或隐私要求；
- 爬取、复制或使用没有授权的模板、图片、视频、客户配置和规则库；
- 声称能够复刻第三方的专有数据、域名信誉或投放效果；
- 新建独立归因 Worker、重复转化事实表或平台专属事实链路；
- 使用 Cloudflare Pages，或绕开现有独立 Web/API Worker 的部署结构。

## 5. 核心追踪关系

需求使用稳定编号，设计页面和技术模块使用对应标识，避免只凭页面名称沟通。

| 产品需求域 | 设计页面 | 主要技术模块 |
| --- | --- | --- |
| `MKT-OV` 总览 | `MKT-OV-01` | Analytics 查询、聚合与质量状态 |
| `MKT-PAGE` 页面管理 | `MKT-LP-01`～`MKT-LP-04` | Page、Version、Compiler、Publish Consumer |
| `MKT-TPL` 模板治理 | `MKT-TPL-01`～`MKT-TPL-02` | Template、Category、Artifact |
| `MKT-FORM` 表单线索 | `MKT-FRM-01`～`MKT-FRM-03` | Form、Submission、Webhook、Export |
| `MKT-ROUTE` 分流服务 | `MKT-RT-01`～`MKT-RT-03` | Routing Config、Decision、Edge Snapshot |
| `MKT-DOM` 域名 | `MKT-DOM-01`～`MKT-DOM-02` | Custom Hostname、Binding、Certificate State |
| `MKT-ATTR` 广告归因 | 复用归因页面并增加营销入口 | 现有 Registry、Adapter、Outbox、Delivery |
| `MKT-ANL` 分析 | `MKT-ANL-01`～`MKT-ANL-02` | Analytics Engine、D1 聚合、质量诊断 |
| `MKT-TEAM` 团队 | `MKT-TM-01` | Workspace、Member、Role |
| `MKT-SAFE` 安全策略 | `MKT-SEC-01` | Turnstile、WAF、Rate Limit、Policy |
| `MKT-AUD` 审计 | `MKT-AUD-01` | Audit Log、Export、Retention |
| `MKT-SET` 设置 | `MKT-SET-01` | Workspace Settings、Notification、Secret |
| `MKT-HELP` 帮助 | `MKT-HELP-01` | Documentation、Diagnostics、Support Link |

完整的逐条需求到技术章节、设计页面和验收条件映射，见产品需求文档的“需求追踪矩阵”。

## 6. 统一术语

| 术语 | 定义 |
| --- | --- |
| 工作空间 | 团队、资源、套餐和用量的租户边界 |
| 落地页 | 可编辑、可版本化、可发布的页面产品对象 |
| 页面版本 | 某一时刻不可变的页面配置快照 |
| 发布产物 | 由已验证版本编译得到并供公开访问的 HTML/CSS/JS/资源描述 |
| 模板 | 可创建页面副本的受治理版本化起点 |
| 分流服务 | 根据透明业务规则，在多个合法目标之间作出访问决策的服务 |
| 安全路由 | 地域、来源、频控、机器人和合规规则的一致执行；不等同于 Cloak |
| 目标 | 分流后可到达的 URL 或受支持通讯渠道 |
| 线索 | 访客通过表单主动提交并按隐私规则保存的数据 |
| 转化事实 | 现有 `attribution_conversion_facts` 中记录的唯一业务事实 |
| 边缘快照 | 发布后写入 KV、供公开请求低延迟读取的不可变配置 |
| UV | 在明确口径和时间窗口内去重的访客数，不等同于请求量 |

## 7. 文档状态与冻结流程

当前三份主体文档为 `Draft v0.9`，已经达到产品、设计和技术联合评审所需的完整度，但尚未代表最终排期或生产承诺。

### 7.1 冻结前必须确认

1. 首期交付范围与延后项；
2. 工作空间角色和外部协作者权限；
3. 套餐权益、UV/发布量/域名等计量口径；
4. 自定义域名采用 Cloudflare for SaaS 的账户和证书策略；
5. 表单数据保留期、导出权限和删除时限；
6. 路由允许使用的信号及禁止信号；
7. 模板版权、授权记录和审核责任人；
8. Analytics Engine 与 D1 的查询、聚合和长期保留边界；
9. 首期广告平台范围以及复用现有归因页面的交互方式；
10. SLO、告警阈值和运营值班责任。

### 7.2 状态定义

| 状态 | 含义 |
| --- | --- |
| `Draft` | 内容可评审，仍允许调整范围和契约 |
| `Reviewed` | 产品、设计、技术、安全已给出意见并处理 |
| `Approved` | 决策人批准范围、规则和交付边界 |
| `Frozen` | 进入实施基线，任何实质变化必须走变更记录 |
| `Superseded` | 已被新版本替代，仅保留历史追踪 |

### 7.3 变更控制

冻结后的修改至少记录：

- 变更编号、日期、提出人和决策人；
- 变更原因与用户价值；
- 受影响的需求 ID、页面 ID、Schema、API、测试和里程碑；
- 数据迁移、安全、隐私、成本和回滚影响；
- 是否需要重新进行产品、设计、技术或合规评审。

## 8. 实施阅读顺序

### 产品和运营

先阅读产品需求文档第 1～10 节，再核对状态机、业务规则、指标和待决策项。

### 设计和前端

先阅读产品需求的角色、流程和验收，再使用 UI/UX 文档中的页面 ID、组件状态、断点和无障碍规则；公开落地页主题不得覆盖系统安全状态页。

### 后端和架构

先确认仓库现有架构边界，再阅读技术文档的 ADR、领域模型、API、队列、安全和发布章节；不得建立第二套归因事实或业务双写。

### 测试和安全

以产品验收标准为行为基线，以技术文档的权限、幂等、缓存、SSRF、数据隔离和测试矩阵为风险基线，以 UI/UX 文档的状态与可访问性为界面基线。

## 9. 完成定义

本功能域只有同时满足以下条件，才能从“文档完成”进入“实施完成”：

- 每项已纳入需求都有负责人、验收条件和测试证据；
- 页面关键状态、权限拒绝态、加载/空/错/成功态均已实现；
- D1 migration 可从空库和上一生产版本升级；
- 发布、回滚、域名、表单、Webhook、路由和归因链路完成端到端验证；
- 受保护操作由服务端鉴权，所有后台修改写入审计日志；
- 不使用未授权模板和素材，不包含审核规避能力；
- API 类型检查、Web 构建、定向测试、安全检查和生产 smoke 均通过；
- 文档与实际实现保持同步，已解决项不再留作模糊的“待确认”。

## 10. 当前结论

相同类别的通用产品能力可以在当前 MeiGallery Cloudflare 技术栈内独立实现。可实现的是产品机制、页面编辑、发布、分流、表单、域名、归因接入和分析能力；不能通过开发自动获得第三方专有数据、审核经验、信誉资产、客户数据或投放效果。

因此，本目录定义的是“独立、合规、可追踪的同类平台”，不是对目标站资产或违规审核规避机制的复制。
