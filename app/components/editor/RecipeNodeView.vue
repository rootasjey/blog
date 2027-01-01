<script setup lang="ts">
import { NodeViewWrapper, nodeViewProps } from '@tiptap/vue-3'
import { formatRecipe, recipeSchema, type Recipe } from '~~/shared/recipe'
import RecipeForm from './RecipeForm.vue'
import RecipeSheet from '../gastronomie/RecipeSheet.vue'
const props = defineProps(nodeViewProps)
const editing = ref(false)
const data = computed(
  () => recipeSchema.safeParse(props.node.attrs.recipe).data,
)
function update(recipe: Recipe) {
  props.updateAttributes({ recipe })
  editing.value = false
}
</script>
<template>
  <NodeViewWrapper contenteditable="false">
    <RecipeForm
      v-if="editor.isEditable && editing"
      :initial="data"
      @apply="update"
      @cancel="editing = false"
    />
    <template v-else>
      <button type="button" v-if="editor.isEditable" @click="editing = true">
        Modifier la recette
      </button>
      <template v-if="data">
        <p>
          {{ formatRecipe(data).servings }} · Préparation {{ data.prep }} min ·
          Cuisson {{ data.cook }} min
        </p>
        <RecipeSheet :recipe="formatRecipe(data)" />
      </template>
    </template>
  </NodeViewWrapper>
</template>
