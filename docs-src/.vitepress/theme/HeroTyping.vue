<script setup lang="ts">
// Hero tagline typed live, one line per workspace. The first line is in the page as plain text
// (search engines, no JavaScript); typing starts in the browser and stops for "reduce motion".
import { ref, onMounted, onBeforeUnmount } from 'vue'

const LINES = [
  { ws: 'LogiDFT', text: 'From DFT log files to Supporting Information' },
  { ws: 'Analyse', text: 'From Gaussian and ORCA logs to energy profiles' },
  { ws: 'Builder', text: 'From a 2D sketch to Gaussian and ORCA inputs' },
  { ws: 'SI Writer', text: 'From your spectra and data to a checked SI' }
]
const shown = ref(LINES[0].text)
const ws = ref(LINES[0].ws)
const typing = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
let stop = false

const wait = (ms: number) => new Promise<void>(r => { timer = setTimeout(r, ms) })

async function run() {
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let i = 0
  typing.value = true
  while (!stop) {
    await wait(calm ? 4000 : 2600)
    if (stop) break
    const next = LINES[(i + 1) % LINES.length]
    if (calm) { shown.value = next.text; ws.value = next.ws; i++; continue }
    while (shown.value.length && !stop) { shown.value = shown.value.slice(0, -1); await wait(22) }
    ws.value = next.ws
    await wait(260)
    for (let k = 1; k <= next.text.length && !stop; k++) { shown.value = next.text.slice(0, k); await wait(48) }
    i++
  }
}
onMounted(() => { run() })
onBeforeUnmount(() => { stop = true; if (timer) clearTimeout(timer) })
</script>

<template>
  <p class="tagline ld-typing">
    <span class="ld-ws">{{ ws }}</span>
    <span class="ld-line" aria-live="off">{{ shown }}<span v-if="typing" class="ld-caret" aria-hidden="true"></span></span>
  </p>
</template>

<style scoped>
.ld-typing {
  margin: 0; padding-top: 8px; max-width: 392px; min-height: 4.2em;
  font-size: 18px; line-height: 28px; font-weight: 500; color: var(--vp-c-text-2);
}
@media (min-width: 640px) { .ld-typing { padding-top: 12px; max-width: 576px; font-size: 20px; line-height: 32px; } }
@media (min-width: 960px) { .ld-typing { font-size: 24px; line-height: 36px; } }
.ld-ws {
  display: inline-block; margin-bottom: 6px; padding: 1px 10px; border-radius: 999px;
  font-size: 13px; line-height: 22px; font-weight: 600; letter-spacing: .02em;
  color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft);
}
.ld-line { display: block; }
.ld-caret {
  display: inline-block; width: 2px; height: 1em; margin-left: 2px; vertical-align: -0.12em;
  background: var(--vp-c-brand-1); animation: ld-blink 1s steps(1) infinite;
}
@keyframes ld-blink { 50% { opacity: 0; } }
@media (max-width: 959px) { .ld-typing { margin: 0 auto; min-height: 5.4em; } }
</style>
