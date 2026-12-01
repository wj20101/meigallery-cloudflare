import { MARKETING_TEMPLATE_CATALOG } from '@meigallery/shared/constants'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import MarketingLandingPageRenderer from './MarketingLandingPageRenderer.vue'

function templateFor(blueprintId: string) {
  const template = MARKETING_TEMPLATE_CATALOG.find(item => item.blueprintId === blueprintId)
  if (!template) throw new Error(`缺少测试模板：${blueprintId}`)
  return template
}

describe('MarketingLandingPageRenderer', () => {
  it('同一安全渲染器可以渲染全部 63 个模板文档', () => {
    expect(MARKETING_TEMPLATE_CATALOG).toHaveLength(63)
    for (const template of MARKETING_TEMPLATE_CATALOG) {
      const wrapper = mount(MarketingLandingPageRenderer, {
        props: { document: template.pageDocument, deviceMode: 'desktop', preview: true },
      })
      expect(wrapper.get('.marketing-page').classes()).toContain(`layout-${template.layoutProfile}`)
      expect(wrapper.findAll('.marketing-component')).toHaveLength(template.pageDocument.components.length)
      expect(wrapper.html()).not.toContain('<script')
      wrapper.unmount()
    }
  })

  it('表单只在本地完成，不产生网络或广告写入', async () => {
    const template = templateFor('BP-06')
    const wrapper = mount(MarketingLandingPageRenderer, {
      props: { document: template.pageDocument, deviceMode: 'mobile', preview: true },
    })

    await wrapper.get('form.lead-form').trigger('submit')

    expect(wrapper.text()).toContain('内容未保存，也未发送到 Webhook 或广告平台')
    expect(wrapper.emitted('previewAction')?.at(-1)?.[0]).toMatchObject({ kind: 'form' })
  })

  it('问卷、访问声明和概率互动均为确定性的安全预览', async () => {
    const quiz = mount(MarketingLandingPageRenderer, {
      props: { document: templateFor('BP-05').pageDocument, preview: true },
    })
    await quiz.get('.quiz-card .option-list button').trigger('click')
    expect(quiz.text()).toContain('交互问卷')

    const gate = mount(MarketingLandingPageRenderer, {
      props: { document: templateFor('BP-07').pageDocument, preview: true },
    })
    await gate.get('.gate-card .action-button.primary').trigger('click')
    expect(gate.text()).toContain('已接受本地声明')
    expect(gate.emitted('previewAction')?.at(-1)?.[0]).toMatchObject({ kind: 'gate' })

    const wheel = mount(MarketingLandingPageRenderer, {
      props: { document: templateFor('BP-10').pageDocument, preview: true },
    })
    await wheel.get('.wheel-card .action-button.primary').trigger('click')
    expect(wheel.text()).toContain('结果：')
    expect(wheel.emitted('previewAction')?.at(-1)?.[0]).toMatchObject({ kind: 'gamification' })
  })
})
