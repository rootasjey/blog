import { describe, expect, it } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import PostEditorToolbar from '../../../../app/components/editor/PostEditorToolbar.vue'

mockNuxtImport('useI18n', () => () => ({ $ts: (key: string) => key }))

describe('post editor review tools', () => {
  it('keeps history available and signals pending proposals only when present', async () => {
    const toolbar = await mountSuspended(PostEditorToolbar, {
      props: {
        status: 'draft',
        languageOptions: [],
        postLanguage: 'fr',
        hasCover: false,
        uploadingCover: false,
        exportingZip: false,
        canUndo: false,
        canRedo: false,
        showProposals: false,
        pendingProposals: 0,
      },
      global: { stubs: { NDropdownMenu: { name: 'MenuStub', props: ['items'], template: '<div><slot /></div>' } } },
    })

    const menu = toolbar.findAllComponents({ name: 'MenuStub' }).at(-1)!
    const items = () => menu.props('items') as { label: string, onSelect: () => void }[]
    const proposals = () => items().find(item => item.label.includes('proposalsTitle'))
    const trigger = toolbar.get('#post-editor-more-actions')

    expect(proposals()).toBeUndefined()
    items().find(item => item.label.endsWith('.history'))!.onSelect()
    expect(toolbar.emitted('open-history')).toHaveLength(1)

    await toolbar.setProps({ showProposals: true, pendingProposals: 2 })
    expect(trigger.classes()).toContain('has-pending-proposals')
    expect(proposals()?.label).toContain('(2)')
    proposals()!.onSelect()
    expect(toolbar.emitted('open-proposals')).toHaveLength(1)

    await toolbar.setProps({ pendingProposals: 0 })
    expect(trigger.classes()).not.toContain('has-pending-proposals')
    expect(proposals()?.label).toBe('pages.postEditor.proposalsTitle')
    toolbar.unmount()
  })
})
