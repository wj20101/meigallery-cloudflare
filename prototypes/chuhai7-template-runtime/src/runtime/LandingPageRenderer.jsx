import { COMPONENT_REGISTRY } from "./componentRegistry.jsx";
import { validateDocument } from "./contracts.js";

function RenderComponent({ component, onAction }) {
  if (component.visibility?.enabled === false) return null;
  const definition = COMPONENT_REGISTRY[component.type];
  if (!definition) {
    return (
      <section className="lp-runtime-error" role="alert">
        未注册组件：{component.type}
      </section>
    );
  }
  const Component = definition.Component;
  return <Component component={component} onAction={onAction} />;
}

export function LandingPageRenderer({ document, onAction }) {
  const validation = validateDocument(document, COMPONENT_REGISTRY);
  const header = document.components.find((component) => component.id === "header");
  const hero = document.components.filter((component) => ["hero-copy", "hero-actions", "hero-media"].includes(component.id));
  const body = document.components.filter((component) => !["header", "hero-copy", "hero-actions", "hero-media"].includes(component.id));

  const style = {
    "--lp-accent": document.theme.accent,
    "--lp-accent-soft": document.theme.accentSoft,
    "--lp-surface": document.theme.surface,
    "--lp-text": document.theme.text,
    "--lp-radius": document.theme.radius,
    "--lp-font": document.theme.fontFamily,
  };

  return (
    <article
      className={`landing-page landing-page--${document.layoutProfile}`}
      style={style}
      data-document-id={document.id}
      data-schema-version={document.schemaVersion}
    >
      {!validation.valid && (
        <aside className="lp-runtime-error" role="alert">
          <strong>文档校验未通过</strong>
          <ul>{validation.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
        </aside>
      )}
      {header && <RenderComponent component={header} onAction={onAction} />}
      <div className="lp-hero">
        {hero.map((component) => (
          <RenderComponent key={component.id} component={component} onAction={onAction} />
        ))}
      </div>
      <main className="lp-page-body">
        {body.map((component) => (
          <RenderComponent key={component.id} component={component} onAction={onAction} />
        ))}
      </main>
    </article>
  );
}
