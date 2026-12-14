import { describe, expect, it } from 'vitest'
import { reconcileProposalDraftRevision } from '~/utils/proposalDraftRevision'

describe('reconcileProposalDraftRevision', () => {
  it('keeps an edited proposal draft and reports the delayed article save conflict', () => {
    const draft = { type: 'doc', content: [{ type: 'paragraph', text: 'proposal edit' }] }
    const savedArticle = { type: 'doc', content: [{ type: 'paragraph', text: 'owner edit' }] }

    expect(reconcileProposalDraftRevision(draft, savedArticle, 4, 5)).toEqual({
      baseRevision: 4,
      conflict: true,
    })
    expect(draft.content[0]?.text).toBe('proposal edit')
  })

  it('advances the base when the draft still matches the article', () => {
    const article = { type: 'doc', content: [{ type: 'paragraph', text: 'unchanged' }] }

    expect(reconcileProposalDraftRevision(article, structuredClone(article), 4, 5)).toEqual({
      baseRevision: 5,
      conflict: false,
    })
  })
})
