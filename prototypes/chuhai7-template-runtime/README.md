# LumenPage 落地页模板运行时源码原型

这是依据 `docs/chuhai7/` 研究与设计文档制作的独立前端参考实现，用于验证：

- 63 个研究模板是否都能映射为可运行配置；
- 12 类页面蓝图是否能共用一个组件运行时；
- `mobile_column` 与 `responsive_full` 是否同时支持 Web 和移动预览；
- 页面文档、组件注册表、交互状态与预览安全层是否能形成完整源码起点。

本目录没有复制目标站品牌、文案、媒体、HTML、CSS、JavaScript、私有后端、客户数据或审核规则。四张主视觉为本项目生成的原创示例资产。

## 已实现能力

- 63/63 模板编号、预览编号、公开结构信号与源码哈希前缀追踪；
- 12/12 蓝图完整覆盖；
- 37 个 canonical component 注册项；
- 模板搜索、蓝图筛选、布局筛选和模板切换；
- 桌面 1440×900 与移动 390×844 预览；
- 页面 JSON 文档查看与复制；
- FAQ、问卷、表单、本地成功态、访问声明、透明概率活动等交互；
- 外跳、下载、渠道联系和无目标动作的预览拦截；
- 结构化链接校验、组件属性校验和发布阻断提示；
- `prefers-reduced-motion`、焦点样式、语义化控件和移动端无横向溢出。

## 源码结构

```text
src/
  App.jsx                         模板工作台、筛选、设备切换、JSON/注册表视图
  data/templateCatalog.js        63 项证据元数据、12 蓝图与页面文档生成器
  runtime/contracts.js           LandingPageDocument、LinkTarget 与校验逻辑
  runtime/componentRegistry.jsx  37 个组件定义、渲染器和交互状态
  runtime/LandingPageRenderer.jsx 页面编译与运行时入口
  styles.css                      工作台、落地页和响应式样式
public/assets/                    原创示例媒体
tests/runtime.test.mjs            63/12 覆盖、唯一性、风险和链接安全测试
design-qa.md                      浏览器视觉与交互 QA 记录
```

## 本地运行

```bash
npm install
npm run dev -- --host 127.0.0.1 --port 4173
```

构建与测试：

```bash
npm test
npm run build
```

## 与正式产品的关系

该原型放在 `prototypes/`，不会进入当前 Nuxt/Hono 生产包。正式接入时应：

1. 将文档合同迁移到 `packages/shared`；
2. 将组件渲染器迁移为 Nuxt 组件；
3. 由 Hono API、D1、R2、Cloudflare Stream 和审计日志承接持久化与受保护操作；
4. 增加模板版本、审批、发布、回滚、截图产物和边缘快照；
5. 复用仓库唯一归因事实入口，不建立第二套 Pixel/转化链路。

完整实施说明见 `docs/chuhai7/LANDING_PAGE_SOURCE_IMPLEMENTATION.md`。
