<script setup lang="ts">
import { withBase } from 'vitepress'
</script>

<template>
  <a class="ld-dev" :href="withBase('/developer.html')" title="Developer" aria-label="About the developer">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
    </svg>
  </a>
</template>

<style scoped>
.ld-dev {
  display: flex; align-items: center; justify-content: center; width: 36px; height: 36px;
  color: var(--vp-c-text-2); transition: color .25s;
}
.ld-dev:hover { color: var(--vp-c-text-1); }
/* a divider between the GitHub icon and this one, like the one before GitHub (shown when the GitHub icon is) */
@media (min-width: 1280px) {
  .ld-dev { position: relative; margin-left: 24px; }
  .ld-dev::before {
    content: ""; position: absolute; left: -8px; top: 6px; width: 1px; height: 24px;
    background-color: var(--vp-c-divider);
  }
}
</style>
