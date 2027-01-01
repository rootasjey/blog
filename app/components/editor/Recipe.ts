import { Node } from '@tiptap/core'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import RecipeNodeView from './RecipeNodeView.vue'
import { recipeSchema } from '~~/shared/recipe'

export const RecipeBlock = Node.create({
  name: 'recipe',
  group: 'block',
  atom: true,
  addAttributes: () => ({ recipe: { default: null, rendered: false } }),
  parseHTML() {
    return [
      {
        tag: 'figure[data-recipe]',
        getAttrs(el) {
          try {
            return {
              recipe: recipeSchema.parse(JSON.parse(el.dataset.recipe!)),
            }
          } catch {
            return false
          }
        },
      },
    ]
  },
  renderHTML({ node }) {
    return [
      'figure',
      { 'data-recipe': JSON.stringify(node.attrs.recipe) },
      'Recette',
    ]
  },
  addNodeView: () => VueNodeViewRenderer(RecipeNodeView),
})
