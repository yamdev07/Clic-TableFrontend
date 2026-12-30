<template>
  <div class="menu-view">
    <header class="mv-header">
      <div>
        <div class="mv-title-row">
          <h1>Menu</h1>
          <span class="mv-badge" :class="`mv-badge--${menuMode}`">{{ header.badge }}</span>
        </div>
        <p class="mv-sub">{{ header.subtitle }}</p>
      </div>
      <div class="mv-controls">
        <label class="mv-search">
          <Search :size="16" />
          <input v-model="search" type="search" placeholder="Rechercher un plat…" />
        </label>
        <button v-if="canCreate" type="button" class="mv-extras" @click="openSupplements">
          <Sparkles :size="16" />
          <span>Suppléments &amp; Extras</span>
        </button>
        <button v-if="canCreate" type="button" class="mv-new" @click="openNew">
          <Plus :size="16" />
          <span>Nouveau plat</span>
        </button>
      </div>
    </header>
        <SpaceBar
      :spaces="spaces"
      :active-id="activeSpace?.id ?? null"
      :counts="spaceCounts"
      :can-create="canCreate"
      @select="selectedSpaceId = $event"
      @create="showSpaceForm = true"
    />

    <div class="mv-toolbar">
      <div class="mv-tabs">
        <button
          type="button"
          class="mv-tab"
          :class="{ 'is-active': selectedCategory === null }"
          :aria-pressed="selectedCategory === null"
          @click="selectedCategory = null"
        >
         Tous ({{ spaceItems.length }})
        </button>
        <button
         v-for="category in tabCategories"
          :key="category.id"
          type="button"
          class="mv-tab"
          :class="{ 'is-active': selectedCategory === category.id }"
          :aria-pressed="selectedCategory === category.id"
          @click="selectedCategory = category.id"
        >
          {{ category.name }}
        </button>
      </div>
      <div class="mv-filters">
        <button
          v-for="filter in FILTERS"
          :key="filter.key"
          type="button"
          class="mv-filter"
          :class="{ 'is-active': availability === filter.key }"
          :aria-pressed="availability === filter.key"
          @click="availability = filter.key"
        >
          {{ filter.label }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="mv-grid" aria-busy="true">
      <div v-for="n in 6" :key="n" class="sk sk-big sk-full"></div>
    </div>
    <p v-else-if="!loaded" class="mv-empty">
      Impossible de charger le menu. Nouvel essai automatique dans quelques secondes.
    </p>
        <div v-else-if="spaceItems.length === 0 && (activeSpace || !categories.length)" class="mv-empty">
      <UtensilsCrossed :size="32" />
      <p v-if="!canCreate">Demandez à votre gérant de préparer le menu</p>
      <p v-else-if="!activeSpace">Créez un espace, puis ajoutez-y vos plats</p>
      <p v-else>Ajoutez un plat à cet espace</p>
    </div>
    <div v-else-if="filteredItems.length === 0" class="mv-empty">
      <UtensilsCrossed :size="32" />
      <p>Aucun plat trouvé</p>
    </div>
    <div v-else class="mv-grid">
      <MenuItemCard
        v-for="item in filteredItems"
        :key="item.id"
        :item="item"
        :mode="menuMode"
        :category-name="menuStore.categoryName(item.category_id)"
        :now="now"
        :busy="busyItemIds.includes(item.id)"
        @report-out-of-stock="onReport"
        @restock="onRestock"
        @delete="onDelete"
        @edit="editingItem = $event"
      />
    </div>

    <OutOfStockModal
      v-if="reportingItem"
      :item="reportingItem"
      :category-name="menuStore.categoryName(reportingItem.category_id)"
      :author-name="authStore.userName"
      :author-role="authStore.userRoleLabel"
      :busy="busyItemIds.includes(reportingItem.id)"
      @confirm="confirmReport"
      @cancel="reportingItem = null"
    />

    <ItemFormModal
      v-if="showForm || editingItem"
      :item="editingItem"
      :categories="visibleCategories"
      :busy="saving"
      @confirm="onSave"
      @cancel="closeForm"
    />
        <SpaceFormModal
      v-if="showSpaceForm"
      :busy="saving"
      @confirm="onCreateSpace"
      @cancel="showSpaceForm = false"
    />
    <SupplementsModal
      v-if="showSupplements"
      :supplements="supplements"
      :loading="supplementsLoading"
      :saving="savingSupplement"
      :busy-ids="busySupplementIds"
      @add="onAddSupplement"
      @delete="onDeleteSupplement"
      @close="showSupplements = false"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref,watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Plus, Search, Sparkles, UtensilsCrossed } from '@lucide/vue'
import MenuItemCard from '@/components/menu/MenuItemCard.vue'
import OutOfStockModal from '@/components/menu/OutOfStockModal.vue'
import ItemFormModal from '@/components/menu/ItemFormModal.vue'
import SupplementsModal from '@/components/menu/SupplementsModal.vue'
import { useAuthStore } from '@/stores/auth'
import { useMenuStore } from '@/stores/menu'
import { getStockState } from '@/utils/menuDisplay'
import SpaceBar from '@/components/menu/SpaceBar.vue'
import SpaceFormModal from '@/components/menu/SpaceFormModal.vue'

const authStore = useAuthStore()
const menuStore = useMenuStore()
const {
  categories,
  items,
  loading,
  loaded,
  saving,
  busyItemIds,
  supplements,
  supplementsLoading,
  savingSupplement,
  busySupplementIds,
  spaces,
} = storeToRefs(menuStore)

const menuMode = computed(() => authStore.menuMode)
const canCreate = computed(() => menuMode.value === 'manage')

const HEADERS = {
  manage: {
    badge: 'Gestion & Réapprovisionnement',
    subtitle: 'Catalogue complet des mets, disponibilité en salle, gestion des stocks et réapprovisionnement',
  },
  report: {
    badge: 'Cuisine · Consultation & Signalement rupture',
    subtitle:
      'Consultez les mets et signalez immédiatement toute rupture d’ingrédients pour avertir la salle et la direction',
  },
  waiter: {
    badge: 'Consultation seule (Serveur)',
    subtitle: 'Consultez la composition, les prix et les disponibilités des mets pour le service en salle',
  },
  cashier: {
    badge: 'Consultation seule (Caisse)',
    subtitle:
      'Consultez les mets, descriptions et tarifs pour l’encaissement et la facturation sans modification',
  },
}

const header = computed(() => {
  if (menuMode.value === 'manage') return HEADERS.manage
  if (menuMode.value === 'report') return HEADERS.report
  return authStore.userRole === 'cashier' ? HEADERS.cashier : HEADERS.waiter
})

const FILTERS = [
  { key: 'all', label: 'Tous' },
  { key: 'available', label: 'Disponibles' },
  { key: 'out_of_stock', label: 'Épuisés' },
]

const search = ref('')
const selectedCategory = ref(null)
const availability = ref('all')
const now = ref(Date.now())
const reportingItem = ref(null)
const showForm = ref(false)
const editingItem = ref(null)
const showSupplements = ref(false)
// ── Espaces ──
const selectedSpaceId = ref(null)
const showSpaceForm = ref(false)

const activeSpace = computed(
  () => spaces.value.find((s) => s.id === selectedSpaceId.value) ?? spaces.value[0] ?? null,
)

const visibleCategories = computed(() =>
  activeSpace.value
    ? categories.value.filter((c) => c.menu_space_id === activeSpace.value.id)
    : categories.value,
)

const spaceItems = computed(() => {
  if (!activeSpace.value) return items.value
  const ids = new Set(visibleCategories.value.map((c) => c.id))
  return items.value.filter((item) => ids.has(item.category_id))
})

// Dans un espace, seules les catégories qui ont des plats ont un onglet
const tabCategories = computed(() =>
  activeSpace.value
    ? visibleCategories.value.filter((c) => spaceItems.value.some((i) => i.category_id === c.id))
    : categories.value,
)

const spaceCounts = computed(() => {
  const spaceOfCategory = new Map(categories.value.map((c) => [c.id, c.menu_space_id]))
  const counts = {}
  for (const item of items.value) {
    const id = spaceOfCategory.get(item.category_id)
    if (id) counts[id] = (counts[id] ?? 0) + 1
  }
  return counts
})

watch(tabCategories, (list) => {
  if (!list.some((c) => c.id === selectedCategory.value)) selectedCategory.value = null
})

function openNew() {
  if (!spaces.value.length && !categories.value.length) showSpaceForm.value = true
  else showForm.value = true
}

async function onCreateSpace(fields) {
  const id = await menuStore.createSpace(fields)
  if (!id) return
  selectedSpaceId.value = id
  showSpaceForm.value = false
}

const normalize = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

// Un plat masqué (indisponible sans rupture) ne se voit que sous « Tous »
const filteredItems = computed(() => {
  const query = normalize(search.value)
return spaceItems.value.filter((item) => {
    if (selectedCategory.value !== null && item.category_id !== selectedCategory.value) return false
    const state = getStockState(item)
    if (availability.value === 'available' && state !== 'available') return false
    if (availability.value === 'out_of_stock' && state !== 'out_of_stock') return false
    if (!query) return true
    return normalize(item.name).includes(query) || normalize(item.description).includes(query)
  })
})

const onReport = (item) => {
  reportingItem.value = item
}

// api.js affiche déjà les erreurs, et le store recharge le menu même après un refus
async function confirmReport(reason) {
  const item = reportingItem.value
  if (!item) return
  await menuStore.declareOutOfStock(item.id, reason)
  reportingItem.value = null
}

const onRestock = (item) => menuStore.restock(item.id)

async function onDelete(item) {
  const confirmed = window.confirm(`Supprimer « ${item.name} » du menu ?\n\nCette action est définitive.`)
  if (!confirmed) return
  await menuStore.deleteItem(item.id)
}

function closeForm() {
  showForm.value = false
  editingItem.value = null
}

async function onSave(fields) {
  const ok = editingItem.value
    ? await menuStore.updateItem(editingItem.value.id, fields)
    : await menuStore.createItem(fields)
  if (ok) closeForm()
}

// ── Suppléments & extras (gérant et administrateur) ──
function openSupplements() {
  showSupplements.value = true
  menuStore.loadSupplements()
}

const onAddSupplement = (fields) => menuStore.createSupplement(fields)

async function onDeleteSupplement(supplement) {
  const confirmed = window.confirm(
    `Supprimer le supplément « ${supplement.name} » ?\n\nCette action est définitive.`,
  )
  if (!confirmed) return
  await menuStore.deleteSupplement(supplement.id)
}

let reloadTimer = null

onMounted(() => {
  menuStore.loadMenu()
  menuStore.loadSpaces()
  // Rechargement toutes les 30 s : une rupture déclarée ailleurs finit par apparaître
  reloadTimer = setInterval(() => {
    now.value = Date.now()
    menuStore.loadMenu()
  }, 30000)
})

onBeforeUnmount(() => {
  clearInterval(reloadTimer)
})
</script>

<style scoped>
.menu-view {
  min-height: 100vh;
  padding: 24px 32px 40px;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
}
.mv-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; }
.mv-title-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.mv-title-row h1 { margin: 0; font-family: var(--font-serif); font-size: 30px; font-weight: 400; }
.mv-badge { padding: 4px 12px; border: 1px solid transparent; border-radius: 999px; font-size: 12px; font-weight: 600; }
.mv-badge--manage { background: var(--brand-soft); color: var(--brand-text); }
.mv-badge--report { background: color-mix(in srgb, var(--gold) 15%, transparent); color: var(--gold-text); border-color: color-mix(in srgb, var(--gold) 30%, transparent); }
.mv-badge--view { background: var(--surface-2); color: var(--text-muted); border-color: var(--border); }
.mv-sub { margin: 6px 0 0; font-size: 12px; color: var(--text-muted); max-width: 640px; }
.mv-controls { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.mv-search {
  display: flex; align-items: center; gap: 8px; width: 260px; height: 40px; padding: 0 12px; box-sizing: border-box;
  border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text-muted);
}
.mv-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 13px; }
.mv-extras {
  display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 14px; cursor: pointer;
  border: 1px solid color-mix(in srgb, var(--gold) 45%, var(--border)); border-radius: 12px; background: var(--surface);
  color: var(--text); font: inherit; font-size: 12px; font-weight: 600;
}
.mv-extras:hover { background: var(--surface-2); }
.mv-extras svg { color: var(--gold-text); }
.mv-new {
  display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px; cursor: pointer;
  border: 0; border-radius: 12px; background: var(--brand-button); color: var(--sidebar-text-active); font: inherit; font-size: 12px; font-weight: 600;
}
.mv-new:hover { background: var(--brand-hover); }
.mv-toolbar {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  padding-bottom: 12px; margin-bottom: 24px; border-bottom: 1px solid var(--border);
}
.mv-tabs, .mv-filters { display: flex; gap: 4px; flex-wrap: wrap; }
.mv-tab, .mv-filter {
  min-height: 36px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; cursor: pointer;
  color: var(--text-muted); font: inherit; font-size: 12px; font-weight: 600;
}
.mv-tab:hover, .mv-filter:hover { color: var(--text); background: var(--surface-2); }
.mv-tab.is-active { color: var(--brand-text); box-shadow: inset 0 -2px 0 var(--brand-text); border-radius: 8px 8px 0 0; }
.mv-filter.is-active { background: var(--brand-soft); color: var(--brand-text); }
.mv-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 24px; align-items: start; }
.mv-empty {
  display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 0; padding: 48px 16px;
  border: 1px solid var(--border); border-radius: 12px; background: var(--surface);
  color: var(--text-muted); font-size: 13px; text-align: center;
}
.mv-empty p { margin: 0; }
@media (max-width: 900px) {
  .menu-view { padding: 20px 16px 32px; }
  .mv-search { width: 100%; }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .menu-view { padding: 12px 12px 32px; }
  .mv-title-row h1 { font-size: 24px; }
  .mv-controls { width: 100%; }
  .mv-search { height: 44px; }
  .mv-search input { font-size: 16px; }
  .mv-extras, .mv-new { flex: 1; justify-content: center; height: 44px; }
  .mv-tabs, .mv-filters { flex-wrap: nowrap; overflow-x: auto; width: 100%; }
  .mv-tab, .mv-filter { min-height: 44px; white-space: nowrap; flex-shrink: 0; }
  .mv-grid { gap: 14px; }
}
</style>
