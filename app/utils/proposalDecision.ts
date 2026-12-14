export async function runProposalDecisionAfterSave(
  prepareDecision: () => Promise<boolean>,
  submitDecision: () => Promise<void>,
  canSubmit: () => boolean = () => true,
  finishDecision: () => void = () => {},
): Promise<'blocked' | 'save-failed' | 'submitted'> {
  if (!canSubmit()) return 'blocked'
  try {
    if (!await prepareDecision()) return 'save-failed'
    await submitDecision()
    return 'submitted'
  } finally {
    finishDecision()
  }
}
