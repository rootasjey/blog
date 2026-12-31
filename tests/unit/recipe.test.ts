import { describe, expect, it } from 'vitest'
import {
  splitRecipeArticle,
  formatPortions,
  formatRecipe,
  recipeBlocks,
  recipeSchema,
} from '../../shared/recipe'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { RecipeBlock } from '../../app/components/editor/Recipe'
import { resolveSiteProfile } from '../../shared/site-profiles'

const recipe = {
  servings: 2,
  prep: 5,
  cook: 10,
  ingredients: [
    { quantity: 1.5, unit: 'kg', name: 'de pommes' },
    { name: 'Sel à volonté' },
  ],
  steps: [{ title: 'Cuire', text: 'Faire cuire dix minutes.' }],
  note: 'Servir chaud.',
}

describe('Recettes', () => {
  it('preserves prose around the recipe and leaves ordinary articles alone', () => {
    const intro = { type: 'paragraph' }
    const end = { type: 'blockquote' }
    const block = { type: 'recipe', attrs: { recipe } }
    expect(splitRecipeArticle({ content: [intro, block, end] })).toMatchObject({
      time: '15 min',
      before: { content: [intro] },
      after: { content: [end] },
    })
    expect(splitRecipeArticle({ content: [intro] })).toBeUndefined()
    expect(
      splitRecipeArticle({ content: [{ type: 'recipe' }] }),
    ).toBeUndefined()
  })
  it('is optional and profile specific', () => {
    expect(resolveSiteProfile('journal').features.recipes).toBe(true)
    expect(resolveSiteProfile('corpinot').features.recipes).toBeFalsy()
    expect(
      recipeBlocks({ type: 'doc', content: [{ type: 'paragraph' }] }),
    ).toEqual([])
  })
  it('formats structured and free ingredients and rejects invalid quantities', () => {
    expect(formatRecipe(recipeSchema.parse(recipe))).toMatchObject({
      time: '15 min',
      ingredients: ['1,5 kg de pommes', 'Sel à volonté'],
    })
    expect(
      recipeSchema.safeParse({
        ...recipe,
        ingredients: [{ name: 'sel', quantity: -1 }],
      }).success,
    ).toBe(false)
    expect(recipeSchema.safeParse({ ...recipe, steps: [] }).success).toBe(false)
  })
  it('round trips a recipe embedded between paragraphs in Tiptap', () => {
    const editor = new Editor({
      extensions: [StarterKit, RecipeBlock],
      content: '<p>Avant</p><p>Après</p>',
    })
    try {
      editor.commands.insertContentAt(7, { type: 'recipe', attrs: { recipe } })
      const doc = JSON.parse(JSON.stringify(editor.getJSON()))
      editor.commands.setContent(doc)
      expect(recipeBlocks(editor.getJSON())).toEqual([recipe])
      expect(editor.getText()).toContain('Après')
      editor.commands.setContent(editor.getHTML())
      expect(recipeBlocks(editor.getJSON())).toEqual([recipe])
    } finally {
      editor.destroy()
    }
  })
})

import { mountSuspended } from '@nuxt/test-utils/runtime'
import { vi } from 'vitest'
import PostEditor from '../../app/components/editor/PostEditor.vue'
import PostViewer from '../../app/components/editor/PostViewer.vue'

it('offers the recipe form only on the enabled profile and renders the editor JSON', async () => {
  const editor = await mountSuspended(PostEditor, {
    global: { stubs: { EditorBubbleMenu: true } },
    props: { content: { type: 'doc', content: [{ type: 'paragraph' }] } },
  })
  try {
    await vi.waitFor(() =>
      expect(editor.find('.ProseMirror').exists()).toBe(true),
    )
    const add = editor.findAll('button').find((b) => b.text() === '+ Recette')
    if (process.env.ENEID_SITE_PROFILE !== 'journal') {
      expect(add).toBeUndefined()
      return
    }
    await add!.trigger('click')
    const form = editor.find('.recipe-form')
    await form.get('[aria-label="Nom ou texte libre"]').setValue('2 pommes')
    await form.get('[aria-label="Titre de l’étape"]').setValue('Découper')
    await form.get('textarea').setValue('Couper en dés.')
    await form
      .findAll('button')
      .find((b) => b.text().includes('Appliquer'))!
      .trigger('click')
    await vi.waitFor(() =>
      expect(editor.text()).toContain('Modifier la recette'),
    )
    await editor
      .findAll('button')
      .find((b) => b.text() === 'Modifier la recette')!
      .trigger('click')
    const edit = editor.get('.recipe-form')
    const name = edit.get('[aria-label="Nom ou texte libre"]')
    expect((name.element as HTMLInputElement).value).toBe('2 pommes')
    await name.setValue('3 pommes')
    await edit
      .findAll('button')
      .find((b) => b.text().includes('Appliquer'))!
      .trigger('click')
    await vi.waitFor(() => expect(editor.text()).toContain('3 pommes'))
    const doc = editor.emitted('update:content')!.at(-1)![0] as object
    expect(recipeBlocks(doc)).toHaveLength(1)
    const viewer = await mountSuspended(PostViewer, {
      props: { content: JSON.parse(JSON.stringify(doc)) },
    })
    try {
      await vi.waitFor(() => expect(viewer.text()).toContain('3 pommes'))
      expect(viewer.text()).not.toContain('Modifier la recette')
      await viewer.get('input[type=checkbox]').setValue(true)
      expect(viewer.emitted('update:content')).toBeUndefined()
    } finally {
      viewer.unmount()
    }
  } finally {
    editor.unmount()
  }
})

import RecipeForm from '../../app/components/editor/RecipeForm.vue'

it('validates and reorders ingredient lines without mutating the original recipe', async () => {
  const form = await mountSuspended(RecipeForm, { props: { initial: recipe } })
  try {
    await form
      .get('[data-field="ingredients.1.name"]')
      .trigger('keydown', { key: 'Enter' })
    const apply = form.get('.actions button')
    await apply.trigger('click')
    expect(form.get('[role=alert]').text()).toContain('Ingrédient 3')
    expect(form.emitted('apply')).toBeUndefined()
    await form.get('[data-field="ingredients.2.name"]').setValue('Cannelle')
    await form.get('[aria-label="Descendre cet ingrédient"]').trigger('click')
    await apply.trigger('click')
    expect(form.emitted('apply')?.[0]?.[0]).toMatchObject({
      ingredients: [
        { name: 'Sel à volonté' },
        { name: 'de pommes' },
        { name: 'Cannelle' },
      ],
    })
    expect(recipe.ingredients).toHaveLength(2)
  } finally {
    form.unmount()
  }
})

it('scales from the original quantities and preserves free text', () => {
  const source = {
    ...recipe,
    ingredients: [...recipe.ingredients, { name: '2 pincées de sel' }],
  }
  expect(formatPortions(source, 1)).toEqual({
    servings: '1 personne',
    ingredients: ['¾ kg de pommes', 'Sel à volonté', '2 pincées de sel'],
  })
  expect(formatPortions(source, 4).ingredients[0]).toBe('3 kg de pommes')
  expect(formatPortions(source).ingredients[0]).toBe('1,5 kg de pommes')
})
