<script setup lang="ts">
import type { formatRecipe } from "~~/shared/recipe";
defineProps<{ recipe: ReturnType<typeof formatRecipe>; amounts?: string[]; portionDirection?: number }>();
const strokes = [
  "M2 14 Q9 5 14 4 L5 17 Q14 11 22 3 L13 16 L34 3 L24 15 L46 2.8 L36 14 L58 3 L49 13 L70 2.5 L60 13 L82 3 L73 14 L95 4 L86 13 L105 5 Q94 18 105 13 T118 10",
  "M2 12 L13 4 L5 15 L24 3 L15 16 L35 4 L24 15 L46 4 L36 16 L58 3 L50 14 L69 4 L61 15 L83 4 L73 13 L94 3 L85 13 L106 4 Q93 17 106 11 T118 8",
  "M2 15 Q7 9 15 6 L6 17 L25 4 L17 16 L37 3 L27 15 L49 3 L38 14 L59 2.5 L51 13 L72 3 L62 14 L84 3 L75 15 L96 4 L87 14 L107 5 Q97 17 106 12 T118 9",
];
// Measure wrapped text fragments so each line gets its own stroke.
const lines = ref<
  Record<number, { top: number; left: number; width: number }[]>
>({});
const vMeasureInk = {
  mounted(
    el: HTMLElement & { observer?: ResizeObserver },
    { value }: { value: number },
  ) {
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const box = el.getBoundingClientRect();
      const text = el.querySelector("span");
      if (!text) return;
      lines.value[value] = Array.from(text.getClientRects(), (rect) => ({
        top: rect.top - box.top + rect.height / 2,
        left: rect.left - box.left,
        width: rect.width,
      }));
    });
    el.observer = observer;
    observer.observe(el);
  },
  unmounted(el: HTMLElement & { observer?: ResizeObserver }) {
    el.observer?.disconnect();
  },
};
</script>
<template>
  <div class="recipe">
    <section class="ingredients">
      <h2>{{ $ts('carnet.ingredients') }}</h2>
      <ul>
        <li v-for="(ingredient, index) in recipe.ingredients" :key="index">
          <label>
            <input type="checkbox" />
            <span class="ink" v-measure-ink="index">
              <span><span v-if="amounts?.[index]" :key="amounts[index]" class="ingredient-amount" :class="{ 'amount-animated': portionDirection }" :style="{ '--direction': portionDirection }">{{ amounts[index] }}</span>{{ amounts?.[index] ? ingredient.slice(amounts[index]!.length) : ingredient }}</span>
              <svg
                v-for="(line, i) in lines[index]"
                :key="i"
                aria-hidden="true"
                viewBox="0 0 120 20"
                preserveAspectRatio="none"
                :style="{
                  left: line.left + 'px',
                  top: line.top + 'px',
                  width: line.width + 'px',
                  '--order': i,
                  '--reverse': lines[index]!.length - 1 - i,
                }"
              >
                <path
                  :d="strokes[(index + i) % strokes.length]"
                  pathLength="1"
                />
              </svg>
            </span>
          </label>
        </li>
      </ul>
    </section>
    <section class="steps">
      <h2>{{ $ts('carnet.preparation') }}</h2>
      <ol>
        <li v-for="([title, text], i) in recipe.steps" :key="i">
          <h3>{{ title }}</h3>
          <p>{{ text }}</p>
          <aside v-if="i === 0 && recipe.note" class="note">
            <strong>{{ $ts('carnet.notebookNote') }}</strong>{{ recipe.note }}
          </aside>
        </li>
      </ol>
    </section>
  </div>
</template>
<style scoped>
.recipe {
  --olive: #596b42;
  --tomate: #cd4935;
  --ligne: #deddd6;
  --serif: Georgia, serif;

  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.25fr);
  gap: clamp(32px, 5vw, 72px);
  scroll-margin-top: 24px;
  font: 400 16px/1.55 system-ui;
}
.recipe h2 {
  display: flex;
  align-items: center;
  gap: 12px;
  font: 730 clamp(29px, 3.2vw, 40px)/1.15 system-ui;
  letter-spacing: -0.055em;
  margin: 0 0 28px;
}
.recipe h2:before,
.recipe h2:after {
  content: "";
  background: var(--ligne);
  height: 1px;
  flex: 1;
}
.recipe h2:before {
  flex: 0 0 24px;
  height: 5px;
  border-radius: 4px;
  background: var(--tomate);
}
.recipe ul,
.recipe ol {
  list-style: none;
  padding: 0;
  margin: 0;
}
.ingredients li {
  border-top: 1px solid var(--ligne);
}
.ingredients label {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 4px;
  cursor: pointer;
}
.ingredients input {
  padding: 0;
  margin: 0;
  box-shadow: none;
  appearance: none;
  flex: none;
  width: 20px;
  height: 20px;
  border: 1.5px solid #77746c;
  border-radius: 50%;
  display: grid;
  place-items: center;
  cursor: pointer;
}
.ingredients input:checked {
  background: var(--olive);
  border-color: var(--olive);
}
.ingredients input:checked:after {
  content: "";
  width: 6px;
  height: 11px;
  border: solid white;
  border-width: 0 2px 2px 0;
  transform: translateY(-1px) rotate(45deg);
}
.ingredients input:checked + span {
  color: #393d33;
}
.steps ol {
  counter-reset: step;
}
.steps li {
  position: relative;
  padding: 16px 0 26px 52px;
  border-top: 1px solid var(--ligne);
  counter-increment: step;
}
.steps li:before {
  content: counter(step, decimal-leading-zero);
  position: absolute;
  left: 0;
  top: 15px;
  font: italic 30px/1 var(--serif);
  color: var(--olive);
}
.steps h3 {
  font: bold 24px/1.25 var(--serif);
  letter-spacing: -0.025em;
  margin: 0 0 12px;
}
.note {
  margin-top: 20px;
  padding-left: 16px;
  border-left: 2px solid var(--ligne);
  font: italic 18px/1.5 var(--serif);
}
.note strong {
  display: block;
  font: 600 13px/1.6 system-ui;
  margin-bottom: 4px;
}
.ink {
  position: relative;
  min-width: 0;
  overflow-wrap: anywhere;
  padding-inline: 3px;
}
.ink span {
  position: relative;
  z-index: 1;
}
.ink svg {
  position: absolute;
  height: 1.22em;
  transform: translateY(-50%);
  pointer-events: none;
}
.ink path {
  fill: none;
  stroke: #445a31;
  stroke-width: 4.4;
  stroke-opacity: 0.49;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1 2;
  stroke-dashoffset: 1.01;
}
input:checked + .ink path {
  stroke-dashoffset: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .amount-animated { animation: amount-arrive 220ms ease-out; }
  @keyframes amount-arrive { from { opacity: 0; transform: translateY(calc(var(--direction) * 55%)); } }
  .ink path {
    transition: stroke-dashoffset 300ms ease-in-out calc(var(--reverse) * 260ms);
  }
  input:checked + .ink path {
    transition-duration: 440ms;
    transition-delay: calc(var(--order) * 390ms);
  }
}
.ingredient-amount { display: inline-block; }
@media (max-width: 760px) {
  .recipe {
    grid-template-columns: 1fr;
    gap: 28px;
  }
  .recipe h2 {
    margin-bottom: 20px;
  }
  .steps li {
    padding-left: 45px;
  }
}
</style>
