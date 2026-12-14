import { describe, expect, it } from 'vitest'
import { runProposalDecisionAfterSave } from '~/utils/proposalDecision'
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

describe('runProposalDecisionAfterSave', () => {
  it('waits for the pending article save before submitting a decision', async () => {
    let finishSave!: (saved: boolean) => void
    const save = new Promise<boolean>((resolve) => { finishSave = resolve })
    let decisionSubmitted = false
    const decision = async () => { decisionSubmitted = true }

    const result = runProposalDecisionAfterSave(() => save, decision)
    expect(decisionSubmitted).toBe(false)
    finishSave(true)
    await expect(result).resolves.toBe(true)
    expect(decisionSubmitted).toBe(true)
  })

  it('does not submit a decision if saving the article fails', async () => {
    let decisionSubmitted = false
    const result = await runProposalDecisionAfterSave(
      async () => false,
      async () => { decisionSubmitted = true },
    )

    expect(result).toBe(false)
    expect(decisionSubmitted).toBe(false)
  })
})
