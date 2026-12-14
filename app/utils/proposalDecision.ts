export async function runProposalDecisionAfterSave(
  saveArticle: () => Promise<boolean>,
  submitDecision: () => Promise<void>,
) {
  if (!await saveArticle()) return false
  await submitDecision()
  return true
}
