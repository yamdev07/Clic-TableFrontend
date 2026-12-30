<template>
  <div class="pos-page">
    <!-- En-tête -->
    <div class="pos-topbar">
      <div>
        <div class="breadcrumb">
          <span>Clic<em>&amp;</em>Table</span>
          <span>›</span>
          <span class="breadcrumb-active">Gestion des commandes (POS)</span>
        </div>
        <div class="title-row">
          <h1 class="page-title">Gestion des commandes</h1>
          <span class="count-pill">{{ allItems.length }} mets à la carte</span>
        </div>
      </div>

      <div class="topbar-actions">
        <button type="button" class="ghost-btn" @click="router.push('/tables')">
          <span>⊞</span>
          <span>Plan des tables</span>
        </button>
        <button type="button" class="ghost-btn" @click="router.push('/orders')">
          <span>🧾</span>
          <span>Suivi Commandes</span>
        </button>
      </div>
    </div>
        <SpaceBar
      :spaces="spaces"
      :active-id="activeSpace?.id ?? null"
      :counts="spaceCounts"
      :can-create="canCreate"
      @select="selectSpace"
      @create="showSpaceForm = true"
    />
    <SpaceFormModal
      v-if="showSpaceForm"
      :busy="menuStore.saving"
      @confirm="onCreateSpace"
      @cancel="showSpaceForm = false"
    />

    <!-- Barre de catégories -->
    <div class="categories-bar">
      <button
        v-for="cat in categoryPills"
        :key="cat.key"
        type="button"
        class="cat-pill"
        :class="{ active: selectedCategoryKey === cat.key }"
        @click="selectedCategoryKey = cat.key"
      >
        <span>{{ cat.label }}</span>
      </button>
    </div>

    <!-- Grille 2 colonnes : Catalogue (gauche) + Ticket (droite) -->
    <div class="pos-grid">
      <!-- Colonne gauche : plats -->
      <section class="catalog-col">
        <div class="catalog-toolbar">
          <div class="catalog-heading">
               <span>{{ activeSpace ? activeSpace.name : 'TOUS LES ARTICLES DU MENU' }}</span>
            <span class="catalog-num">({{ filteredItems.length }})</span>
          </div>

          <input
            v-model="searchQuery"
            type="text"
            class="search-input"
            placeholder="Rechercher burger, wrap, pizza, boisson..."
          />
        </div>

        <div v-if="loadingMenu" class="dishes-grid">
          <div v-for="n in 8" :key="n" class="dish-skeleton"></div>
        </div>
         <div v-else-if="spaceItems.length === 0" class="empty-box">
          <span>🍽️</span>
          <p v-if="!canCreate">Demandez à votre gérant de préparer le menu</p>
          <p v-else-if="!activeSpace">Créez un espace, puis ajoutez-y vos plats</p>
          <template v-else>
            <p>Ajoutez un plat à cet espace</p>
            <button type="button" class="ghost-btn" @click="router.push('/menu')">Aller au menu</button>
          </template>
        </div>

        <div v-else-if="filteredItems.length === 0" class="empty-box">
          <span>🍽️</span>
          <p>Aucun plat ne correspond à votre filtre.</p>
        </div>

        <div v-else class="dishes-grid">
          <div
            v-for="item in filteredItems"
            :key="item.id"
            class="dish-card"
            :class="{ unavailable: !item.is_available, customizable: isCustomizable(item) }"
            @click="item.is_available && handleDishClick(item)"
          >
            <div class="dish-media">
              <img
                :src="item.image_url || item.imageUrl || defaultDishImage"
                :alt="item.name"
                loading="lazy"
              />
              <span class="dish-cat-badge">{{ item.categoryName }}</span>
              <span v-if="!item.is_available" class="dish-soldout-badge">Épuisé</span>
            </div>

            <div class="dish-body">
              <div>
                <h3 class="dish-name">{{ item.name }}</h3>
                <p class="dish-desc">{{ item.description || 'Préparé à la commande' }}</p>
                <span v-if="isCustomizable(item)" class="dish-custom-tag">
                  🌶️ Choix Piment &amp; Boisson
                </span>
              </div>

              <div class="dish-foot">
                <span class="dish-price">{{ formatMoney(item.price) }}</span>
                <div class="dish-foot-right">
                  <span v-if="getItemQtyInCart(item.id) > 0" class="in-cart-badge">
                    x{{ getItemQtyInCart(item.id) }}
                  </span>
                  <button
                    type="button"
                    class="plus-btn"
                    :disabled="!item.is_available"
                    @click.stop="handleDishClick(item)"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Colonne droite : Ticket -->
      <aside class="ticket-col">
        <input
          v-model="ticketSearch"
          type="text"
          class="search-input full-width"
          placeholder="Rechercher dans la commande..."
        />

        <div class="service-row">
          <div class="field-group">
            <label class="field-label">TYPE DE SERVICE</label>
            <select v-model="diningType" class="field-select">
              <option value="Sur place">🍽️ Sur place</option>
              <option value="À emporter">🛍️ À emporter</option>
            </select>
          </div>

          <div class="field-group">
            <label class="field-label">TABLE ASSIGNÉE</label>
            <div v-if="diningType === 'À emporter'" class="field-readonly">
              Comptoir (Emport)
            </div>
            <select v-else v-model="selectedTableId" class="field-select">
              <option v-for="t in tables" :key="t.id" :value="t.id">
                Table {{ t.code || t.number }} ({{ t.capacity || 4 }} pl.){{ isTableOccupied(t) ? ' · Occupée' : '' }}
              </option>
            </select>
          </div>
        </div>

        <!-- Sélecteur nombre de personnes (Sur place) -->
        <div v-if="diningType === 'Sur place'" class="guests-box">
          <div class="guests-top">
            <span class="field-label">👥 PERSONNES À TABLE *</span>
            <span class="guests-pill" :class="{ missing: isGuestCountMissing }">
              <template v-if="guestCount && tableCapacity">
                {{ guestCount }} pers. / {{ tableCapacity }} pl.
              </template>
              <template v-else-if="guestCount">
                {{ guestCount }} pers.
              </template>
              <template v-else>
                À renseigner
              </template>
            </span>
          </div>

          <div class="guests-controls">
            <div class="quick-guests">
              <button
                v-for="n in [1, 2, 3, 4, 5, 6]"
                :key="n"
                type="button"
                class="guest-num-btn"
                :class="{ active: guestCount === n }"
                @click="guestCount = n"
              >
                {{ n }}
              </button>
            </div>

            <div class="guest-stepper">
              <button type="button" @click="stepGuests(-1)">−</button>
              <span>{{ guestCount ?? '?' }}</span>
              <button type="button" @click="stepGuests(1)">+</button>
            </div>
          </div>

          <div v-if="extraChairsCount > 0" class="capacity-warning">
            <span>⚠️</span>
            <span>
              Capacité standard : {{ tableCapacity }} places (prévoir {{ extraChairsCount }} chaise(s) en plus).
            </span>
          </div>
        </div>

        <!-- En-tête commande en cours -->
        <div class="ticket-meta-bar">
          <span class="ticket-title">🛍️ Commande en cours</span>
          <span class="ticket-context">
            {{
              diningType === 'À emporter'
                ? 'À EMPORTER'
                : `${currentTableLabel} · ${guestCount ? `${guestCount} PERS.` : '? PERS.'}`
            }}
          </span>
        </div>

        <!-- Liste des articles -->
        <div class="ticket-list">
          <div v-if="visibleCart.length === 0" class="ticket-empty">
            <p>Aucun plat sélectionné.</p>
            <small>Cliquez sur <strong>+</strong> sur n'importe quel plat à gauche pour composer le ticket.</small>
          </div>

          <div v-for="(line, index) in visibleCart" :key="line.uid" class="ticket-line">
            <div class="ticket-line-top">
              <div>
                <div class="ticket-line-name">{{ line.name }}</div>
                <div class="ticket-line-sub">{{ formatMoney(line.price * line.quantity) }}</div>
                <div v-if="line.optionsSummary" class="ticket-note-chip">
                  {{ line.optionsSummary }}
                </div>
                <div v-if="line.special_instructions" class="ticket-note-chip">
                  Note : {{ line.special_instructions }}
                </div>
              </div>
              <button type="button" class="icon-trash" @click="removeLine(index)" title="Supprimer">
                🗑️
              </button>
            </div>

            <div class="ticket-line-bottom">
              <div class="qty-group">
                <button type="button" class="qty-mini" @click="changeQty(index, -1)">−</button>
                <span class="qty-val">{{ line.quantity }}</span>
                <button type="button" class="qty-mini plus" @click="changeQty(index, 1)">+</button>
              </div>

              <button type="button" class="note-btn" @click="line.editingNote = !line.editingNote">
                {{ line.special_instructions ? 'Modifier note' : '+ Note' }}
              </button>
            </div>

            <input
              v-if="line.editingNote"
              v-model="line.special_instructions"
              type="text"
              class="inline-note-input"
              placeholder="Ex: Sans piment, cuisson à point..."
              @keydown.enter="line.editingNote = false"
            />
          </div>
        </div>

        <!-- Totaux -->
        <div class="ticket-totals">
                  <div class="tot-row" data-test="tot-subtotal">
            <span>Sous-total</span>
            <strong>{{ formatMoney(subtotal) }}</strong>
          </div>
          <div v-for="row in ticket.rows" :key="row.key" class="tot-row" :data-test="`tot-${row.key}`">
            <span>{{ row.label }}</span>
            <span>{{ formatMoney(row.amount) }}</span>
          </div>
          <div class="tot-row grand">
            <span>{{ ticket.totalLabel }}</span>
            <span class="grand-val" data-test="tot-total">{{ formatMoney(total) }}</span>
          </div>
          <p v-if="ticket.note" class="tot-note">{{ ticket.note }}</p>
        </div>

        <button
          type="button"
          class="submit-pos-btn"
          :disabled="cart.length === 0 || isGuestCountMissing || submitting"
          @click="submitOrder"
        >
          <span v-if="submitting">Envoi en cuisine...</span>
          <span v-else-if="cart.length > 0 && isGuestCountMissing">
            Indiquez le nombre de personnes à table
          </span>
          <span v-else>
            Valider &amp; Envoyer en Cuisine ({{ formatMoney(total) }})
          </span>
        </button>
      </aside>
    </div>

    <!-- Modale de personnalisation (Piment, Boisson, Suppléments configurés, Note) -->
    <div v-if="customizingDish" class="modal-backdrop" @click.self="closeCustomization">
      <div class="modal-card">
        <div class="modal-head">
          <img
            :src="customizingDish.image_url || customizingDish.imageUrl || defaultDishImage"
            :alt="customizingDish.name"
            class="modal-thumb"
          />
          <div class="modal-head-info">
            <h3>{{ modalQty }}x {{ customizingDish.name }}</h3>
            <p>{{ customizingDish.description || 'Plat chaud préparé à la commande' }}</p>
            <div class="modal-base-price">{{ formatMoney(customizingDish.price) }}</div>
          </div>
          <div class="modal-qty-stepper">
            <button type="button" @click="modalQty = Math.max(1, modalQty - 1)">−</button>
            <span>{{ modalQty }}</span>
            <button type="button" @click="modalQty++">+</button>
          </div>
          <button type="button" class="modal-close" @click="closeCustomization">✕</button>
        </div>

        <div class="modal-body">
          <!-- Piment (options required_single en base, avec repli sur modalSpice) -->
          <div class="modal-block">
            <div class="modal-block-title">
              <span>🌶️ NIVEAU DE PIMENT / PRÉPARATION</span>
              <span class="req-tag">OBLIGATOIRE</span>
            </div>

            <div v-if="requiredOptions && requiredOptions.length > 0" class="spice-grid">
              <button
                v-for="opt in requiredOptions"
                :key="opt.id"
                type="button"
                class="spice-btn"
                :class="{ activeSpicy: modalRequiredOptionId === opt.id }"
                @click="modalRequiredOptionId = opt.id"
              >
                {{ opt.name }}
              </button>
            </div>

            <div v-else class="spice-grid">
              <button
                type="button"
                class="spice-btn"
                :class="{ activeSpicy: modalSpice === 'spicy' }"
                @click="modalSpice = 'spicy'"
              >
                🌶️ Pimenté (Spicy)
              </button>
              <button
                type="button"
                class="spice-btn"
                :class="{ activeMild: modalSpice === 'mild' }"
                @click="modalSpice = 'mild'"
              >
                🌿 Non pimenté / Doux
              </button>
            </div>
          </div>

          <!-- Boisson -->
          <div class="modal-block">
            <div class="modal-block-title">
              <span>BOISSON AU CHOIX (OPTIONNELLE)</span>
              <span>{{ modalDrinkPrice > 0 ? `+${formatMoney(modalDrinkPrice)}` : '0 FCFA' }}</span>
            </div>

            <div class="option-list">
              <button
                type="button"
                class="option-row"
                :class="{ selected: modalDrinkId === null }"
                @click="modalDrinkId = null"
              >
                <span>Sans boisson supplémentaire</span>
                <span class="opt-price">0 FCFA</span>
              </button>

              <button
                v-for="drink in availableDrinks"
                :key="drink.id"
                type="button"
                class="option-row"
                :class="{ selected: modalDrinkId === drink.id }"
                @click="modalDrinkId = modalDrinkId === drink.id ? null : drink.id"
              >
                <span>{{ drink.name }}</span>
                <span class="opt-price">+ {{ formatMoney(drink.price) }}</span>
              </button>
            </div>
          </div>

          <!-- Suppléments uniquement s'il y en a de configurés -->
          <div v-if="availableSupplements.length > 0" class="modal-block">
            <div class="modal-block-title">
              <span>SUPPLÉMENTS / EXTRAS</span>
              <span v-if="modalExtrasTotal > 0">+{{ formatMoney(modalExtrasTotal) }}</span>
            </div>
            <div class="option-list">
              <button
                v-for="extra in availableSupplements"
                :key="extra.id"
                type="button"
                class="option-row"
                :class="{ selected: selectedExtraIds.includes(extra.id) }"
                @click="toggleExtra(extra.id)"
              >
                <span>{{ extra.name }}</span>
                <span class="opt-price">+ {{ formatMoney(extra.price_delta) }}</span>
              </button>
            </div>
          </div>

          <!-- Note libre -->
          <div class="modal-block">
            <label class="modal-block-title">INSTRUCTIONS SPÉCIALES CUISINE (OPTIONNEL)</label>
            <input
              v-model="modalNote"
              type="text"
              class="search-input full-width"
              placeholder="Ex: Cuisson bien dorée, sauce à part..."
            />
          </div>
        </div>

        <div class="modal-foot">
          <button type="button" class="cancel-modal-btn" @click="closeCustomization">Annuler</button>
          <div class="modal-foot-right">
            <div class="modal-total-box">
              <small>TOTAL ARTICLE</small>
              <strong>{{ formatMoney(modalTotalPrice) }}</strong>
            </div>
            <button type="button" class="confirm-modal-btn" @click="confirmCustomization">
              Ajouter à la commande ({{ formatMoney(modalTotalPrice) }})
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import api from '@/services/api'
import { useMenuStore } from '@/stores/menu'
import { toast } from '@/composables/useNotif'
import { useBillingStore } from '@/stores/billing'
import { ticketRows } from '@/utils/billing'
import { buildItemRequests } from '@/utils/orderItems'
import SpaceBar from '@/components/menu/SpaceBar.vue'
import SpaceFormModal from '@/components/menu/SpaceFormModal.vue'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const menuStore = useMenuStore()
const { supplements } = storeToRefs(menuStore)

const defaultDishImage =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80'

const tables = ref([])
const categories = ref([])
const allItems = ref([])
const cart = ref([])
const loadingMenu = ref(true)
const submitting = ref(false)

const selectedCategoryKey = ref('all')
const searchQuery = ref('')
const ticketSearch = ref('')

const diningType = ref('Sur place')
const selectedTableId = ref(null)
const guestCount = ref(null)

// État modale personnalisation
const customizingDish = ref(null)
const modalQty = ref(1)
const modalSpice = ref('spicy')
const modalDishOptions = ref([])
const modalRequiredOptionId = ref(null)

const requiredOptions = computed(() =>
  modalDishOptions.value.filter((o) => o.type === 'required_single' && o.is_available !== false),
)
const modalDrinkId = ref(null)
const selectedExtraIds = ref([])
const modalNote = ref('')

const authStore = useAuthStore()
const canCreate = computed(() => ['admin', 'manager'].includes(authStore.user?.role))

const selectedSpaceId = ref(null)
const showSpaceForm = ref(false)
const spaces = computed(() => menuStore.spaces ?? [])
const activeSpace = computed(
  () => spaces.value.find((s) => s.id === selectedSpaceId.value) ?? spaces.value[0] ?? null,
)
const spaceItems = computed(() =>
  activeSpace.value
    ? allItems.value.filter((i) => i.spaceId === activeSpace.value.id)
    : allItems.value,
)
const spaceCounts = computed(() => {
  const counts = {}
  for (const item of allItems.value) {
    if (item.spaceId) counts[item.spaceId] = (counts[item.spaceId] ?? 0) + 1
  }
  return counts
})

// Seules les catégories qui ont des plats ont un bouton
const categoryPills = computed(() => {
  const found = new Map(spaceItems.value.map((i) => [i.categoryKey, i.categoryName]))
  return [
    { key: 'all', label: 'Tous les plats' },
    ...Array.from(found, ([key, label]) => ({ key, label })),
  ]
})

function selectSpace(id) {
  selectedSpaceId.value = id
  selectedCategoryKey.value = 'all'
}

async function onCreateSpace(fields) {
  const id = await menuStore.createSpace(fields)
  if (!id) return
  showSpaceForm.value = false
  await loadMenu()
  selectSpace(id)
}

const currentTable = computed(() =>
  tables.value.find((t) => String(t.id) === String(selectedTableId.value)),
)

const currentTableLabel = computed(() => {
  if (!currentTable.value) return 'Table'
  return `Table ${currentTable.value.code || currentTable.value.number}`
})

const tableCapacity = computed(() => {
  const cap = Number(currentTable.value?.capacity || 0)
  return cap > 0 ? cap : 0
})

const extraChairsCount = computed(() => {
  if (diningType.value !== 'Sur place') return 0
  if (!guestCount.value || !tableCapacity.value) return 0
  return Math.max(0, Number(guestCount.value) - tableCapacity.value)
})

const isTableOccupied = (t) =>
  ['occupee', 'occupied', 'busy'].includes(String(t.status || '').toLowerCase())

const isGuestCountMissing = computed(
  () => diningType.value === 'Sur place' && (!guestCount.value || guestCount.value < 1),
)

const isCustomizable = (item) => {
  const slug = (item.categorySlug || '').toLowerCase()
  const cat = (item.categoryName || '').toLowerCase()
  return (
    slug === 'plats-principaux' ||
    slug === 'grillades' ||
    cat.includes('plat') ||
    cat.includes('grillade')
  )
}

// Boissons proposées avec un plat : celles des espaces Bar
const availableDrinks = computed(() => {
  const barIds = new Set(spaces.value.filter((s) => s.type === 'bar').map((s) => s.id))
  return allItems.value.filter(
    (it) => it.is_available && (barIds.has(it.spaceId) || /boisson|drink/i.test(it.categoryName || '')),
  )
})

const availableSupplements = computed(() =>
  (supplements.value || []).filter((s) => s.is_available !== false),
)

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return spaceItems.value.filter(
    (item) =>
      (selectedCategoryKey.value === 'all' || item.categoryKey === selectedCategoryKey.value) &&
      (!q ||
        (item.name || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)),
  )
})

const visibleCart = computed(() => {
  const q = ticketSearch.value.trim().toLowerCase()
  if (!q) return cart.value
  return cart.value.filter((line) => (line.name || '').toLowerCase().includes(q))
})

const subtotal = computed(() =>
  cart.value.reduce((sum, line) => sum + Number(line.price || 0) * Number(line.quantity || 1), 0),
)
// TVA et frais de service : réglages du restaurant (GET /restaurant/billing), jamais des taux écrits ici
const billingStore = useBillingStore()
const ticket = computed(() => ticketRows(billingStore.totalsFor(subtotal.value)))
const total = computed(() => ticket.value.total)

const modalDrinkObj = computed(() =>
  availableDrinks.value.find((d) => d.id === modalDrinkId.value) || null,
)
const modalDrinkPrice = computed(() => Number(modalDrinkObj.value?.price || 0))
const modalExtrasTotal = computed(() =>
  selectedExtraIds.value.reduce((sum, id) => {
    const found = availableSupplements.value.find((e) => e.id === id)
    return sum + (found ? Number(found.price_delta || 0) : 0)
  }, 0),
)
// Prix de la ligne du plat (extras compris) : la boisson est une ligne à part
const modalUnitPrice = computed(() => Number(customizingDish.value?.price || 0) + modalExtrasTotal.value)
const modalTotalPrice = computed(() => (modalUnitPrice.value + modalDrinkPrice.value) * modalQty.value)

const formatMoney = (amount) =>
  `${new Intl.NumberFormat('fr-FR').format(Math.round(Number(amount || 0)))} FCFA`

const getItemQtyInCart = (menuItemId) =>
  cart.value
    .filter((l) => l.menu_item_id === menuItemId)
    .reduce((sum, l) => sum + l.quantity, 0)

const directAdd = (item, quantity = 1) => {
  const existing = cart.value.find(
    (l) =>
      l.menu_item_id === item.id &&
      !l.special_instructions &&
      (!l.options || l.options.length === 0) &&
      (!l.supplements || l.supplements.length === 0) &&
      Number(l.price) === Number(item.price),
  )
  if (existing) {
   existing.quantity += quantity
  } else {
    cart.value.push({
      uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      menu_item_id: item.id,
      name: item.name,
      price: Number(item.price || 0),
   quantity,
      options: [],
      supplements: [],
      optionsSummary: '',
      special_instructions: '',
      _backendInstructions: null,
      editingNote: false,
    })
  }
}

const openCustomization = async (item) => {
  customizingDish.value = item
  modalQty.value = 1
  modalSpice.value = 'spicy'
  modalRequiredOptionId.value = null
  modalDrinkId.value = null
  selectedExtraIds.value = []
  modalNote.value = ''
  modalDishOptions.value = Array.isArray(item.options) ? item.options : []
  modalRequiredOptionId.value = requiredOptions.value[0]?.id ?? null

  try {
    const res = await api.get(`/menu/${item.id}`)
    const detail = res.data?.data || res.data
    if (Array.isArray(detail?.options)) {
      modalDishOptions.value = detail.options
      const firstReq = detail.options.find(
        (o) => o.type === 'required_single' && o.is_available !== false,
      )
      modalRequiredOptionId.value = firstReq?.id ?? null
    }
  } catch (err) {
    console.error('Erreur chargement options du plat:', err)
  }
}

const resolveRequiredOptionId = () => {
  const reqOpts = requiredOptions.value
  if (reqOpts.length === 0) return null

  if (modalRequiredOptionId.value && reqOpts.some((o) => o.id === modalRequiredOptionId.value)) {
    return modalRequiredOptionId.value
  }

  const isNonSpicy = modalSpice.value !== 'spicy'
  const matched = reqOpts.find((o) => {
    const n = (o.name || '').toLowerCase()
    if (isNonSpicy) {
      return n.includes('non') || n.includes('sans') || n.includes('doux') || n.includes('mild')
    }
    return (
      !n.includes('non') &&
      !n.includes('sans') &&
      (n.includes('piment') || n.includes('fort') || n.includes('épic') || n.includes('spicy'))
    )
  })

  return (matched || reqOpts[0]).id
}

const closeCustomization = () => {
  customizingDish.value = null
  modalDishOptions.value = []
}

const toggleExtra = (id) => {
  if (selectedExtraIds.value.includes(id)) {
    selectedExtraIds.value = selectedExtraIds.value.filter((x) => x !== id)
  } else {
    selectedExtraIds.value.push(id)
  }
}

const confirmCustomization = () => {
  if (!customizingDish.value) return

  const reqOptionId = resolveRequiredOptionId()
  const chosenReqOpt = requiredOptions.value.find((o) => o.id === reqOptionId)

  const spiceLabel =
    chosenReqOpt?.name ||
    (modalSpice.value === 'spicy' ? 'Pimenté (Spicy)' : 'Non pimenté / Doux')

  const summaryParts = [spiceLabel]
  const optionsPayload = reqOptionId ? [{ menu_item_option_id: reqOptionId }] : []

  const chosenExtras = availableSupplements.value.filter((e) => selectedExtraIds.value.includes(e.id))
  const supplementsPayload = chosenExtras.map((e) => ({
    restaurant_supplement_id: e.id,
  }))

  if (chosenExtras.length > 0) {
    summaryParts.push(
      `Extras : ${chosenExtras.map((e) => `${e.name} (+${formatMoney(e.price_delta)})`).join(', ')}`,
    )
  }

  const cleanNote = modalNote.value.trim()
  const backendInstructions = cleanNote
    ? `${summaryParts.join(' · ')} · Note : ${cleanNote}`
    : summaryParts.join(' · ')

  cart.value.push({
    uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    menu_item_id: customizingDish.value.id,
    name: customizingDish.value.name,
    price: modalUnitPrice.value,
    quantity: modalQty.value,
    options: optionsPayload,
    supplements: supplementsPayload,
        optionsSummary: summaryParts.join(' · '),
    special_instructions: cleanNote,
    _backendInstructions: backendInstructions,
    editingNote: false,
  })
    // La boisson choisie devient sa propre ligne du ticket (et un article de la commande)
  if (modalDrinkObj.value) directAdd(modalDrinkObj.value, modalQty.value)

  closeCustomization()
}

const handleDishClick = (item) => {
  if (isCustomizable(item)) {
    openCustomization(item)
  } else {
    directAdd(item)
  }
}

const changeQty = (index, delta) => {
  const next = cart.value[index].quantity + delta
  if (next > 0) {
    cart.value[index].quantity = next
  } else {
    cart.value.splice(index, 1)
  }
}

const removeLine = (index) => {
  cart.value.splice(index, 1)
}

const stepGuests = (delta) => {
  const current = guestCount.value ?? 1
  guestCount.value = Math.max(1, Math.min(30, current + delta))
}

const loadTables = async () => {
  try {
    const res = await api.get('/tables')
    const list = Array.isArray(res.data) ? res.data : res.data?.data || []
    tables.value = list

    const paramTableId = route.params.tableId
    if (paramTableId) {
      const matched = list.find((t) => String(t.id) === String(paramTableId))
      if (matched) {
        selectedTableId.value = matched.id
        diningType.value = 'Sur place'
        return
      }
    }

    if (list.length > 0 && !selectedTableId.value) {
      selectedTableId.value = list[0].id
    }
  } catch (err) {
    console.error('Erreur chargement tables:', err)
  }
}

const loadMenu = async () => {
  loadingMenu.value = true
  try {
    const res = await api.get('/menu')
    const cats = Array.isArray(res.data) ? res.data : res.data?.data || []
    categories.value = cats

    const flat = []
    for (const cat of cats) {
      const items = cat.menu_items || cat.items || []
      for (const item of items) {
        flat.push({
          ...item,
          categoryName: cat.name || item.category || 'Menu',
          categorySlug: cat.slug || '',
           categoryKey: cat.id ?? cat.name,
          spaceId: cat.menu_space_id ?? null,
        })
      }
    }
    allItems.value = flat
  } catch (err) {
    console.error('Erreur chargement menu:', err)
  } finally {
    loadingMenu.value = false
  }
}

const submitOrder = async () => {
  if (cart.value.length === 0 || isGuestCountMissing.value) return
  submitting.value = true

  try {
    const payload = {
      table_id: diningType.value === 'À emporter' ? null : selectedTableId.value,
      type: diningType.value === 'À emporter' ? 'takeaway' : 'dine_in',
      guest_count: diningType.value === 'À emporter' ? 1 : guestCount.value,
    }

    const orderRes = await api.post('/orders', payload)
    const orderId = orderRes.data?.data?.id || orderRes.data?.id

    if (!orderId) {
      throw new Error('ID de commande introuvable après création')
    }

      await Promise.all(
      buildItemRequests(cart.value).map((body) => api.post(`/orders/${orderId}/items`, body)),
    )

    await api.post(`/orders/${orderId}/send-to-kitchen`)

    toast.success('Commande envoyée en cuisine !', {
      description: `Total ${formatMoney(total.value)} · ${cart.value.length} article(s)`,
      duration: 4000,
    })

    cart.value = []
    router.push('/orders')
  } catch (err) {
    console.error('Erreur validation commande:', err)
    toast.error('Erreur lors de la création', {
      description: err.response?.data?.message || err.message,
    })
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadTables(), loadMenu(), menuStore.loadSupplements(), billingStore.load(true)])
    await menuStore.loadSpaces?.()
})
</script>
<style scoped>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.pos-page {
  min-height: 100vh;
  background: var(--bg);
  padding: 24px 28px;
  font-family: var(--font-sans);
  color: var(--text);
}

.pos-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.breadcrumb em {
  font-style: normal;
  color: var(--gold-text);
  font-weight: 700;
}

.breadcrumb-active {
  color: var(--brand-text);
  font-weight: 600;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.page-title {
  margin: 0;
  font-size: 24px;
  font-weight: 800;
  color: var(--text);
}

.count-pill {
  font-size: 12px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 8px;
  background: var(--brand-soft);
  color: var(--brand-text);
}

.topbar-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.ghost-btn {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  border-radius: 11px;
  padding: 8px 13px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ghost-btn:hover {
  background: var(--surface-2);
}

.categories-bar {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 10px;
  margin-bottom: 18px;
}

.cat-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.cat-pill.active {
  background: var(--brand-button);
  border-color: var(--brand-button);
  color: var(--sidebar-text-active);
}

.pos-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.85fr) minmax(320px, 1fr);
  gap: 20px;
  align-items: start;
}

.catalog-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.catalog-toolbar {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.catalog-heading {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--text);
}

.catalog-num {
  color: var(--text-muted);
}

.search-input {
  width: 260px;
  padding: 8px 12px;
  border-radius: 11px;
  border: 1px solid var(--border);
  background: var(--surface-2);
  font-size: 12px;
  color: var(--text);
}

.search-input.full-width {
  width: 100%;
  box-sizing: border-box;
}

.dishes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 14px;
}

.dish-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: transform 0.15s ease, border-color 0.15s ease;
}

.dish-card.customizable {
  cursor: pointer;
}

.dish-card:hover:not(.unavailable) {
  transform: translateY(-2px);
  border-color: var(--brand-text);
}

.dish-card.unavailable {
  opacity: 0.55;
}

.dish-media {
  position: relative;
  height: 118px;
  background: var(--surface-2);
}

.dish-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.dish-cat-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  background: color-mix(in srgb, var(--sidebar-bg) 78%, transparent);
  color: var(--sidebar-text-active);
  font-size: 10px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
}

.dish-soldout-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  background: var(--danger);
  color: var(--sidebar-text-active);
  font-size: 10px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
}

.dish-body {
  padding: 11px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
  flex: 1;
}

.dish-name {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
}

.dish-desc {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.dish-custom-tag {
  display: inline-block;
  margin-top: 6px;
  font-size: 10px;
  font-weight: 700;
  color: var(--brand-text);
  background: var(--brand-soft);
  padding: 2px 7px;
  border-radius: 6px;
}

.dish-foot {
  padding-top: 8px;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.dish-price {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--brand-text);
}

.dish-foot-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.in-cart-badge {
  font-size: 10.5px;
  font-weight: 800;
  background: var(--brand-soft);
  color: var(--brand-text);
  padding: 2px 6px;
  border-radius: 999px;
}

.plus-btn {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--brand-text) 30%, var(--border));
  background: var(--brand-soft);
  color: var(--brand-text);
  font-weight: 800;
  cursor: pointer;
}

.plus-btn:hover:not(:disabled) {
  background: var(--brand-button);
  border-color: var(--brand-button);
  color: var(--sidebar-text-active);
}

.ticket-col {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  position: sticky;
  top: 20px;
}
.tot-note { margin: 0; font-size: 11px; color: var(--text-muted); }

.service-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.field-label {
  display: block;
  font-size: 10px;
  font-weight: 700;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.field-select,
.field-readonly {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 9px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--surface-2);
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
}

.field-readonly {
  color: var(--text-muted);
}

.guests-box {
  background: var(--brand-soft);
  border: 1px solid color-mix(in srgb, var(--brand-text) 28%, var(--border));
  border-radius: 14px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.guests-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.guests-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--brand-button);
  color: var(--sidebar-text-active);
}

.guests-pill.missing {
  background: color-mix(in srgb, var(--gold) 20%, transparent);
  color: var(--gold-text);
}

.guests-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}

.quick-guests {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
  flex: 1;
}

.guest-num-btn {
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.guest-num-btn.active {
  background: var(--brand-button);
  border-color: var(--brand-button);
  color: var(--sidebar-text-active);
}

.guest-stepper {
  display: flex;
  align-items: center;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text);
  overflow: hidden;
}

.guest-stepper button {
  width: 26px;
  height: 30px;
  border: 0;
  background: transparent;
  color: var(--text);
  cursor: pointer;
  font-weight: 700;
}

.guest-stepper span {
  min-width: 24px;
  text-align: center;
  font-size: 12px;
  font-weight: 800;
}

.capacity-warning {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--gold-text);
  line-height: 1.35;
}

.ticket-meta-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 8px;
  border-top: 1px solid var(--border);
  font-size: 11px;
}

.ticket-title {
  font-weight: 800;
}

.ticket-context {
  font-weight: 700;
  color: var(--text-muted);
}

.ticket-list {
  max-height: 260px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ticket-empty {
  text-align: center;
  padding: 24px 12px;
  border: 1px dashed var(--border);
  border-radius: 14px;
  font-size: 12px;
  color: var(--text-muted);
}

.ticket-line {
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 9px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ticket-line-top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.ticket-line-name {
  font-size: 12px;
  font-weight: 800;
}

.ticket-line-sub {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
}

.ticket-note-chip {
  margin-top: 4px;
  font-size: 10.5px;
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 14%, transparent);
  padding: 3px 7px;
  border-radius: 6px;
}

.icon-trash {
  border: 0;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
}

.ticket-line-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.qty-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.qty-mini {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-weight: 700;
  cursor: pointer;
}

.qty-mini.plus {
  background: var(--danger);
  border-color: var(--danger);
  color: var(--sidebar-text-active);
}

.qty-val {
  min-width: 20px;
  text-align: center;
  font-size: 12px;
  font-weight: 800;
}

.note-btn {
  border: 0;
  background: transparent;
  color: var(--success);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.inline-note-input {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: 11.5px;
}

.ticket-totals {
  border-top: 1px solid var(--border);
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--text-muted);
}

.tot-row {
  display: flex;
  justify-content: space-between;
}

.tot-row.grand {
  padding-top: 8px;
  border-top: 1px solid var(--border);
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
}

.grand-val {
  font-size: 18px;
  color: var(--danger);
}

.submit-pos-btn {
  width: 100%;
  padding: 12px 14px;
  border-radius: 12px;
  border: 0;
  background: var(--brand-button);
  color: var(--sidebar-text-active);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

.submit-pos-btn:hover:not(:disabled) {
  background: var(--brand-hover);
}

.submit-pos-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: color-mix(in srgb, var(--sidebar-bg) 72%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.modal-card {
  width: 100%;
  max-width: 540px;
  max-height: 90vh;
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 22px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-head {
  padding: 16px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 12px;
}

.modal-thumb {
  width: 58px;
  height: 58px;
  border-radius: 12px;
  object-fit: cover;
}

.modal-head-info {
  flex: 1;
  min-width: 0;
}

.modal-head-info h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 800;
}

.modal-head-info p {
  margin: 2px 0 4px;
  font-size: 11.5px;
  color: var(--text-muted);
}

.modal-base-price {
  font-size: 13px;
  font-weight: 800;
  color: var(--danger);
}

.modal-qty-stepper {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--surface-2);
  padding: 4px;
  border-radius: 10px;
}

.modal-qty-stepper button {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 0;
  background: var(--surface);
  color: var(--text);
  font-weight: 800;
  cursor: pointer;
}

.modal-qty-stepper span {
  min-width: 20px;
  text-align: center;
  font-size: 12px;
  font-weight: 800;
}

.modal-close {
  border: 0;
  background: transparent;
  font-size: 16px;
  cursor: pointer;
  color: var(--text-muted);
}

.modal-body {
  padding: 16px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.modal-block-title {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  font-weight: 800;
  color: var(--text-muted);
}

.req-tag {
  color: var(--danger);
}

.spice-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.spice-btn {
  padding: 10px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.spice-btn.activeSpicy {
  background: var(--danger);
  border-color: var(--danger);
  color: var(--sidebar-text-active);
}

.spice-btn.activeMild {
  background: var(--success);
  border-color: var(--success);
  color: var(--sidebar-text-active);
}

.option-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.option-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.option-row.selected {
  border-color: var(--danger);
  background: color-mix(in srgb, var(--danger) 12%, transparent);
  font-weight: 700;
}

.opt-price {
  font-weight: 800;
}

.modal-foot {
  padding: 14px 16px;
  border-top: 1px solid var(--border);
  background: var(--surface-2);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.cancel-modal-btn {
  padding: 10px 16px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.modal-foot-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.modal-total-box {
  text-align: right;
}

.modal-total-box small {
  display: block;
  font-size: 10px;
  font-weight: 700;
  color: var(--text-muted);
}

.modal-total-box strong {
  font-size: 14px;
  font-weight: 800;
}

.confirm-modal-btn {
  padding: 11px 16px;
  border-radius: 12px;
  border: 0;
  background: var(--danger);
  color: var(--sidebar-text-active);
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.dish-skeleton {
  height: 200px;
  border-radius: 16px;
  background: var(--surface-2);
}

.empty-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 40px;
  text-align: center;
  color: var(--text-muted);
}

@media (max-width: 960px) {
  .pos-grid {
    grid-template-columns: 1fr;
  }
  .ticket-col {
    position: static;
  }
}
/* ── Téléphone ── */
@media (max-width: 720px) {
  .pos-page { padding: 12px 12px 32px; }
  .page-title { font-size: 20px; }
  .topbar-actions { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
  .ghost-btn { min-height: 44px; justify-content: center; }
  .cat-pill { min-height: 44px; }
  .search-input { width: 100%; box-sizing: border-box; min-height: 44px; font-size: 16px; }
  .dishes-grid { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
  .dish-media { height: 100px; }
  .plus-btn { width: 40px; height: 40px; font-size: 18px; }
  .ticket-col { padding: 12px; }
  .service-row { grid-template-columns: 1fr; }
  .field-select, .field-readonly { min-height: 44px; font-size: 16px; }
  .guests-controls { flex-direction: column; align-items: stretch; }
  .guest-num-btn { height: 44px; }
  .guest-stepper { justify-content: space-between; }
  .guest-stepper button { width: 48px; height: 44px; }
  .ticket-list { max-height: none; }
  .qty-mini { width: 40px; height: 40px; }
  .icon-trash { min-width: 44px; min-height: 44px; }
  .note-btn { min-height: 44px; }
  .inline-note-input { min-height: 44px; font-size: 16px; }
  .submit-pos-btn { min-height: 48px; font-size: 13.5px; }

  .modal-backdrop { padding: 0; align-items: stretch; }
  .modal-card { max-width: none; max-height: 100vh; max-height: 100dvh; height: 100vh; height: 100dvh; border-radius: 0; border-width: 0; }
  .modal-head { flex-wrap: wrap; padding: 12px; }
  .modal-qty-stepper button { width: 40px; height: 40px; }
  .modal-close { min-width: 44px; min-height: 44px; }
  .modal-body { padding: 12px; }
  .spice-grid { grid-template-columns: 1fr; }
  .spice-btn, .option-row { min-height: 44px; }
  .modal-foot { flex-direction: column-reverse; align-items: stretch; }
  .modal-foot-right { flex-direction: column; align-items: stretch; }
  .modal-total-box { text-align: left; }
  .cancel-modal-btn, .confirm-modal-btn { min-height: 48px; width: 100%; }
}
/* ── Mode sombre : fond crème, cartes foncées (cet onglet seulement) ── */
:global([data-theme="dark"] .pos-page) { background: #F3EBDD; }
:global([data-theme="dark"] .pos-page .page-title) { color: #1F3D2B; }
:global([data-theme="dark"] .pos-page .breadcrumb) { color: #5C665F; }
:global([data-theme="dark"] .pos-page .breadcrumb em) { color: #7A5C14; }
:global([data-theme="dark"] .pos-page .breadcrumb-active) { color: #1F3D2B; }
</style>
