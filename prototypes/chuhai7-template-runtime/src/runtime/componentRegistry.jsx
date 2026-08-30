import { useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Clipboard,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Gift,
  Image as ImageIcon,
  Info,
  Link2,
  LockKeyhole,
  Mail,
  MapPin,
  MessageCircle,
  MousePointerClick,
  PackageCheck,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Tags,
  Timer,
  Trophy,
  UserRound,
  UsersRound,
  Video,
} from "lucide-react";

function required(keys) {
  return (props) => keys
    .filter((key) => props?.[key] === undefined || props?.[key] === "")
    .map((key) => `缺少必填属性 ${key}`);
}

function Section({ component, className = "", children }) {
  return (
    <section id={component.id} className={`lp-section ${className}`.trim()}>
      {children}
    </section>
  );
}

function SafeButton({ action, onAction, className = "" }) {
  const Icon = action.tone === "secondary" ? ExternalLink : ArrowRight;
  return (
    <button
      type="button"
      className={`lp-button lp-button--${action.tone || "primary"} ${className}`.trim()}
      onClick={() => onAction(action.target, action.label)}
    >
      <span>{action.label}</span>
      <Icon size={16} aria-hidden="true" />
    </button>
  );
}

function HeaderRenderer({ component, onAction }) {
  const { brand, badge, nav = [] } = component.props;
  return (
    <header id={component.id} className="lp-header">
      <a className="lp-brand" href="#hero-copy" onClick={(event) => event.preventDefault()}>
        <span className="lp-brand__mark"><Sparkles size={15} /></span>
        <span>{brand}</span>
      </a>
      <nav className="lp-nav" aria-label="页面导航">
        {nav.map((item) => (
          <button key={item.label} type="button" onClick={() => onAction(item.target, item.label)}>
            {item.label}
          </button>
        ))}
      </nav>
      <span className="lp-badge"><BadgeCheck size={14} />{badge}</span>
    </header>
  );
}

function RichTextRenderer({ component }) {
  const { eyebrow, title, body, align = "left", size = "section" } = component.props;
  return (
    <Section component={component} className={`lp-copy lp-copy--${size} lp-copy--${align}`}>
      {eyebrow && <p className="lp-eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      <p className="lp-lead">{body}</p>
    </Section>
  );
}

function ActionGroupRenderer({ component, onAction }) {
  return (
    <Section component={component} className="lp-actions">
      {component.props.actions?.map((action) => (
        <SafeButton key={action.label} action={action} onAction={onAction} />
      ))}
    </Section>
  );
}

function ActionButtonRenderer({ component, onAction }) {
  return (
    <Section component={component} className="lp-actions lp-actions--center">
      <SafeButton
        action={{ label: component.props.label, tone: "primary", target: component.props.target }}
        onAction={onAction}
      />
    </Section>
  );
}

function ImageRenderer({ component }) {
  return (
    <Section component={component} className="lp-media">
      <img
        src={component.props.src}
        alt={component.props.alt}
        style={{ aspectRatio: component.props.aspectRatio, objectPosition: component.props.objectPosition }}
      />
      <span className="lp-media__label"><ImageIcon size={14} />原创示例媒体</span>
    </Section>
  );
}

function VideoRenderer({ component, onAction }) {
  return (
    <Section component={component} className="lp-video">
      <div className="lp-video__poster">
        <img src={component.props.poster} alt="能力视频原创示例封面" />
        <button
          type="button"
          aria-label="播放演示视频"
          onClick={() => onAction({ kind: "none" }, "播放视频")}
        >
          <Play size={24} fill="currentColor" />
        </button>
      </div>
      <div>
        <span className="lp-kicker"><Video size={15} />Cloudflare Stream 适配点</span>
        <h2>{component.props.title}</h2>
        <p>{component.props.caption}</p>
      </div>
    </Section>
  );
}

function ProductRenderer({ component, onAction }) {
  return (
    <Section component={component} className="lp-block">
      <div className="lp-section-heading">
        <span className="lp-kicker"><ShoppingBag size={15} />目录</span>
        <h2>{component.props.title}</h2>
      </div>
      <div className="lp-grid lp-grid--three">
        {component.props.products?.map((product, index) => (
          <article className="lp-product" key={product.name}>
            <span className="lp-product__index">0{index + 1}</span>
            <h3>{product.name}</h3>
            <strong>{product.price}</strong>
            <p>{product.note}</p>
            <button type="button" onClick={() => onAction({ kind: "none" }, `咨询 ${product.name}`)}>
              了解范围 <ArrowRight size={15} />
            </button>
          </article>
        ))}
      </div>
    </Section>
  );
}

function StepsRenderer({ component }) {
  return (
    <Section component={component} className="lp-block lp-block--tint">
      <div className="lp-section-heading">
        <span className="lp-kicker"><MousePointerClick size={15} />流程</span>
        <h2>{component.props.title}</h2>
      </div>
      <ol className="lp-steps">
        {component.props.steps?.map((step, index) => (
          <li key={step}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <p>{step}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function FaqRenderer({ component }) {
  const [openIndex, setOpenIndex] = useState(null);
  return (
    <Section component={component} className="lp-block">
      <div className="lp-section-heading">
        <span className="lp-kicker"><MessageCircle size={15} />FAQ</span>
        <h2>{component.props.title}</h2>
      </div>
      <div className="lp-faq">
        {component.props.items?.map((item, index) => {
          const isOpen = openIndex === index;
          return (
            <article key={item.question} className={isOpen ? "is-open" : ""}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? null : index)}
              >
                <span>{item.question}</span>
                <ChevronDown size={18} />
              </button>
              <div className="lp-faq__answer" aria-hidden={!isOpen}>
                <p>{item.answer}</p>
              </div>
            </article>
          );
        })}
      </div>
    </Section>
  );
}

function InfoCardRenderer({ component }) {
  const notice = component.props.tone === "notice";
  return (
    <Section component={component} className={`lp-info ${notice ? "lp-info--notice" : ""}`}>
      <div className="lp-info__icon">{notice ? <ShieldCheck size={22} /> : <BriefcaseBusiness size={22} />}</div>
      <div>
        <h2>{component.props.title}</h2>
        <ul>
          {component.props.items?.map((item) => (
            <li key={item}><CheckCircle2 size={16} />{item}</li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

function ProfileRenderer({ component }) {
  return (
    <Section component={component} className="lp-profile-grid">
      {component.props.profiles?.map((profile) => (
        <article key={`${profile.name}-${profile.role}`} className="lp-profile-card">
          <img src={profile.image} alt={`${profile.name}原创示例肖像`} />
          <div>
            <span className="lp-kicker"><UserRound size={14} />已同意公开的资料</span>
            <h2>{profile.name}</h2>
            <strong>{profile.role}</strong>
            <p>{profile.summary}</p>
          </div>
        </article>
      ))}
    </Section>
  );
}

function ContactRenderer({ component, onAction }) {
  return (
    <Section component={component} className="lp-block lp-contact">
      <div>
        <span className="lp-kicker"><Mail size={15} />联系</span>
        <h2>{component.props.title}</h2>
        <p>预览模式只记录本地交互，不会真实打开渠道或发送消息。</p>
      </div>
      <div className="lp-contact__channels">
        {component.props.channels?.map((channel) => (
          <button key={channel} type="button" onClick={() => onAction({ kind: "channel", provider: "email", targetId: "hello@example.invalid" }, channel)}>
            {channel}<ArrowRight size={15} />
          </button>
        ))}
      </div>
    </Section>
  );
}

function TagsRenderer({ component }) {
  return (
    <Section component={component} className="lp-block">
      <div className="lp-section-heading">
        <span className="lp-kicker"><Tags size={15} />公开标签</span>
        <h2>{component.props.title}</h2>
      </div>
      <div className="lp-tag-list">
        {component.props.tags?.map((tag) => <span key={tag}>{tag}</span>)}
      </div>
    </Section>
  );
}

function LeadFormRenderer({ component }) {
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      setMessage("请先完成必填字段。");
      form.reportValidity();
      return;
    }
    setSubmitted(true);
    setMessage("");
  }

  if (submitted) {
    return (
      <Section component={component} className="lp-form lp-form--success">
        <CheckCircle2 size={32} />
        <h2>演示提交已完成</h2>
        <p>没有数据被发送或保存。正式实现会由 Hono API 再次校验，并写入审计与线索队列。</p>
        <button type="button" onClick={() => setSubmitted(false)}><RotateCcw size={16} />重新填写</button>
      </Section>
    );
  }

  return (
    <Section component={component} className="lp-form">
      <div className="lp-section-heading">
        <span className="lp-kicker"><Clipboard size={15} />安全表单</span>
        <h2>{component.props.title}</h2>
        <p>{component.props.description}</p>
      </div>
      <form onSubmit={handleSubmit} noValidate>
        {component.props.fields?.map((field) => (
          <label key={field.id} className={field.type === "checkbox" ? "lp-checkbox" : ""}>
            {field.type === "checkbox" ? (
              <>
                <input name={field.id} type="checkbox" required={field.required} />
                <span>{field.label}{field.required && " *"}</span>
              </>
            ) : (
              <>
                <span>{field.label}{field.required && " *"}</span>
                {field.type === "textarea" ? (
                  <textarea name={field.id} rows={4} required={field.required} />
                ) : field.type === "select" ? (
                  <select name={field.id} required={field.required} defaultValue="">
                    <option value="" disabled>请选择</option>
                    {field.options?.map((option) => <option key={option}>{option}</option>)}
                  </select>
                ) : (
                  <input name={field.id} type={field.type} required={field.required} />
                )}
              </>
            )}
          </label>
        ))}
        {message && <p className="lp-form__error" role="alert">{message}</p>}
        <button className="lp-button lp-button--primary" type="submit">
          {component.props.submitLabel}<Send size={16} />
        </button>
      </form>
    </Section>
  );
}

function QuizRenderer({ component }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const questions = component.props.questions || [];
  const complete = step >= questions.length;

  function choose(option) {
    const question = questions[step];
    setAnswers((current) => ({ ...current, [question.id]: option }));
    setStep((current) => current + 1);
  }

  return (
    <Section component={component} className="lp-quiz">
      <div className="lp-quiz__progress" aria-label={`问卷进度 ${Math.min(step, questions.length)} / ${questions.length}`}>
        <span style={{ width: `${(Math.min(step, questions.length) / questions.length) * 100}%` }} />
      </div>
      {!complete ? (
        <>
          <span className="lp-kicker"><Sparkles size={15} />第 {step + 1} / {questions.length} 题</span>
          <h2>{questions[step].title}</h2>
          <div className="lp-quiz__options">
            {questions[step].options.map((option) => (
              <button key={option} type="button" onClick={() => choose(option)}>
                <span>{option}</span><ArrowRight size={16} />
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="lp-quiz__result">
          <CheckCircle2 size={30} />
          <span className="lp-kicker">基于 {Object.keys(answers).length} 项回答的示例结果</span>
          <h2>建议方向</h2>
          <p>{component.props.result}</p>
          <button type="button" onClick={() => { setStep(0); setAnswers({}); }}><RotateCcw size={16} />重新测试</button>
        </div>
      )}
    </Section>
  );
}

function GateRenderer({ component }) {
  const [state, setState] = useState("idle");
  return (
    <Section component={component} className="lp-gate">
      <div className="lp-gate__icon"><LockKeyhole size={28} /></div>
      <span className="lp-kicker">声明层 · 非鉴权层</span>
      <h2>{component.props.title}</h2>
      <p>{component.props.description}</p>
      {state === "idle" ? (
        <div className="lp-actions lp-actions--center">
          <button className="lp-button lp-button--primary" type="button" onClick={() => setState("accepted")}>
            {component.props.acceptLabel}<Check size={16} />
          </button>
          <button className="lp-button lp-button--secondary" type="button" onClick={() => setState("declined")}>
            {component.props.declineLabel}
          </button>
        </div>
      ) : (
        <div className={`lp-gate__state lp-gate__state--${state}`}>
          <Info size={18} />
          {state === "accepted" ? "已记录本地声明状态；受保护资源仍需服务端鉴权。" : "已选择暂不访问；页面不会自动跳转。"}
          <button type="button" onClick={() => setState("idle")}>重置</button>
        </div>
      )}
    </Section>
  );
}

function ReleaseRenderer({ component }) {
  return (
    <Section component={component} className="lp-release">
      <div className="lp-release__icon"><PackageCheck size={28} /></div>
      <div>
        <span className="lp-kicker"><Download size={15} />发布信息</span>
        <h2>{component.props.name}</h2>
        <p className="lp-release__version">{component.props.version}</p>
        <div className="lp-tag-list">{component.props.platforms?.map((item) => <span key={item}>{item}</span>)}</div>
        <p>{component.props.source}</p>
        <ul>{component.props.changelog?.map((item) => <li key={item}><CheckCircle2 size={15} />{item}</li>)}</ul>
      </div>
    </Section>
  );
}

function MetricsRenderer({ component }) {
  const iconByTrend = { up: BarChart3, down: CircleDollarSign, neutral: Clock3 };
  return (
    <Section component={component} className="lp-block">
      <div className="lp-section-heading">
        <span className="lp-kicker"><BarChart3 size={15} />仅供教育的模拟数据</span>
        <h2>{component.props.title}</h2>
        <p>{component.props.source}</p>
      </div>
      <div className="lp-metrics">
        {component.props.metrics?.map((metric) => {
          const Icon = iconByTrend[metric.trend] || BarChart3;
          return (
            <article key={metric.label}>
              <Icon size={18} />
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
            </article>
          );
        })}
      </div>
    </Section>
  );
}

function AnalysisRenderer({ component }) {
  return (
    <Section component={component} className="lp-analysis">
      <div>
        <span className="lp-kicker"><BarChart3 size={15} />方法披露</span>
        <h2>{component.props.title}</h2>
        <p>{component.props.method}</p>
      </div>
      <ul>{component.props.findings?.map((item) => <li key={item}><Info size={16} />{item}</li>)}</ul>
    </Section>
  );
}

function WheelRenderer({ component }) {
  const [result, setResult] = useState(null);
  const entries = component.props.entries || [];
  const deterministicResult = useMemo(() => entries[0], [entries]);
  return (
    <Section component={component} className="lp-wheel">
      <div className="lp-wheel__visual" aria-hidden="true">
        <Gift size={36} />
        <span>{result ? result.label : "规则透明"}</span>
      </div>
      <div>
        <span className="lp-kicker"><Trophy size={15} />合规活动示例</span>
        <h2>{component.props.title}</h2>
        <ul>{entries.map((entry) => <li key={entry.label}><span>{entry.label}</span><strong>{entry.probability}</strong></li>)}</ul>
        <p>{component.props.cost}</p>
        <button className="lp-button lp-button--primary" type="button" onClick={() => setResult(deterministicResult)}>
          {result ? "已完成本地演示" : "开始本地演示"}<Gift size={16} />
        </button>
      </div>
    </Section>
  );
}

function MediaCardRenderer({ component }) {
  return (
    <Section component={component} className="lp-block">
      <div className="lp-section-heading">
        <span className="lp-kicker"><FileText size={15} />能力</span>
        <h2>{component.props.title}</h2>
      </div>
      <div className="lp-grid lp-grid--three">
        {component.props.items?.map((item, index) => (
          <article className="lp-capability" key={item.title}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </article>
        ))}
      </div>
    </Section>
  );
}

function PostRenderer({ component }) {
  return (
    <Section component={component} className="lp-post">
      <div className="lp-post__meta"><UserRound size={16} />{component.props.author}<span>{component.props.date}</span></div>
      <h2>{component.props.title}</h2>
      {component.props.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      <div className="lp-post__sources">
        <strong>来源与说明</strong>
        {component.props.sources?.map((source) => <span key={source}><Link2 size={14} />{source}</span>)}
      </div>
    </Section>
  );
}

function TestimonialRenderer({ component }) {
  return (
    <Section component={component} className="lp-block lp-block--tint">
      <div className="lp-section-heading">
        <span className="lp-kicker"><Star size={15} />证据化评价</span>
        <h2>{component.props.title}</h2>
      </div>
      {component.props.items?.map((item) => (
        <figure className="lp-quote" key={item.quote}>
          <blockquote>“{item.quote}”</blockquote>
          <figcaption>{item.attribution}</figcaption>
        </figure>
      ))}
    </Section>
  );
}

function FooterRenderer({ component }) {
  return (
    <footer id={component.id} className="lp-footer">
      <strong>{component.props.brand}</strong>
      <div>{component.props.links?.map((link) => <span key={link}>{link}</span>)}</div>
      <p>{component.props.disclosure}</p>
    </footer>
  );
}

function GenericRenderer({ component }) {
  return (
    <Section component={component} className="lp-info">
      <div className="lp-info__icon"><Info size={22} /></div>
      <div>
        <span className="lp-kicker">{component.type}</span>
        <h2>{component.props.title || "标准组件"}</h2>
        <p>{component.props.description || "该能力已进入注册表，可按数据合同配置。"}</p>
      </div>
    </Section>
  );
}

export const COMPONENT_REGISTRY = Object.freeze({
  "action.button": { label: "按钮", group: "行动", priority: "P0", icon: Send, Component: ActionButtonRenderer, validate: required(["label", "target"]) },
  "action.sticky": { label: "固定行动条", group: "行动", priority: "P0", icon: MousePointerClick, Component: GenericRenderer, validate: required(["label"]) },
  "action.copy": { label: "复制动作", group: "行动", priority: "P1", icon: Copy, Component: GenericRenderer, validate: required(["value"]) },
  "action.group": { label: "行动组", group: "行动", priority: "P0", icon: MousePointerClick, Component: ActionGroupRenderer, validate: required(["actions"]) },
  "media.image": { label: "图片", group: "媒体", priority: "P0", icon: ImageIcon, Component: ImageRenderer, validate: required(["src", "alt"]) },
  "media.video": { label: "视频", group: "媒体", priority: "P1", icon: Video, Component: VideoRenderer, validate: required(["poster", "caption"]) },
  "media.carousel": { label: "轮播", group: "媒体", priority: "P1", icon: ImageIcon, Component: GenericRenderer, validate: required(["items"]) },
  "content.rich_text": { label: "受控富文本", group: "内容", priority: "P0", icon: FileText, Component: RichTextRenderer, validate: required(["title", "body"]) },
  "content.ticker": { label: "公告条", group: "内容", priority: "P1", icon: Timer, Component: GenericRenderer, validate: required(["items"]) },
  "content.media_card": { label: "图文卡", group: "内容", priority: "P0", icon: FileText, Component: MediaCardRenderer, validate: required(["items"]) },
  "content.tags": { label: "标签", group: "内容", priority: "P0", icon: Tags, Component: TagsRenderer, validate: required(["tags"]) },
  "commerce.product": { label: "商品目录", group: "商业", priority: "P1", icon: ShoppingBag, Component: ProductRenderer, validate: required(["products"]) },
  "commerce.offer": { label: "报价配置", group: "商业", priority: "P1", icon: CircleDollarSign, Component: GenericRenderer, validate: required(["items"]) },
  "data.timer": { label: "计时器", group: "数据", priority: "P1", icon: Timer, Component: GenericRenderer, validate: required(["endsAt"]) },
  "social.post": { label: "文章", group: "社交", priority: "P1", icon: FileText, Component: PostRenderer, validate: required(["title", "author"]) },
  "social.profile": { label: "人物资料", group: "社交", priority: "P1", icon: UsersRound, Component: ProfileRenderer, validate: required(["profiles"]) },
  "social.location": { label: "区域说明", group: "社交", priority: "P2", icon: MapPin, Component: GenericRenderer, validate: required(["region"]) },
  "social.testimonials": { label: "证据化评价", group: "社交", priority: "P1", icon: Star, Component: TestimonialRenderer, validate: required(["items"]) },
  "content.faq": { label: "问答", group: "内容", priority: "P0", icon: MessageCircle, Component: FaqRenderer, validate: required(["items"]) },
  "content.footer": { label: "页脚", group: "内容", priority: "P0", icon: Link2, Component: FooterRenderer, validate: required(["brand", "disclosure"]) },
  "data.metrics": { label: "指标", group: "数据", priority: "P1", icon: BarChart3, Component: MetricsRenderer, validate: required(["metrics", "source"]) },
  "layout.section_style": { label: "区块样式", group: "布局", priority: "P0", icon: ImageIcon, Component: GenericRenderer, validate: () => [] },
  "flow.quiz": { label: "问卷", group: "流程", priority: "P1", icon: Sparkles, Component: QuizRenderer, validate: required(["questions", "result"]) },
  "overlay.dialog": { label: "对话框", group: "叠层", priority: "P0", icon: MessageCircle, Component: GenericRenderer, validate: required(["title"]) },
  "form.lead": { label: "线索表单", group: "表单", priority: "P0", icon: Clipboard, Component: LeadFormRenderer, validate: required(["fields", "submitLabel"]) },
  "gamification.scratch": { label: "刮卡", group: "互动", priority: "P2", icon: Gift, Component: GenericRenderer, validate: required(["probabilities"]) },
  "flow.analysis": { label: "模拟分析", group: "流程", priority: "P2", icon: BarChart3, Component: AnalysisRenderer, validate: required(["method", "findings"]) },
  "social.contact": { label: "联系渠道", group: "社交", priority: "P0", icon: Mail, Component: ContactRenderer, validate: required(["channels"]) },
  "content.info_card": { label: "信息卡", group: "内容", priority: "P0", icon: Info, Component: InfoCardRenderer, validate: required(["title", "items"]) },
  "flow.redirect": { label: "安全跳转", group: "流程", priority: "P1", icon: ExternalLink, Component: GenericRenderer, validate: required(["target"]) },
  "access.gate": { label: "访问声明", group: "访问", priority: "P1", icon: LockKeyhole, Component: GateRenderer, validate: required(["title", "description"]) },
  "gamification.wheel": { label: "透明转盘", group: "互动", priority: "P2", icon: Gift, Component: WheelRenderer, validate: required(["entries", "cost"]) },
  "commerce.payment_methods": { label: "付款方式展示", group: "商业", priority: "P2", icon: CircleDollarSign, Component: GenericRenderer, validate: required(["methods"]) },
  "layout.header": { label: "页头", group: "布局", priority: "P0", icon: Link2, Component: HeaderRenderer, validate: required(["brand"]) },
  "content.steps": { label: "步骤", group: "内容", priority: "P0", icon: MousePointerClick, Component: StepsRenderer, validate: required(["steps"]) },
  "content.release_info": { label: "发布信息", group: "内容", priority: "P1", icon: PackageCheck, Component: ReleaseRenderer, validate: required(["name", "version"]) },
  "commerce.budget": { label: "预算估算", group: "商业", priority: "P2", icon: CircleDollarSign, Component: GenericRenderer, validate: required(["ranges"]) },
});

export const REGISTRY_STATS = Object.freeze({
  total: Object.keys(COMPONENT_REGISTRY).length,
  p0: Object.values(COMPONENT_REGISTRY).filter((item) => item.priority === "P0").length,
  p1: Object.values(COMPONENT_REGISTRY).filter((item) => item.priority === "P1").length,
  p2: Object.values(COMPONENT_REGISTRY).filter((item) => item.priority === "P2").length,
});
