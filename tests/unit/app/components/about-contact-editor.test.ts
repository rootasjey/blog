import { describe, expect, it } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import AboutPageEditor from '../../../../app/components/AboutPageEditor.vue'
import { DEFAULT_ABOUT_PAGE_CONTENT } from '../../../../shared/types/public-page-content'

mockNuxtImport('useI18n', () => () => ({ $getLocale: () => 'fr' }))

describe('contact editor', () => {
  it('only lets an administrator open the editor', async () => {
    const wrapper = await mountSuspended(AboutPageEditor, {
      props: { content: structuredClone(DEFAULT_ABOUT_PAGE_CONTENT), isAdmin: false, isEditMode: true, contactOnly: true },
      global: { stubs: { Teleport: true } },
    })
    try {
      wrapper.vm.openEditor()
      await wrapper.vm.$nextTick()
      expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    } finally { wrapper.unmount() }
  })

  it('limits the contact editor to contact fields without mutating its input', async () => {
    const original = structuredClone(DEFAULT_ABOUT_PAGE_CONTENT)
    const wrapper = await mountSuspended(AboutPageEditor, {
      props: { content: original, isAdmin: true, isEditMode: true, contactOnly: true },
      global: { stubs: { Teleport: true, StaticRichTextEditor: true } },
    })
    try {
      wrapper.vm.openEditor()
      await wrapper.vm.$nextTick()
      expect(wrapper.text()).toContain('Modifier le contact')
      expect(wrapper.text()).not.toContain('Introduction')
      await wrapper.get('input').setValue('Nous contacter')
      expect(wrapper.text()).toContain('Enregistrer')
      expect(original.fr.contactHeading).toBe(DEFAULT_ABOUT_PAGE_CONTENT.fr.contactHeading)
      expect(original.fr.intro).toEqual(DEFAULT_ABOUT_PAGE_CONTENT.fr.intro)
    } finally { wrapper.unmount() }
  })
})
