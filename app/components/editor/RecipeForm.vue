<script setup lang="ts">
import { recipeSchema, type Recipe } from '~~/shared/recipe'
const props = defineProps<{ initial?: Recipe }>()
const emit = defineEmits<{ apply: [recipe: Recipe]; cancel: [] }>()
const draft = ref<Recipe>(
  props.initial
    ? JSON.parse(JSON.stringify(props.initial))
    : {
        servings: 2,
        prep: 0,
        cook: 0,
        note: '',
        ingredients: [{ name: '' }],
        steps: [{ title: '', text: '' }],
      },
)
const root = ref<HTMLElement>()
const attempted = ref(false)
const validation = computed(() => recipeSchema.safeParse(draft.value))
const firstError = computed(() => {
  if (!attempted.value) return
  const issue = validation.value.error?.issues[0]
  if (!issue) return
  const [group, index, field] = issue.path
  const labels: Record<string, string> = {
    servings: 'Indique un nombre entier de portions entre 1 et 10 000.',
    prep: 'Indique la préparation en minutes entières, de 0 à 525 600.',
    cook: 'Indique la cuisson en minutes entières, de 0 à 525 600.',
    quantity: 'La quantité doit être positive et ne pas dépasser 1 000 000.',
    unit: 'Limite l’unité à 40 caractères.',
    name: 'Renseigne le nom ou le texte libre (240 caractères maximum).',
    title: 'Renseigne le titre (200 caractères maximum).',
    text: 'Ajoute les instructions (5 000 caractères maximum).',
    note: 'Limite la note à 2 000 caractères.',
  }
  const prefix =
    typeof index === 'number'
      ? (group === 'steps' ? 'Étape ' : 'Ingrédient ') + (index + 1) + ' — '
      : ''
  return {
    path: issue.path.join('.'),
    message:
      prefix + (labels[String(field ?? group)] ?? 'Vérifie cette ligne.'),
  }
})
function focusField(path: string) {
  nextTick(() =>
    root.value?.querySelector<HTMLElement>(`[data-field="${path}"]`)?.focus(),
  )
}
function addIngredient() {
  if (draft.value.ingredients.length >= 200) return
  draft.value.ingredients.push({ name: '' })
  focusField(
    'ingredients.' + (draft.value.ingredients.length - 1) + '.quantity',
  )
}
function addStep() {
  if (draft.value.steps.length >= 100) return
  draft.value.steps.push({ title: '', text: '' })
  focusField('steps.' + (draft.value.steps.length - 1) + '.title')
}
function setQuantity(item: Recipe['ingredients'][number], event: Event) {
  const input = event.target as HTMLInputElement
  item.quantity = input.value === '' ? undefined : input.valueAsNumber
}
function apply() {
  attempted.value = true
  const result = validation.value
  if (result.success) emit('apply', result.data)
  else if (firstError.value) focusField(firstError.value.path)
}
function move<T>(items: T[], i: number, delta: number) {
  const target = i + delta
  if (target >= 0 && target < items.length)
    items.splice(target, 0, ...items.splice(i, 1))
}
type Group = 'ingredients' | 'steps'
const drag = ref<{ group: Group; from: number; to: number; pointer: number }>()
function startDrag(e: PointerEvent, group: Group, from: number) {
  if (!e.isPrimary || e.button !== 0 || drag.value) return
  const handle = e.currentTarget as HTMLElement
  handle.setPointerCapture(e.pointerId)
  handle.focus({ preventScroll: true })
  drag.value = { group, from, to: from, pointer: e.pointerId }
}
function trackDrag(e: PointerEvent) {
  const d = drag.value
  if (!d || d.pointer !== e.pointerId || !root.value) return
  const rows = root.value.querySelectorAll<HTMLElement>(
    '[data-list="' + d.group + '"]',
  )
  const target = Array.from(rows).findIndex((row) => {
    const rect = row.getBoundingClientRect()
    return e.clientY < rect.top + rect.height / 2
  })
  const slot = target < 0 ? rows.length : target
  d.to = slot > d.from ? slot - 1 : slot
  if (e.clientY < 48 || e.clientY > window.innerHeight - 48)
    window.scrollBy(0, e.clientY < 48 ? -16 : 16)
}
function drop(e: PointerEvent) {
  const d = drag.value
  if (!d || d.pointer !== e.pointerId) return
  drag.value = undefined
  if (d.from === d.to) return
  if (d.group === 'ingredients')
    move(draft.value.ingredients, d.from, d.to - d.from)
  else move(draft.value.steps, d.from, d.to - d.from)
  nextTick(() =>
    root.value
      ?.querySelectorAll<HTMLButtonElement>(
        '[data-list="' + d.group + '"] .grip',
      )
      [d.to]?.focus(),
  )
}
function dragClass(group: Group, i: number) {
  const d = drag.value
  if (!d || d.group !== group) return
  if (i === d.from) return 'dragging'
  if (i === d.to) return d.to < d.from ? 'insert-before' : 'insert-after'
}
</script>
<template>
  <section
    ref="root"
    class="recipe-form"
    aria-label="Éditer la recette"
    @keydown.stop
    @mousedown.stop
    @pointermove="trackDrag"
    @pointerup="drop"
    @pointercancel="drag = undefined"
    @lostpointercapture="drag = undefined"
    @keydown.esc="drag = undefined"
  >
    <header>
      <strong>{{
        initial ? 'Modifier la recette' : 'Nouvelle recette'
      }}</strong>
      <small v-if="draft.prep || draft.cook"
        >{{ Number(draft.prep) + Number(draft.cook) }} min au total</small
      >
    </header>
    <div class="row">
      <label
        >Portions<input
          type="number"
          min="1"
          data-field="servings"
          v-model.number="draft.servings"
      /></label>
      <label
        >Préparation (min)<input
          type="number"
          min="0"
          data-field="prep"
          v-model.number="draft.prep"
      /></label>
      <label
        >Cuisson (min)<input
          type="number"
          min="0"
          data-field="cook"
          v-model.number="draft.cook"
      /></label>
    </div>
    <strong class="heading">Ingrédients</strong>
    <p>
      Pour « sel à volonté », laisse la quantité et l’unité vides. Entrée dans
      le nom ajoute une ligne.
    </p>
    <div
      class="row ingredient"
      v-for="(item, i) in draft.ingredients"
      :key="i"
      data-list="ingredients"
      :class="dragClass('ingredients', i)"
    >
      <button
        type="button"
        class="grip"
        :disabled="draft.ingredients.length < 2"
        :aria-label="`Déplacer l’ingrédient ${i + 1}`"
        title="Glisser pour déplacer"
        @pointerdown.stop.prevent="startDrag($event, 'ingredients', i)"
      >
        ⠿
      </button>
      <input
        class="short"
        type="number"
        step="any"
        min="0"
        placeholder="Qté"
        :data-field="`ingredients.${i}.quantity`"
        aria-label="Quantité"
        :value="item.quantity"
        @input="setQuantity(item, $event)"
      />
      <input
        class="short"
        :data-field="`ingredients.${i}.unit`"
        v-model="item.unit"
        placeholder="Unité"
        aria-label="Unité"
      />
      <input
        :data-field="`ingredients.${i}.name`"
        v-model="item.name"
        placeholder="Nom ou texte libre"
        @keydown.enter.prevent="addIngredient"
        aria-label="Nom ou texte libre"
      />
      <button
        type="button"
        :disabled="!i"
        @click="move(draft.ingredients, i, -1)"
        aria-label="Monter cet ingrédient"
      >
        ↑</button
      ><button
        type="button"
        :disabled="i === draft.ingredients.length - 1"
        @click="move(draft.ingredients, i, 1)"
        aria-label="Descendre cet ingrédient"
      >
        ↓
      </button>
      <button
        type="button"
        :disabled="draft.ingredients.length === 1"
        @click="draft.ingredients.splice(i, 1)"
        aria-label="Retirer cet ingrédient"
      >
        ×
      </button>
    </div>
    <button
      type="button"
      :disabled="draft.ingredients.length >= 200"
      @click="addIngredient"
    >
      + Ingrédient
    </button>
    <strong class="heading">Préparation</strong>
    <div
      v-for="(step, i) in draft.steps"
      :key="i"
      data-list="steps"
      :class="dragClass('steps', i)"
    >
      <div class="row step">
        <button
          type="button"
          class="grip"
          :disabled="draft.steps.length < 2"
          :aria-label="`Déplacer l’étape ${i + 1}`"
          title="Glisser pour déplacer"
          @pointerdown.stop.prevent="startDrag($event, 'steps', i)"
        >
          ⠿
        </button>
        <small>{{ i + 1 }}</small>
        <input
          :data-field="`steps.${i}.title`"
          v-model="step.title"
          :placeholder="'Étape ' + (i + 1)"
          aria-label="Titre de l’étape"
        />
        <button
          type="button"
          :disabled="!i"
          @click="move(draft.steps, i, -1)"
          aria-label="Monter cette étape"
        >
          ↑</button
        ><button
          type="button"
          :disabled="i === draft.steps.length - 1"
          @click="move(draft.steps, i, 1)"
          aria-label="Descendre cette étape"
        >
          ↓
        </button>
        <button
          type="button"
          :disabled="draft.steps.length === 1"
          @click="draft.steps.splice(i, 1)"
          aria-label="Retirer cette étape"
        >
          ×
        </button>
      </div>
      <textarea
        :data-field="`steps.${i}.text`"
        v-model="step.text"
        placeholder="Instructions"
        aria-label="Instructions"
      ></textarea>
    </div>
    <button
      type="button"
      :disabled="draft.steps.length >= 100"
      @click="addStep"
    >
      + Étape
    </button>
    <label
      >Note du carnet<textarea data-field="note" v-model="draft.note" />
    </label>
    <p v-if="firstError" role="alert">{{ firstError.message }}</p>
    <div class="row actions">
      <button type="button" @click="apply">Appliquer à l’article</button>
      <button type="button" @click="emit('cancel')">Annuler</button>
    </div>
  </section>
</template>
<style scoped>
.recipe-form {
  container-type: inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  padding: 20px;
  border: 1px solid #8886;
  border-radius: 16px;
  font: 15px/1.5 system-ui;
  text-align: left;
}
.row {
  display: flex;
  align-items: end;
  gap: 6px;
  flex-wrap: wrap;
}
label,
input {
  flex: 1;
  min-width: 0;
}
input,
textarea,
button {
  padding: 9px;
  border: 1px solid #8887;
  border-radius: 8px;
  color: inherit;
  background: transparent;
  font: inherit;
}
input,
textarea {
  width: 100%;
}
.short {
  flex: 0 1 74px;
  min-width: 60px;
}
button {
  cursor: pointer;
  justify-self: start;
}
button:disabled {
  opacity: 0.35;
}
button:hover:not(:disabled) {
  background: #8882;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 20px;
}
small {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.heading,
.actions {
  border-top: 1px solid #8885;
  padding-top: 18px;
  margin-top: 8px;
}
.heading {
  font-size: 18px;
}
.recipe-form p {
  margin: 0;
  font: inherit;
  font-size: 14px;
}
.recipe-form [role='alert'] {
  border-left: 3px solid #cd4935;
  padding-left: 12px;
}
.row button {
  min-width: 36px;
}
.step {
  align-items: center;
  margin-bottom: 8px;
}
textarea {
  min-height: 84px;
  resize: vertical;
}
.actions button:first-child {
  background: #52663c;
  color: white;
  border-color: transparent;
}
.actions button:first-child:hover {
  background: #40522b;
}
button:disabled {
  cursor: default;
}
:is(input, textarea, button):focus-visible {
  outline: 2px solid #829661;
  outline-offset: 2px;
}
.row .grip {
  touch-action: none;
  user-select: none;
  cursor: grab;
  border: none;
  min-width: 24px;
  padding: 4px;
  font-size: 21px;
}
.grip:disabled {
  cursor: default;
}
.dragging {
  opacity: 0.55;
}
.dragging .grip {
  cursor: grabbing;
}
.insert-before {
  box-shadow: 0 -3px #829661;
}
.insert-after {
  box-shadow: 0 3px #829661;
}
@container (max-width: 510px) {
  .ingredient,
  .step {
    display: grid;
    grid-template-columns: 24px 1fr 1fr repeat(3, 32px);
  }
  .ingredient input:nth-of-type(3) {
    grid-row: 2;
    grid-column: 1/-1;
  }
  .short {
    min-width: 0;
  }
  .step {
    grid-template-columns: 24px auto 1fr repeat(3, 32px);
  }
  .row button:not(.grip) {
    min-width: 32px;
    padding-inline: 4px;
  }
  .row label {
    flex-basis: 100%;
  }
  input,
  textarea {
    font-size: 16px;
  }
}
</style>
