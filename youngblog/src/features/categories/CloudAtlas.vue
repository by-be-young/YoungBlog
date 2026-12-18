<template>
  <section class="atlas atlas-sheet">
    <div class="sky" aria-hidden="true">
      <svg class="scenery" viewBox="0 0 1440 740" preserveAspectRatio="xMidYMax slice" fill="none">
        <defs>
          <linearGradient id="atlas-bank" x2="0" y2="1">
            <stop stop-color="#fffdf5" />
            <stop offset=".44" stop-color="#fff1ec" />
            <stop offset="1" stop-color="#d8daf7" />
          </linearGradient>
          <linearGradient id="atlas-peak" x2="0" y2="1">
            <stop stop-color="#948fbd" />
            <stop offset="1" stop-color="#e2c4d0" />
          </linearGradient>
          <path
            id="atlas-mist"
            d="M0 150c3-32 32-61 76-54 10-30 37-47 66-43C183-27 291-5 303 79c29-8 62 11 69 40q55-6 77 31Z"
          />
          <path id="atlas-gull" d="M0 0Q11 0 15 8Q23-1 33 1Q21 3 15 14Q11 5 0 0Z" />
          <path
            id="atlas-tree"
            d="M0 0l-6 19 4-2-8 13 5-2-8 15 6-2-10 16 16-3v8h3v-8l14 3-10-16 6 2-8-15 6 2-8-13 4 2Z"
          />
          <g id="atlas-forest">
            <use
              v-for="(scale, i) in forest"
              :key="i"
              href="#atlas-tree"
              :transform="`translate(${i * 14} 0) scale(${scale}) translate(0 -60)`"
            />
          </g>
          <g id="atlas-balloon" fill="none">
            <path d="M-13 21L-8 44M13 21L8 44M0 23V43" stroke="#865970" stroke-width="1.4" />
            <path d="M-9 39H9L7 50H-7Z" fill="#ab6b64" />
            <path d="M-10 39H10" stroke="#ffda90" stroke-width="4" />
            <path
              d="M-10 28C-21 14-39 0-39-24A39 39 0 1 1 39-24C39 0 21 14 10 28Z"
              fill="currentColor"
            />
            <path d="M-6 28C-20 0-42-45 0-63C42-45 20 0 6 28Z" fill="#fff6d9" />
            <path d="M-2 28Q-17-40 0-63Q17-40 2 28Z" fill="currentColor" />
            <path
              d="M-39-25Q-27-3-14-21Q0-1 14-21Q27-3 39-25"
              stroke="#fff7d2"
              stroke-width="1.5"
            />
            <path d="M-11 26H11" stroke="#a05d70" stroke-width="4" />
          </g>
        </defs>
        <g fill="white" opacity=".42">
          <use href="#atlas-mist" transform="translate(-104 121) scale(.96 .58)" />
          <use href="#atlas-mist" transform="translate(1080 167) scale(1.1 .64)" />
          <use href="#atlas-mist" transform="translate(878 120) scale(.37 .19)" />
          <path d="M0 200h340l85 4-425 9zm1440 61h-448l295 6h153zM235 128h240l-190 5z" />
        </g>
        <g fill="#56628c" opacity=".78">
          <use href="#atlas-gull" transform="translate(1028 135) rotate(-14) scale(.84)" />
          <use href="#atlas-gull" transform="translate(1061 117) rotate(10) scale(.52)" />
          <use href="#atlas-gull" transform="translate(1090 136) rotate(-11) scale(.38)" />
          <use href="#atlas-gull" transform="translate(281 475) rotate(15) scale(.54)" />
          <use href="#atlas-gull" transform="translate(313 493) rotate(4) scale(.36)" />
        </g>
        <g stroke="white" opacity=".6" stroke-linecap="round">
          <path
            d="M-10 379q80-17 144-4t135 0M1208 368q123-8 266-86M10 415q100-40 242-14M1000 464q292 26 490-84"
            stroke-width="2"
          />
          <path d="M-20 451q152-57 306-43M1137 481q180-5 313-56" />
        </g>
        <g fill="url(#atlas-bank)" opacity=".68">
          <use href="#atlas-mist" transform="translate(-302 331) scale(1.65 1.55)" />
          <use href="#atlas-mist" transform="translate(1026 304) scale(1.53 1.7)" />
        </g>
        <path
          fill="#dfc8db"
          d="M0 582l181-142 97 75 18-6 134 57 76-13 98 50 146-66 23 8 64-25 87 33 161-74 35 12 131-115 189 119v246H0Z"
        />
        <path
          fill="url(#atlas-peak)"
          d="M0 460l101 42 41-11 55 34 104 34 117-84 18 6 13-4 81 61 116 69 123-33 45 12 95-57 127-95 27 13 14-4 86 68 152-90 125 55v264H0Z"
        />
        <path
          fill="#fff3ed"
          d="M300 560l118-85 18 6 13-4 81 61-65-33 9 16-28-26-12 17-13-25-46 48 17-31zm609-31 127-95 27 13 14-4 86 68-77-43 9 16-31-24-6 26-24-37-48 58 19-37z"
        />
        <path
          fill="#998eb3"
          d="M0 508l159-52 52 11 111 95 117-15 213 89 91-33 93-7 55-23 110 12 127-73 55-9 98-47 159 9v275H0Z"
        />
        <path
          fill="#696d99"
          d="M0 484l122 30 77-10 138 83 161 16 143 62 225-17 68-31 180-28 110-54 125-13 91-43v261H0Z"
        />
        <g fill="#505783">
          <use href="#atlas-forest" transform="translate(-10 474) rotate(18) scale(1.6)" />
          <use href="#atlas-forest" transform="translate(166 513) rotate(23)" />
          <use href="#atlas-forest" transform="translate(1110 578) rotate(-13) scale(.8)" />
          <use href="#atlas-forest" transform="translate(1210 563) rotate(-24) scale(1.7)" />
          <path
            d="M0 452L156 500 331 589 488 607 662 668 887 631 1000 623 1115 572 1245 535 1440 450V740H0Z"
          />
        </g>
        <g fill="url(#atlas-bank)">
          <use href="#atlas-mist" transform="translate(-360 510) scale(2.4 2)" />
          <use href="#atlas-mist" transform="translate(324 578) scale(1.9 1.38)" />
          <use href="#atlas-mist" transform="translate(861 531) scale(2 1.72)" />
          <use href="#atlas-mist" transform="translate(1295 446) scale(1.8 2.2)" />
        </g>
        <g fill="#fffbf8" opacity=".88">
          <use href="#atlas-mist" transform="translate(-307 578) scale(1.96 1.5)" />
          <use href="#atlas-mist" transform="translate(1008 610) scale(1.3 1.22)" />
        </g>
      </svg>
      <svg class="balloon dawn" viewBox="-42 -65 84 120">
        <use href="#atlas-balloon" transform="rotate(-8)" color="#ef8794" />
      </svg>
      <svg class="balloon dusk" viewBox="-42 -65 84 120">
        <use href="#atlas-balloon" transform="rotate(7)" color="#a589ca" />
      </svg>
      <span
        v-for="n in 28"
        :key="n"
        class="spark"
        :style="{
          left: ((n * 37) % 100) + '%',
          top: 10 + ((n * 53) % 76) + '%',
          animationDelay: -n * 0.27 + 's',
        }"
      ></span>
    </div>

    <header class="atlas-head">
      <div class="brand">
        <i class="fas fa-cloud" aria-hidden="true"></i>
        <div>
          <small lang="en">CLOUD ATLAS</small>
          <h2>{{ get('directory_cloud') }}</h2>
        </div>
      </div>
      <nav class="steps" :aria-label="get('categories_filter_title')">
        <template v-for="(label, i) in labels" :key="label">
          <span v-if="i" class="line" :class="{ passed: i <= level }"></span>
          <button
            type="button"
            :disabled="i > level"
            :aria-current="i === level ? 'step' : undefined"
            @click="emit('jump', i)"
          >
            <b
              ><i v-if="i < level" class="fas fa-check" aria-hidden="true"></i
              ><template v-else>{{ i + 1 }}</template></b
            >
            {{ label }}
          </button>
        </template>
      </nav>
      <div class="tools">
        <div class="types" role="group" :aria-label="get('categories_filter_title')">
          <button
            v-for="type in types"
            :key="type.key"
            type="button"
            :aria-pressed="type.key === currentType"
            @click="emit('type', type.key)"
          >
            {{ type.label }}
          </button>
        </div>
        <button
          type="button"
          class="atlas-close"
          :title="get('close') + ' (Esc)'"
          :aria-label="get('close')"
          @click="emit('close')"
        >
          <i class="fas fa-xmark" aria-hidden="true"></i>
        </button>
      </div>
    </header>

    <div ref="stage" class="stage">
      <div
        :key="mapKey"
        class="map"
        :class="{ radial: children <= 8, dense: children > 8 }"
        role="group"
        :aria-label="labels[level]"
        @keydown="navigate"
      >
        <svg
          class="routes"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          <ellipse v-if="children > 2" cx="50" cy="50" rx="35" ry="36" stroke-dasharray="3 8" />
          <path
            v-for="(point, i) in points.slice(1)"
            :key="i"
            :d="`M${points[0].x} 50 Q${(point.x + points[0].x) / 2 + (point.y - 50) * 0.15} ${(point.y + 50) / 2 - (point.x - points[0].x) * 0.15} ${point.x} ${point.y}`"
            :class="{ lit: highlight === i + 1 }"
          />
        </svg>
        <button
          v-for="(item, i) in tags"
          :key="item.tag"
          class="cloud"
          type="button"
          :class="{ hub: i === 0, selected: item.tag != null && path[level] === item.tag }"
          :data-color="i % 6"
          :style="{
            '--x': points[i].x + '%',
            '--y': points[i].y + '%',
            '--delay': Math.min(i, 8) * 30 + 'ms',
            '--phase': -i * 1.27 + 's',
          }"
          :aria-pressed="(path[level] ?? null) === item.tag"
          @pointerenter="highlight = i"
          @pointerleave="highlight = null"
          @focus="highlight = i"
          @blur="highlight = null"
          :title="
            item.hasChildren
              ? get('atlas_pick').replace('{label}', labels[level + 1])
              : get('atlas_view').replace('{n}', item.count)
          "
          @click="emit('select', item)"
        >
          <span class="puff">
            <svg viewBox="0 0 236 136" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient :id="'puff-' + i" x2=".15" y2="1">
                  <stop stop-color="#ffffff" />
                  <stop offset=".54" stop-color="#fffeff" />
                  <stop offset="1" stop-color="var(--wash)" />
                </linearGradient>
              </defs>
              <path :d="shape" transform="translate(0 5)" fill="var(--edge)" />
              <path :d="shape" :fill="`url(#puff-${i})`" stroke="white" stroke-width="2.5" />
              <path
                d="M21 89q1-22 27-25 4-23 30-22M89 29q24-30 56-6"
                stroke="white"
                stroke-width="5"
                stroke-linecap="round"
                fill="none"
              />
              <path
                d="M38 104q6 12 34 12h92q32 0 40-12"
                stroke="white"
                stroke-width="2"
                opacity=".8"
                stroke-linecap="round"
                fill="none"
              />
            </svg>
            <i class="glyph" :class="item.icon" aria-hidden="true"></i>
            <strong :class="{ long: item.tag?.length > 6 }">{{
              item.tag ?? get('filter_all')
            }}</strong>
            <span class="count"
              >{{ item.count }} {{ get(item.count === 1 ? 'atlas_single' : 'atlas_unit') }}</span
            >
          </span>
        </button>
      </div>
    </div>

    <footer>
      <div class="dock">
        <button
          v-if="path.length"
          type="button"
          class="back"
          :title="get('atlas_back')"
          :aria-label="get('atlas_back')"
          @click="emit('jump', path.length - 1)"
        >
          <i class="fas fa-chevron-left" aria-hidden="true"></i>
        </button>
        <div class="scope" aria-live="polite">
          <button
            v-if="search"
            type="button"
            class="keyword"
            :title="get('search_clear_label')"
            @click="emit('clear')"
          >
            <i class="fas fa-magnifying-glass" aria-hidden="true"></i><span>{{ search }}</span
            ><i class="fas fa-xmark" aria-hidden="true"></i>
          </button>
          <nav v-if="path.length" class="atlas-path" :aria-label="get('categories_filter_title')">
            <button type="button" @click="emit('jump', 0)">{{ get('filter_all') }}</button>
            <template v-for="(tag, index) in path" :key="index">
              <i class="fas fa-chevron-right" aria-hidden="true"></i>
              <span v-if="index === path.length - 1">{{ tag }}</span>
              <button v-else type="button" @click="emit('jump', index + 1)">{{ tag }}</button>
            </template>
          </nav>
          <span v-else-if="!search" class="hint"
            ><i class="fas fa-layer-group" aria-hidden="true"></i
            >{{ get('atlas_hint_select') }}</span
          >
        </div>
        <button type="button" class="view" @click="emit('close')">
          {{ get('atlas_view').replace('{n}', total)
          }}<i class="fas fa-arrow-right" aria-hidden="true"></i>
        </button>
      </div>
    </footer>
  </section>
</template>

<script setup>
import { computed, ref, watch, onMounted } from 'vue'
import { useI18nStore } from '@/shared/stores/i18nStore'

const props = defineProps({
  tags: { type: Array, required: true },
  path: { type: Array, required: true },
  level: Number,
  labels: Array,
  types: Array,
  total: Number,
  currentType: String,
  search: String,
})
const emit = defineEmits(['select', 'close', 'jump', 'type', 'clear'])
const { get } = useI18nStore()
const forest = [
  0.91, 0.69, 1.23, 0.81, 0.54, 1.11, 0.56, 0.7, 0.47, 1.02, 0.86, 1.24, 0.95, 0.72, 0.43,
]
const shape =
  'M43 123C-6 123 -10 61 35 55C39 33 58 24 77 30C95 -5 150 -4 164 34C187 30 200 43 202 60C242 65 242 123 195 123Z'
const stage = ref(null)
const highlight = ref(null)
const children = computed(() => props.tags.length - 1)
const mapKey = computed(() =>
  JSON.stringify([props.currentType, ...props.path.slice(0, props.level)]),
)
// 小集合让两侧对称，更多节点均匀散布在同一椭圆上。连线与按钮使用同一组坐标。
const points = computed(() => {
  const count = children.value
  const start = count <= 2 ? 0 : count === 4 ? Math.PI / 4 : -Math.PI / 2
  return props.tags.map((_, i) => {
    if (!i) return { x: count === 1 ? 31 : 50, y: 50 }
    const angle = start + ((i - 1) * 2 * Math.PI) / count
    return {
      x: 50 + (count === 1 ? 19 : count === 2 ? 30 : 35) * Math.cos(angle),
      y: 50 + 36 * Math.sin(angle),
    }
  })
})

function focusMap() {
  highlight.value = null
  stage.value.scrollTop = 0
  const target = stage.value.querySelector('.selected') || stage.value.querySelector('.hub')
  target?.focus({ preventScroll: true })
  if (target?.classList.contains('selected')) target.scrollIntoView({ block: 'nearest' })
}
onMounted(focusMap)
watch(mapKey, focusMap, { flush: 'post' })

// 方向键按画面方位移动，同样适用于手机网格和横屏。
function navigate(event) {
  const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
    event.key
  ]
  if (!direction) return
  event.preventDefault()
  const [dx, dy] = direction
  const origin = event.target.getBoundingClientRect()
  let best = Infinity
  let next
  for (const node of stage.value.querySelectorAll('.cloud')) {
    const box = node.getBoundingClientRect()
    const x = box.left + box.width / 2 - origin.left - origin.width / 2
    const y = box.top + box.height / 2 - origin.top - origin.height / 2
    const forward = x * dx + y * dy
    const cost = forward + Math.abs(x * dy - y * dx) * 2
    if (forward > 1 && cost < best) {
      best = cost
      next = node
    }
  }
  next?.focus()
}
</script>

<style scoped>
.atlas {
  --ink: #273852;
  --muted: #526681;
  --pink: #a33962;
  --paper: rgba(255, 252, 250, 0.86);
  --glass: 0 10px 30px #4246681a, inset 0 1px #fff;
  position: absolute;
  inset: 0;
  isolation: isolate;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-columns: minmax(0, 1fr);
  color: var(--ink);
  overflow: hidden;
}
.sky {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: -1;
  background:
    radial-gradient(ellipse at 14% 58%, #ffedf7a1, transparent 40%),
    radial-gradient(ellipse at 72% 52%, #fffde7a6, transparent 46%),
    linear-gradient(175deg, #91c5ef 0%, #c7e3ff 29%, #e4e6ff 49%, #ffdfd2 72%, #fff2de 100%);
}
.scenery {
  position: absolute;
  width: 100%;
  height: 100%;
  bottom: 0;
  left: 0;
}
.balloon {
  position: absolute;
  overflow: visible;
}
.dawn {
  width: min(5vw, 8vh);
  left: 6%;
  top: 22%;
}
.dusk {
  width: min(3.2vw, 5vh);
  right: 4%;
  top: 36%;
}
.spark {
  position: absolute;
  width: 7px;
  height: 7px;
  background: #fffef1;
  clip-path: polygon(50% 0, 63% 38%, 100% 50%, 63% 62%, 50% 100%, 37% 62%, 0 50%, 37% 38%);
}
.spark:nth-child(3n) {
  width: 14px;
  height: 14px;
}
button {
  cursor: pointer;
  background: none;
  color: inherit;
  border: none;
  font: inherit;
  touch-action: manipulation;
}
button:focus-visible {
  outline: 3px solid var(--pink);
  outline-offset: 3px;
}
.atlas :deep(.fas) {
  font-family: 'YoungBlog FA Solid', 'Directory Icons', sans-serif !important;
}
.atlas-head,
.tools,
.brand,
.steps,
.types,
.dock,
.atlas-path,
.scope,
.hint,
.keyword,
.view,
.steps button {
  display: flex;
  align-items: center;
}
.atlas-head {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  padding: max(1.05rem, env(safe-area-inset-top)) clamp(20px, 3vw, 58px) 1.05rem;
  gap: 1rem;
  border-bottom: 1px solid #ffffff9c;
  background: linear-gradient(110deg, #fffcf9df, #edf4ffcf 54%, #fffcf8dc);
  box-shadow: 0 5px 30px #3e6f9812;
}
.brand {
  gap: 0.85rem;
}
.brand > i,
.atlas-close,
.back,
.steps b {
  display: grid;
  place-items: center;
  border-radius: 50%;
  flex: none;
}
.brand > i {
  font-size: 1.32rem;
  width: 3rem;
  height: 3rem;
  color: #6575b2;
  background: linear-gradient(145deg, #fff, #f5ecfc);
  box-shadow: var(--glass);
  border: 1px solid #fff;
}
.brand small {
  display: block;
  font:
    700 0.65rem/1.4 'Segoe UI',
    sans-serif;
  letter-spacing: 0.18em;
  color: #6d6598;
}
h2 {
  font-size: 1.37rem;
  font-weight: 800;
  line-height: 1.24;
  margin-top: 0.14rem;
  color: var(--ink);
}
.steps {
  justify-content: center;
  gap: 0.42rem;
}
.steps button {
  gap: 0.56rem;
  font-size: 1.02rem;
  font-weight: 700;
  min-height: 44px;
  padding: 0.3rem 0.54rem;
  border-radius: 24px;
}
.steps b {
  font:
    700 0.89rem 'Segoe UI',
    sans-serif;
  width: 1.92rem;
  height: 1.92rem;
  color: #506092;
  background: #e3e8ff;
}
.steps button[aria-current] {
  color: var(--pink);
}
.steps button[aria-current] b {
  background: linear-gradient(145deg, #dc7097, #ad4071);
  color: white;
  box-shadow:
    0 4px 12px #bf508648,
    0 0 0 4px #ffffffb3;
}
.steps button:disabled {
  color: #66758b;
  cursor: default;
  font-weight: 400;
}
.steps button:disabled b {
  color: #63738c;
  background: #ffffffac;
}
.steps button:enabled:hover {
  background: #fffc;
}
.line {
  height: 1px;
  width: clamp(1.75rem, 3vw, 3.6rem);
  background: #53698845;
}
.line.passed {
  background: #9686c8;
}
.tools {
  gap: 1.1rem;
  justify-self: end;
}
.types {
  padding: 4px;
  background: #b3bfdf36;
  border: 1px solid #fff9;
  border-radius: 24px;
}
.types button {
  padding: 0.32rem 0.95rem;
  min-height: 34px;
  font-size: 0.93rem;
  font-weight: 600;
  border-radius: 22px;
  color: var(--muted);
}
.types button:hover {
  color: var(--pink);
}
.types button[aria-pressed='true'] {
  background: white;
  color: var(--pink);
  box-shadow: 0 3px 9px #29396419;
}
.atlas-close,
.back {
  height: 44px;
  width: 44px;
  background: #fff9;
  border: 1px solid white;
  box-shadow: 0 4px 12px #2b49621a;
  font-size: 1.18rem;
}
.atlas-close:hover,
.back:hover {
  color: var(--pink);
  background: white;
}
.stage {
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  container-type: size;
  display: grid;
  grid-template-rows: minmax(min-content, 1fr);
}
.map {
  margin: auto;
  width: min(100%, 1050px);
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1rem 1.5rem;
  padding: 1.1rem;
  align-items: center;
  position: relative;
}
.routes {
  display: none;
}
.cloud {
  --edge: #88bceb;
  --wash: #d4edff;
  --tone: #336da4;
  display: block;
  position: relative;
  width: min(21%, 13rem);
  height: clamp(6rem, 20cqh, 8.6rem);
  border-radius: 48% 48% 35% 35%;
  z-index: 1;
  scroll-margin: 18px;
}
.cloud[data-color='2'] {
  --edge: #6ccbb5;
  --wash: #c6f6e9;
  --tone: #24765f;
}
.cloud[data-color='3'] {
  --edge: #b29ee9;
  --wash: #e5defe;
  --tone: #7453ac;
}
.cloud[data-color='4'] {
  --edge: #eda368;
  --wash: #ffe3c8;
  --tone: #a65a25;
}
.cloud[data-color='5'] {
  --edge: #ed92b5;
  --wash: #ffdaeb;
  --tone: #ab406e;
}
.cloud[data-color='0'] {
  --edge: #899ce2;
  --wash: #dae1ff;
  --tone: #4e5ca0;
}
.cloud.hub {
  --edge: #c886c4;
  --wash: #f8dbee;
  --tone: #a13c72;
  font-size: 1.2rem;
}
.puff {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  width: 100%;
  height: 100%;
  position: relative;
  filter: drop-shadow(0 8px 7px #48508224);
  transition:
    scale 0.24s ease,
    filter 0.24s ease;
  pointer-events: none;
  gap: 0.21em;
  padding-top: 0.5em;
}
.puff svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: -1;
}
.glyph {
  color: var(--tone);
  font-size: 1.18em;
  line-height: 1.25;
}
.puff strong {
  font-size: 1.22em;
  color: var(--ink);
  line-height: 1.26;
  max-width: 82%;
  overflow-wrap: anywhere;
  text-wrap: balance;
}
.puff strong.long {
  font-size: 1.02em;
}
.count {
  font-size: 0.83em;
  line-height: 1.4;
  font-weight: bold;
  color: var(--tone);
  border-radius: 18px;
  background: var(--wash);
  padding: 0 0.7em;
}
.cloud:focus-visible {
  outline: none;
}
.cloud:focus-visible .puff,
.cloud.selected .puff {
  filter: drop-shadow(0 2px 1px var(--tone)) drop-shadow(0 -2px 1px var(--tone))
    drop-shadow(0 8px 14px var(--edge));
}
.cloud[aria-pressed='true']:not(.hub) strong {
  color: var(--tone);
}
.cloud:active .puff {
  scale: 0.96;
}
@media (hover: hover) {
  .cloud:hover .puff {
    scale: 1.08;
    filter: drop-shadow(0 9px 14px var(--edge));
  }
  .cloud:hover strong {
    color: var(--tone);
  }
}
@container (width >= 760px) and (height >= 420px) {
  .radial {
    display: block;
    padding: 0;
    width: min(99cqw, 210cqh, 1320px);
    height: min(99cqh, 65cqw, 740px);
  }
  .radial .routes {
    display: block;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .routes :is(ellipse, path) {
    stroke: #617bb55c;
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
  }
  .routes path {
    stroke-dasharray: 5 7;
    stroke: #5d80ad70;
  }
  .routes path.lit {
    stroke: #a8578c;
    stroke-width: 2.2;
  }
  .radial .cloud {
    position: absolute;
    left: var(--x);
    top: var(--y);
    transform: translate(-50%, -50%);
    width: 18.4%;
    height: 20.8%;
    max-width: 15rem;
    max-height: 9.2rem;
    font-size: clamp(0.86rem, min(1.42cqw, 2.44cqh), 1.1rem);
  }
  .radial .hub {
    width: 25.6%;
    height: 30%;
    max-width: 21rem;
    max-height: 12.5rem;
    font-size: clamp(1.15rem, min(1.98cqw, 3.3cqh), 1.54rem);
  }
  .radial .hub .count {
    font-size: 0.74em;
  }
  .dense .hub {
    margin-inline: 35%;
    width: 24%;
  }
  .dense .cloud {
    height: clamp(6.3rem, 20cqh, 8.6rem);
  }
  .dense {
    gap: min(0.85rem, 1.8cqh) 1.45rem;
    padding-block: 0.65rem;
  }
}
footer {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.6rem 1.25rem max(1.5rem, env(safe-area-inset-bottom));
}
.dock {
  gap: 1.1rem;
  padding: 0.62rem 0.7rem 0.62rem 1.45rem;
  background: var(--paper);
  border: 1px solid white;
  box-shadow: 0 10px 32px #51437026;
  border-radius: 34px;
  backdrop-filter: blur(16px);
  max-width: 100%;
}
.back {
  font-size: 1rem;
  width: 40px;
  height: 40px;
  margin-left: -0.7rem;
}
.scope,
.atlas-path,
.hint,
.keyword {
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
  gap: 0.68rem;
  color: var(--muted);
  flex-wrap: wrap;
}
.hint i,
.keyword i {
  color: #8479b6;
}
.atlas-path button {
  overflow-wrap: anywhere;
}
.atlas-path i {
  font-size: 0.65rem;
  color: #8791aa;
}
.atlas-path span,
.atlas-path button:hover {
  color: var(--pink);
  font-weight: bold;
}
.atlas-path button {
  min-height: 34px;
}
.keyword {
  gap: 0.5rem;
  font-size: 0.94rem;
  background: #eeeafc;
  padding: 0.32rem 0.75rem;
  border-radius: 18px;
  flex-wrap: nowrap;
}
.keyword span {
  min-width: 0;
  max-width: 10rem;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
.view {
  gap: 1rem;
  font-size: 1rem;
  font-weight: 600;
  color: #fff;
  padding: 0.68rem 1.3rem;
  min-height: 44px;
  border-radius: 26px;
  background: linear-gradient(115deg, #b84674, #8957a5);
  box-shadow: 0 4px 12px #a1467833;
  white-space: nowrap;
}
.view:hover {
  filter: brightness(1.09);
}
@media (max-width: 1100px) {
  .atlas-head {
    padding-inline: 1.35rem;
  }
  .tools {
    gap: 0.65rem;
  }
  .types button {
    padding-inline: 0.75rem;
  }
  .line {
    width: 1.55rem;
  }
  .steps {
    gap: 0.2rem;
  }
}
@media (max-width: 900px) {
  .atlas-head {
    grid-template-columns: 1fr auto;
    gap: 0.55rem;
    padding-block: 0.85rem 0.42rem;
  }
  .steps {
    grid-column: 1/-1;
    grid-row: 2;
    gap: 0.6rem;
  }
  .line {
    width: 3.2rem;
  }
  .steps button {
    min-height: 36px;
  }
}
@container (width < 760px) or (height < 420px) {
  .map {
    gap: 0.7rem 0.8rem;
    padding: 0.6rem 0.65rem 1.4rem;
  }
  .cloud {
    width: 30%;
    height: clamp(6.7rem, 17cqw, 9rem);
    font-size: 1.06rem;
  }
  .map .puff strong.long {
    font-size: 1em;
  }
  .cloud.hub {
    font-size: 1.09rem;
  }
}
@container (width < 560px) {
  .map {
    max-width: 460px;
    gap: 0.7rem 0.5rem;
  }
  .cloud {
    width: 47%;
    height: clamp(6.5rem, calc(19cqh - 1rem), 8rem);
    font-size: 1rem;
  }
  .cloud.hub {
    margin: 0 22%;
    width: 55%;
    height: clamp(7rem, 19cqh, 9.25rem);
    font-size: 1.15rem;
  }
  .map .puff strong.long {
    font-size: 0.97em;
  }
  .puff:has(.long) {
    gap: 0;
    padding-top: 0.24em;
  }
  .puff:has(.long) .glyph {
    font-size: 1em;
  }
  .puff {
    gap: 0.12em;
  }
  .cloud:not(.hub):nth-child(even) {
    transform: translateY(0.55rem);
  }
}
@media (max-width: 720px) {
  .brand > i {
    width: 2.62rem;
    height: 2.62rem;
    font-size: 1.1rem;
  }
  .brand {
    gap: 0.54rem;
  }
  .brand small {
    font-size: 0.57rem;
  }
  h2 {
    font-size: 1.21rem;
  }
  .atlas-head {
    padding-inline: 1rem;
    padding-top: max(0.9rem, env(safe-area-inset-top));
  }
  .atlas-close {
    height: 38px;
    width: 38px;
  }
  .types button {
    padding: 0.29rem 0.62rem;
    font-size: 0.94rem;
    min-height: 32px;
  }
  .line {
    width: 2.4rem;
  }
  .tools {
    gap: 0.45rem;
  }
  .steps {
    gap: 0.28rem;
  }
  .steps button {
    padding: 0.24rem;
  }
  .steps b {
    width: 1.72rem;
    height: 1.72rem;
  }
  .scenery {
    width: 155%;
    left: -27.5%;
  }
  .dawn {
    width: 8vw;
    left: 7%;
    top: max(17%, 115px);
  }
  .dusk {
    width: 5vw;
    right: 8%;
    top: max(21%, 128px);
  }
  footer {
    padding: 0.5rem 0.86rem max(0.95rem, env(safe-area-inset-bottom));
  }
  .dock {
    gap: 0.55rem;
    width: 100%;
    justify-content: space-between;
    padding: 0.55rem 0.58rem 0.55rem 1rem;
    border-radius: 26px;
  }
  .scope {
    flex: 1;
    gap: 0.32rem;
    font-size: 0.96rem;
    line-height: 1.26;
  }
  .atlas-path {
    gap: 0.2rem 0.45rem;
  }
  .atlas-path button {
    min-height: 27px;
  }
  .hint {
    gap: 0.42rem;
  }
  .view {
    gap: 0.55rem;
    padding: 0.56rem 1rem;
  }
  .back {
    margin-left: -0.3rem;
    width: 34px;
    height: 34px;
  }
}
@media (max-width: 380px) {
  .dock:has(.atlas-path) {
    flex-wrap: wrap;
    border-radius: 20px;
  }
  .dock:has(.atlas-path) .view {
    width: 100%;
    justify-content: center;
  }
  .brand > i,
  .hint i {
    display: none;
  }
  .line {
    width: 1.2rem;
  }
  .types button {
    padding-inline: 0.44rem;
  }
  .atlas-head {
    gap: 0.45rem;
    padding-inline: 0.78rem;
  }
  .view {
    font-size: 0.93rem;
    padding-inline: 0.72rem;
  }
}
@media (max-height: 520px) {
  .atlas-head {
    padding-block: 0.38rem;
    grid-template-columns: 1fr auto 1fr;
  }
  .balloon {
    display: none;
  }
  .steps {
    grid-column: 2;
    grid-row: 1;
    gap: 0.25rem;
  }
  .line {
    width: 1rem;
  }
  .brand small,
  .brand > i {
    display: none;
  }
  footer {
    padding-block: 0.3rem;
  }
  .dock {
    padding-block: 0.32rem;
  }
}
@media (max-height: 520px) and (max-width: 720px) {
  .atlas-head {
    grid-template-columns: 1fr auto;
  }
  .steps {
    display: none;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .scenery {
    transform-origin: 50% 76%;
    animation: unfold 850ms cubic-bezier(.16, .8, .24, 1);
  }
  .atlas-head,
  .dock {
    animation: settle 460ms 110ms cubic-bezier(.2, .8, .2, 1) backwards;
  }
  .atlas-head {
    --start-y: -20px;
  }
  .dock {
    --start-y: 26px;
    animation-delay: 190ms;
  }
  .routes {
    animation: unfold 470ms ease-out;
  }
  .stage,
  .atlas-head,
  footer {
    transition: opacity 200ms ease, scale 290ms ease-in;
  }
  dialog[inert] .atlas :is(.stage, .atlas-head, footer) {
    opacity: 0;
    scale: 0.94;
  }
  @keyframes unfold {
    from {
      opacity: 0;
      scale: 1.1;
    }
  }
  @keyframes settle {
    from {
      opacity: 0;
      translate: 0 var(--start-y);
    }
  }
  .balloon {
    animation: sway 7s ease-in-out infinite alternate;
  }
  .spark {
    animation: twinkle 3s infinite alternate ease-in-out;
  }
  .puff {
    animation:
      arrive 0.4s var(--delay) both cubic-bezier(0.19, 0.94, 0.34, 1.22),
      bob 5s var(--phase) ease-in-out infinite alternate;
  }
  .cloud:is(:hover, :focus-visible) .puff {
    animation-play-state: running, paused;
  }
  .routes path.lit {
    animation: flow 1.2s linear infinite;
  }
  @keyframes flow {
    to {
      stroke-dashoffset: -24;
    }
  }
  @keyframes twinkle {
    to {
      opacity: 0.15;
      transform: rotate(45deg);
    }
  }
  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(12px) scale(0.86);
    }
  }
  @keyframes bob {
    from {
      translate: 0 -3px;
    }
    to {
      translate: 0 3px;
    }
  }
  @keyframes sway {
    to {
      transform: translate(10px, -12px);
    }
  }
}
</style>
