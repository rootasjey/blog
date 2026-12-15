export type PostsTab = 'published' | 'drafts' | 'archived'

export function resolvePostsTab(activeTab: PostsTab, isAdmin: boolean): PostsTab {
  return isAdmin ? activeTab : 'published'
}

export function getAdminPostsListToLoad(isAdmin: boolean, activeTab: PostsTab): 'drafts' | 'archived' | null {
  if (!isAdmin || activeTab === 'published') return null
  return activeTab
}
