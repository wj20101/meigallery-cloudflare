/**
 * 落地页文档合同（clean-room 参考实现）。
 *
 * 这里刻意不保存 HTML、脚本或任意事件代码。页面只能由注册表中的组件、
 * 结构化链接和白名单属性组成，便于后续迁移到 Nuxt/Hono 正式运行时。
 */

export const DOCUMENT_SCHEMA_VERSION = 1;

export const LINK_KINDS = Object.freeze([
  "none",
  "anchor",
  "external",
  "channel",
  "download",
]);

export const DEVICE_MODES = Object.freeze(["desktop", "mobile"]);

/**
 * @typedef {{
 *   kind: "none"
 * } | {
 *   kind: "anchor",
 *   componentId: string
 * } | {
 *   kind: "external",
 *   url: string,
 *   openInNewTab?: boolean
 * } | {
 *   kind: "channel",
 *   provider: "whatsapp" | "line" | "telegram" | "kakao" | "email",
 *   targetId: string
 * } | {
 *   kind: "download",
 *   assetId: string
 * }} LinkTarget
 */

/**
 * @typedef {{
 *   id: string,
 *   type: string,
 *   schemaVersion: number,
 *   props: Record<string, unknown>,
 *   style?: Record<string, string | number | boolean>,
 *   visibility?: { enabled: boolean },
 *   analytics?: { componentKey: string, defaultEvent?: string },
 *   accessibility?: { label?: string, description?: string }
 * }} LandingComponentInstance
 */

/**
 * @typedef {{
 *   id: string,
 *   templateId: number,
 *   previewId: number,
 *   schemaVersion: number,
 *   blueprintId: string,
 *   title: string,
 *   description: string,
 *   status: "draft" | "published",
 *   layoutProfile: "mobile_column" | "responsive_full",
 *   theme: {
 *     accent: string,
 *     accentSoft: string,
 *     surface: string,
 *     text: string,
 *     radius: string,
 *     fontFamily: string
 *   },
 *   research: {
 *     sourceSignals: string,
 *     sourceHtmlSha256Prefix: string,
 *     capturedAt: string,
 *     cleanRoom: true
 *   },
 *   policy: {
 *     riskLevel: "low" | "medium" | "high",
 *     disclosure: string,
 *     publishChecks: string[]
 *   },
 *   components: LandingComponentInstance[]
 * }} LandingPageDocument
 */

export function createComponent(type, id, props, options = {}) {
  return {
    id,
    type,
    schemaVersion: 1,
    props,
    visibility: { enabled: true },
    analytics: {
      componentKey: id,
      defaultEvent: options.defaultEvent,
    },
    accessibility: options.accessibility,
    style: options.style,
  };
}

export function isSafeLinkTarget(target) {
  if (!target || !LINK_KINDS.includes(target.kind)) return false;
  if (target.kind === "none") return true;
  if (target.kind === "anchor") return /^[-a-zA-Z0-9_]+$/.test(target.componentId || "");
  if (target.kind === "download") return /^[-a-zA-Z0-9_]+$/.test(target.assetId || "");
  if (target.kind === "channel") {
    return ["whatsapp", "line", "telegram", "kakao", "email"].includes(target.provider)
      && typeof target.targetId === "string"
      && target.targetId.length > 0;
  }
  if (target.kind === "external") {
    try {
      const parsed = new URL(target.url);
      return parsed.protocol === "https:";
    } catch {
      return false;
    }
  }
  return false;
}

export function validateDocument(document, componentRegistry) {
  const issues = [];
  const ids = new Set();

  if (document.schemaVersion !== DOCUMENT_SCHEMA_VERSION) {
    issues.push(`文档版本不受支持：${document.schemaVersion}`);
  }
  if (!document.id || !document.title || !document.blueprintId) {
    issues.push("缺少页面标识、标题或蓝图标识");
  }
  if (!Array.isArray(document.components) || document.components.length === 0) {
    issues.push("页面至少需要一个组件");
  }

  for (const component of document.components || []) {
    if (ids.has(component.id)) issues.push(`组件 ID 重复：${component.id}`);
    ids.add(component.id);
    const definition = componentRegistry[component.type];
    if (!definition) {
      issues.push(`组件未注册：${component.type}`);
      continue;
    }
    const componentIssues = definition.validate?.(component.props) || [];
    issues.push(...componentIssues.map((item) => `${component.id}: ${item}`));
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export function resolveLinkTarget(target) {
  if (!isSafeLinkTarget(target)) return null;
  if (target.kind === "anchor") return `#${target.componentId}`;
  if (target.kind === "external") return target.url;
  if (target.kind === "channel" && target.provider === "email") {
    return `mailto:${target.targetId}`;
  }
  return null;
}
