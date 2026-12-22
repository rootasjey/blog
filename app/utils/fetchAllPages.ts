export async function fetchAllPages<T>(
  firstPage: T[],
  fetchPage: (page: number) => Promise<T[]>,
  pageSize = 50,
): Promise<T[]> {
  const items = [...firstPage]
  let page = 2
  let currentPage = firstPage

  while (currentPage.length === pageSize) {
    currentPage = await fetchPage(page)
    items.push(...currentPage)
    page += 1
  }

  return items
}
