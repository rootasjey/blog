import { Table } from '@tiptap/extension-table'

export type TableBorderStyle = 'auto' | 'horizontal' | 'vertical'

function isTableBorderStyle(value: unknown): value is TableBorderStyle {
  return value === 'auto' || value === 'horizontal' || value === 'vertical'
}

export const TableWithAppearance = Table.extend({
  addAttributes() {
    const parentAttributes = (this as any).parent?.() ?? {}

    return {
      ...parentAttributes,
      borderStyle: {
        default: 'auto',
        parseHTML: (element: HTMLElement): TableBorderStyle => {
          const value = element.getAttribute('data-border-style')
          return isTableBorderStyle(value) ? value : 'auto'
        },
        renderHTML: (attributes: Record<string, unknown>) => ({
          'data-border-style': isTableBorderStyle(attributes.borderStyle) ? attributes.borderStyle : 'auto',
        }),
      },
    }
  },
})
