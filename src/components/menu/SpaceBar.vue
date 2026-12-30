<template>
  <div class="spb">
    <span class="spb-label">Espaces :</span>
    <button
      v-for="space in spaces"
      :key="space.id"
      type="button"
      class="spb-tab"
      :class="{ 'is-active': space.id === activeId }"
      :aria-pressed="space.id === activeId"
      @click="emit('select', space.id)"
    >
      <component :is="ICONS[space.type] ?? Layers" :size="14" />
      <span>{{ space.name }}</span>
      <span class="spb-count">{{ counts[space.id] ?? 0 }}</span>
    </button>
    <span v-if="!spaces.length" class="spb-none">Aucun espace créé</span>
    <button v-if="canCreate" type="button" class="spb-new" @click="emit('create')">
      <Plus :size="14" />
      <span>Créer un espace</span>
    </button>
  </div>
</template>

<script setup>
import { Layers, Plus, UtensilsCrossed, Wine } from '@lucide/vue'

defineProps({
  spaces: { type: Array, default: () => [] },
  activeId: { type: String, default: null },
  counts: { type: Object, default: () => ({}) },
  canCreate: { type: Boolean, default: false },
})

const emit = defineEmits(['select', 'create'])

const ICONS = { restaurant: UtensilsCrossed, bar: Wine, other: Layers }
</script>

<style scoped>
.spb {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 16px;
  padding: 12px; background: var(--surface); border: 1px solid var(--border); border-radius: 14px;
}
.spb-label { font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text); }
.spb-none { font-size: 12px; font-style: italic; color: var(--text); }
.spb-tab, .spb-new {
  display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; cursor: pointer;
  border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2);
  color: var(--text); font: inherit; font-size: 12px; font-weight: 600;
}
.spb-tab.is-active { background: #1f3d2b; border-color: #1f3d2b; color: #f3ebdd; }
.spb-count { font-size: 10px; opacity: 0.75; }
.spb-new { margin-left: auto; border-color: var(--brand); }
</style>
