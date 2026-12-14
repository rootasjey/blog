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
    let finishDecision!: () => void
    const pendingDecision = new Promise<void>((resolve) => { finishDecision = resolve })
    let markDecisionStarted!: () => void
    const decisionStarted = new Promise<void>((resolve) => { markDecisionStarted = resolve })
    let editorLocked = false
    let decisionSubmitted = false
    const decision = async () => { decisionSubmitted = true; markDecisionStarted(); await pendingDecision }

    const result = runProposalDecisionAfterSave(
      async () => { editorLocked = true; return save },
      decision,
      () => true,
      () => { editorLocked = false },
    )
    expect(decisionSubmitted).toBe(false)
    expect(editorLocked).toBe(true)
    finishSave(true)
    await decisionStarted
    expect(decisionSubmitted).toBe(true)
    expect(editorLocked).toBe(true)
    finishDecision()
    await expect(result).resolves.toBe('submitted')
    expect(decisionSubmitted).toBe(true)
    expect(editorLocked).toBe(false)
  })

  it('does not submit a decision if saving the article fails', async () => {
    let decisionSubmitted = false
    const result = await runProposalDecisionAfterSave(
      async () => false,
      async () => { decisionSubmitted = true },
    )

    expect(result).toBe('save-failed')
    expect(decisionSubmitted).toBe(false)
  })

  it('keeps an unfinished proposal draft by blocking an approval', async () => {
    let saveCalled = false
    let decisionSubmitted = false
    const result = await runProposalDecisionAfterSave(
      async () => { saveCalled = true; return true },
      async () => { decisionSubmitted = true },
      () => false,
    )

    expect(result).toBe('blocked')
    expect(saveCalled).toBe(false)
    expect(decisionSubmitted).toBe(false)
  })
})
