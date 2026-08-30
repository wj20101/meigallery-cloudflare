import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Blocks,
  Braces,
  Check,
  ChevronRight,
  Copy,
  Database,
  Filter,
  Layers3,
  LayoutTemplate,
  Monitor,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { BLUEPRINTS, CATALOG_STATS, TEMPLATE_CATALOG, getBlueprint } from "./data/templateCatalog.js";
import { COMPONENT_REGISTRY, REGISTRY_STATS } from "./runtime/componentRegistry.jsx";
import { LandingPageRenderer } from "./runtime/LandingPageRenderer.jsx";

const TABS = [
  { id: "preview", label: "页面预览", icon: LayoutTemplate },
  { id: "document", label: "文档 JSON", icon: Braces },
  { id: "registry", label: "组件注册表", icon: Blocks },
];

function Stat({ value, label }) {
  return (
    <div className="studio-stat">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function CatalogCard({ template, selected, onSelect }) {
  const blueprint = getBlueprint(template.blueprintId);
  return (
    <button
      type="button"
      className={`catalog-card ${selected ? "is-selected" : ""}`}
      onClick={onSelect}
    >
      <span className="catalog-card__number">{String(template.sequence).padStart(2, "0")}</span>
      <span className="catalog-card__body">
        <strong>{template.title}</strong>
        <small>{blueprint.id} · 模板 {template.templateId}</small>
        <span className="catalog-card__meta">
          <i>{template.layoutProfile === "responsive_full" ? "全宽响应式" : "居中移动栏"}</i>
          <i className={`risk risk--${template.policy.riskLevel}`}>{template.policy.riskLevel === "low" ? "低风险" : template.policy.riskLevel === "medium" ? "中风险" : "高风险"}</i>
        </span>
      </span>
      <ChevronRight size={16} className="catalog-card__arrow" />
    </button>
  );
}

function Inspector({ template }) {
  const blueprint = getBlueprint(template.blueprintId);
  return (
    <aside className="inspector">
      <div className="inspector__heading">
        <span className="studio-kicker"><Database size={14} />运行时元数据</span>
        <h2>{template.title}</h2>
        <p>{template.description}</p>
      </div>
      <dl className="inspector__facts">
        <div><dt>研究模板</dt><dd>#{template.templateId}</dd></div>
        <div><dt>预览编号</dt><dd>{template.previewId}</dd></div>
        <div><dt>蓝图</dt><dd>{blueprint.id}</dd></div>
        <div><dt>优先级</dt><dd>{blueprint.priority}</dd></div>
        <div><dt>布局</dt><dd>{template.layoutProfile}</dd></div>
        <div><dt>Schema</dt><dd>v{template.schemaVersion}</dd></div>
      </dl>
      <section className="inspector__section">
        <h3>公开源码证据</h3>
        <p>{template.research.sourceSignals}</p>
        <code>sha256:{template.research.sourceHtmlSha256Prefix}</code>
        <small>只用于研究追踪；源码原文和目标站媒体未进入本项目。</small>
      </section>
      <section className="inspector__section">
        <h3>组件树 · {template.components.length}</h3>
        <ol className="component-tree">
          {template.components.map((component) => {
            const definition = COMPONENT_REGISTRY[component.type];
            const Icon = definition?.icon || Blocks;
            return (
              <li key={component.id}>
                <Icon size={15} />
                <span><strong>{component.id}</strong><small>{component.type}</small></span>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="inspector__section inspector__section--policy">
        <h3><ShieldCheck size={16} />发布阻断检查</h3>
        <ul>{template.policy.publishChecks.map((item) => <li key={item}><Check size={14} />{item}</li>)}</ul>
      </section>
    </aside>
  );
}

function RegistryView() {
  return (
    <div className="code-view registry-view">
      <header>
        <span className="studio-kicker"><Blocks size={14} />Canonical registry</span>
        <h2>{REGISTRY_STATS.total} 个标准组件类型</h2>
        <p>目标站公开页面观察到的 1–55 号能力已归并到单一注册表；每个组件拥有渲染器、优先级和属性校验入口。</p>
      </header>
      <div className="registry-summary">
        <Stat value={REGISTRY_STATS.p0} label="P0" />
        <Stat value={REGISTRY_STATS.p1} label="P1" />
        <Stat value={REGISTRY_STATS.p2} label="P2" />
      </div>
      <div className="registry-grid">
        {Object.entries(COMPONENT_REGISTRY).map(([type, definition]) => {
          const Icon = definition.icon || Blocks;
          return (
            <article key={type}>
              <span className="registry-grid__icon"><Icon size={18} /></span>
              <div>
                <code>{type}</code>
                <h3>{definition.label}</h3>
                <p>{definition.group} · {definition.priority}</p>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function DocumentView({ template }) {
  const [copied, setCopied] = useState(false);
  const json = JSON.stringify(template, null, 2);

  async function copyDocument() {
    await navigator.clipboard?.writeText(json);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="code-view document-view">
      <header>
        <div>
          <span className="studio-kicker"><Braces size={14} />LandingPageDocument</span>
          <h2>模板 {template.templateId} 的完整配置</h2>
          <p>页面由 JSON 文档驱动，不保存任意 HTML、脚本或内联事件代码。</p>
        </div>
        <button type="button" onClick={copyDocument}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "已复制" : "复制 JSON"}</button>
      </header>
      <pre><code>{json}</code></pre>
    </div>
  );
}

function ActionDialog({ action, onClose }) {
  if (!action) return null;
  return (
    <div className="action-dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="action-dialog" role="dialog" aria-modal="true" aria-labelledby="action-dialog-title" onMouseDown={(event) => event.stopPropagation()}>
        <button className="action-dialog__close" type="button" onClick={onClose} aria-label="关闭"><X size={18} /></button>
        <span className="action-dialog__icon"><ShieldCheck size={24} /></span>
        <span className="studio-kicker">预览安全层</span>
        <h2 id="action-dialog-title">已拦截“{action.label}”</h2>
        <p>为了避免预览页面产生真实外跳、下载、提交或渠道联系，此操作只显示结构化目标，不会执行。</p>
        <dl>
          <div><dt>目标类型</dt><dd>{action.target?.kind || "none"}</dd></div>
          <div><dt>目标数据</dt><dd><code>{JSON.stringify(action.target)}</code></dd></div>
        </dl>
        <button className="action-dialog__confirm" type="button" onClick={onClose}>返回预览</button>
      </section>
    </div>
  );
}

export function App() {
  const [query, setQuery] = useState("");
  const [blueprintFilter, setBlueprintFilter] = useState("all");
  const [layoutFilter, setLayoutFilter] = useState("all");
  const [selectedTemplateId, setSelectedTemplateId] = useState(57);
  const [device, setDevice] = useState("desktop");
  const [activeTab, setActiveTab] = useState("preview");
  const [action, setAction] = useState(null);
  const [catalogOpen, setCatalogOpen] = useState(false);

  const filteredTemplates = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return TEMPLATE_CATALOG.filter((template) => {
      const blueprint = getBlueprint(template.blueprintId);
      const matchesQuery = !normalizedQuery
        || template.title.toLowerCase().includes(normalizedQuery)
        || String(template.templateId).includes(normalizedQuery)
        || String(template.previewId).includes(normalizedQuery)
        || blueprint.name.toLowerCase().includes(normalizedQuery);
      const matchesBlueprint = blueprintFilter === "all" || template.blueprintId === blueprintFilter;
      const matchesLayout = layoutFilter === "all" || template.layoutProfile === layoutFilter;
      return matchesQuery && matchesBlueprint && matchesLayout;
    });
  }, [blueprintFilter, layoutFilter, query]);

  const selectedTemplate = TEMPLATE_CATALOG.find((item) => item.templateId === selectedTemplateId) || TEMPLATE_CATALOG[0];

  function selectTemplate(templateId) {
    setSelectedTemplateId(templateId);
    setActiveTab("preview");
    setCatalogOpen(false);
  }

  function handleAction(target, label) {
    if (target?.kind === "anchor") {
      document.getElementById(target.componentId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setAction({ target, label });
  }

  return (
    <div className="studio-shell">
      <aside className={`catalog-panel ${catalogOpen ? "is-open" : ""}`}>
        <div className="catalog-panel__brand">
          <span><Sparkles size={18} /></span>
          <div><strong>LumenPage</strong><small>clean-room runtime</small></div>
          <button type="button" onClick={() => setCatalogOpen(false)} aria-label="关闭模板库"><ArrowLeft size={18} /></button>
        </div>
        <div className="catalog-panel__stats">
          <Stat value={CATALOG_STATS.templates} label="模板" />
          <Stat value={CATALOG_STATS.blueprints} label="蓝图" />
          <Stat value={REGISTRY_STATS.total} label="组件" />
        </div>
        <div className="catalog-panel__filters">
          <label className="search-field">
            <Search size={16} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索编号、蓝图或标题" />
          </label>
          <div className="filter-row">
            <label><Filter size={14} /><select value={blueprintFilter} onChange={(event) => setBlueprintFilter(event.target.value)}><option value="all">全部蓝图</option>{BLUEPRINTS.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.shortName}</option>)}</select></label>
            <label><Layers3 size={14} /><select value={layoutFilter} onChange={(event) => setLayoutFilter(event.target.value)}><option value="all">全部布局</option><option value="mobile_column">居中移动栏</option><option value="responsive_full">全宽响应式</option></select></label>
          </div>
        </div>
        <div className="catalog-panel__count"><span>{filteredTemplates.length} / 63</span><small>全部模板配置</small></div>
        <div className="catalog-list">
          {filteredTemplates.map((template) => (
            <CatalogCard key={template.templateId} template={template} selected={template.templateId === selectedTemplate.templateId} onSelect={() => selectTemplate(template.templateId)} />
          ))}
          {filteredTemplates.length === 0 && <div className="catalog-empty"><Search size={24} /><strong>没有匹配模板</strong><span>尝试清空关键词或切换筛选条件。</span></div>}
        </div>
      </aside>

      <main className="studio-main">
        <header className="studio-toolbar">
          <div className="studio-toolbar__identity">
            <button type="button" className="catalog-toggle" aria-label="打开模板库" onClick={() => setCatalogOpen(true)}><LayoutTemplate size={18} /><span>模板库</span></button>
            <div>
              <span>模板 #{selectedTemplate.templateId}</span>
              <strong>{selectedTemplate.title}</strong>
            </div>
          </div>
          <div className="studio-tabs" role="tablist" aria-label="工作区视图">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return <button key={tab.id} type="button" className={activeTab === tab.id ? "is-active" : ""} onClick={() => setActiveTab(tab.id)}><Icon size={15} />{tab.label}</button>;
            })}
          </div>
          <div className="studio-toolbar__right">
            <span className="safe-mode"><ShieldCheck size={15} />安全预览</span>
            <div className="device-switch" aria-label="预览设备">
              <button type="button" className={device === "desktop" ? "is-active" : ""} onClick={() => setDevice("desktop")} aria-label="桌面预览"><Monitor size={16} /></button>
              <button type="button" className={device === "mobile" ? "is-active" : ""} onClick={() => setDevice("mobile")} aria-label="移动预览"><Smartphone size={16} /></button>
            </div>
          </div>
        </header>

        <div className="studio-workspace">
          <section className="workspace-canvas">
            {activeTab === "preview" && (
              <div className={`preview-stage preview-stage--${device}`}>
                <div className="preview-measure"><span>{device === "desktop" ? "1440 × 900 结构比例" : "390 × 844"}</span><i>{selectedTemplate.layoutProfile === "responsive_full" ? "全宽响应式" : "桌面背景 + 居中移动栏"}</i></div>
                <div className={`preview-frame preview-frame--${device}`}>
                  <LandingPageRenderer key={`${selectedTemplate.templateId}-${device}`} document={selectedTemplate} onAction={handleAction} />
                </div>
              </div>
            )}
            {activeTab === "document" && <DocumentView template={selectedTemplate} />}
            {activeTab === "registry" && <RegistryView />}
          </section>
          <Inspector template={selectedTemplate} />
        </div>
      </main>
      {catalogOpen && <button type="button" className="catalog-backdrop" aria-label="关闭模板库" onClick={() => setCatalogOpen(false)} />}
      <ActionDialog action={action} onClose={() => setAction(null)} />
    </div>
  );
}
