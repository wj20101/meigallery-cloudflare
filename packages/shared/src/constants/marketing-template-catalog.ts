import {
  MARKETING_DOCUMENT_SCHEMA_VERSION,
  createMarketingComponent,
  type MarketingBlueprintDefinition,
  type MarketingLayoutProfile,
  type MarketingPageDocument,
  type MarketingPageTheme,
  type MarketingTemplateManifest,
} from '../types/marketing-landing-page'

/**
 * 63 个研究条目的 clean-room 模板候选目录。
 *
 * 目标站编号、预览编号和源码摘要只用于覆盖追踪；模板的文案、主题、组件
 * 配置与 SVG 资产均由本项目独立创建。所有条目保持 draft，不能绕过模板
 * 授权与独立复核直接发布。
 */

export const MARKETING_BLUEPRINTS = [
  {
    id: 'BP-01',
    name: '单媒体 / 渠道 CTA',
    shortName: '渠道 CTA',
    priority: 'P0',
    direction: '品牌活动、创作者名片与授权作品联系页',
    publishChecks: ['人物与媒体已获授权', '联系渠道真实有效', '外链域名已批准'],
  },
  {
    id: 'BP-02',
    name: '商品目录 / 咨询',
    shortName: '商品咨询',
    priority: 'P0',
    direction: '授权商品、摄影服务套餐与艺术衍生品目录',
    publishChecks: ['价格与库存有依据', '商品素材已获授权', '评价与时效声明可核验'],
  },
  {
    id: 'BP-03',
    name: '招聘 / 任务说明',
    shortName: '招聘说明',
    priority: 'P1',
    direction: '合法职位、职责、资格、薪资披露与申请',
    publishChecks: ['雇主身份已验证', '职位真实且可申请', '薪资与地点披露完整'],
  },
  {
    id: 'BP-04',
    name: '人物 / 社区资料',
    shortName: '人物社区',
    priority: 'P1',
    direction: '创作者目录与兴趣社区',
    publishChecks: ['肖像授权可追溯', '不展示精确敏感位置', '资料不含成人暗示'],
  },
  {
    id: 'BP-05',
    name: '问卷 / 计算器',
    shortName: '问卷计算',
    priority: 'P0',
    direction: '风格测试、预算估算与需求收集',
    publishChecks: ['结果逻辑有说明', '敏感数据采集有同意', '不使用保证性结果'],
  },
  {
    id: 'BP-06',
    name: '申请 / 咨询表单',
    shortName: '申请表单',
    priority: 'P0',
    direction: '服务申请、合作咨询与版权投诉联系',
    publishChecks: ['隐私用途说明完整', '字段遵循最小必要原则', '服务端重复校验'],
  },
  {
    id: 'BP-07',
    name: '访问声明门',
    shortName: '访问声明',
    priority: 'P1',
    direction: '邀请码、地区与内容声明',
    publishChecks: ['前端声明不代替真实鉴权', '拒绝路径可用', '受限内容由服务端控制'],
  },
  {
    id: 'BP-08',
    name: 'App / 下载介绍',
    shortName: '下载介绍',
    priority: 'P2',
    direction: '官方 App 与授权资料包下载',
    publishChecks: ['文件来源与签名可验证', '兼容信息准确', '不绕过应用商店政策'],
  },
  {
    id: 'BP-09',
    name: '金融信息 / 分析流程',
    shortName: '金融教育',
    priority: 'P2',
    direction: '一般金融教育与明确标记的模拟数据',
    publishChecks: ['数据来源已标注', '不构成投资建议', '不得承诺收益或准确率'],
  },
  {
    id: 'BP-10',
    name: '福利 / 游戏化互动',
    shortName: '合规活动',
    priority: 'P2',
    direction: '规则透明、概率明确的合法促销',
    publishChecks: ['概率与成本完整披露', '资格和地区限制明确', '结果由服务端审计'],
  },
  {
    id: 'BP-11',
    name: '企业 / 专业目录',
    shortName: '企业目录',
    priority: 'P0',
    direction: '企业能力、图库服务与授权作品目录',
    publishChecks: ['企业身份已验证', '资质与案例可核验', '询价数据受隐私政策约束'],
  },
  {
    id: 'BP-12',
    name: '文章 / 社会证明',
    shortName: '文章证明',
    priority: 'P1',
    direction: '编辑内容、真实来源引用与审核后评价',
    publishChecks: ['作者与来源真实', '引用范围合规', '评价有原始证据'],
  },
] as const satisfies readonly MarketingBlueprintDefinition[]

const TEMPLATE_IDS_BY_BLUEPRINT = {
  'BP-01': [48, 39, 10, 44, 11, 12],
  'BP-02': [57, 56, 33, 31, 70, 60, 62, 36, 34, 13, 43, 61, 27, 91],
  'BP-03': [20, 65, 58, 52, 46, 55, 19, 53, 83, 81, 18, 15, 14, 29],
  'BP-04': [87, 24, 17, 66],
  'BP-05': [90, 25, 51, 38],
  'BP-06': [64, 82, 76],
  'BP-07': [85, 88],
  'BP-08': [86, 71, 73],
  'BP-09': [79, 41, 21, 69, 68, 16],
  'BP-10': [89, 78, 67, 54],
  'BP-11': [84, 72],
  'BP-12': [42],
} as const

type ResearchRow = readonly [
  sequence: number,
  templateId: number,
  previewId: number,
  layoutProfile: MarketingLayoutProfile,
  sourceSignals: string,
  sourceHtmlSha256Prefix: string,
]

// 只保留覆盖追踪所需的公开结构摘要，不包含目标站文案、媒体或源码。
const RESEARCH_ROWS = [
  [1, 57, 3440, 'mobile_column', '图片1', 'c618db5f558b'],
  [2, 48, 2302, 'mobile_column', '图片1、链接1', '71faa3e0996b'],
  [3, 39, 1144, 'mobile_column', '图片4', '36c880e78a20'],
  [4, 20, 460, 'mobile_column', '图片7、链接2', '0cd195450c68'],
  [5, 87, 8336, 'responsive_full', '按钮21、图片29、链接6', '39da7ca464e4'],
  [6, 24, 557, 'mobile_column', '图片16、链接5', 'c5513a74158c'],
  [7, 65, 6639, 'mobile_column', '链接1', 'b3c68cd9e9b2'],
  [8, 10, 71, 'mobile_column', '图片1、链接1', 'e963f8806c19'],
  [9, 89, 9476, 'mobile_column', '按钮2、图片3', 'ebe01d0da4b1'],
  [10, 64, 4838, 'mobile_column', '表单1、输入5、按钮1、图片1', '3b96d1f59e92'],
  [11, 58, 3773, 'mobile_column', '图片3、链接3', '6db4044ade23'],
  [12, 84, 8315, 'mobile_column', '视频1、链接2', 'f4d91ce24db8'],
  [13, 72, 6787, 'responsive_full', '链接11', 'c3b790cedb9c'],
  [14, 90, 10204, 'mobile_column', '按钮5、图片2', '3fab9748ebc6'],
  [15, 91, 10222, 'responsive_full', '链接11', 'd20e9dfad190'],
  [16, 79, 7204, 'mobile_column', '图片1、链接1', '1d5b4e24a395'],
  [17, 56, 3424, 'mobile_column', '图片5、链接2', '6814693a5d23'],
  [18, 33, 967, 'mobile_column', '按钮2、图片3、链接4', '1a2b4e14d5c8'],
  [19, 31, 966, 'mobile_column', '图片1、链接4', '88aa7e4ebde6'],
  [20, 17, 375, 'mobile_column', '图片20、链接6', '80cf401eec12'],
  [21, 82, 8268, 'responsive_full', '表单1、输入5、按钮1、链接8', '3fc6e0228d0f'],
  [22, 70, 5797, 'mobile_column', '图片1、链接1', '840b9f20fd37'],
  [23, 83, 8269, 'mobile_column', '链接1', 'ef463613d960'],
  [24, 85, 8320, 'mobile_column', '输入1、按钮1', 'a124174e6afa'],
  [25, 88, 9017, 'responsive_full', '链接2', 'e471b86bf462'],
  [26, 52, 2350, 'responsive_full', '图片4、链接3', '9b27e9569397'],
  [27, 25, 688, 'responsive_full', '按钮3', '4fbb591a6fd8'],
  [28, 46, 1684, 'responsive_full', '按钮2、图片11、链接4', '7840a7daa3c4'],
  [29, 60, 4036, 'mobile_column', '图片16', '49a496c59db7'],
  [30, 62, 4040, 'mobile_column', '图片3、链接1', '00e4a5265a58'],
  [31, 78, 7167, 'mobile_column', '按钮2、图片3', 'b96fc5223afe'],
  [32, 36, 1009, 'mobile_column', '图片1、链接1', '062bd41a5a63'],
  [33, 34, 989, 'mobile_column', '输入6、图片3、链接2', '8396e8de4d09'],
  [34, 86, 8335, 'responsive_full', '图片42、链接7', '92effca59158'],
  [35, 13, 74, 'mobile_column', '按钮1、图片1', '29bc0acad7a8'],
  [36, 44, 1591, 'mobile_column', '图片1、链接4', 'a02d7898646c'],
  [37, 51, 2352, 'mobile_column', '表单1、输入3、按钮12、图片2、链接2', '7d03894e301f'],
  [38, 55, 3333, 'mobile_column', '链接1', 'ce55a744c771'],
  [39, 19, 423, 'mobile_column', '按钮1、图片3、链接2', 'e730a7ac991f'],
  [40, 53, 2988, 'mobile_column', '图片10、链接3', 'ba93071bb815'],
  [41, 71, 6588, 'responsive_full', '按钮3、链接4', '383e02df6751'],
  [42, 29, 965, 'mobile_column', '图片14、链接3', '50bd0c5e52c4'],
  [43, 81, 8267, 'responsive_full', '按钮6、链接3', '9ead55bbe443'],
  [44, 41, 1239, 'responsive_full', '图片11、链接1', 'a88aa945669c'],
  [45, 43, 1585, 'mobile_column', '输入4、按钮6、图片1、链接1', '567033ebd2c4'],
  [46, 73, 6814, 'responsive_full', '按钮2、图片23、链接28', '82dc468890bf'],
  [47, 21, 461, 'mobile_column', '按钮1、链接2', '87d664ef30e9'],
  [48, 11, 72, 'mobile_column', '图片8、链接1', 'fb55ff6eaa8a'],
  [49, 18, 420, 'mobile_column', '图片5、链接2', '1ddab9c3c7fa'],
  [50, 61, 4042, 'mobile_column', '图片3', '0eeffc503959'],
  [51, 67, 6638, 'mobile_column', '按钮1、图片2、链接1', '227f292a12bb'],
  [52, 69, 6637, 'mobile_column', '链接1', '529666f9c32e'],
  [53, 68, 6634, 'mobile_column', '输入1、按钮10、图片1、链接1', 'ba68ae0f443b'],
  [54, 76, 6936, 'mobile_column', '表单1、输入1、按钮1、图片3、链接1', 'a765cfc5b93f'],
  [55, 38, 1014, 'responsive_full', '按钮3', '0949b35bb100'],
  [56, 66, 6640, 'mobile_column', '按钮2、图片5', '3d9f71ce7340'],
  [57, 16, 77, 'mobile_column', '输入1、按钮3、图片2', '4ebe3b84566e'],
  [58, 54, 3123, 'responsive_full', '按钮4、图片6、链接5', '1f2d2934caf2'],
  [59, 27, 964, 'mobile_column', '图片1、链接2', '6d96c6825562'],
  [60, 42, 1241, 'mobile_column', '图片4、链接1', '99cffca506f7'],
  [61, 12, 73, 'mobile_column', '图片6、链接1', 'a05093bc7094'],
  [62, 15, 76, 'mobile_column', '图片4、链接1', '2bd7b1f14121'],
  [63, 14, 75, 'mobile_column', '链接1', 'ce3701d66e0f'],
] as const satisfies readonly ResearchRow[]

const THEMES = [
  { accent: '#ff7043', accentSoft: '#fff1eb', surface: '#fffaf7', text: '#211b19', radius: '22px' },
  { accent: '#6d5dfc', accentSoft: '#efedff', surface: '#fbfaff', text: '#1e1b2d', radius: '26px' },
  { accent: '#008b7a', accentSoft: '#e1f6f1', surface: '#f7fdfb', text: '#132623', radius: '18px' },
  { accent: '#2563eb', accentSoft: '#e8f0ff', surface: '#f8faff', text: '#172036', radius: '16px' },
  { accent: '#b14573', accentSoft: '#faeaf1', surface: '#fff9fb', text: '#2c1922', radius: '28px' },
  { accent: '#b7791f', accentSoft: '#fff4d7', surface: '#fffdf7', text: '#2a2113', radius: '14px' },
] as const

const VARIANT_NAMES = ['晨光', '远岚', '澄野', '回声', '棱镜', '青屿', '流萤', '拾光', '白昼', '微澜', '星序', '云径'] as const

const ASSET_BY_BLUEPRINT: Record<string, string> = {
  'BP-01': '/marketing-assets/hero-creator.svg',
  'BP-02': '/marketing-assets/hero-commerce.svg',
  'BP-03': '/marketing-assets/hero-recruitment.svg',
  'BP-04': '/marketing-assets/hero-creator.svg',
  'BP-05': '/marketing-assets/hero-gallery.svg',
  'BP-06': '/marketing-assets/hero-commerce.svg',
  'BP-07': '/marketing-assets/hero-gallery.svg',
  'BP-08': '/marketing-assets/hero-gallery.svg',
  'BP-09': '/marketing-assets/hero-gallery.svg',
  'BP-10': '/marketing-assets/hero-commerce.svg',
  'BP-11': '/marketing-assets/hero-gallery.svg',
  'BP-12': '/marketing-assets/hero-creator.svg',
}

export const MARKETING_TEMPLATE_CATALOG: readonly MarketingTemplateManifest[] = Object.freeze(
  RESEARCH_ROWS.map(buildTemplateManifest),
)

export const MARKETING_TEMPLATE_CATALOG_STATS = Object.freeze({
  templates: MARKETING_TEMPLATE_CATALOG.length,
  blueprints: MARKETING_BLUEPRINTS.length,
  mobileColumn: MARKETING_TEMPLATE_CATALOG.filter(item => item.layoutProfile === 'mobile_column').length,
  responsiveFull: MARKETING_TEMPLATE_CATALOG.filter(item => item.layoutProfile === 'responsive_full').length,
})

export function getMarketingBlueprint(blueprintId: string): MarketingBlueprintDefinition | undefined {
  return MARKETING_BLUEPRINTS.find(item => item.id === blueprintId)
}

export function getMarketingTemplate(catalogIdOrResearchId: string | number): MarketingTemplateManifest | undefined {
  const normalized = String(catalogIdOrResearchId).trim()
  return MARKETING_TEMPLATE_CATALOG.find(item => item.catalogId === normalized || String(item.research.templateId) === normalized)
}

function buildTemplateManifest(row: ResearchRow): MarketingTemplateManifest {
  const [sequence, templateId, previewId, layoutProfile, sourceSignals, sourceHtmlSha256Prefix] = row
  const blueprintId = findBlueprintId(templateId)
  const blueprint = getMarketingBlueprint(blueprintId)
  const themeSeed = THEMES[(sequence - 1) % THEMES.length]
  const variantName = VARIANT_NAMES[(sequence - 1) % VARIANT_NAMES.length]
  const asset = ASSET_BY_BLUEPRINT[blueprintId]
  if (!blueprint || !themeSeed || !variantName || !asset) throw new Error(`营销模板目录配置不完整：${templateId}`)

  const catalogId = `mkt_tpl_${String(sequence).padStart(2, '0')}`
  const slug = `cleanroom-${blueprintId.toLowerCase()}-${String(sequence).padStart(2, '0')}`
  const riskLevel = ['BP-08', 'BP-09', 'BP-10'].includes(blueprintId)
    ? 'high'
    : ['BP-03', 'BP-04', 'BP-07', 'BP-12'].includes(blueprintId)
      ? 'medium'
      : 'low'
  const theme: MarketingPageTheme = {
    ...themeSeed,
    fontFamily: 'Inter, PingFang SC, Microsoft YaHei, sans-serif',
  }
  const policy: MarketingPageDocument['policy'] = {
    riskLevel,
    disclosure: '本模板为 clean-room 原创草稿，不包含目标站品牌、文案、媒体、私有规则或后端源码。',
    publishChecks: [...blueprint.publishChecks],
    independentReviewRequired: riskLevel !== 'low',
  }
  const name = `${variantName} · ${blueprint.shortName}`
  const pageDocument: MarketingPageDocument = {
    schemaVersion: MARKETING_DOCUMENT_SCHEMA_VERSION,
    pageId: catalogId,
    locale: 'zh-CN',
    settings: {
      title: name,
      description: `${blueprint.direction}的第 ${String(sequence).padStart(2, '0')} 个原创配置。`,
      layoutProfile,
      mobileContentWidth: 500,
      desktopContentWidth: layoutProfile === 'responsive_full' ? 1180 : 520,
      theme,
      seo: {
        title: name,
        description: `${blueprint.direction}的原创模板候选。`,
        noIndex: true,
      },
    },
    source: { kind: 'template', catalogId, version: 1 },
    policy,
    components: blueprintComponents(blueprint, variantName, asset),
    forms: [],
  }

  return {
    schemaVersion: 1,
    catalogId,
    slug,
    name,
    summary: pageDocument.settings.description ?? '',
    version: 1,
    locale: 'zh-CN',
    industry: '通用原创示例',
    categories: [blueprint.id, blueprint.shortName],
    blueprintId,
    layoutProfile,
    supportedDevices: ['mobile', 'desktop'],
    componentSchemaVersion: 1,
    status: 'draft',
    source: { type: 'original', reference: 'clean-room-runtime-v0.2' },
    license: { status: 'pending_review', evidenceReference: 'internal-original-asset-register' },
    policy,
    research: {
      sequence,
      templateId,
      previewId,
      sourceSignals,
      sourceHtmlSha256Prefix,
      capturedAt: '2026-08-30',
      cleanRoom: true,
    },
    pageDocument,
  }
}

function findBlueprintId(templateId: number): string {
  for (const [blueprintId, ids] of Object.entries(TEMPLATE_IDS_BY_BLUEPRINT)) {
    if ((ids as readonly number[]).includes(templateId)) return blueprintId
  }
  throw new Error(`研究模板未映射蓝图：${templateId}`)
}

function header(variantName: string) {
  return createMarketingComponent('layout.header', 'header', {
    brand: `${variantName} Studio`,
    badge: '独立源码示例',
    nav: [
      { label: '亮点', target: { kind: 'anchor', componentId: 'details' } },
      { label: '说明', target: { kind: 'anchor', componentId: 'policy' } },
    ],
  })
}

function hero(blueprint: MarketingBlueprintDefinition, variantName: string, asset: string) {
  return [
    createMarketingComponent('content.rich_text', 'hero-copy', {
      eyebrow: `${blueprint.id} · ${blueprint.shortName}`,
      title: `${variantName}，把一次访问变成清晰行动`,
      body: `${blueprint.direction}。本页为原创示例数据，用于验证组件、响应式布局和预览安全机制。`,
      align: 'left',
      size: 'hero',
    }),
    createMarketingComponent('action.group', 'hero-actions', {
      actions: [
        { label: '查看示例', tone: 'primary', target: { kind: 'anchor', componentId: 'details' } },
        { label: '了解规则', tone: 'secondary', target: { kind: 'anchor', componentId: 'policy' } },
      ],
    }),
    createMarketingComponent('media.image', 'hero-media', {
      src: asset,
      alt: `${blueprint.shortName}原创示例主视觉`,
      aspectRatio: '16 / 10',
      objectPosition: 'center',
    }),
  ]
}

function commonFooter(blueprint: MarketingBlueprintDefinition) {
  return createMarketingComponent('content.footer', 'footer', {
    brand: 'LumenPage Clean-room Runtime',
    links: ['隐私说明', '内容政策', '版权联系'],
    disclosure: `示例模板 · ${blueprint.id} · 媒体与文案均为原创演示内容`,
  })
}

function policyCard(blueprint: MarketingBlueprintDefinition) {
  return createMarketingComponent('content.info_card', 'policy', {
    title: '发布前检查',
    tone: 'notice',
    items: [...blueprint.publishChecks],
  })
}

function blueprintComponents(blueprint: MarketingBlueprintDefinition, variantName: string, asset: string) {
  const base = [header(variantName), ...hero(blueprint, variantName, asset)]
  switch (blueprint.id) {
    case 'BP-01':
      return [
        ...base,
        createMarketingComponent('social.profile', 'details', {
          profiles: [{ name: '林序', role: '视觉创作者', summary: '专注授权影像、品牌叙事与轻量内容合作。', image: asset }],
        }),
        createMarketingComponent('social.contact', 'contact', {
          title: '选择合适的联系渠道',
          channels: ['合作咨询', '作品授权', '媒体联络'],
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-02':
      return [
        ...base,
        createMarketingComponent('content.faq', 'faq', {
          title: '常见问题',
          items: [
            { question: '如何确认需求与报价？', answer: '先说明用途、交付数量和授权范围，再提供可追溯的书面报价。' },
            { question: '支持哪些付款与开票方式？', answer: '正式页面只展示已核验的付款方式，主体与税费在合同中明确。' },
            { question: '交付周期如何计算？', answer: '交付周期依据制作规模与审核轮次确定，不使用无法证明的即时承诺。' },
          ],
        }),
        createMarketingComponent('commerce.product', 'details', {
          title: '精选服务套餐',
          products: [
            { name: '品牌轻拍摄', price: '¥2,680 起', note: '1 个场景 · 12 张精修' },
            { name: '内容月度包', price: '¥6,900 起', note: '策划、拍摄与授权说明' },
            { name: '艺术授权咨询', price: '按项目评估', note: '明确媒介、地区与期限' },
          ],
        }),
        createMarketingComponent('content.steps', 'steps', {
          title: '从需求到交付',
          steps: ['提交目标与使用范围', '确认报价和授权边界', '制作、验收并留存凭证'],
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-03':
      return [
        ...base,
        createMarketingComponent('content.info_card', 'details', {
          title: '内容运营协调员',
          tone: 'plain',
          items: ['工作地点：上海 / 混合办公', '薪资范围：¥12k–18k / 月', '雇佣主体：示例创意科技有限公司', '不收取报名费或设备押金'],
        }),
        createMarketingComponent('content.steps', 'steps', {
          title: '申请流程',
          steps: ['阅读职责与资格', '提交最少必要资料', '由真实招聘人员联系', '书面确认录用条件'],
        }),
        createMarketingComponent('form.lead', 'application', {
          title: '职位申请',
          description: '仅收集本次沟通所需资料，预览环境不会发送或保存内容。',
          submitLabel: '提交演示申请',
          fields: [
            { id: 'name', label: '姓名', type: 'text', required: true },
            { id: 'email', label: '联系邮箱', type: 'email', required: true },
            { id: 'experience', label: '相关经验概述', type: 'textarea', required: true },
          ],
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-04':
      return [
        ...base,
        createMarketingComponent('content.tags', 'details', {
          title: '按公开专业标签浏览',
          tags: ['人像摄影', '生活方式', '造型', '插画', '短片', '上海'],
        }),
        createMarketingComponent('social.profile', 'profiles', {
          profiles: [
            { name: '林序', role: '摄影师', summary: '公开城市范围：上海；仅展示已同意的资料。', image: asset },
            { name: '周屿', role: '造型师', summary: '公开城市范围：杭州；合作需通过平台联系。', image: '/marketing-assets/hero-commerce.svg' },
          ],
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-05':
      return [
        ...base,
        createMarketingComponent('flow.quiz', 'details', {
          title: '三步明确你的内容方向',
          questions: [
            { id: 'goal', title: '本次内容最重要的目标？', options: ['建立品牌认知', '介绍具体服务', '收集合作线索'] },
            { id: 'tone', title: '希望呈现的氛围？', options: ['清晰专业', '温暖亲近', '前卫克制'] },
            { id: 'budget', title: '计划投入范围？', options: ['3 千以内', '3 千–1 万', '1 万以上'] },
          ],
          result: '建议从单目标落地页开始，并在投放前完成素材、隐私与转化事件审核。',
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-06':
      return [
        ...base,
        createMarketingComponent('form.lead', 'details', {
          title: '合作需求表',
          description: '字段按最小必要原则配置；预览提交只显示本地成功状态。',
          submitLabel: '提交演示需求',
          fields: [
            { id: 'name', label: '称呼', type: 'text', required: true },
            { id: 'email', label: '邮箱', type: 'email', required: true },
            { id: 'project', label: '项目类型', type: 'select', required: true, options: ['品牌内容', '图库授权', '版权与投诉'] },
            { id: 'message', label: '需求说明', type: 'textarea', required: true },
            { id: 'consent', label: '我同意按隐私说明处理本次咨询资料', type: 'checkbox', required: true },
          ],
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-07':
      return [
        ...base,
        createMarketingComponent('access.gate', 'details', {
          title: '访问前声明',
          description: '此交互只记录声明状态，不授予受保护资源权限。真实权限必须由服务端验证。',
          acceptLabel: '我已阅读并继续',
          declineLabel: '暂不访问',
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-08':
      return [
        ...base,
        createMarketingComponent('content.release_info', 'details', {
          name: 'Lumen Gallery Kit',
          version: '2.4.0 示例版',
          platforms: ['iOS 17+', 'Android 12+', 'macOS 14+'],
          source: '仅允许官方商店或已签名的企业分发文件',
          changelog: ['新增离线收藏', '改进媒体权限提示', '补充隐私导出入口'],
        }),
        createMarketingComponent('action.button', 'download', {
          label: '检查下载来源',
          target: { kind: 'download', assetId: 'approved-demo-package' },
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-09':
      return [
        ...base,
        createMarketingComponent('data.metrics', 'details', {
          title: '模拟组合概览',
          source: '模拟数据 · 更新于演示会话开始时',
          metrics: [
            { label: '模拟波动率', value: '12.8%', trend: 'neutral' },
            { label: '示例最大回撤', value: '-8.4%', trend: 'down' },
            { label: '数据完整度', value: '96%', trend: 'up' },
          ],
        }),
        createMarketingComponent('flow.analysis', 'analysis', {
          title: '可解释的模拟分析',
          method: '基于虚构历史序列进行情景演算，不连接真实账户，不生成买卖建议。',
          findings: ['单一行业权重偏高', '短周期波动可能被低估', '结果对时间窗口敏感'],
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-10':
      return [
        ...base,
        createMarketingComponent('gamification.wheel', 'details', {
          title: '透明概率体验',
          entries: [
            { label: '免邮券', probability: '50%' },
            { label: '95 折券', probability: '35%' },
            { label: '纪念贴纸', probability: '15%' },
          ],
          cost: '免费参与一次；无现金价值；结果仅为本地演示',
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-11':
      return [
        ...base,
        createMarketingComponent('media.video', 'details', {
          title: '能力概览',
          poster: asset,
          caption: '视频组件示例：正式环境应接入 Cloudflare Stream、字幕和访问控制。',
        }),
        createMarketingComponent('content.media_card', 'capabilities', {
          title: '服务目录',
          items: [
            { title: '授权图库', body: '按主题、地区、用途与会员等级组织媒体。' },
            { title: '品牌内容', body: '从策划、制作到可追溯授权记录。' },
            { title: '批量导入', body: '校验清单、媒体文件和失败重试。' },
          ],
        }),
        createMarketingComponent('social.contact', 'contact', {
          title: '企业询价',
          channels: ['内容授权', '企业会员', '技术集成'],
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    case 'BP-12':
      return [
        ...base,
        createMarketingComponent('social.post', 'details', {
          author: 'Lumen 编辑部',
          date: '2026-08-30',
          title: '如何让落地页的证据比承诺更有说服力',
          paragraphs: [
            '好的落地页先说明信息从哪里来，再解释用户可以采取什么行动。',
            '所有评价、数字与案例都应保留原始证据、适用范围与更新时间。',
            '当证据不足时，页面应明确标记为示例，而不是制造确定性。',
          ],
          sources: ['原创编辑说明', '内部内容审核规范'],
        }),
        createMarketingComponent('social.testimonials', 'testimonials', {
          title: '经授权的示例反馈',
          items: [{ quote: '字段和证据要求很清楚，团队知道哪些内容不能直接发布。', attribution: '匿名内部试用者 · 已授权示例' }],
        }),
        policyCard(blueprint),
        commonFooter(blueprint),
      ]
    default:
      return [...base, policyCard(blueprint), commonFooter(blueprint)]
  }
}
