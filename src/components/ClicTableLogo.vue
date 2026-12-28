<script setup>
defineProps({
  surSombre: { type: Boolean, default: false },
  taille: { type: Number, default: 40 },
})
</script>

<template>
  <span class="ct-logo" :class="{ 'ct-logo--sombre': surSombre }">
    <svg :width="taille" :height="taille" viewBox="0 0 64 64" aria-hidden="true">
      <circle class="ct-symbole" cx="11.2" cy="11.2" r="6" />
      <circle class="ct-symbole" cx="45.8" cy="11.2" r="6" />
      <circle class="ct-symbole" cx="11.2" cy="45.8" r="6" />
      <path class="ct-symbole" d="M44.75 31.37 A16.5 16.5 0 1 0 31.37 44.75 L29 29 Z" />
      <path class="ct-detail" d="M33 33 L38.5 57.5 L44 50 L51.5 57.5 L57.5 51.5 L50 44 L57.5 38.5 Z" />
    </svg>
    <span class="ct-nom">Clic<em>&amp;</em>Table</span>
  </span>
</template>

<style scoped>
.ct-logo {
  --ct-symbole: #1f3d2b;
  --ct-detail: #c9a24d;
  --ct-mot: #1f3d2b;
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.ct-logo--sombre,
:global([data-theme="dark"] .ct-logo) {
  --ct-symbole: #c9a24d;
  --ct-detail: #f3ebdd;
  --ct-mot: #f3ebdd;
}
.ct-symbole { fill: var(--ct-symbole); }
.ct-detail { fill: var(--ct-detail); }
.ct-nom {
  font-family: var(--font-serif);
  font-size: 20px;
  color: var(--ct-mot);
  white-space: nowrap;
}
.ct-nom em { color: var(--ct-symbole); }
</style>
