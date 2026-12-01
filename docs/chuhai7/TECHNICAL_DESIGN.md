# 海外营销与落地页平台技术设计文档

> 文档版本：v0.1 规划基线
>
> 更新日期：2026-08-30
>
> 状态：Stage A 控制面已实现；发布、公开数据面和 Cloudflare 资源绑定仍在规划
>
> 技术约束：Cloudflare-only、Workers + Workers Assets，不使用 Cloudflare Pages

## 0. 文档范围

本文把[产品需求文档](PRODUCT_REQUIREMENTS.md)转化为可实现的系统边界、模块、数据模型、API、发布链路、缓存策略、安全控制、可观测性和测试要求。

相关文档：

- [目标站研究证据](../CHUHAI7_PRODUCT_TECHNICAL_ANALYSIS.md)。
- [落地页功能与全量模板复核](LANDING_PAGE_TEMPLATE_AUDIT.md)。
- [全量模板源码与响应式复核](LANDING_PAGE_TEMPLATE_SOURCE_RESPONSIVE_AUDIT.md)。
- [落地页功能复刻与模板重建实施规范](LANDING_PAGE_REPLICATION_SPEC.md)。
- [落地页模板 Web/移动端 UI 设计](LANDING_PAGE_TEMPLATE_UI_DESIGN.md)。
- [UI/UX 设计文档](UI_UX_DESIGN.md)。
- [现有项目技术设计](../TECHNICAL_SPEC.md)。
- [现有广告归因架构](../AD_PLATFORM_ARCHITECTURE.md)。

### 0.1 状态标签

| 标签 | 含义 |
| --- | --- |
| `[复用现有]` | 直接复用当前运行时、表或服务 |
| `[Stage A 已实现]` | 已进入正式 monorepo 并通过定向验证，生产开关仍关闭 |
| `[新增规划]` | 本方案定义、尚未实现 |
| `[可选]` | 只有容量或业务条件满足时启用 |
| `[待核对]` | 实施前需按 Cloudflare 当前文档、套餐或账号核对 |
| `[禁止]` | 架构层明确不允许 |

## 1. 架构目标与约束

### 1.1 技术目标

1. 页面、分流、表单、域名和广告回传形成一套可审计的发布系统。
2. 公开访问尽量在 Cloudflare 边缘完成，不让第三方平台故障阻断页面。
3. D1 是配置与业务事实的唯一事务真相源。
4. KV 只保存已发布、可重建、读多写少的边缘快照。
5. R2 保存媒体、模板截图和不可变发布制品。
6. 所有异步工作可幂等重试，旧线上版本在发布失败时继续可用。
7. 广告归因只复用 `packages/api`、`attribution_conversion_facts` 和既有 Planner/Outbox/Queue 状态机。
8. 管理会话、公开页面、自定义代码和访客数据严格隔离。

### 1.2 既定约束

- `[禁止]` 不新增 Cloudflare Pages。
- `[禁止]` 不新增独立归因 Worker。
- `[禁止]` 不引入平台专属事实表、业务双写、shadow 或按比例 rollout。
- `[禁止]` 不把 KV 当作配额、权限、发布状态或线索的真相源。
- `[禁止]` 不在公开页面暴露 R2 私有对象地址、广告 Token 或管理会话。
- `[禁止]` 不实现广告审核人员识别或审核/普通访客差异违规内容。
- `[新增规划]` 所有新增能力先以 feature flag 关闭，完成 dev 联调后再考虑 production。

## 2. 架构决策

| ADR | 决策 | 理由 |
| --- | --- | --- |
| MKT-ADR-001 | 继续使用 Web Worker 与 API Worker 两个运行时 | 符合仓库既定部署边界，避免第三套应用 |
| MKT-ADR-002 | 管理端使用 Nuxt 4 + Nuxt UI，公开页由 Web Worker 渲染/读取制品 | 复用现有前端与设计系统，隔离访客路径 |
| MKT-ADR-003 | D1 为控制面和业务事实真相源 | 需要事务、约束、审计与 migration |
| MKT-ADR-004 | KV 只分发版本化发布指针和小型路由快照 | KV 读快但最终一致，不适合事务写 |
| MKT-ADR-005 | R2 保存不可变 HTML/CSS/JS 和媒体 | 发布制品可版本化、校验和回滚 |
| MKT-ADR-006 | 发布、Webhook 和平台投递异步化 | 隔离第三方延迟，支持重试与诊断 |
| MKT-ADR-007 | 成品组件是模板预设，不是特殊运行时组件 | 降低组件分叉和迁移成本 |
| MKT-ADR-008 | 模板库列表使用静态截图，实时预览按需打开 | 降低 iframe 脚本、性能和供应链风险 |
| MKT-ADR-009 | 自定义代码默认关闭并使用隔离域与 CSP | 降低存储型 XSS 和管理会话泄露风险 |
| MKT-ADR-010 | 分流只支持透明业务和安全规则 | 合规边界可审计，不建设审核规避 |
| MKT-ADR-011 | 63 个研究模板归并为 12 类蓝图和统一组件运行时 | 覆盖全部结构能力，避免 63 套页面与运行时分叉 |

### 2.1 Stage A 当前实现切片

- `[Stage A 已实现]` `packages/shared` 已建立 63 项 clean-room 目录、12 蓝图、37 组件合同和页面文档校验；
- `[Stage A 已实现]` `0120_marketing_landing_page_stage_a.sql` 建立空的工作区、模板治理、页面/版本、发布任务和幂等写请求表族；
- `[Stage A 已实现]` Hono 管理 API 支持目录、工作区、复制草稿、页面读取、revision 保存和校验；
- `[Stage A 已实现]` Nuxt 后台支持全量模板筛选、Web/移动预览、配置源码、草稿列表和受控设置工作台；
- `[新增规划]` 发布 consumer、R2 制品、KV 指针、公开 Web 路由、表单、域名和分析尚未实现；production 两个营销开关保持关闭。

## 3. 系统上下文

```text
运营人员
  -> meigallery-web /admin/marketing/**
  -> meigallery-api /api/v1/admin/marketing/**
  -> D1（草稿、版本、权限、任务、事实、审计）
  -> R2（媒体、截图、发布制品、导出）
  -> KV（发布指针、路由快照、域名映射）
  -> Queues（发布、Webhook、既有广告平台投递）

访客
  -> Web Worker（平台域或 Custom Hostname）
  -> KV 解析 host/path/shortcode
  -> R2 读取不可变页面制品或边缘执行分流
  -> API Worker 接收表单、联系和分析事件
  -> 第三方通讯渠道 / 官方广告平台 API
```

### 3.1 控制面、数据面与发布面

| 平面 | 责任 | 主要存储 |
| --- | --- | --- |
| 控制面 | 编辑、权限、审批、域名、凭证、设置 | D1 |
| 发布面 | 校验、编译、制品、活动版本切换、缓存分发 | D1 + Queue + R2 + KV |
| 公开数据面 | 页面、分流、表单入口、二维码 | Web Worker + KV + R2 + API |
| 业务事实面 | 线索、Contact、CompleteRegistration、投递 | D1 + 既有平台 Queue |
| 分析面 | 高基数访问事件、汇总、质量 | Analytics Engine + D1 汇总 |
| 审计面 | 高风险动作、审批、导出、变更证据 | 既有审计表族 |

## 4. 代码仓库模块设计

### 4.1 `packages/shared`

新增建议目录：

```text
packages/shared/src/marketing/
  component-schema.ts
  page-schema.ts
  form-schema.ts
  routing-schema.ts
  domain-types.ts
  api-types.ts
  events.ts
  permissions.ts
  constants.ts
```

职责：

- 稳定枚举、组件 props、页面/表单/路由 Schema。
- 管理端与 API 共用请求/响应类型。
- 发布制品 manifest 与 Queue message 版本。
- URL、渠道目标和状态的纯函数验证。
- 不包含 D1、R2、KV 或框架运行时代码。

### 4.2 `packages/api`

新增建议模块：

```text
packages/api/src/routes/admin/marketing.ts
packages/api/src/routes/marketing-public.ts
packages/api/src/services/marketing/
  workspaces.ts
  permissions.ts
  pages.ts
  templates.ts
  page-validation.ts
  page-compiler.ts
  publishing.ts
  forms.ts
  submissions.ts
  webhooks.ts
  routing-services.ts
  routing-evaluator.ts
  domains.ts
  usage.ts
  analytics.ts
  policy-review.ts
```

必须保持小型、有类型、可单测；路由只做输入解析、权限和响应映射，业务规则进入 services。

### 4.3 `packages/web`

新增建议路由：

```text
packages/web/app/pages/admin/marketing/
  index.vue
  pages/index.vue
  pages/[id].vue
  templates/index.vue
  forms/index.vue
  forms/[id]/submissions.vue
  routing/index.vue
  routing/[id].vue
  domains/index.vue
  analytics/index.vue
  team/index.vue
  security/index.vue
  settings/index.vue
```

新增建议组件：

```text
packages/web/app/components/admin/marketing/
  MarketingPageShell.vue
  MarketingDataTable.vue
  PageEditor.vue
  ComponentLibrary.vue
  ComponentInspector.vue
  DevicePreview.vue
  TemplateCard.vue
  FormBuilder.vue
  RoutingRuleBuilder.vue
  DomainStatusTimeline.vue
  PublishChecklist.vue
```

公开渲染通过 Web Worker 的 Nitro server route 或专用 handler 完成，不把管理端 Vue bundle注入发布制品。

## 5. Cloudflare 资源

### 5.1 现有资源 `[复用现有]`

- `meigallery-web` / `meigallery-web-dev`。
- `meigallery-api` / `meigallery-api-dev`。
- D1：`meigallery-db` / `meigallery-db-dev`。
- R2：现有媒体桶继续保存授权媒体；营销制品建议独立桶。
- Meta、TikTok、Google Queue 与 DLQ。
- Turnstile、WAF、速率限制、Workers observability。

### 5.2 新增资源 `[新增规划]`

| Binding | 产品 | 使用方 | 用途 |
| --- | --- | --- | --- |
| `MARKETING_EDGE_CONFIG` | KV | Web 读、API 写 | 活动版本指针、域名映射、路由快照 |
| `MARKETING_ARTIFACTS` | R2 | Web 读、API 写 | 编译页面、模板截图、预览制品 |
| `MARKETING_PUBLISH_QUEUE` | Queues | API | 校验、编译、上传、切换发布版本 |
| `MARKETING_WEBHOOK_QUEUE` | Queues | API | 表单 Webhook 投递 |
| `MARKETING_ANALYTICS` | Analytics Engine | Web/API | 访问、点击、规则命中等高基数事件 |

资源名称、套餐资格、最新限制和价格在实施前按 Cloudflare 官方文档核对，不在本文固化易过期数字。

### 5.3 可选资源

- `[可选]` Durable Objects：仅当严格的每工作区配额、同一分流服务游标或高并发协调无法由 D1/CAS 满足时引入。
- `[可选]` Cloudflare for SaaS：用于客户自有域名；必须先确认账号资格、证书和域名验证流程。
- `[可选]` Cloudflare Stream：视频组件只有在现有 Stream 规划完成后开放。

## 6. 工作区、身份与权限

### 6.1 认证

- 管理端复用现有 session Cookie、`authMiddleware` 和管理员路由边界。
- 公开页面不读取管理 session。
- 管理域 Cookie 不设置为父域通配，公开渲染域和自定义域不得收到。
- 管理写操作检查 `Origin`/`Referer`、CSRF 防护和工作区权限。

### 6.2 权限判定顺序

```text
有效 session
  -> 全局角色为 owner/admin
  -> 工作区成员 active
  -> permission_set 包含 action
  -> 资源归属/分配范围匹配
  -> 高风险动作 step-up / review 满足
```

### 6.3 权限 action 建议

```text
marketing.workspace.read
marketing.workspace.manage
marketing.member.manage
marketing.page.read
marketing.page.write
marketing.page.publish
marketing.page.review
marketing.template.manage
marketing.form.read
marketing.form.write
marketing.lead.read_sensitive
marketing.lead.export
marketing.routing.write
marketing.domain.manage
marketing.attribution.manage
marketing.analytics.read
marketing.audit.read
```

权限 action 进入既有审计 action registry；禁止在页面组件内散落字符串判断。

## 7. D1 数据模型

### 7.1 通用约定

- 业务主键使用不可枚举字符串 ID；外部公开 ID 与内部 ID 分离。
- 时间统一保存 UTC ISO-8601 或现有项目统一整数时间格式，不混用。
- 所有表包含 `created_at`、`updated_at`；可归档资源包含 `archived_at`。
- JSON 字段写入前必须由共享 Schema 校验，读取时按版本迁移。
- 状态使用 CHECK 约束；唯一性与归属尽可能由数据库约束。
- 所有工作区资源索引第一列优先包含 `workspace_id`。
- migration 采用 expand -> compatible runtime -> contract，不同发布删除字段。

### 7.2 工作区与权益表族

#### `marketing_workspaces`

| 字段 | 说明 |
| --- | --- |
| `id` | 工作区 ID |
| `name` | 显示名 |
| `status` | `active/suspended/archived` |
| `timezone` | IANA 时区 |
| `default_locale` | 默认语言 |
| `settings_json` | 通过版本化 Schema 校验的设置 |

索引/约束：工作区 ID 主键；名称不要求全局唯一。

#### `marketing_workspace_members`

| 字段 | 说明 |
| --- | --- |
| `workspace_id`、`user_id` | 工作区与现有用户 |
| `permission_set` | `owner/operator/analyst/reviewer/custom` |
| `permissions_json` | custom 权限列表 |
| `resource_scope_json` | 分配资源范围 |
| `status` | `active/disabled` |
| `added_by`、`disabled_by` | 审计关联 |

约束：`UNIQUE(workspace_id, user_id)`；最后一个 Owner 由服务层事务保护。

#### `marketing_entitlements`

保存套餐 key、起止时间、UV 配额、状态、授予人、理由和来源。权益变更追加新记录，不覆盖历史。

#### `marketing_usage_snapshots`

按工作区与统计周期保存 UV/PV/线索等汇总、数据时间、计算版本和质量状态。用于界面和软配额告警，不替代原始分析或事实表。

### 7.3 页面与模板表族

#### `marketing_landing_pages`

| 字段 | 说明 |
| --- | --- |
| `id`、`public_id` | 内部与公开 ID |
| `workspace_id` | 归属 |
| `title`、`slug`、`internal_note` | 基础信息 |
| `status` | `draft/review/publishing/published/unpublished/archived` |
| `active_version_id` | 当前活动发布版本，可空 |
| `draft_version_id` | 当前草稿版本 |
| `owner_user_id` | 负责人 |
| `template_version_id` | 来源模板版本，可空 |

约束：`UNIQUE(workspace_id, slug)`；活动版本必须属于同一页面。

#### `marketing_landing_page_versions`

保存：

- 页面 ID、递增版本号、Schema 版本。
- `content_json`、`settings_json`、`seo_json`。
- 内容 SHA-256、创建人、版本说明。
- 校验状态、政策状态、审批状态。
- 制品 key、制品 SHA-256、编译器版本。
- `immutable_at`；进入发布后不可原地修改。

约束：`UNIQUE(page_id, version_number)`、`UNIQUE(page_id, content_sha256)` 可按实际去重策略调整。

#### `marketing_templates` / `marketing_template_versions`

- 模板主表保存状态、分类、语言、行业、作者和当前版本。
- 版本表保存页面 Schema、`layout_profile`、移动/Web 缩略图 key、支持视口、授权摘要、审核结论和兼容编译器版本。
- 模板发布与页面发布使用相同校验器，但模板额外要求授权和通用化检查。

#### `marketing_template_categories`

保存可配置分类、slug、排序、状态、风险等级和允许地区。高风险分类不预置。

#### `marketing_publish_jobs`

| 字段 | 说明 |
| --- | --- |
| `id` | 发布任务 ID |
| `workspace_id`、`page_id`、`version_id` | 目标 |
| `status` | `queued/validating/compiling/uploading/activating/succeeded/failed` |
| `idempotency_key_hash` | 防重复 |
| `attempt_count`、`next_attempt_at` | 重试 |
| `error_code`、`error_summary` | 脱敏错误 |
| `previous_active_version_id` | 回滚点 |
| `requested_by`、`completed_at` | 操作者与结果 |

### 7.4 表单与线索表族

#### `marketing_forms`

保存工作区、名称、状态、当前草稿版本、默认成功动作和负责人。

#### `marketing_form_versions`

保存字段 Schema、同意文案版本、成功动作、Webhook 绑定和 immutable 状态。页面版本引用明确的表单版本，不引用可变“最新版本”。

#### `marketing_form_submissions`

| 字段 | 说明 |
| --- | --- |
| `id`、`public_id` | 内部与客服可见 ID |
| `workspace_id`、`form_version_id`、`page_version_id` | 归属与版本 |
| `dedupe_key_hash` | 幂等/重复抑制 |
| `payload_ciphertext` | 敏感字段密文 |
| `payload_key_id` | 密钥版本 |
| `field_summary_json` | 仅保存可安全索引的摘要 |
| `consent_version`、`consented_at` | 同意证据 |
| `source_context_json` | 脱敏来源 |
| `risk_status` | `accepted/review/rejected` |
| `retention_expires_at` | 删除时间 |

禁止把电话、邮箱、完整 IP 放入普通索引、日志或 Analytics Engine。

#### `marketing_webhook_endpoints`

保存 URL、状态、事件、签名密钥密文版本、超时策略和最近健康结果。密钥不回显。

#### `marketing_webhook_deliveries`

保存 submission、endpoint、幂等 ID、状态、尝试、响应码、响应摘要、下次重试和终态。请求正文可重建或短期密文保存，避免长期复制敏感线索。

#### `marketing_export_jobs`

复用现有受控导出模式：申请、范围、用途、复核、R2 key、SHA-256、到期、下载票据和状态。不得返回永久公开 URL。

### 7.5 分流表族

#### `marketing_routing_services`

保存工作区、名称、渠道、短码、状态、策略、负责人、活动版本和默认不可用页。

#### `marketing_routing_versions`

保存不可变目标列表引用、规则集、策略参数、发布 SHA、KV 版本和编译器版本。

#### `marketing_routing_targets`

| 字段 | 说明 |
| --- | --- |
| `id`、`service_id` | 标识与归属 |
| `channel` | 渠道类型 |
| `normalized_target` | 规范化后的号码/ID/HTTPS 地址 |
| `display_label` | 后台名称 |
| `message_template` | 预填消息 |
| `status` | `active/paused/invalid` |
| `weight`、`sort_order` | 分配参数 |
| `capacity_json` | 可选容量规则 |
| `health_status` | `unknown/healthy/degraded/unavailable` |

目标明文是否属于敏感数据按渠道和业务决定；导出默认脱敏。

#### `marketing_rule_sets` / `marketing_rule_versions`

保存透明安全规则、版本、状态、审批和原因码映射。运行时只读取已发布版本。

#### `marketing_ip_lists` / `marketing_ip_list_entries`

只用于安全 allow/deny 和自有误判处理；记录来源、授权、到期、理由和最后复核时间。禁止存储“广告审核人员”标签。

### 7.6 域名表族

#### `marketing_custom_hostnames`

| 字段 | 说明 |
| --- | --- |
| `id`、`workspace_id` | 标识与归属 |
| `hostname_ascii`、`hostname_display` | 规范化域名 |
| `ownership_status` | 所有权状态 |
| `certificate_status` | 证书状态 |
| `routing_status` | 路由状态 |
| `provider_hostname_id` | Cloudflare 外部 ID，敏感程度评估后保存 |
| `validation_method`、`validation_record_json` | DNS/HTTP 验证摘要 |
| `last_checked_at`、`failure_code` | 诊断 |
| `suspended_at`、`suspension_reason` | 滥用处置 |

约束：规范化 hostname 全局唯一；国际化域名保存 punycode 用于比较。

#### `marketing_domain_bindings`

保存 hostname、资源类型、资源 ID、活动版本、路径、状态和变更人。`UNIQUE(hostname_id, path)`。

### 7.7 复用表族

- `[复用现有]` `users`、`sessions`。
- `[复用现有]` `admin_audit_logs` 与 App audit action registry。
- `[复用现有]` `attribution_platform_connections`、`attribution_event_bindings`、`attribution_credentials`。
- `[复用现有]` `attribution_conversion_facts`、`attribution_deliveries`、`attribution_outbox`、回执、事故和质量表。
- `[复用现有]` 通用分析访客、session 与汇总能力时必须明确与营销高基数数据的边界，不能重复统计同一事实。

## 8. KV 设计

### 8.1 Key 空间

```text
mkt:host:v1:{hostname}                    -> DomainPointer
mkt:page:v1:{pagePublicId}                -> PagePointer
mkt:route:v1:{servicePublicId}            -> RoutingSnapshot
mkt:short:v1:{shortCode}                  -> ShortCodePointer
mkt:tombstone:v1:{hostnameOrShortCode}     -> GonePointer
```

### 8.2 Value 约束

- JSON 带 `schemaVersion`、`workspaceId`、`resourceId`、`versionId`、`publishedAt` 和 SHA。
- 页面指针只包含 R2 artifact key 与公开元数据，不包含草稿或敏感表单字段。
- 路由快照只包含运行所需目标、规则和公开文案。
- 每次发布写入新版本对象，再更新指针；不覆盖旧 R2 制品。
- KV 写入失败不切换 D1 活动版本，或任务进入明确的待恢复状态。

### 8.3 一致性策略

Cloudflare KV 是最终一致的读优化存储，跨地点可见性存在传播时间。因此：

- UI 显示“发布成功，全球传播中”而不是立即声称全局一致。
- 快照携带版本；公开响应带 `X-Marketing-Version` 便于 smoke。
- 回滚写入旧 artifact 的新指针版本。
- 配额、权限、线索和审批从不依赖 KV 最新值。
- 删除先发布 tombstone，再按保留策略删除旧制品。

## 9. R2 对象设计

建议专用桶前缀：

```text
pages/{workspaceId}/{pageId}/{versionId}/index.html
pages/{workspaceId}/{pageId}/{versionId}/styles.css
pages/{workspaceId}/{pageId}/{versionId}/runtime.js
pages/{workspaceId}/{pageId}/{versionId}/manifest.json
previews/{workspaceId}/{pageId}/{versionId}/...
templates/{templateId}/{versionId}/thumbnail-mobile.webp
templates/{templateId}/{versionId}/thumbnail-desktop.webp
exports/{workspaceId}/{exportId}/result.csv.enc
```

要求：

- 发布制品不可变，文件名和 manifest 记录 SHA-256。
- 不允许目录列表或公开 bucket URL。
- Web Worker 按已验证指针读取并设置安全响应头。
- 预览制品有到期时间并由签名 token 访问。
- 导出文件加密、短期保存，通过一次性票据下载。
- 未引用历史版本按保留策略清理，但最近回滚点必须保留。

## 10. 页面与组件 Schema

### 10.1 页面文档

```ts
type MarketingPageDocument = {
  schemaVersion: 1
  pageId: string
  locale: string
  settings: {
    title: string
    description?: string
    layoutProfile: 'mobile_column' | 'responsive_full'
    mobileContentWidth?: number
    desktopContentWidth?: number
    theme: PageTheme
    seo: SeoSettings
    attributionSourceId?: string
  }
  components: MarketingComponentInstance[]
  forms: Array<{ formId: string; versionId: string }>
}
```

### 10.2 组件实例

```ts
type MarketingComponentInstance<T extends MarketingComponentType = MarketingComponentType> = {
  id: string
  type: T
  schemaVersion: number
  props: MarketingComponentPropsMap[T]
  visibility?: {
    enabled: boolean
    startAt?: string
    endAt?: string
  }
  analytics?: {
    componentKey?: string
  }
}
```

禁止把任意 HTML、事件处理器或 JavaScript 字符串混入普通组件 props。富文本使用白名单 AST，不直接存原始可执行 HTML。

### 10.3 组件注册表

每种组件必须注册：

- `type` 和当前 Schema 版本。
- Zod/等价运行时 Schema。
- 默认 props。
- 管理端属性编辑器。
- 公共渲染器。
- 版本迁移函数。
- URL/媒体/表单依赖收集器。
- 无障碍校验器。
- 发布政策检查器。
- 单元测试和视觉状态样例。

### 10.4 自定义代码模型

`[新增规划/默认关闭]` 自定义代码不作为普通组件：

- 独立 `custom_code_submission` 资源保存源码密文、SHA、用途、批准域名和审批。
- 编译时转换为带 nonce/hash 的受控资源。
- 禁止动态 `eval`、内联事件属性、管理 API 访问和任意网络域。
- 运行于公开隔离域；预览 iframe 不授予管理域同源权限。

## 11. 页面校验与编译

### 11.1 校验阶段

1. Schema 版本和组件数量。
2. 必填字段、文本和嵌套深度。
3. URL 协议、Host、重定向目标和渠道格式。
4. 媒体存在、类型、授权和 alt。
5. 表单版本、同意文案和成功动作。
6. SEO、语言和分享图。
7. 无障碍阻断项。
8. 自定义代码、下载、金融/收益等政策检查。
9. 域名与资源绑定冲突。
10. 360/390/768/1024/1440 视口、横向溢出、44px 触控目标、fixed/sticky 安全区和减少动效。

校验返回稳定 code、严重级别、组件 ID、字段路径和修复建议。

### 11.2 编译器要求

- 输入是不可变页面版本；输出确定性制品。
- 相同编译器版本和输入 SHA 必须产生相同 manifest。
- 输出不包含管理 API 地址、Token、内部备注或草稿元数据。
- CSS 使用页面 scope 或构建时生成，避免组件互相污染。
- JavaScript 只包含已注册运行时；无交互页面不输出多余脚本。
- 外部资源域进入 manifest 和 CSP allowlist。
- 编译器版本变化必须能重建历史版本或明确不兼容。

### 11.3 发布状态机

```text
queued
  -> validating
  -> awaiting_review（条件触发）
  -> compiling
  -> uploading
  -> activating_d1
  -> distributing_kv
  -> smoke_pending
  -> succeeded

任一步骤 -> retryable_failed / terminal_failed
```

关键顺序：

1. D1 创建发布任务和冻结版本。
2. Queue 消费者 CAS 取得任务。
3. 校验与审批完成。
4. 编译并写入 R2，不可变 key。
5. 校验读取回来的 SHA。
6. D1 事务切换活动版本并记录上一版本。
7. 写入 KV 指针。
8. 对平台域和已绑定域名执行 smoke。
9. 完成或进入可恢复失败。

KV 传播期间旧地点可能读取旧指针，但两个版本都必须有效。

## 12. 公开渲染与预览

### 12.1 请求解析

```text
request Host/path
  -> 规范化 host 与 path
  -> KV 查 DomainPointer / ShortCodePointer
  -> 校验状态、到期和资源类型
  -> 页面：读取 R2 artifact
  -> 分流：执行 RoutingSnapshot
  -> 不存在：中性 404/410
```

### 12.2 公开页面响应

- 设置 `Content-Type`、CSP、Referrer-Policy、Permissions-Policy、X-Content-Type-Options。
- 页面制品可按版本长期缓存，活动指针响应短缓存或边缘控制。
- 表单提交地址永远指向 API 的公开表单端点。
- 管理域 Cookie 不可用；公开页不返回管理 API CORS 凭证。
- 响应加入公开 `pagePublicId`、版本和 request ID，不暴露内部自增 ID。

### 12.3 预览

- 管理端向 API 请求短期预览 token。
- token 绑定工作区、页面版本、操作者、用途和到期时间。
- Web Worker 校验签名后读取预览制品。
- 预览默认禁用真实表单写入、广告 Pixel、自动外跳和渠道导航，改为可见的“预览动作”。
- 编辑器 iframe 使用独立 origin 和最小 sandbox 权限。

## 13. 表单提交与 Webhook

### 13.1 提交流程

1. 解析 page/form/version 公共标识。
2. 校验活动页面引用的确切表单版本。
3. 校验 Origin/Host、请求大小、Content-Type 和速率。
4. 服务端验证 Turnstile；token 单次使用且有时效。
5. 按字段 Schema 校验与规范化。
6. 验证同意字段和版本。
7. 计算幂等/去重 key。
8. 加密敏感 payload，D1 事务插入 submission 和 outbox/delivery。
9. 返回稳定成功 ID，不等待第三方 Webhook。
10. Queue 异步投递并更新状态。

### 13.2 幂等

- 首选客户端 `Idempotency-Key` + 服务端工作区/表单/时间范围组合哈希。
- 相同 key 和相同 payload 返回原 submission。
- 相同 key 但 payload 不同返回 `409 IDEMPOTENCY_CONFLICT`。
- 浏览器重复点击、网络重试和 Queue 重投不会创建第二条线索。

### 13.3 Webhook 安全

- 只允许 `https:`，拒绝本地、私网、链路本地、metadata 和保留地址。
- DNS 解析和连接阶段都执行 SSRF 防护，限制重定向次数。
- 使用时间戳、delivery ID 和 HMAC 签名。
- 超时、响应体大小和日志摘要有界。
- 响应正文按白名单和长度脱敏，不保存完整第三方页面。
- endpoint 连续失败可自动暂停并告警，但不删除线索。

## 14. 分流引擎

### 14.1 目标规范化

| 渠道 | 规范化 |
| --- | --- |
| WhatsApp | E.164 号码、允许的预填文本 |
| Line | 明确 ID 或允许的官方链接格式 |
| Facebook/Instagram | 允许的 HTTPS 主机和路径 |
| Telegram | 用户名、电话或允许的 `t.me` 链接 |
| KakaoTalk | 允许的官方链接格式 |
| SMS | E.164 号码与编码后的正文 |
| Custom | `https:` 且通过 SSRF/开放重定向检查 |

### 14.2 评估顺序

1. 快照 Schema 与服务状态。
2. 工作区/套餐公开服务策略。
3. 合法地域、语言和设备兼容规则。
4. WAF/应用级恶意请求和频率规则。
5. 访客稳定键与重复点击抑制。
6. 目标启用、健康和容量过滤。
7. 策略选择目标。
8. 记录脱敏 decision 事件。
9. 生成 302、渠道 deep link 或中间确认页。

### 14.3 策略

#### 顺序轮询

首期可使用版本内排序 + 稳定匿名键取模，避免每次请求写全局游标。若业务必须严格轮询，再评估 Durable Object。

#### 随机/权重随机

使用加密安全随机或请求稳定种子；过滤后权重归一化。权重为 0 的目标不参与。

#### 稳定分配

`HMAC(workspaceSecret, anonymousVisitorId + serviceId + versionId)` 产生稳定槽位。版本变化是否重分配由策略显式配置。

### 14.4 原因码

```text
ROUTE_SELECTED
SERVICE_PAUSED
NO_HEALTHY_TARGET
COUNTRY_NOT_SUPPORTED
DEVICE_NOT_SUPPORTED
RATE_LIMITED
SECURITY_BLOCKED
TARGET_INVALID
SNAPSHOT_UNAVAILABLE
```

禁止出现 `REVIEWER_DETECTED`、`AD_AUDIT` 等规避型原因码。

## 15. 自定义域名

### 15.1 方案

优先评估 Cloudflare for SaaS Custom Hostnames，将客户子域或 vanity domain 加入 SaaS zone，并由 Web Worker 作为公开渲染/分流入口。官方能力包括自定义 hostname、所有权验证和证书生命周期；实际套餐和 API 在实施前核对。

### 15.2 创建流程

1. 规范化域名并检查公共后缀、IDN、冲突和禁用名单。
2. D1 创建 `pending_verification` 记录。
3. 调用 Cloudflare API 创建 custom hostname，保存外部 ID。
4. 返回 DNS/TXT/CNAME 验证说明。
5. Webhook 或定时任务同步所有权和证书状态。
6. 状态 active 后允许绑定已发布资源。
7. Host 路由 smoke 后标记可用。

### 15.3 安全约束

- 不接受裸公共后缀、通配根域或未经验证的域名。
- API Token 使用最小权限 Worker Secret，不进入 D1 明文。
- 域名绑定变更要求 Owner 或明确授权、step-up 和审计。
- 暂停/投诉优先写 D1 与 KV tombstone，再处理证书或外部资源。
- 删除前保留必要的审计、投诉和所有权证据。

## 16. 广告归因集成

### 16.1 事实边界 `[复用现有]`

营销页面只产生现有两种事实：

- `Contact`：访客明确触发有效联系或成功线索提交。
- `CompleteRegistration`：现有注册流程确认完成。

页面浏览、按钮曝光、表单开始和模拟互动只进入分析，不得伪装为转化事实。

### 16.2 来源解析

- 继续使用 `ad-attribution-routing.ts` 的唯一来源路由。
- 官方 click ID 或 active 受管来源决定 provider。
- 冲突来源只记录站内行为，不加载或回传任何平台。
- 页面/服务绑定只提供受管来源上下文，不允许前端直接声明 provider。

### 16.3 Contact 接入

```text
公开按钮/表单成功
  -> 生成 external_event_id
  -> 调用唯一 Contact API（keepalive/幂等）
  -> attribution_conversion_facts
  -> Browser instruction（仅 active provider）
  -> 既有 Planner / encrypted Outbox / provider Queue
```

禁止新增 landing-specific 转化表或第二个 Contact endpoint。

### 16.4 新平台

若未来接入 Pinterest/Bigo：

1. 扩展共享 provider registry。
2. 扩展连接、事件绑定和 credential adapter。
3. 复用同一事实、Planner、Delivery 和 Outbox。
4. 创建独立平台 Queue 只用于故障隔离，不创建独立事实。
5. 完成官方文档、权限、测试账号和隐私评审。

## 17. 分析设计

### 17.1 数据分层

| 数据 | 存储 | 是否采样 | 用途 |
| --- | --- | --- | --- |
| 页面/分流访问事件 | Analytics Engine | 可采样 | 趋势、维度、使用量 |
| 线索 | D1 密文 | 不采样 | 业务记录 |
| Contact/Registration | 既有事实表 | 不采样 | 唯一转化真相 |
| 平台 Delivery | 既有投递表 | 不采样 | 回传状态 |
| 日/周期汇总 | D1 | 聚合 | 后台快速查询、配额告警 |
| 审计事件 | 既有审计表族 | 不采样 | 合规与追踪 |

### 17.2 Analytics Engine 数据点

建议 blobs/indexes/doubles 只保存：

- workspace/page/version/service/target 的公开或内部非敏感 ID。
- event name、host hash、country、device、source channel、reason code。
- value、duration、count 等数值。
- 不保存电话、邮箱、表单正文、完整 IP、Token 或任意 URL query。

### 17.3 UV

- 使用服务端签名的匿名 visitor ID，Cookie 范围限定公开域。
- Custom Hostname 无法共享跨域 Cookie，因此 UV 默认按工作区 + host + 日窗口去重；跨域统一 UV 只作为估算并明确标记。
- 不用不透明高熵设备指纹绕过浏览器隐私设置。
- 配额采用汇总后的软限制和告警，不在每次边缘请求同步写 D1。

### 17.4 汇总

现有 Cron 可扩展营销汇总任务：

- 按日/工作区/页面/服务聚合。
- 写 `marketing_usage_snapshots`，携带 query version 和 data through time。
- 重跑使用 upsert + 版本，不重复累加。
- 失败只影响报表新鲜度并告警，不阻断公开页面。

## 18. API 设计

### 18.1 约定

- 管理端前缀：`/api/v1/admin/marketing`。
- 公开端前缀：`/api/v1/marketing/public`。
- JSON 响应统一 `{ data, meta? }`；错误复用现有错误格式。
- 列表使用 page/pageSize 或 cursor，单一模块内不得混用。
- 所有写操作支持 `Idempotency-Key`，高风险操作支持 `X-Step-Up-Token`。
- 资源 ID 不可枚举；请求中的 workspace ID 仍由服务端权限校验。

### 18.2 工作区和成员

| 方法 | 路径 | 权限 | 用途 |
| --- | --- | --- | --- |
| GET | `/workspaces` | read | 列出可访问工作区 |
| GET | `/workspaces/:id` | read | 工作区详情与权益 |
| PATCH | `/workspaces/:id` | workspace.manage | 更新设置 |
| GET | `/workspaces/:id/members` | member.manage | 成员列表 |
| POST | `/workspaces/:id/members` | member.manage | 添加成员 |
| PATCH | `/workspaces/:id/members/:userId` | member.manage | 权限/状态 |
| POST | `/workspaces/:id/entitlements` | Owner | 手动授予权益 |

### 18.3 页面和模板

| 方法 | 路径 | 权限 | 用途 |
| --- | --- | --- | --- |
| GET | `/pages` | page.read | 页面列表 |
| POST | `/pages` | page.write | 创建草稿 |
| GET | `/pages/:id` | page.read | 页面、草稿和活动版本摘要 |
| PATCH | `/pages/:id` | page.write | 元数据 |
| PUT | `/pages/:id/draft` | page.write | 保存草稿文档，带 revision |
| POST | `/pages/:id/validate` | page.write | 预检 |
| POST | `/pages/:id/preview-token` | page.read | 短期预览 |
| POST | `/pages/:id/publish` | page.publish | 创建发布任务 |
| POST | `/pages/:id/unpublish` | page.publish | 取消发布 |
| POST | `/pages/:id/rollback` | page.publish | 回滚指定版本 |
| POST | `/pages/:id/duplicate` | page.write | 复制页面 |
| DELETE | `/pages/:id` | Owner/策略 | 删除符合条件草稿 |
| GET | `/templates` | page.read | 模板库 |
| GET | `/templates/:id` | page.read | 模板详情/版本 |
| POST | `/templates/:id/copy` | page.write | 复制为页面 |
| POST | `/templates` | template.manage | 创建模板草稿 |

保存草稿使用乐观锁：请求携带 `baseRevision`，冲突返回 `409 REVISION_CONFLICT` 和最新 revision，不覆盖他人修改。

### 18.4 表单和线索

| 方法 | 路径 | 权限 | 用途 |
| --- | --- | --- | --- |
| GET/POST | `/forms` | form.read/write | 列表/创建 |
| GET/PATCH | `/forms/:id` | form.read/write | 详情/更新草稿 |
| POST | `/forms/:id/validate` | form.write | 校验 |
| GET | `/forms/:id/submissions` | lead.read | 线索列表 |
| GET | `/submissions/:id` | lead.read | 明细，按权限脱敏 |
| POST | `/submissions/export` | lead.export | 创建导出任务 |
| DELETE | `/submissions/:id` | privacy action | 删除/匿名化请求 |
| POST | `/webhooks` | form.write | 创建 endpoint |
| POST | `/webhooks/:id/test` | form.write | 测试，不使用真实线索 |

公开提交：

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| POST | `/forms/:publicId/submissions` | 提交活动表单版本 |

### 18.5 分流和域名

| 方法 | 路径 | 权限 | 用途 |
| --- | --- | --- | --- |
| GET/POST | `/routing-services` | routing read/write | 列表/创建 |
| GET/PATCH | `/routing-services/:id` | routing read/write | 详情/更新 |
| POST | `/routing-services/:id/targets/import-preview` | routing.write | 导入预检 |
| POST | `/routing-services/:id/targets/import` | routing.write | 确认导入 |
| POST | `/routing-services/:id/validate` | routing.write | 校验规则/目标 |
| POST | `/routing-services/:id/publish` | routing.publish | 发布快照 |
| GET | `/routing-services/:id/decisions` | analytics.read | 脱敏决策记录 |
| GET/POST | `/domains` | domain read/manage | 列表/创建 |
| POST | `/domains/:id/verify` | domain.manage | 立即检查 |
| POST | `/domains/:id/bind` | domain.manage | 绑定资源 |
| POST | `/domains/:id/suspend` | Owner | 紧急暂停 |
| DELETE | `/domains/:id` | Owner | 安全解绑/删除 |

### 18.6 分析、发布与审计

| 方法 | 路径 | 权限 | 用途 |
| --- | --- | --- | --- |
| GET | `/overview` | analytics.read | 总览 |
| GET | `/analytics/timeseries` | analytics.read | 趋势 |
| GET | `/analytics/breakdown` | analytics.read | 维度 |
| GET | `/publish-jobs/:id` | page.read | 发布状态 |
| POST | `/publish-jobs/:id/retry` | page.publish | 安全重试 |
| GET | `/audit` | audit.read | 营销动作投影 |

## 19. 错误模型

| HTTP | Code | 场景 |
| ---: | --- | --- |
| 400 | `VALIDATION_FAILED` | Schema/字段错误 |
| 401 | `AUTH_REQUIRED` | 未登录 |
| 403 | `PERMISSION_DENIED` | 权限不足 |
| 403 | `ENTITLEMENT_EXPIRED` | 套餐到期阻止写操作 |
| 404 | `RESOURCE_NOT_FOUND` | 不存在或对当前工作区不可见 |
| 409 | `REVISION_CONFLICT` | 草稿乐观锁冲突 |
| 409 | `IDEMPOTENCY_CONFLICT` | 同 key 不同 payload |
| 409 | `DOMAIN_CONFLICT` | 域名已绑定/占用 |
| 422 | `POLICY_BLOCKED` | 内容或 URL 违反政策 |
| 423 | `REVIEW_REQUIRED` | 需独立复核 |
| 429 | `RATE_LIMITED` | 请求过频 |
| 503 | `PUBLISH_TEMPORARILY_UNAVAILABLE` | 发布依赖暂时失败 |

错误响应只返回可操作摘要和 request ID；第三方响应、SQL、内部路径和 Token 不返回前端。

## 20. Queue 与异步任务

### 20.1 Queue message

消息只携带定位任务的最小信息：

```ts
type MarketingPublishQueueMessage = {
  schemaVersion: 1
  publishJobId: string
}

type MarketingWebhookQueueMessage = {
  schemaVersion: 1
  deliveryId: string
}
```

敏感 payload 留在 D1 密文或短期 Outbox，不放入 Queue message。

### 20.2 消费规则

- 消费前以 D1 CAS 取得状态所有权。
- 重复消息读取同一终态后 ack，不重复副作用。
- 每次外部请求有稳定 idempotency/delivery ID。
- 可重试错误记录 `next_attempt_at`；永久错误进入终态。
- DLQ 用于诊断，不作为第二套业务状态。
- 定时恢复任务扫描“状态仍可恢复但 Queue 消息丢失/过期”的任务。

## 21. 缓存与一致性

| 内容 | 真相源 | 缓存 | 失效策略 |
| --- | --- | --- | --- |
| 草稿/权限/审批 | D1 | 管理端短缓存或不缓存 | 写后读 D1 |
| 活动页面版本 | D1 | KV 指针 + R2 制品 | 版本切换 |
| 分流快照 | D1 | KV | 发布新版本 |
| 域名映射 | D1/Cloudflare 状态 | KV | 绑定/暂停写新指针 |
| 模板缩略图 | R2 | 长缓存 | 文件名带版本 |
| 线索 | D1 密文 | 不缓存 | 无 |
| 分析趋势 | AE/D1 汇总 | API 短缓存 | data-through-time |

管理 API 默认 `private/no-store`；公开不可变制品可以长缓存；活动指针和状态页使用较短策略并支持 stale fallback。

## 22. 安全设计

### 22.1 Origin 隔离

建议至少三类 Host：

- 管理站：现有 MeiGallery Web 域。
- API：现有 API 域。
- 公开渲染：专用平台域 +客户 Custom Hostnames。

管理 Cookie 只属于管理站，不使用父域共享。公开站 CSP 和 CORS 与管理站分开。

### 22.2 CSP 基线

- 管理端：`default-src 'self'`，仅允许必要 API、图片和 Turnstile 来源。
- 发布页：按 manifest 生成最小 allowlist；内联脚本使用 hash/nonce。
- 禁止 `unsafe-eval`。
- 自定义代码不允许修改安全响应头。
- 预览 iframe 不授予不必要的 same-origin、top-navigation 或 popups 权限。

### 22.3 URL 与 SSRF

- 所有 URL 使用统一 parser，不使用字符串前缀判断。
- 只允许明确协议和渠道 Host。
- Webhook/外部媒体在 DNS 与连接阶段阻断内网、metadata 和保留地址。
- 重定向逐跳复核，限制次数和响应大小。
- 返回给访客的跳转地址从已发布规范化目标生成。

### 22.4 表单与防滥用

- Turnstile 必须服务端 Siteverify；客户端 widget 不能作为放行证据。
- 登录、提交、预览 token、导出和域名接口分别限速。
- WAF Managed Rules、Custom Rules 和 Rate Limiting 保护公开与 API 路径。
- 请求体、字段数量、嵌套深度和字符串长度有应用级上限。
- 失败信息不帮助枚举工作区、表单或域名。

### 22.5 凭证与密钥

- Worker Secrets 保存 Cloudflare API Token、主加密密钥和平台 Token 密钥。
- 平台凭证继续由现有 credential vault 加密。
- Webhook 密钥、线索密钥支持 current/previous 轮换。
- 列表只返回 `configured`、尾部掩码和更新时间，不返回密文或明文。
- 日志使用字段级 redaction。

### 22.6 内容和供应链

- 模板只允许授权媒体；上传执行 MIME/魔数、大小、图片解码和恶意文件检查。
- APK/下载链接首期默认阻断；开放需独立策略。
- 依赖锁定、构建制品可追踪，页面编译器版本进入 manifest。
- 不从目标站复制 JavaScript、CSS、模板 HTML 或图片。

## 23. 隐私与数据权利

- 线索敏感字段加密，密钥与数据分离。
- 分析使用匿名 ID，不持久化高熵设备指纹。
- IP 只在安全处理的最小窗口内使用；普通报表只展示聚合地区。
- 数据导出和删除复用既有数据权利、step-up、票据和审计模式。
- 用户请求删除时清理 D1 密文、R2 导出、Webhook 待投递敏感上下文，并保留最小不可逆审计封印。
- 跨境回调由 Owner 配置前确认处理方、目的和合同依据。

## 24. 可观测性

### 24.1 日志

结构化字段：request ID、workspace ID、resource type/ID、operation、state transition、duration、result code、provider/queue。禁止记录表单正文、完整 URL query、Cookie、Authorization 和 Token。

### 24.2 指标

- 公开页面/分流请求量、状态码、p50/p95/p99。
- KV hit/miss、R2 读取失败、snapshot version lag。
- 发布任务各阶段时长、失败和恢复。
- 表单接受/拒绝/重复、Turnstile 失败。
- Webhook 与广告 Delivery 成功、重试、终止失败。
- 自定义域名各状态数量和停留时长。
- 权限拒绝、政策阻断、紧急暂停和审计完整性。

### 24.3 告警

| 级别 | 示例 |
| --- | --- |
| P1 | 公开入口大面积不可用、错误发布覆盖线上、凭证泄露、跨工作区访问 |
| P2 | 发布队列堆积、表单持续失败、域名证书集中失败、平台投递大面积失败 |
| P3 | 单资源失败、数据延迟、配额接近、单 Webhook 暂停 |

告警用于诊断，不阻止紧急修复部署；鉴权、凭证、migration 和生产可用性仍是发布门禁。

## 25. SLO 与降级

### 25.1 SLO

采用产品文档建议目标，实施前通过压测校准：

- 公开入口月可用性 99.9%。
- 边缘路由 Worker 内部 p95 低于 150ms。
- 95% 发布在 60 秒内对全球访问可见。
- 表单已成功落库后，Webhook/广告平台故障不改变访客成功结果。

### 25.2 降级顺序

1. Analytics Engine 不可用：继续页面/分流/表单，记录有限故障计数。
2. 广告平台不可用：事实落库，Delivery 重试。
3. Webhook 不可用：线索保留，异步重试。
4. KV miss：读取安全的最近指针缓存；仍无结果则中性 503，不猜测目标。
5. R2 制品读取失败：尝试上一活动版本；失败显示中性故障页。
6. D1 管理面不可用：禁止写操作，已发布数据面尽量继续。

## 26. 部署、migration 与回滚

### 26.1 环境

- dev 与 production 使用独立 D1、R2、KV、Queue 和自定义域名测试资源。
- dev 不请求真实广告平台；使用 adapter mock 或平台测试模式。
- 所有 marketing feature flag production 默认关闭。

### 26.2 发布顺序

1. expand migration。
2. API 兼容代码上传为不接流量版本。
3. 执行 D1 migration 并验证。
4. 激活 API，运行管理/公开 smoke。
5. 部署 Web 兼容代码。
6. 创建或绑定新增 Cloudflare 资源。
7. dev 开启 feature flag 完成 E2E。
8. production 小范围由明确工作区启用；不是按流量比例 rollout。

### 26.3 回滚

- Worker 代码按现有 Version 回滚。
- D1 只执行向前修复，不回滚破坏性 migration。
- 页面/路由按活动版本指针回滚，不删除当前制品。
- 新绑定不可用时关闭 feature flag，不影响现有图库/归因功能。

## 27. 测试策略

### 27.1 单元测试

- 组件 Schema、默认值、迁移、富文本和 URL 校验。
- 页面确定性编译与 manifest SHA。
- 权限 action、资源范围和最后 Owner 保护。
- 表单字段、同意、幂等、加密和保留时间。
- 渠道规范化、候选过滤、权重和稳定分配。
- 域名规范化、IDN、冲突和状态转换。
- 发布、Webhook 与 Queue CAS 状态机。
- 广告来源唯一性和现有事实边界。

### 27.2 D1 集成测试

- migration 从空库和上一 production schema 均可升级。
- 工作区复合唯一约束和跨工作区拒绝。
- 草稿 revision 冲突。
- 发布任务重复消息只完成一次。
- submission 幂等和 webhook delivery 唯一性。
- 域名全局唯一与绑定事务。
- 归因事实不发生重复或跨平台 fan-out。

### 27.3 Worker 集成测试

- KV 旧/新版本混合时仍返回有效制品。
- R2 制品 hash 不一致拒绝激活。
- Turnstile 成功、失败、过期和重复 token。
- CORS 仅允许明确管理 origin。
- SSRF、开放重定向和危险协议。
- CSP、Cookie domain、预览 sandbox 和安全头。

### 27.4 E2E

1. 模板 -> 草稿 -> 编辑 -> 校验 -> 发布 -> 回滚。
2. 表单提交 -> 线索 -> Webhook 失败重试 -> 导出。
3. 分流目标导入 -> 发布 -> 稳定分配 -> 无目标降级。
4. 域名验证 -> 证书 -> 绑定 -> 暂停 -> 解绑。
5. Contact -> Browser/Server 同 event ID -> 单 provider。
6. 员工只能操作被分配资源。
7. 高风险页面必须独立复核。

### 27.5 性能与故障测试

- 公开静态页面、R2 制品和 KV 分流分别压测。
- Queue 重复、乱序、延迟和 DLQ。
- 第三方超时、DNS 变化、429 和 5xx。
- D1 暂时不可用时数据面降级。
- 大模板、长页面和大量组件的编译与管理端性能。

## 28. 实施拆分

### 28.1 基础契约

- 共享 Schema、权限 action、状态机和错误码。
- D1 migration 与服务层骨架。
- feature flag、审计 action 和测试 fixture。

### 28.2 页面系统

- 页面/版本/模板表族。
- 编辑器 API、校验器、编译器、R2 制品。
- 预览和发布 Queue。

### 28.3 表单系统

- 表单 Schema、提交、Turnstile、密文和 Webhook Queue。
- 线索列表、受控导出和保留清理。

### 28.4 分流与域名

- 渠道 adapter、规则引擎、KV snapshot。
- Custom Hostnames、证书状态和 Host 路由。

### 28.5 归因与分析

- 页面/服务来源绑定。
- 复用 Contact 事实入口。
- Analytics Engine、汇总、看板和质量状态。

## 29. 官方技术依据

以下资料已于 2026-08-30 复核；实施时仍需再次查看最新版本：

- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)：Worker 与静态资源可作为同一部署单元，支持自定义路由行为。
- [D1](https://developers.cloudflare.com/d1/)：Cloudflare 托管的 serverless 数据库，使用 SQLite SQL 语义并提供恢复能力。
- [Workers KV 一致性](https://developers.cloudflare.com/kv/concepts/how-kv-works/)：读优化、最终一致，不适合原子事务和高频同 key 写入。
- [Queues](https://developers.cloudflare.com/queues/)：异步投递、批处理、重试、延迟和 DLQ。
- [Cloudflare for SaaS Custom Hostnames](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/domain-support/)：将客户子域或 vanity domain 加入 SaaS zone。
- [Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/)：从 Workers 写入数据点并通过 SQL API 查询高基数分析。
- [Turnstile 服务端验证](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)：必须调用 Siteverify，token 有时效且单次使用。
- [Cloudflare WAF](https://developers.cloudflare.com/waf/)：Managed Rules、Custom Rules 和 Rate Limiting。

## 30. 待验证与待决策

1. Cloudflare for SaaS 在当前账号中的套餐、hostname 数量、证书和 API 权限。
2. `MARKETING_ARTIFACTS` 使用独立 R2 bucket 还是现有 bucket 独立前缀。
3. Web Worker 对 R2/KV 的实际绑定方式和本地 Miniflare 测试配置。
4. 首期是否需要 Durable Object 实现严格轮询或即时配额。
5. Analytics Engine 的数据保留、采样和查询成本基线。
6. 线索加密密钥轮换和数据权利删除的最终合同。
7. 首批组件的 props Schema 与编译器版本兼容策略。
8. 自定义代码是否永远不开放，或进入后续独立安全项目。
9. 自定义域名的滥用投诉、暂停和恢复 SLA。
10. 新增 Bigo/Pinterest 的真实业务必要性与官方权限。

在这些事项确认前，可以实现共享 Schema、D1 表族、页面草稿、模板治理和 dev-only 编译器；不得提前创建 production 绑定或启用公开流量。
