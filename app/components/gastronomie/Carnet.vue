<script setup lang="ts">
import type { Post } from '~~/shared/types/post'
import type { splitRecipeArticle } from '~~/shared/recipe'
import { coverRatios, parseCoverLayout, type CoverLayout } from '~~/shared/utils/cover-layout'
import RecipeSheet from './RecipeSheet.vue'
import { formatPortions, quantityLabel } from '~~/shared/recipe'
import { recipeIndex } from '~~/shared/recipe-search'
import useSiteSettings from '~/composables/useSiteSettings'
import entries from './recipes.json'
import salade from './photos/1640777.jpg'
import tartines from './photos/704569.jpg'
import mangue from './photos/1099680.jpg'
import spaghetti from './photos/1279330.jpg'

type Entry = NonNullable<ReturnType<typeof splitRecipeArticle>> & {
  id: string
  title: string
  intro: string
  kind: string
  image: string
  cover: Post['image']
}
const props = defineProps<{ entry?: Entry; staticPage?: boolean }>()

const photos: Record<string, string> = { salade, tartines, mangue, spaghetti }
const examples = entries.map((entry) => ({
  ...entry,
  source: entry,
  ...formatPortions(entry),
  image: photos[entry.id]!,
  layout: null as CoverLayout | null,
  tags: [entry.kind],
  href: '?recette=' + entry.id,
}))
const { settings } = await useSiteSettings()
const { data: published, error: loadError } = await useFetch('/api/recipes')
if (loadError.value) throw createError(loadError.value)
const demo = settings.value.showRecipeExamples === true && !published.value?.length && !props.entry
const recipes = demo ? examples : (published.value ?? [])
const route = useRoute()
const original = computed(
  () =>
    props.entry ??
    (!props.staticPage && demo
      ? examples.find((item) => item.id === route.query.recette)
      : undefined),
)
const portions = ref(1)
const portionDirection = ref(0)
function changePortions(change: number) {
  portionDirection.value = change
  portions.value += change
}
const amounts = computed(() => original.value?.source.ingredients.map((item) =>
  item.quantity == null ? '' : quantityLabel(item.quantity * portions.value / original.value!.source.servings),
) ?? [])
watch(
  original,
  (value) => {
    portionDirection.value = 0
    portions.value = value?.source.servings ?? 1
  },
  { immediate: true },
)
const recipe = computed(
  () =>
    original.value && {
      ...original.value,
      ...formatPortions(original.value.source, portions.value),
    },
)
const scalable = computed(() =>
  original.value?.source.ingredients.some((item) => item.quantity != null),
)
const articleHead = ref<HTMLElement>()
const stickyBar = ref<HTMLElement>()
const articleCover = ref<HTMLElement>()
function goToCover() {
  articleCover.value?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    block: 'start',
  })
}
const showSticky = ref(false)
let lastScroll = 0
let frame = 0
function updateSticky() {
  frame = 0
  const y = Math.max(0, window.scrollY)
  const delta = y - lastScroll
  if (!articleHead.value || articleHead.value.getBoundingClientRect().bottom > 0) {
    showSticky.value = false
    lastScroll = y
    return
  }
  if (Math.abs(delta) < 6) return
  if (delta < 0) showSticky.value = true
  else if (!stickyBar.value?.contains(document.activeElement)) showSticky.value = false
  lastScroll = y
}
function onScroll() {
  if (!frame) frame = requestAnimationFrame(updateSticky)
}
onMounted(() => {
  lastScroll = window.scrollY
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  if (frame) cancelAnimationFrame(frame)
})
watch(() => recipe.value?.id, () => { showSticky.value = false })
function imagePosition(layout: CoverLayout | null | undefined) {
  const valid = parseCoverLayout(layout)
  return valid ? { objectPosition: `${valid.x}% ${valid.y}%` } : undefined
}
const coverLayout = computed(() => parseCoverLayout(props.entry?.cover?.layout))
const featured = recipes[0]
const index = recipeIndex<(typeof recipes)[number]>(recipes)
const { categories } = index
const dialog = ref<HTMLDialogElement>()
const selected = ref(0)
function openSearch() {
  search.value = ''
  selected.value = 0
  dialog.value?.showModal()
}
const filterTrigger = {
  'aria-label': 'Filtrer les recettes',
  una: { comboboxTrigger: 'meri-filter', btnTrailing: 'hidden' },
}
const filterInput = {
  placeholder: 'Chercher une catégorie…',
  'aria-label': 'Chercher une catégorie',
}
const router = useRouter()
const { $getLocale } = useI18n()
const isEnglish = computed(() => $getLocale() === 'en')
function sitePath(path = '') {
  return `${isEnglish.value ? '' : '/fr'}${path || '/'}`
}
const { user, loggedIn, clear: clearSession, fetch: refreshSession } = useUserSession()
const accountError = ref('')
async function logout() {
  accountError.value = ''
  try {
    await $fetch('/api/logout', { method: 'POST' })
    await clearSession()
    await refreshSession()
    await router.push(sitePath())
  } catch {
    accountError.value = isEnglish.value ? 'Sign-out failed. Please try again.' : 'La déconnexion a échoué. Veuillez réessayer.'
  }
}
const accountItems = computed(() => [
  ...(user.value?.role === 'admin'
    ? [{ label: 'Administration', leading: 'i-ph-squares-four', onSelect: () => router.push(sitePath('/admin')) }]
    : []),
  { label: isEnglish.value ? 'My profile' : 'Mon profil', leading: 'i-ph-user-circle', onSelect: () => router.push(sitePath('/profile')) },
  { label: isEnglish.value ? 'Sign out' : 'Déconnexion', leading: 'i-ph-sign-out', onSelect: logout },
])
const category = computed({
  get: () =>
    categories.find((c) => c.value === route.query.categorie) ?? categories[0]!,
  set: (item) => {
    router.replace({
      query: { ...route.query, categorie: item?.value || undefined },
      hash: route.hash,
    })
  },
})
const current = computed(() => category.value.value)
const searchPlaceholder = computed(() => {
  if (current.value) return isEnglish.value ? `Search in ${current.value}…` : `Chercher dans ${current.value}…`
  return isEnglish.value ? 'Recipe, category or ingredient…' : 'Recette, catégorie ou ingrédient…'
})
function recipeLink(href: string) {
  if (!current.value) return href
  return (
    href +
    (href.includes('?') ? '&' : '?') +
    'categorie=' +
    encodeURIComponent(current.value)
  )
}
const search = ref('')
const results = computed(() =>
  current.value ? index.search('', current.value) : recipes.slice(1),
)
const matches = computed(() => index.search(search.value, current.value))
watch(current, () => {
  selected.value = 0
})
function clearCategory() {
  category.value = categories[0]!
  dialog.value?.querySelector('input')?.focus()
}
function move(step: number) {
  const n = matches.value.length
  if (!n) return
  selected.value = (selected.value + step + n) % n
  nextTick(() =>
    document
      .getElementById('match-' + selected.value)
      ?.scrollIntoView({ block: 'nearest' }),
  )
}
function choose() {
  const item = matches.value[selected.value]
  if (item) window.location.assign(recipeLink(item.href))
}
if (!props.staticPage) {
  useHead({
    title: () => recipe.value?.title ?? 'Meriwellness · Le carnet de cuisine',
    meta: demo ? [{ name: 'robots', content: 'noindex, nofollow' }] : [],
  })
}
</script>
<template>
  <div class="carnet">
    <a class="skip" href="#main">{{ isEnglish ? 'Skip to content' : 'Aller au contenu' }}</a>
    <header class="top wrap">
      <nav v-if="recipe || staticPage" class="return">
        <a :href="recipeLink(sitePath())" :aria-label="isEnglish ? 'Back to home' : 'Retour à l’accueil'"
          >← {{ isEnglish ? 'Home' : 'Accueil' }}</a
        >
      </nav>
      <nav v-else>
        <a :href="sitePath()">{{ isEnglish ? 'Home' : 'Accueil' }}</a><a :href="`${sitePath()}#recettes`">{{ isEnglish ? 'Recipes' : 'Recettes' }}</a>
      </nav>
      <a class="brand" :href="sitePath()">Meriwellness</a>
      <div class="top-actions">
        <button
          type="button"
          :aria-label="isEnglish ? 'Search' : 'Rechercher'"
          aria-haspopup="dialog"
          @click="openSearch"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="M15 15L22 22" />
          </svg>
        </button>
        <NDropdownMenu v-if="loggedIn" :items="accountItems" :_dropdownMenuContent="{ class: 'site-header-user-menu', align: 'end' }">
          <NButton btn="~" class="account-trigger" :aria-label="isEnglish ? 'User menu' : 'Menu utilisateur'">
            <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
              <circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" />
            </svg>
          </NButton>
        </NDropdownMenu>
      </div>
    </header>
    <p v-if="accountError" class="account-error wrap" role="alert">{{ accountError }}</p>
    <dialog
      ref="dialog"
      :aria-label="isEnglish ? 'Recipe search' : 'Recherche de recettes'"
      @click.self="dialog?.close()"
    >
      <div class="panel">
        <div class="query">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="M15 15L22 22" /></svg
          ><input
            autofocus
            v-model="search"
            type="search"
            role="combobox"
            aria-expanded="true"
            aria-controls="choices"
            :aria-activedescendant="
              matches.length ? 'match-' + selected : undefined
            "
            :aria-label="isEnglish ? 'Search recipes' : 'Rechercher une recette'"
            :placeholder="searchPlaceholder"
            @input="selected = 0"
            @keydown.down.prevent="move(1)"
            @keydown.up.prevent="move(-1)"
            @keydown.enter.prevent="choose"
            @keydown.esc.prevent.stop="dialog?.close()"
          />
          <button :aria-label="isEnglish ? 'Close' : 'Fermer'" @click="dialog?.close()">×</button>
        </div>
        <button
          v-if="current"
          type="button"
          class="scope"
          @click="clearCategory"
        >
          {{ isEnglish ? 'Search all recipes' : 'Rechercher dans toutes les recettes' }}
        </button>
        <div id="choices" role="listbox" :aria-label="isEnglish ? 'Recipes' : 'Recettes'">
          <a
            v-for="(item, i) in matches"
            :key="item.id"
            :id="'match-' + i"
            :href="recipeLink(item.href)"
            role="option"
            :aria-selected="selected === i"
            @mousemove="selected = i"
            ><PostImage
              v-if="item.image.startsWith('/posts/')"
              :src="item.image"
              alt=""
            /><img v-else :src="item.image" alt="" />{{ item.title
            }}<small>{{ item.time }}</small></a
          >
        </div>
        <p v-if="!matches.length" role="status">{{ isEnglish ? 'No recipes found.' : 'Aucune recette trouvée.' }}</p>
      </div>
    </dialog>
    <Transition name="sticky-bar">
      <nav v-if="recipe && showSticky" ref="stickyBar" class="recipe-sticky" aria-label="Recette en cours">
        <div class="sticky-inner">
          <button v-if="recipe.image" type="button" class="sticky-photo" aria-label="Voir la photo de couverture" title="Voir la photo" @click="goToCover">
            <PostImage v-if="entry && recipe.image.startsWith('/posts/')" :src="recipe.image" :alt="''" :style="imagePosition(entry.cover?.layout)" />
            <img v-else :src="recipe.image" alt="" />
          </button>
          <div class="sticky-info">
            <span class="sticky-title">{{ recipe.title }}</span>
            <span v-if="recipe.time" class="sticky-time">{{ recipe.time }}</span>
          </div>
          <div v-if="scalable" class="portions sticky-portions" role="group" aria-label="Nombre de personnes, barre de recette">
            <button type="button" aria-label="Retirer une personne" :disabled="portions <= 1" @click="changePortions(-1)"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4 8h8" /></svg></button>
            <output aria-live="polite"><span :key="portions" class="portion-number" :class="{ 'number-animated': portionDirection }" :style="{ '--direction': portionDirection }">{{ portions }}</span> {{ portions === 1 ? 'personne' : 'personnes' }}</output>
            <button type="button" aria-label="Ajouter une personne" :disabled="portions >= 10000" @click="changePortions(1)"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4 8h8M8 4v8" /></svg></button>
          </div>
          <span v-else class="sticky-serving">{{ recipe.servings }}</span>
        </div>
      </nav>
    </Transition>
    <main id="main">
      <slot v-if="staticPage" />
      <template v-else>
      <p v-if="demo" class="demo-notice" role="note">Recettes et photographies de démonstration</p>
      <article v-if="recipe" :key="recipe.id" class="article">
        <header ref="articleHead" class="article-head">
          <div class="meta serving-line">
            <span>{{
              [recipe.kind, recipe.time].filter(Boolean).join(' · ')
            }}</span>
            <span aria-hidden="true">·</span>
            <div
              v-if="scalable"
              class="portions"
              role="group"
              aria-label="Nombre de personnes"
            >
              <button
                type="button"
                aria-label="Retirer une personne"
                :disabled="portions <= 1"
                @click="changePortions(-1)"
              >
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4 8h8" /></svg>
              </button>
              <output aria-live="polite"><span :key="portions" class="portion-number" :class="{ 'number-animated': portionDirection }" :style="{ '--direction': portionDirection }">{{ portions }}</span> {{ portions === 1 ? 'personne' : 'personnes' }}</output>
              <button
                type="button"
                aria-label="Ajouter une personne"
                :disabled="portions >= 10000"
                @click="changePortions(1)"
              >
                <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4 8h8M8 4v8" /></svg>
              </button>
            </div>
            <span v-else>{{ recipe.servings }}</span>
          </div>
          <h1>{{ recipe.title }}</h1>
          <p v-if="recipe.intro" class="summary">{{ recipe.intro }}</p>
          <a v-if="recipe.image || entry?.before" class="button" href="#recette"
            >Aller à la recette ↓</a
          >
        </header>
        <figure v-if="recipe.image" ref="articleCover" class="article-cover">
          <PostImage
            v-if="entry"
            provider="hubblob"
            class="art"
            :src="recipe.image"
            :style="coverLayout ? { aspectRatio: String(coverRatios[coverLayout.format]), ...imagePosition(coverLayout) } : undefined"
            :alt="entry.cover?.alt || recipe.title"
            :ext="entry.cover?.ext"
            :loop="entry.cover?.loop"
            controls
          />
          <img v-else class="art" :src="recipe.image" alt="" />
        </figure>
        <PostContent
          v-if="entry?.before"
          class="prose-section"
          :content="entry.before"
        />
        <RecipeSheet id="recette" :recipe="recipe" :amounts="amounts" :portion-direction="portionDirection" />
        <PostContent
          v-if="entry?.after"
          class="prose-section"
          :content="entry.after"
        />
      </article>
      <div v-else class="wrap">
        <section class="intro">
          <h1>À table chez Meri</h1>
          <p>Des recettes simples, au fil des saisons.</p>
        </section>
        <a v-if="featured && !current" class="feature" :href="featured.href">
          <span class="crop"
            ><PostImage
              v-if="featured.image.startsWith('/posts/')"
              class="art"
              :src="featured.image"
              :style="imagePosition(featured.layout)"
              alt="" /><img v-else class="art" :src="featured.image" alt=""
          /></span>
          <div>
            <p class="label">{{ featured.kind }}</p>
            <h2>{{ featured.title }}</h2>
            <p>{{ featured.intro }}</p>
          </div></a
        >
        <section id="recettes" aria-label="Recettes">
          <div v-if="recipes.length" class="tools">
            <NCombobox
              v-model="category"
              :items="categories"
              by="value"
              :_combobox-trigger="filterTrigger"
              :_combobox-input="filterInput"
              :una="{ combobox: 'w-auto', comboboxList: 'meri-categories' }"
              text-empty="Aucune catégorie"
            >
              <template #trigger>
                <span>{{ category?.label ?? 'Toutes les recettes' }}</span>
                <svg
                  aria-hidden="true"
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                >
                  <path d="M3 6l5 5 5-5" />
                </svg>
              </template>
              <template #item="{ item, selected: active }">
                <span class="category-row"
                  ><span aria-hidden="true">{{ active ? '✓' : '' }}</span
                  >{{ item.label }}<small>{{ item.count }}</small></span
                >
              </template>
            </NCombobox>
          </div>
          <div class="cards" id="resultats">
            <article v-for="item in results" :key="item.id" class="recipe-card">
              <a
                :href="recipeLink(item.href)"
                class="crop"
                :aria-label="'Ouvrir la recette : ' + item.title"
                ><PostImage
                  v-if="item.image.startsWith('/posts/')"
                  class="art"
                  :src="item.image"
                  :style="imagePosition(item.layout)"
                  alt="" /><img v-else class="art" :src="item.image" alt=""
              /></a>
              <p class="meta">
                {{ [item.kind, item.time].filter(Boolean).join(' · ') }}
              </p>
              <h3>
                <a :href="recipeLink(item.href)">{{ item.title }}</a>
              </h3>
            </article>
          </div>
          <p class="empty" role="status">
            {{
              !recipes.length
                ? 'Les premières recettes arrivent bientôt.'
                : results.length || recipes.length === 1
                ? ''
                : 'Aucune recette ne correspond à cette recherche.'
            }}
          </p>
        </section>
      </div>
      </template>
    </main>
    <footer class="wrap foot">
      <span>Meriwellness</span>
      <a :href="sitePath('/about')">{{ isEnglish ? 'About' : 'À propos' }}</a>
      <a :href="sitePath('/contact')">Contact</a>
      <span v-if="demo && !staticPage">Photographies de démonstration — Pexels</span>
      <a v-if="!loggedIn" :href="sitePath('/signin')">{{ isEnglish ? 'Sign in' : 'Connexion' }}</a>
    </footer>
  </div>
</template>
<style scoped>
.carnet {
  --ligne: #deddd6;
  --olive: #596b42;
  --tomate: #cd4935;

  --serif: Georgia, serif;
  background: #faf8ee;
  color: #191a1c;
  color-scheme: light;
  font: 18px/1.48 var(--serif);
  min-height: 100vh;
}
.wrap,
.article {
  width: min(1120px, 84%);
  margin: auto;
}
a {
  color: inherit;
  text-decoration: none;
}
a:hover h2,
a:hover h3,
h3 a:hover,
nav a:hover {
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 0.14em;
}
.skip:not(:focus) {
  position: absolute;
  left: -9999px;
}
.top {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 30px 0;
}
.brand {
  font: 750 27px/1 system-ui;
  letter-spacing: -0.06em;
  grid-column: 2;
}
nav {
  display: flex;
  gap: 26px;
  font-size: 16px;
}
.top button {
  justify-self: end;
  padding: 10px;
  cursor: pointer;
}
.top-actions { display: flex; align-items: center; justify-self: end; grid-column: 3; gap: 2px; }
.account-error { color: #a0291d; text-align: right; font: 14px/1.5 system-ui; }
.intro {
  text-align: center;
  padding: clamp(70px, 9vw, 145px) 0;
}
h1,
h2,
h3 {
  font-weight: bold;
  line-height: 1.09;
  letter-spacing: -0.035em;
  text-wrap: balance;
}
h1 {
  font-size: clamp(40px, 5vw, 74px);
}
.intro p {
  font-size: clamp(18px, 1.65vw, 25px);
  margin-top: 18px;
}
.feature {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4%;
  align-items: center;
  text-align: center;
}
.art {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
}
.feature .art {
  object-position: 100% center;
}
.feature div {
  max-width: 26em;
  margin: auto;
  padding: 0 6%;
}
.label,
.meta {
  color: var(--olive);
  font-size: 16px;
}
h2 {
  font-size: clamp(32px, 3.55vw, 54px);
  margin: 12px 0 18px;
}
.tools {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin: 50px 0 22px;
}
input[type='search'] {
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  padding: 8px 0;
}

.tools :deep(.meri-filter) {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 15px;
  height: 44px;
  background: transparent;
  color: var(--olive);
  border: 1px solid #596b4266;
  border-radius: 22px;
  font: 17px var(--serif);
  cursor: pointer;
  box-shadow: none;
}
.tools :deep(.meri-filter:hover),
.tools :deep(.meri-filter[aria-expanded='true']) {
  background: #596b4210;
}
:global(.meri-categories) {
  background: #fffef8;
  color: #23241e;
  min-width: 265px;
  border: 1px solid #deddd6;
  border-radius: 16px;
  box-shadow: 0 12px 32px #3229121c;
  overflow: hidden;
}
:global(.meri-categories [data-slot='combobox-viewport']) {
  padding-top: 10px;
}
:global(.meri-categories [role='option'][data-highlighted]),
:global(.meri-categories [role='option'][aria-selected='true']) {
  background-color: #e9eedf !important;
  color: #24281e;
}
:global(.meri-categories input) {
  color: #24281e;
  background: transparent;
}
:global(.meri-categories input::placeholder) {
  color: #65675e;
}
.category-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  font:
    16px Georgia,
    serif;
  padding: 6px 4px;
  color: #23241e;
}
.category-row span {
  width: 16px;
  color: #596b42;
}
.category-row small {
  margin-left: auto;
  color: #596b42;
  font: 13px system-ui;
}

input[type='search'] {
  border-bottom: 1px solid;
  flex: 1;
  min-width: 0;
}
.cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3vw;
  text-align: center;
}
.recipe-card .meta {
  margin: 20px auto 8px;
}
h3 {
  font-size: clamp(24px, 2.1vw, 34px);
}
.foot {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 24px;
  border-top: 1px solid var(--ligne);
  text-align: center;
  font-size: 14px;
  padding: 70px 0 36px;
  color: #625f59;
}
.foot a { text-decoration: underline; text-underline-offset: 3px; }
.demo-notice { text-align: center; margin: 1.5rem auto; padding: 0 1rem; color: var(--olive); font: 14px/1.5 system-ui; }
.article {
  max-width: 880px;
}
.prose-section {
  max-width: 62ch;
  margin: 2rem auto;
  overflow-wrap: anywhere;
}
.article-head {
  text-align: center;
  margin: 50px auto;
  max-width: 780px;
}
.summary {
  max-width: 48ch;
  margin: 20px auto;
}
.recipe-sticky {
  position: fixed;
  inset: 0 0 auto;
  z-index: 40;
  color: #191a1c;
  background: #faf8ee;
  border-bottom: 1px solid var(--ligne);
  box-shadow: 0 4px 20px rgb(25 26 28 / 5%);
}
.sticky-inner {
  width: min(1120px, 92%);
  min-height: 64px;
  margin: auto;
  display: flex;
  align-items: center;
  gap: 14px;
}
.sticky-photo { width: 44px; height: 44px; flex: none; overflow: hidden; border-radius: 7px; padding: 0; border: 0; background: transparent; cursor: pointer; }
.sticky-photo:focus-visible { outline: 2px solid var(--olive); outline-offset: 3px; }
.sticky-photo img { width: 100%; height: 100%; object-fit: cover; }
.sticky-info { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 14px; }
.sticky-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 19px; font-weight: 700; }
.sticky-time, .sticky-serving { color: var(--olive); white-space: nowrap; font-size: 15px; }
.sticky-portions { color: var(--olive); flex: none; font-size: 15px; }
.sticky-bar-enter-active, .sticky-bar-leave-active { transition: transform 180ms ease, opacity 180ms ease; }
.sticky-bar-enter-from, .sticky-bar-leave-to { transform: translateY(-100%); opacity: 0; }
@media (prefers-reduced-motion: reduce) { .sticky-bar-enter-active, .sticky-bar-leave-active { transition: none; } }
@media (prefers-reduced-motion: no-preference) {
  .number-animated { animation: number-arrive 200ms ease-out; }
  @keyframes number-arrive { from { opacity: 0; transform: translateY(calc(var(--direction) * 55%)); } }
}
.portion-number { display: inline-block; }
@media (max-width: 600px) {
  .sticky-inner { width: 94%; gap: 8px; min-height: 60px; }
  .sticky-photo { width: 36px; height: 36px; }
  .sticky-info { display: block; }
  .sticky-title { display: block; font-size: 15px; line-height: 1.15; }
  .sticky-time { display: block; font-size: 12px; line-height: 1.2; }
  .sticky-portions { gap: 0; font-size: 13px; }
}
.serving-line,
.portions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.serving-line {
  flex-wrap: wrap;
}
.portions {
  font-variant-numeric: tabular-nums;
  gap: 4px;
}
.portions button {
  display: grid;
  place-items: center;
  position: relative;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.portions button::before {
  content: '';
  position: absolute;
  width: 26px;
  height: 26px;
  border: 1px solid #596b4266;
  border-radius: 50%;
}
.portions button svg {
  position: relative;
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
}
.portions button:hover:not(:disabled)::before {
  background: #e9eedf;
}
.portions button:disabled {
  opacity: 0.4;
  cursor: default;
}
.portions button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
  border-radius: 50%;
}
@media (max-width: 480px) {
  .serving-line {
    font-size: 15px;
    gap: 5px;
  }
}
.article-head h1 {
  margin: 16px auto;
}
.button {
  display: none;
  font-size: 16px;
  text-decoration: underline;
  text-underline-offset: 4px;
}
.article-cover {
  scroll-margin-top: 80px;
  margin: 0 auto 48px;
}
.article-cover .art {
  aspect-ratio: 3/2;
}

.crop,
.article-cover {
  display: block;
  overflow: hidden;
  border-radius: 18px;
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .crop img {
    transition: transform 0.5s ease;
  }
  .feature:hover img,
  .crop:hover img {
    transform: scale(1.05);
  }
}
dialog {
  position: fixed;
  inset: 0;
  margin: min(16dvh, 140px) auto auto;
  padding: 0;
  width: min(610px, 92vw);
  max-height: 76dvh;
  border: 1px solid #ffffff99;
  background: #fffcf6f7;
  color: #201f1e;
  border-radius: 21px;
  box-shadow: 0 20px 70px #17120f38;
  font: 500 16px/1.35 system-ui;
}
dialog::backdrop {
  background: #24221d35;
  backdrop-filter: blur(7px);
}
.query,
#choices a {
  display: flex;
  align-items: center;
  gap: 14px;
}
.query {
  padding: 10px 18px;
  border-bottom: 1px solid var(--ligne);
}
.query input[type='search'] {
  font-size: clamp(17px, 3vw, 23px);
  font-weight: 400;
  border: none;
  outline: none;
  box-shadow: none;
}
.query button {
  cursor: pointer;
  font-size: 25px;
  padding: 4px 8px;
}
#choices {
  padding: 8px;
  max-height: 52dvh;
  overflow: auto;
}
#choices a {
  padding: 9px 12px;
  border-radius: 12px;
}
.scope {
  display: block;
  padding: 12px 20px;
  color: var(--olive);
  font-size: 15px;
  text-decoration: underline;
  cursor: pointer;
}
#choices img {
  width: 48px;
  height: 48px;
  border-radius: 9px;
  object-fit: cover;
}
#choices small {
  margin-left: auto;
  white-space: nowrap;
  color: #65615d;
}
#choices [aria-selected='true'] {
  background: #eae7df;
}
.panel p {
  text-align: center;
  padding: 20px 10px 34px;
}
@media (max-width: 760px) {
  .button {
    display: inline-block;
  }
  .article-head {
    margin: 28px auto;
  }

  .return {
    white-space: nowrap;
  }
}
@media (max-width: 760px) {
  .wrap,
  .article {
    width: 90%;
  }
  .top {
    padding: 18px 0;
  }
  .top nav:not(.return) {
    display: none;
  }
  nav {
    font-size: 14px;
  }
  .brand {
    font-size: 22px;
  }
  .intro {
    padding: 55px 0 65px;
  }
  .intro p {
    margin-top: 12px;
    font-size: 17px;
  }
  .feature,
  .cards {
    grid-template-columns: 1fr;
    gap: 28px;
  }
  .feature div {
    padding: 0 2%;
  }
  .tools {
    margin: 32px 0 16px;
  }
  .article-cover .art {
    aspect-ratio: 1;
    object-position: right;
  }
  .carnet {
    font-size: 17px;
  }
}
</style>
