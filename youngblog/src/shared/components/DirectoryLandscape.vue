<template>
  <svg viewBox="0 0 940 180" fill="none" aria-hidden="true" :class="{ evening: links }">
    <defs>
      <linearGradient id="dir-sky" x2="0" y2="1">
        <stop stop-color="var(--sky)" />
        <stop offset=".54" stop-color="var(--haze)" />
        <stop offset="1" stop-color="#ffe7bc" />
      </linearGradient>
      <linearGradient id="dir-ridge" x2=".1" y2="1">
        <stop stop-color="var(--rock)" />
        <stop offset="1" stop-color="var(--mist)" />
      </linearGradient>
      <radialGradient id="dir-light">
        <stop stop-color="#fff9db" />
        <stop offset="1" stop-color="#fff3cd" stop-opacity="0" />
      </radialGradient>
      <path
        id="dir-pine"
        d="M0 0l-3 11 1-1-4 8 3-1-5 8 4-1-6 9 9-2v7h2v-7l8 2-5-9 4 1-5-8 3 1-4-8 1 1z"
      />
      <g id="dir-grove">
        <use
          v-for="(h, i) in heights"
          :key="i"
          href="#dir-pine"
          :transform="`translate(${i * 6} ${38 - h}) scale(${h / 38})`"
        />
      </g>
      <g id="dir-roof">
        <path d="M-24 0Q-9 -1 0 -10Q10 -1 24 0L21 3Q0 6 -21 3Z" fill="currentColor" />
        <path d="M-12 3H12V12H-12Z" fill="#8d5b72" />
        <path d="M-8 5v5m5-5v5m6-5v5m5-5v5" stroke="#ffda9d" stroke-width="2.7" />
        <path d="M-16 3v8m32-8v8" stroke="currentColor" stroke-width="2" />
      </g>
      <path id="dir-bird" d="M0 1Q5 0 8 5Q11 0 17 0Q11 2 8 8Q5 3 0 1" fill="currentColor" />
      <filter id="dir-grain">
        <feTurbulence type="fractalNoise" baseFrequency=".68" numOctaves="3" stitchTiles="stitch" />
      </filter>
    </defs>

    <path fill="url(#dir-sky)" d="M0 0H940V180H0Z" />
    <circle cx="564" cy="75" r="141" fill="url(#dir-light)" />
    <circle cx="564" cy="75" r="41" fill="#fffbe7" />
    <g fill="#fff8ec" opacity=".75">
      <path
        d="M30 38h219l-8-2h42q25-10 51 0l88 2-35 3H79zm261 23h115q18-7 40-2l97 2-46 2H350zm307-35h120q37-13 53-5l129 6-73 4H690zm-69 59 107-4 11-3 31 4 65 2-69 2z"
      />
      <path d="M24 80h315l-60 4 113 2H100zm352-61h99l-40 2zM611 48h103l-38 2z" />
    </g>
    <path
      fill="var(--mist)"
      d="M0 117L212 61 246 69 277 62 361 97 395 94 421 83 450 96 484 91 511 99 526 95 565 108 595 94 612 96 677 61 692 67 708 63 760 95 880 56 940 86V180H0Z"
    />
    <path
      fill="url(#dir-ridge)"
      opacity=".8"
      d="M108 137L290 94 318 99 354 86 376 88 440 45 448 48 455 45 514 87 540 94 582 119 615 110 665 94 709 95 786 45 798 49 873 14 940 26V180H108Z"
    />
    <path
      fill="#fff5e6"
      opacity=".84"
      d="M376 88l64-43 8 3 7-3 59 42-34-17 8 9-24-16 2 10-16-16-12 14 2-12-26 22 7-11zm348 1 62-44 12 4 75-35 20 4-49 9-33 24 2-4-18 9-8-4-15 17 4-10z"
    />
    <path
      fill="var(--rock)"
      opacity=".44"
      d="M0 144l239-71 38 2 44 26 39 4 49-9 64 21 79 14 67-18 18-2 59-28 64 5 72-41 109-14v147H0Z"
    />
    <path fill="var(--water)" d="M0 130H940V180H0Z" />
    <path
      fill="#fff4df"
      opacity=".84"
      d="M341 130h391l-93 3-103 1 54 2-29 2 71 2-68 2-33 2 56 2-12 2 28 2-107 2 55-4-31-1 41-4-86-3 69-2-51-2 10-2zm184 27 92-2-31 3 20 2-87 1 44-3zm-66 10 130-2-38 2-2 2zm-81-31h68l-31 2zm243 10h73l-25 2z"
    />
    <g fill="var(--ridge)">
      <use href="#dir-grove" transform="translate(274 75) rotate(12)" />
      <use href="#dir-grove" transform="translate(350 106) scale(.57) rotate(12)" />
      <use href="#dir-grove" transform="translate(649 115) scale(.62) rotate(-14)" />
      <use href="#dir-grove" transform="translate(709 81) rotate(-9)" />
      <use href="#dir-grove" transform="translate(788 66) scale(1.4) rotate(-9)" />
      <path
        d="M0 113l204-41 80 29 48 15 67 10 44 12 47 5-169 3H0zm589 22 59-7 52-10 31-14 40-3 58-32 53 2 58-44v109z"
      />
    </g>
    <g v-if="!links" transform="translate(757 82)" color="var(--ink)">
      <path d="M0-58V0M-7-36H7m-12-4H5m-9-4H4m-7-4H3" stroke="currentColor" stroke-width="1.8" />
      <use
        v-for="i in 5"
        :key="i"
        href="#dir-roof"
        :transform="`translate(0 ${(i - 3) * 11}) scale(${0.61 + i * 0.11} 1)`"
      />
      <path d="M-22 33h44l4 6h-52Z" fill="currentColor" />
    </g>
    <g v-else class="plane">
      <path
        d="M298 113C428 174 443 21 543 74S696 95 662 63 580 155 749 55"
        stroke="#725484"
        stroke-dasharray="5 6"
        stroke-width="1.6"
      />
      <path d="M714 43 812 17 770 85 751 59Z" fill="#fffdf8" stroke="#b8a2c3" />
      <path d="M751 59 812 17 756 63 749 79Z" fill="#b19bc3" />
      <path d="M749 79 756 63 763 72Z" fill="#735b8c" />
    </g>
    <g color="var(--ink)">
      <use href="#dir-bird" transform="translate(588 43) rotate(-13) scale(.92)" />
      <use href="#dir-bird" transform="translate(612 30) rotate(10) scale(.62)" />
      <use href="#dir-bird" transform="translate(635 41) rotate(-20) scale(.46)" />
      <use href="#dir-bird" transform="translate(365 46) rotate(-14) scale(.68)" />
      <use href="#dir-bird" transform="translate(348 36) rotate(10) scale(.45)" />
    </g>
    <g fill="var(--ink)">
      <use href="#dir-grove" transform="translate(613 145) scale(.56) rotate(-7)" />
      <use href="#dir-grove" transform="translate(642 133) scale(.9) rotate(-14)" />
      <use href="#dir-grove" transform="translate(716 110) rotate(-5)" />
      <use href="#dir-grove" transform="translate(798 67) scale(1.7) rotate(-14)" />
      <use href="#dir-pine" transform="translate(898 16) scale(3.5)" />
      <use href="#dir-pine" transform="translate(937 -9) scale(3.6)" />
      <path
        d="M464 180l134-11 37-9 61-11 47-13 36-4 34-20 56-13 71-34v115zm-464 0V63l189 43 54-4 64 33 33 15 117 18 35 12z"
      />
      <use href="#dir-grove" transform="translate(230 59) scale(1.7) rotate(16)" />
      <use href="#dir-grove" transform="translate(337 127) scale(.75) rotate(10)" />
    </g>
    <path
      d="M0 0H940V180H0Z"
      filter="url(#dir-grain)"
      opacity=".12"
      style="mix-blend-mode: multiply"
    />
  </svg>
</template>

<script setup>
defineProps({ links: Boolean })
const heights = [28, 19, 37, 24, 17, 26, 21, 30, 15, 21, 25, 35, 19, 23, 16, 11]
</script>

<style scoped>
svg {
  --sky: #afcfe6;
  --haze: #ffe2da;
  --mist: #e9c9d3;
  --rock: #9287b7;
  --water: #f5d1c4;
  --ridge: #7976a0;
  --ink: #434368;
}
.evening {
  --sky: #aebff2;
  --haze: #ffd9ee;
  --mist: #d7c9e6;
  --rock: #709cc4;
  --water: #b7dfe2;
  --ridge: #5784a1;
  --ink: #34536f;
}
@media (prefers-reduced-motion: no-preference) {
  .plane {
    animation: drift 6s ease-in-out infinite alternate;
  }
  @keyframes drift {
    to {
      transform: translate(6px, -6px);
    }
  }
}
</style>
