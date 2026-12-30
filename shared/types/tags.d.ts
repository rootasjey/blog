import type { TagTranslations } from '../utils/tag-localization'

/**
 * Tag structure used in the API.
 * This is used in the API response and in the Post type.
 * It includes the tag's ID, name, category, optional icon, and timestamps.
 */
export type ApiTag = TagTranslations & {
  id: number
  name: string
  category: string
  description: string
  icon?: string | null
  icon_svg?: string | null
  color?: string | null
  created_at: string
  updated_at: string
  count?: number
}

/**
 * Tag structure used in the UI.
 * This is used in the Post type and in the UI components.
 * It includes the tag's name and an optional category.
 */
export type Tag = TagTranslations & {
  name: string
  category?: string
  description?: string
  icon?: string | null
  icon_svg?: string | null
  color?: string | null
}

export interface TagWithUsage extends ApiTag {
  count: number
  isUsed: boolean
}

export interface TagStats {
  total: number
  custom: number
}

export interface TagUsageStats {
  total: number
  used: number
  unused: number
  categories: number
}
