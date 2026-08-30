import assert from "node:assert/strict";
import test from "node:test";
import { BLUEPRINTS, CATALOG_STATS, TEMPLATE_CATALOG } from "../src/data/templateCatalog.js";
import { isSafeLinkTarget } from "../src/runtime/contracts.js";

const EXPECTED_BLUEPRINT_COUNTS = Object.freeze({
  "BP-01": 6,
  "BP-02": 14,
  "BP-03": 14,
  "BP-04": 4,
  "BP-05": 4,
  "BP-06": 3,
  "BP-07": 2,
  "BP-08": 3,
  "BP-09": 6,
  "BP-10": 4,
  "BP-11": 2,
  "BP-12": 1,
});

const ALLOWED_COMPONENT_TYPES = new Set([
  "action.button",
  "action.group",
  "media.image",
  "media.video",
  "content.rich_text",
  "content.media_card",
  "content.tags",
  "commerce.product",
  "social.post",
  "social.profile",
  "social.testimonials",
  "content.faq",
  "content.footer",
  "data.metrics",
  "flow.quiz",
  "form.lead",
  "flow.analysis",
  "social.contact",
  "content.info_card",
  "access.gate",
  "gamification.wheel",
  "layout.header",
  "content.steps",
  "content.release_info",
]);

test("完整包含 63 个唯一研究模板和 12 个蓝图", () => {
  assert.equal(TEMPLATE_CATALOG.length, 63);
  assert.equal(BLUEPRINTS.length, 12);
  assert.equal(CATALOG_STATS.templates, 63);
  assert.equal(new Set(TEMPLATE_CATALOG.map((item) => item.templateId)).size, 63);
  assert.equal(new Set(TEMPLATE_CATALOG.map((item) => item.previewId)).size, 63);
  assert.equal(new Set(TEMPLATE_CATALOG.map((item) => item.sequence)).size, 63);
});

test("12 类蓝图覆盖数与研究文档完全一致", () => {
  for (const [blueprintId, expected] of Object.entries(EXPECTED_BLUEPRINT_COUNTS)) {
    const actual = TEMPLATE_CATALOG.filter((item) => item.blueprintId === blueprintId).length;
    assert.equal(actual, expected, `${blueprintId} 应覆盖 ${expected} 个模板`);
  }
});

test("每个模板包含完整 clean-room 元数据、主题和组件", () => {
  for (const template of TEMPLATE_CATALOG) {
    assert.equal(template.research.cleanRoom, true);
    assert.match(template.research.sourceHtmlSha256Prefix, /^[a-f0-9]{12}$/);
    assert.ok(["mobile_column", "responsive_full"].includes(template.layoutProfile));
    assert.ok(["low", "medium", "high"].includes(template.policy.riskLevel));
    assert.ok(template.policy.publishChecks.length >= 3);
    assert.ok(template.components.length >= 7);
    assert.equal(new Set(template.components.map((item) => item.id)).size, template.components.length);
    for (const component of template.components) {
      assert.ok(ALLOWED_COMPONENT_TYPES.has(component.type), `${component.type} 未列入测试白名单`);
      assert.equal(component.schemaVersion, 1);
    }
  }
});

test("高风险蓝图不会伪装成低风险", () => {
  const highRiskBlueprints = new Set(["BP-08", "BP-09", "BP-10"]);
  for (const template of TEMPLATE_CATALOG.filter((item) => highRiskBlueprints.has(item.blueprintId))) {
    assert.equal(template.policy.riskLevel, "high");
  }
});

test("结构化链接阻断危险协议和无效标识", () => {
  assert.equal(isSafeLinkTarget({ kind: "external", url: "https://example.com" }), true);
  assert.equal(isSafeLinkTarget({ kind: "external", url: "javascript:alert(1)" }), false);
  assert.equal(isSafeLinkTarget({ kind: "external", url: "data:text/html,test" }), false);
  assert.equal(isSafeLinkTarget({ kind: "anchor", componentId: "details" }), true);
  assert.equal(isSafeLinkTarget({ kind: "anchor", componentId: "bad id" }), false);
  assert.equal(isSafeLinkTarget({ kind: "download", assetId: "approved-demo-package" }), true);
});
