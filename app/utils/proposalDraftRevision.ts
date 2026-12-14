export function reconcileProposalDraftRevision(
  draftArticle: Record<string, unknown>,
  currentArticle: Record<string, unknown>,
  draftBaseRevision: number,
  currentRevision: number,
) {
  if (currentRevision === draftBaseRevision) {
    return { baseRevision: draftBaseRevision, conflict: false }
  }

  if (JSON.stringify(draftArticle) === JSON.stringify(currentArticle)) {
    return { baseRevision: currentRevision, conflict: false }
  }

  return { baseRevision: draftBaseRevision, conflict: true }
}
