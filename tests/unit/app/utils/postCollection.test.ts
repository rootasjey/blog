import { describe, expect, it } from 'vitest'
import { getAdminPostsListToLoad, resolvePostsTab } from '../../../../app/utils/postCollection'

describe('resolvePostsTab', () => {
  it.each(['drafts', 'archived'] as const)('uses the published tab for anonymous visitors when %s is persisted', (activeTab) => {
    expect(resolvePostsTab(activeTab, false)).toBe('published')
  })

  it.each(['published', 'drafts', 'archived'] as const)('preserves the %s tab for administrators', (activeTab) => {
    expect(resolvePostsTab(activeTab, true)).toBe(activeTab)
  })
})

describe('getAdminPostsListToLoad', () => {
  it.each(['drafts', 'archived'] as const)('does not request %s for anonymous visitors', (activeTab) => {
    expect(getAdminPostsListToLoad(false, activeTab)).toBeNull()
  })

  it('loads the selected private list for administrators', () => {
    expect(getAdminPostsListToLoad(true, 'drafts')).toBe('drafts')
    expect(getAdminPostsListToLoad(true, 'archived')).toBe('archived')
  })

  it('does not request private lists for the published tab', () => {
    expect(getAdminPostsListToLoad(true, 'published')).toBeNull()
  })
})
