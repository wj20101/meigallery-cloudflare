# 落地页功能复刻与模板重建实施规范

> 文档状态：`Implementation Specification v1.0`
>
> 基线日期：2026-08-30
>
> 适用范围：MeiGallery 独立建设的落地页、模板、表单、发布与分析能力
>
> 证据来源：[落地页功能与全量模板复核](LANDING_PAGE_TEMPLATE_AUDIT.md)、[全量模板源码与响应式复核](LANDING_PAGE_TEMPLATE_SOURCE_RESPONSIVE_AUDIT.md)

## 0. 文档目标

本文把 CHUHAI7 落地页模块的只读研究结果转换为可开发、可测试、可审核的独立实现规范，重点回答：

1. 需要复现哪些产品能力和交互流程；
2. 55 个普通组件应如何重建为稳定的组件注册表；
3. 63 个模板如何归并为可复用、可原创制作的模板蓝图；
4. 页面、模板、表单、发布、域名、Pixel 和统计如何形成完整闭环；
5. 哪些目标站内容不得直接复制，以及如何用原创资产安全替代；
6. 开发完成后如何判断“功能等价”已经达成。

本文是实施层补充规范：

- 产品范围与业务规则以 [产品需求文档](PRODUCT_REQUIREMENTS.md) 为准；
- 数据、API、安全和发布机制以 [技术设计文档](TECHNICAL_DESIGN.md) 为准；
- 后台布局和交互验收以 [UI/UX 设计文档](UI_UX_DESIGN.md) 为准；
- 模板 Web/移动端的布局、预览和截图验收以[落地页模板 Web/移动端 UI 设计](LANDING_PAGE_TEMPLATE_UI_DESIGN.md)为准；
- 目标站模板编号、预览 ID 和观察事实以[全量模板复核](LANDING_PAGE_TEMPLATE_AUDIT.md)为准。

## 1. “复制”的实施定义

### 1.1 要复制的内容

本项目要实现的是功能与能力等价：

- 页面列表、搜索、筛选、负责人和状态管理；
- 从空白页或模板创建页面；
- 顺序式组件编辑器和设备预览；
- 页面设置、SEO、链接、表单和事件配置；
- 草稿、校验、审批、发布、下线、版本和回滚；
- 模板分类、预览、复制、治理和版本追踪；
- 公共域名、短码、二维码和公开渲染；
- 表单线索、导出、Webhook 和回传状态；
- PV、UV、时长、来源、设备、组件点击、提交和转化分析；
- Facebook、TikTok 等事件名称与我方统一归因事实的映射。

### 1.2 不直接复制的内容

以下内容不得从目标站搬运到产品、仓库或生产环境：

- HTML、CSS、JavaScript、组件源码和后端接口实现；
- 模板图片、视频、人物肖像、Logo、商标、文案和评价；
- 客户页面、Pixel ID、表单线索、IP、历史访问和转化数据；
- 仿牌、露骨成人内容、恶意 APK、虚假收益、无资质金融和伪造评价；
- 用于绕过广告审核、年龄要求、知情同意、版权或隐私要求的规则；
- 目标站域名信誉、广告账号、客户配置和未公开业务规则。

### 1.3 等价判定

满足以下条件时可称为“功能等价”：

1. 目标站可观察的通用落地页工作流均有对应能力；
2. 63 个模板的页面结构和交互形态均能由我方组件组合表达；
3. 模板资产、文案和品牌均为原创或已授权；
4. 公开页面具备更完整的版本、安全、隐私和合规控制；
5. 不以复制目标站缺陷作为等价要求。

## 2. 本轮截图证据与流程健康度

截图仅用于内部产品研究，不得作为公开模板素材。

Figma 审计板：[CHUHAI7 落地页复刻审计板](https://www.figma.com/design/2qw07O3c16Ki1fhVBFkM9K?node-id=2-2)

> 当前进度（2026-08-30）：用户已对“12 张可能包含 Pixel ID、域名和页面配置的后台截图 → Figma 文件 `2qw07O3c16Ki1fhVBFkM9K`”作知情、精确确认。12/12 张截图已写入对应槽位，12 个“原始截图待授权上传”提示已全部移除；节点复核确认 12 个槽位均存在独立 `IMAGE` 填充，最终整板截图目检未发现空槽、错位或明显裁切。总览和 12 个流程卡继续保持同一行、200px 间距。

### 步骤 1：落地页列表——基本健康

![落地页列表](evidence/landing-page-replication-audit-2026-08-30/01-list.jpg)

- 优点：搜索、员工、模板库、创建入口和行级操作集中，页面状态清楚。
- 问题：主要能力藏在两个下拉菜单内；公开域名、活动版本和访问量未直接展示。
- 复刻要求：保留紧凑列表，但把线上版本、绑定域名、负责人和最近发布结果放到表格主信息层。

### 步骤 2：模板库——可用但风险较高

![模板库](evidence/landing-page-replication-audit-2026-08-30/02-template-library.jpg)

- 优点：分类、主模板区和最新模板区易于发现，手机比例便于快速扫视。
- 问题：卡片批量运行第三方 iframe；没有正式名称、语言、行业、授权和风险元数据；分类控件存在不生效问题。
- 复刻要求：列表改用静态截图；完整预览在独立 origin 按需打开，禁用真实外跳、Pixel 和表单提交。

### 步骤 3：空白编辑器——结构清楚，治理不足

![空白编辑器](evidence/landing-page-replication-audit-2026-08-30/03-editor-empty.jpg)

- 优点：基础信息、组件库和手机预览同时可见，适合非技术运营使用。
- 问题：55 个组件平铺、缺少搜索和分类；只显示“保存”，没有自动保存状态、检查、版本、撤销、重做和发布影响说明。
- 复刻要求：采用组件库、页面结构、属性和安全预览三栏模型，并补齐版本发布治理。

### 步骤 4：组件属性——能力完整但信息密度过高

![按钮属性](evidence/landing-page-replication-audit-2026-08-30/04-editor-button-properties.jpg)

![表单属性](evidence/landing-page-replication-audit-2026-08-30/05-editor-form-properties.jpg)

- 普通按钮已覆盖文案、类型、尺寸、圆角、动画、链接、锚点和边距。
- 表单覆盖字段、验证、选项、成功动作、SKU、样式和回传规则。
- 问题：长属性页难以定位；内容、行动、样式、无障碍和高级设置没有稳定分组。
- 复刻要求：所有属性使用有类型 Schema，并按任务分组；高级配置默认折叠。

### 步骤 5：成品下载页——证明复杂流程可以配置化

![成品下载页](evidence/landing-page-replication-audit-2026-08-30/06-editor-finished-download.jpg)

- 该预设组合了页头、地区、年龄确认、偏好选择、下载按钮、披露、页脚、主题和动效。
- 复刻时不创建特殊的“1009 运行时”；应拆成标准组件和一个版本化流程预设。
- APK 下载默认不进入首期；后续如开放，只允许授权包、完整签名与哈希校验、明确来源和安全披露。

### 步骤 6：表单与统计——闭环存在，空状态较弱

![表单管理](evidence/landing-page-replication-audit-2026-08-30/07-form-management.jpg)

![访问统计](evidence/landing-page-replication-audit-2026-08-30/08-page-stats.jpg)

- 表单管理具备页面/时间筛选、KPI、导出、分享和回传状态。
- 页面统计具备 PV、UV/IP、平均时长、场景和访问明细。
- 问题：空状态没有明确下一步；原始 IP 作为普通字段展示；统计缺少 CTA、提交、转化和版本对比。
- 复刻要求：默认脱敏敏感字段，并补充数据口径、新鲜度和发布前后版本标记。

### 步骤 7：Pixel、公共域名和二维码——功能可见，配置源不一致

![Pixel 设置](evidence/landing-page-replication-audit-2026-08-30/09-pixel-settings.jpg)

![Pixel 事件列表](evidence/landing-page-replication-audit-2026-08-30/10-pixel-event-list.jpg)

![公共域名菜单](evidence/landing-page-replication-audit-2026-08-30/11-public-domain-menu.jpg)

![二维码域名](evidence/landing-page-replication-audit-2026-08-30/12-qr-domain.jpg)

- Pixel 支持平台 ID 和按钮事件，但界面本身也建议优先使用 API 回传。
- 复制链接菜单和二维码对话框使用了不同公共域名集合。
- 复刻要求：域名只能来自服务端 `domain registry`；浏览器 Pixel 是可选适配器，服务端事实与 Outbox 是唯一转化依据。

### 2.1 截图无法证明的内容

本次截图不能证明：

- 键盘完整可操作性和屏幕阅读器语义；
- 不同网络、设备和浏览器的性能；
- 保存、复制、发布、下线、回滚、导出和删除的后端事务；
- 广告平台实际回传、重试和去重；
- 模板素材授权、业务真实性和广告审核结果。

这些内容必须通过实现代码、自动化测试、真实集成环境和合规证据验证。

## 3. 功能地图与目标路由

| 能力 | 目标站入口 | 我方建议路由 | 首期结果 |
| --- | --- | --- | --- |
| 页面列表 | `/landing-page/list` | `/admin/marketing/pages` | 表格、搜索、筛选、批量与行操作 |
| 空白创建 | `/landing-page/create` | `/admin/marketing/pages/new` | 创建草稿后进入编辑器 |
| 页面编辑 | `/landing-page/edit/:id` | `/admin/marketing/pages/:id` | 组件、属性、预览、检查和发布 |
| 模板库 | `/landing-page/templates` | `/admin/marketing/templates` | 截图卡片、筛选、详情和使用模板 |
| 模板治理 | 未见独立界面 | `/admin/marketing/templates/:id` | 元数据、授权、审核、版本和上下架 |
| 表单管理 | `/landing-page/form-management` | `/admin/marketing/forms`、`/leads` | 表单定义和线索分离管理 |
| 页面统计 | `/landing-page/stats/:id` | `/admin/marketing/pages/:id/analytics` | 指标、趋势、维度、版本与质量状态 |
| 公开页面 | `/lp/:pageId/:shortCode` | `https://{host}/{path}` | 活动不可变版本 |
| 预览 | `/lp/preview/:previewId` | 独立预览域 + 短期 token | 禁用真实副作用 |

目标流程：

```mermaid
flowchart LR
  A[空白页或原创模板] --> B[创建草稿]
  B --> C[组件编排与实时预览]
  C --> D[Schema、链接、媒体、表单、无障碍与政策检查]
  D --> E{是否需要复核}
  E -- 否 --> F[编译不可变制品]
  E -- 是 --> G[独立复核]
  G --> F
  F --> H[激活版本并更新域名指针]
  H --> I[公开访问]
  I --> J[事件、表单和统一转化事实]
  J --> K[分析、Webhook 与广告平台适配器]
```

## 4. 页面生命周期与核心规则

### 4.1 页面状态

```text
draft -> review -> publishing -> published -> unpublished -> archived
  ^          |           |            |             |
  |----------|-----------|------------|-------------|
                 产生新草稿或回滚版本
```

规则：

- 编辑只修改草稿 revision，不原地覆盖线上版本；
- 发布冻结一个不可变页面版本；
- 发布失败继续服务旧活动版本；
- 回滚生成新的发布事件，不删除历史；
- 已发布页面只能下线或归档，不能直接硬删除；
- 复制页面生成新页面和新草稿，保留来源模板/页面版本引用；
- 模板后续更新不自动修改已经复制的页面。

### 4.2 从模板创建

1. 用户筛选并打开模板详情；
2. 查看预览、组件清单、语言、行业、授权和限制；
3. 选择“使用模板”；
4. 输入新页面名称、语言和负责人；
5. 服务端复制模板版本为页面草稿；
6. 新草稿记录 `sourceTemplateId` 和 `sourceTemplateVersionId`；
7. 用户替换素材和文案后运行检查；
8. 通过后发布。

### 4.3 预览规则

- 预览域与管理域不同源；
- 预览 token 短期有效并绑定用户、工作区和页面版本；
- 外链、自动跳转、下载、Pixel 和表单提交全部拦截为说明层；
- 预览不得读取管理 Cookie 或调用管理 API；
- iframe 不使用 `allow-same-origin` 与任意脚本的高风险组合；
- 预览必须显示当前草稿 revision 和编译错误状态。

### 4.4 源码优先的响应式规则

- 模板版本必须声明 `mobile_column` 或 `responsive_full`，不由缩略图宽度猜测。
- `mobile_column` 在桌面保留居中内容栏，默认最大 500px；移动端收缩到可用宽度。
- `responsive_full` 使用统一容器和网格 token，在 768px 附近完成主要重排。
- 列表缩略图、安全预览和发布页使用三个不同制品；不得沿用目标站通过 `templatePreview=1` 覆盖真实布局的方式。
- 发布前自动覆盖 360×740、390×844、768×1024、1024×768、1440×900，页面级禁止横向溢出。
- 所有可见交互目标至少 44×44px，fixed/sticky 组件适配移动安全区并避免遮挡。
- 所有模板默认支持减少动效和浏览器缩放，不复制公开预览的 `user-scalable=no`。

## 5. 编辑器复刻规范

### 5.1 桌面布局

| 区域 | 内容 | 必备操作 |
| --- | --- | --- |
| 顶部工作条 | 页面、保存、设备、预览、检查、发布 | 返回、撤销、重做、保存状态、发布 |
| 左栏组件库 | 搜索、分类、组件说明 | 添加组件 |
| 左栏页面结构 | 有序实例列表 | 选中、拖动、上下移、复制、隐藏、删除 |
| 中栏属性 | 当前实例和页面设置 | 内容、行动、样式、间距、无障碍、高级 |
| 右栏预览 | 手机/桌面安全预览 | 缩放、刷新、选中联动、错误状态 |

### 5.2 通用组件实例

```ts
type LandingComponentInstance<T extends LandingComponentType> = {
  id: string
  type: T
  schemaVersion: number
  props: LandingComponentPropsMap[T]
  style?: ComponentStyle
  visibility?: {
    enabled: boolean
    startAt?: string
    endAt?: string
  }
  analytics?: {
    componentKey: string
    defaultEvent?: string
  }
  accessibility?: {
    label?: string
    description?: string
  }
}
```

通用约束：

- `id` 在单个页面版本内唯一且发布后稳定；
- `type` 必须来自组件注册表；
- `props` 通过运行时 Schema 校验；
- URL 使用结构化 `LinkTarget`，不保存任意事件代码；
- 富文本保存白名单 AST，不保存可执行 HTML；
- 每个组件必须提供默认值、迁移函数、公共渲染器和校验器；
- 每个交互组件必须定义键盘、焦点、状态提示和减少动效行为。

### 5.3 目标站 55 个组件到我方注册表的完整映射

目标编号仅作为研究追踪，不作为我方公共 API。

| 我方组件类型 | 覆盖目标编号 | 核心能力 | 优先级 |
| --- | --- | --- | --- |
| `action.button` | 1、41、45 | 普通、文案和强调按钮 | P0 |
| `action.sticky` | 2 | 底部固定 CTA、安全区适配 | P0 |
| `action.copy` | 3 | 复制文本/代码并提示结果 | P1 |
| `action.group` | 4、5 | 双按钮和多按钮 | P0 |
| `media.image` | 6、9、10 | 普通、全屏和叠放图片 | P0 |
| `media.video` | 7 | Stream 视频、封面和字幕 | P1 |
| `media.carousel` | 8 | 图片/视频幻灯片 | P1 |
| `content.rich_text` | 11、40 | 标题、正文和受控富文本 | P0 |
| `content.ticker` | 12 | 滚动公告和减少动效降级 | P1 |
| `content.media_card` | 13 | 图文卡片 | P0 |
| `content.tags` | 14 | 标签列表 | P0 |
| `commerce.product` | 15、16 | 商品详情和商品卡片 | P1 |
| `commerce.offer` | 17 | SKU、数量、报价和行动 | P1 |
| `data.timer` | 18、43 | 计时和有来源的倒计时 | P1 |
| `social.post` | 19 | 文章/帖子卡片 | P1 |
| `social.profile` | 20、21、31、53 | 头像、人物、主页和人物列表 | P1 |
| `social.location` | 22 | 经授权的位置或区域说明 | P2 |
| `social.testimonials` | 23 | 有证据的评价和引用 | P1 |
| `content.faq` | 24 | 可展开问答 | P0 |
| `content.footer` | 25 | 版权、隐私、条款和披露 | P0 |
| `data.metrics` | 26 | 指标卡和来源说明 | P1 |
| `layout.section_style` | 27、28 | 背景、间距、主题和 section scope | P0 |
| `flow.quiz` | 29、38、55 | 答题、选项和结果分支 | P1 |
| `overlay.dialog` | 30 | 弹窗、确认和焦点管理 | P0 |
| `form.lead` | 32 | 动态表单、验证、同意和成功动作 | P0 |
| `gamification.scratch` | 33 | 刮卡及概率披露 | P2，默认关闭 |
| `flow.analysis` | 34 | 可解释的模拟分析流程 | P2 |
| `social.contact` | 35、44 | 社交名片和联系渠道 | P0 |
| `content.info_card` | 36、37、39、47 | 说明、介绍、合作和工作卡片 | P0 |
| `flow.redirect` | 42 | 延迟跳转和安全目标 | P1 |
| `access.gate` | 46 | 口令/声明交互门 | P1 |
| `gamification.wheel` | 48 | 转盘及概率披露 | P2，默认关闭 |
| `commerce.payment_methods` | 49 | 付款方式展示，不处理支付 | P2 |
| `layout.header` | 50 | 品牌、导航和区域信息 | P0 |
| `content.steps` | 51 | 步骤说明 | P0 |
| `content.release_info` | 52 | 版本、平台和兼容信息 | P1 |
| `commerce.budget` | 54 | 预算/估算输入与免责声明 | P2 |

覆盖要求：目标编号 `1..55` 必须且只能在上表至少出现一次；测试脚本需检查遗漏编号和重复语义冲突。

### 5.4 核心属性契约

#### 行动和链接

```ts
type LinkTarget =
  | { kind: 'external'; url: string; openInNewTab: boolean }
  | { kind: 'anchor'; componentId: string }
  | { kind: 'channel'; provider: 'whatsapp' | 'line' | 'telegram' | 'kakao'; targetId: string }
  | { kind: 'download'; assetId: string }
  | { kind: 'none' }
```

- 发布时校验协议、Host、跳转链、下载来源和渠道格式；
- `javascript:`、`data:`、混淆 URL 和未批准重定向域一律阻断；
- 外链、下载和联系渠道可绑定统一事件，不允许组件自行注入脚本。

#### 表单

表单字段至少支持：文本、姓名、电话、邮箱、数字、单选、多选、下拉、日期、同意复选框和隐藏归因字段。

每个字段包含：

```text
field_id、type、label、help_text、placeholder、required、validation、options、privacy_class
```

成功动作仅允许：显示确认信息、打开已批准感谢页或跳转已批准地址。服务端重新校验并先保存线索，再异步执行 Webhook。

#### 多步流程

- 每步拥有稳定 `stepId`、标题、说明、输入/选项和下一步规则；
- 条件表达式使用受限 DSL，不执行任意 JavaScript；
- 必须提供返回、重新开始、加载、错误和无匹配状态；
- 年龄门和口令门只是交互层，不能替代法定年龄核验或服务端权限。

## 6. 63 个模板的重建策略

### 6.1 核心结论

63 个模板可完整归并为 12 类页面蓝图。每个模板实例是：

```text
模板元数据 + 页面设置 + 标准组件配置 + 原创/授权资产 + 政策限制
```

不需要 63 套独立 Vue 页面、独立 Worker 或专属运行时。

### 6.2 全量覆盖映射

下表中的编号对应目标站模板编号；每个编号只分配一个主要蓝图，次要能力由组件组合补充。

| 蓝图 | 覆盖模板编号 | 原站主要形态 | 我方原创重建方向 | 优先级 |
| --- | --- | --- | --- | --- |
| BP-01 单媒体/渠道 CTA | 48、39、10、44、11、12 | 单图、头像、简介、渠道按钮 | 品牌活动、创作者名片、授权作品联系页 | P0 |
| BP-02 商品目录/咨询 | 57、56、33、31、70、60、62、36、34、13、43、61、27、91 | 商品、图集、SKU、FAQ、客服 | 授权商品、摄影服务套餐、艺术衍生品目录 | P0 |
| BP-03 招聘/任务说明 | 20、65、58、52、46、55、19、53、83、81、18、15、14、29 | 招聘、收益、步骤、FAQ、申请 | 合法职位信息、职责、资格、薪资披露和申请 | P1 |
| BP-04 人物/社区资料 | 87、24、17、66 | 人物卡、距离、社区和联系 | 模特/创作者目录、兴趣社区；不含成人暗示和虚假位置 | P1 |
| BP-05 问卷/计算器 | 90、25、51、38 | 多步问答、结果和联系 | 风格测试、活动匹配、预算估算、需求收集 | P0 |
| BP-06 申请/咨询表单 | 64、82、76 | 资格说明、动态字段、提交 | 服务申请、合作咨询、版权/投诉联系 | P0 |
| BP-07 访问声明门 | 85、88 | 验证码、年龄确认、跳转 | 邀请码、地区/内容声明；真实权限由服务端处理 | P1 |
| BP-08 App/下载介绍 | 86、71、73 | App 展示、年龄步骤、APK/商店下载 | 官方 App/资料包下载，默认只允许批准商店或授权文件 | P2 |
| BP-09 金融信息/分析流程 | 79、41、21、69、68、16 | 股票、指标、模拟分析、社区 | 仅限一般金融教育和明确模拟数据，默认不做荐股 | P2 |
| BP-10 福利/游戏化互动 | 89、78、67、54 | 奖励选择、刮卡、抽奖 | 合法促销、明确概率/条款、无虚假免费和稀缺声明 | P2 |
| BP-11 企业/专业目录 | 84、72 | 企业视频、能力、目录和询价 | 企业介绍、图库服务、授权作品/研究目录 | P0 |
| BP-12 文章/社会证明 | 42 | 长文、评论、CTA | 编辑内容、真实来源引用和审核后评价 | P1 |

覆盖统计：`6 + 14 + 14 + 4 + 4 + 3 + 2 + 3 + 6 + 4 + 2 + 1 = 63`。

### 6.3 每类蓝图的必要区块

| 蓝图 | 必要区块 | 可选区块 | 发布阻断项 |
| --- | --- | --- | --- |
| BP-01 | Hero、简介、CTA、页脚 | 图集、渠道列表 | 未授权人物/品牌、无效渠道 |
| BP-02 | Hero、商品列表、详情、FAQ、CTA、披露 | SKU、物流、评价 | 商标/素材无授权、价格或评价无依据 |
| BP-03 | 职位、职责、资格、地点、申请、雇主信息 | FAQ、流程、薪资范围 | 虚假职位、收益保证、缺失雇主信息 |
| BP-04 | 目录、资料卡、隐私说明 | 搜索、标签、联系 | 未同意肖像、虚假位置、成人内容 |
| BP-05 | 问题、进度、结果、依据说明 | 表单、CTA | 结果无依据、敏感数据无同意 |
| BP-06 | 说明、字段、同意、成功状态 | SKU、Webhook | 缺少隐私文案、敏感字段无必要性 |
| BP-07 | 声明、确认、拒绝状态 | 邀请码 | 把前端门当成真正权限或法定核验 |
| BP-08 | 产品信息、来源、兼容性、下载、条款 | 安装步骤 | 未授权/未签名文件、恶意或绕过商店 |
| BP-09 | 数据来源、方法、风险声明、结果 | 联系、订阅 | 收益保证、荐股、伪造 AI 准确率 |
| BP-10 | 活动规则、资格、概率、结果 | 分享、优惠 | 概率/成本不披露、虚假中奖 |
| BP-11 | 企业身份、能力、案例/目录、联系 | 视频、证书 | 资质或案例无法核实 |
| BP-12 | 作者、正文、来源、CTA | 评论、相关内容 | 伪造评论、侵权内容 |

### 6.4 模板资产生产规则

- 每个模板必须重新撰写文案并使用原创或已授权媒体；
- 不允许以目标站截图切图、页面录屏或下载资源作为模板资产；
- 不允许用相同品牌、人物、评价、收益数字或活动名替换少量文字后发布；
- 模板截图由我方预览制品自动生成；
- 模板默认数据必须明确标记为示例，不得表现为真实客户、真实评价或实时数据；
- 每个模板必须同时生成移动 390×844 和 Web 1440×900 截图；不支持桌面布局的模板也要生成“桌面背景 + 居中移动栏”真实截图；
- 高风险行业模板默认不预置，必须经过单独产品与合规决策。

## 7. 模板数据合同

### 7.1 模板清单

```ts
type LandingTemplateManifest = {
  schemaVersion: 1
  templateId: string
  slug: string
  name: string
  summary: string
  version: number
  locale: string
  industry: string
  categories: string[]
  layoutProfile: 'mobile_column' | 'responsive_full'
  mobileContentWidth?: number
  desktopContentWidth?: number
  supportedDevices: Array<'mobile' | 'desktop'>
  componentSchemaVersion: number
  previewScreenshotKeys: {
    mobile: string
    desktop: string
  }
  previewArtifactKey: string
  source: {
    type: 'original' | 'licensed'
    reference?: string
  }
  license: {
    type: string
    evidenceKey: string
  }
  policy: {
    riskLevel: 'low' | 'medium' | 'high'
    allowedRegions: string[]
    requiredDisclosures: string[]
    blockedClaims: string[]
  }
  review: {
    status: 'draft' | 'review' | 'approved' | 'rejected' | 'deprecated'
    reviewedBy?: string
    reviewedAt?: string
  }
  pageDocument: MarketingPageDocument
}
```

### 7.2 模板版本规则

- 模板发布后版本不可变；
- 修改组件、默认文案、资产、授权或政策字段都产生新版本；
- 旧版本可下架，但已经复制的页面保留来源追踪；
- Schema 升级通过迁移函数生成新版本，不原地重写历史；
- 模板发布必须同时完成截图、预览制品、授权证据和政策检查；
- 模板列表只展示已批准的当前版本。

## 8. Cloudflare 实现映射

| 层 | 技术 | 职责 |
| --- | --- | --- |
| 管理端 | Nuxt 4 Worker + Workers Assets | 页面、模板、编辑器、表单和分析后台 |
| API | Hono Worker | 权限、草稿、版本、模板、表单、发布和审计 API |
| 数据库 | D1 | 页面元数据、版本、模板、表单、线索摘要和发布任务 |
| 媒体/制品 | R2 | 图片、导入包、模板截图、预览和不可变页面制品 |
| 视频 | Cloudflare Stream | 上传、编码、授权播放和字幕 |
| 活动指针 | KV | Host/path/shortCode 到活动版本制品的边缘指针 |
| 异步任务 | Cloudflare Queues | 编译、截图、Webhook、导出和平台回传 |
| 防滥用 | Turnstile + WAF + Rate Limiting | 表单、预览 token、公开接口和高风险请求保护 |
| 分析 | Analytics Engine + D1 汇总 | PV、UV、事件和聚合查询 |

### 8.1 禁止的架构分叉

- 不使用 Cloudflare Pages；
- 不为每个模板创建独立 Worker；
- 不让模板代码直接访问管理 API；
- 不为落地页新建第二套归因事实或业务双写；
- 不新增广告平台专属事实表，平台差异只存在于 registry 和 adapter；
- 不把浏览器 Pixel 当作唯一或权威转化记录。

## 9. API 与数据最小闭环

### 9.1 页面与模板

```text
GET    /pages
POST   /pages
GET    /pages/:id
PATCH  /pages/:id
PUT    /pages/:id/draft
POST   /pages/:id/validate
POST   /pages/:id/preview-token
POST   /pages/:id/publish
POST   /pages/:id/unpublish
POST   /pages/:id/rollback
POST   /pages/:id/duplicate

GET    /templates
GET    /templates/:id
POST   /templates/:id/copy
POST   /templates
PUT    /templates/:id/draft
POST   /templates/:id/review
POST   /templates/:id/publish
POST   /templates/:id/deprecate
```

### 9.2 组件编辑

- `PUT /pages/:id/draft` 必须携带 `baseRevision`；
- revision 冲突返回 `409 REVISION_CONFLICT`，不能覆盖别人修改；
- 服务端返回最新 revision、冲突摘要和可恢复动作；
- 自动保存只保存草稿，不隐式发布；
- 每次发布冻结当前 revision 并产生独立版本。

### 9.3 表单和公开事件

```text
POST /public/forms/:publicId/submissions
POST /public/events
GET  /forms/:id/submissions
POST /submissions/export
POST /webhooks/:id/test
GET  /pages/:id/analytics
```

公开接口要求：

- 幂等键、速率限制和 Turnstile 策略；
- 服务端 Schema 校验和字段大小限制；
- 来源、同意版本、页面版本和 request ID 一并保存；
- 敏感字段加密，列表默认脱敏；
- Webhook 和平台回传异步执行，不阻塞访客成功状态。

## 10. Pixel、事件和归因复刻

### 10.1 组件事件模型

```ts
type LandingEvent = {
  eventId: string
  occurredAt: string
  pagePublicId: string
  pageVersionId: string
  componentKey?: string
  eventName: 'page_view' | 'cta_click' | 'form_start' | 'form_submit' | 'download_click' | 'conversion'
  source: Record<string, string>
  consent: { analytics: boolean; marketing: boolean; version: string }
}
```

组件只产生我方规范化事件。Facebook、TikTok 等名称通过平台适配器映射，例如：

| 我方事件 | Facebook 示例 | TikTok 示例 |
| --- | --- | --- |
| `cta_click` | `Contact` 或 `ViewContent` | `Contact` 或 `ClickButton` |
| `form_submit` | `Lead` 或 `CompleteRegistration` | `SubmitForm` |
| `checkout_start` | `InitiateCheckout` | `InitiateCheckout` |
| `purchase` | `Purchase` | `Purchase` |

规则：

- 绑定事件必须与真实用户动作一致；
- 不为获得广告优化效果虚报 Purchase、Lead 或注册；
- 去重键必须跨浏览器 Pixel 与服务端回传一致；
- 同意状态不足时不加载营销 Pixel；
- 回传失败进入既有 Outbox 重试和诊断，不修改事实记录。

## 11. 模板制作流程

### 11.1 单个模板生产

1. 选择蓝图和目标用户任务；
2. 创建模板元数据和政策范围；
3. 撰写原创文案；
4. 准备授权媒体和授权证据；
5. 使用标准组件配置页面；
6. 在手机和桌面预览；
7. 运行 Schema、链接、媒体、表单、无障碍和政策检查；
8. 由非作者复核授权与高风险声明；
9. 编译预览制品并生成截图；
10. 发布模板版本。

### 11.2 模板验收包

```text
template-manifest.json
page-document.json
thumbnail-mobile.webp
thumbnail-desktop.webp
license-evidence/
  assets.csv
  documents/
policy-review.json
qa-report.json
```

模板不以 zip 直接执行。导入时先解包到隔离区，校验清单、媒体、哈希和 Schema 后再写入正式 R2 key。

## 12. 开发阶段与交付顺序

### 阶段 A：页面运行时与合同

- 页面文档、组件实例、注册表和迁移接口；
- P0 组件；
- 安全公共渲染器；
- 页面草稿和 revision。

完成标准：能以 JSON 组合出 BP-01、BP-05 和 BP-11，并在独立预览域正确渲染。

### 阶段 B：编辑器与版本发布

- 三栏编辑器、组件搜索、结构树和属性面板；
- 自动保存、冲突、撤销/重做和设备预览；
- 校验、编译、发布、下线和回滚；
- 域名 registry、短码和二维码。

完成标准：空白页和模板页均能完成“草稿→检查→发布→回滚”。

### 阶段 C：模板库与首批原创模板

- 模板元数据、授权、审核和版本；
- 静态截图、隔离预览、筛选和复制；
- 首批 P0 蓝图：BP-01、BP-02、BP-05、BP-06、BP-11；
- 每个蓝图至少一个原创模板。

完成标准：模板筛选同步 URL，复制后保留来源版本，模板列表不执行实时 iframe。

### 阶段 D：表单、事件与分析

- 动态表单、Turnstile、同意和成功动作；
- 线索、脱敏、导出和 Webhook；
- 规范化事件、统一转化事实和平台适配器；
- 页面/版本/组件分析。

完成标准：一次表单提交只产生一个事实，Webhook 和平台回传可独立重试。

### 阶段 E：增强蓝图

- P1 社交、招聘、问卷、文章和门禁；
- P2 下载、金融信息和游戏化能力必须独立审批后再排期；
- 补齐所有 12 类蓝图的安全原创版本。

## 13. 功能验收矩阵

| 验收域 | 必须通过 |
| --- | --- |
| 页面列表 | 搜索、筛选、分页、负责人、状态和行操作有权限控制 |
| 编辑器 | 添加、排序、复制、隐藏、删除、自动保存、冲突和撤销/重做 |
| 组件 | 目标 1..55 能力映射完整；Schema、默认值、迁移、渲染和校验齐全 |
| 模板 | 12 类蓝图覆盖 63 个研究模板形态；资产全部原创/授权 |
| 预览 | 独立 origin；真实外跳、表单、下载和 Pixel 被拦截 |
| 发布 | 不可变版本、检查、条件审批、原子激活、smoke 和回滚 |
| 域名 | 链接、预览和二维码统一读取同一 registry |
| 表单 | 双端校验、同意、Turnstile、幂等、脱敏、导出和删除策略 |
| 事件 | 组件键稳定、同意控制、去重和平台映射正确 |
| 分析 | 指标口径、时区、新鲜度、版本和数据质量状态可见 |
| 安全 | URL、CSP、媒体、脚本、权限、审计和敏感数据检查通过 |
| 无障碍 | 键盘、焦点、标签、错误、对比度、减少动效和响应式验证通过 |

## 14. 对目标站缺陷的修正清单

复刻时必须主动修正，而不是照搬：

1. 模板分类按钮不生效；
2. 模板没有正式名称和治理元数据；
3. 63 个预览页标题均为 `NEW`；
4. 模板列表批量执行 iframe；
5. 公共链接与二维码域名来源不一致；
6. 编辑器组件平铺且无搜索分类；
7. 保存与发布缺少版本历史、审批和回滚界面；
8. 原始 IP 在普通统计表直接展示；
9. 空状态缺少下一步指导；
10. 长属性页与固定头部可能出现遮挡和定位困难；
11. 高风险模板缺少明确限制和授权信息；
12. 自定义代码能力过于宽泛。

## 15. 当前决策与待确认事项

### 已确定

- 功能独立重建，不复制目标站源代码和模板资产；
- 55 个组件能力重建为注册表，不沿用目标编号作为 API；
- 17 个成品组件重建为普通组件组合预设；
- 63 个模板归并为 12 类蓝图；
- 模板列表使用静态截图，预览使用独立 origin；
- 发布采用不可变版本、条件审批和回滚；
- 广告归因只使用项目既有唯一事实与 Planner/Outbox/delivery 状态机；
- Cloak/广告审核规避不是建设能力。

### 仍需产品确认

1. 首期是否只制作 5 个 P0 原创模板，还是每个 P0 蓝图制作多语言版本；
2. 首期公开页面需要支持的语言顺序；
3. 是否允许合法招聘、金融教育和 App 下载蓝图进入产品；
4. 自定义代码是否长期保持关闭；
5. 模板资产授权证据由谁录入和复核；
6. 首期是否开放浏览器 Pixel，还是仅使用服务端回传；
7. 模板能力是否作为 MeiGallery 主产品模块，还是独立后台功能区。

## 16. 最终结论

- 可以独立实现与目标站落地页模块等价、并在版本、安全、性能和治理上更完整的产品；
- 实现全部模板能力不等于复制 63 份页面源码，而是实现 12 类蓝图和统一组件运行时；
- 目标站 63 个模板的结构覆盖已经完整映射，没有未归类模板；
- 目标站 55 个普通组件的能力已经完整映射到我方注册表；
- 17 个成品组件应作为可版本化预设，不应形成特殊运行时；
- 原站素材、品牌、文案、客户数据和高风险业务主张不能直接复制；
- 下一实施入口是阶段 A：页面文档、组件注册表、P0 渲染器和独立预览域。
