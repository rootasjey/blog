import { describe, expect, it, vi } from 'vitest'
import { fetchAllPages } from '../../../../app/utils/fetchAllPages'

describe('fetchAllPages', () => {
  it('continues past a full first page and includes older results', async () => {
    const firstPage = Array.from({ length: 50 }, (_, index) => `recent-${index}`)
    const fetchPage = vi.fn(async (page: number) => page === 2 ? ['older-post'] : [])

    const result = await fetchAllPages(firstPage, fetchPage)

    expect(fetchPage).toHaveBeenCalledExactlyOnceWith(2)
    expect(result).toHaveLength(51)
    expect(result.at(-1)).toBe('older-post')
  })
})
