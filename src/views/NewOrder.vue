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
        <span class="cat-icon">{{ cat.icon }}</span>
        <span>{{ cat.label }}</span>
      </button>
    </div>

    <!-- Grille 2 colonnes : Catalogue (gauche) + Ticket (droite) -->
    <div class="pos-grid">
      <!-- Colonne gauche : plats -->
      <section class="catalog-col">
        <div class="catalog-toolbar">
          <div class="catalog-heading">
            <span>TOUS LES ARTICLES DU MENU</span>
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
          <div class="tot-row">
            <span>Sous-total</span>
            <strong>{{ formatMoney(subtotal) }}</strong>
          </div>
          <div class="tot-row">
            <span>TVA (18%) + Service (5%)</span>
            <span>{{ formatMoney(tax + service) }}</span>
          </div>
          <div class="tot-row grand">
            <span>Total</span>
            <span class="grand-val">{{ formatMoney(total) }}</span>
          </div>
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

const categoryPills = [
  { key: 'all', label: 'Tous les plats', icon: '🍽️' },
  { key: 'entrees', label: 'Snacks & Entrées', icon: '🥟' },
  { key: 'burgers', label: 'Burgers', icon: '🍔' },
  { key: 'pizzas', label: 'Pizzas & Pains', icon: '🍕' },
  { key: 'plats', label: 'Plats Principaux', icon: '🍲' },
  { key: 'grillades', label: 'Grillades', icon: '🍖' },
  { key: 'boissons', label: 'Boissons', icon: '🥤' },
  { key: 'desserts', label: 'Douceurs', icon: '🧁' },
]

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

const availableDrinks = computed(() =>
  allItems.value.filter(
    (it) =>
      it.is_available &&
      ((it.categoryName || '').toLowerCase().includes('boisson') ||
        (it.categoryName || '').toLowerCase().includes('drink')),
  ),
)

const availableSupplements = computed(() =>
  (supplements.value || []).filter((s) => s.is_available !== false),
)

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return allItems.value.filter((item) => {
    const nameLower = (item.name || '').toLowerCase()
    const descLower = (item.description || '').toLowerCase()
    const catLower = (item.categoryName || '').toLowerCase()

    let matchesCat = true
    if (selectedCategoryKey.value === 'entrees') {
      matchesCat = catLower.includes('entrée') || catLower.includes('entree') || catLower.includes('snack')
    } else if (selectedCategoryKey.value === 'burgers') {
      matchesCat = nameLower.includes('burger') || nameLower.includes('wrap') || catLower.includes('burger')
    } else if (selectedCategoryKey.value === 'pizzas') {
      matchesCat = nameLower.includes('pizza') || catLower.includes('pizza')
    } else if (selectedCategoryKey.value === 'plats') {
      matchesCat = catLower.includes('plat')
    } else if (selectedCategoryKey.value === 'grillades') {
      matchesCat = catLower.includes('grillade')
    } else if (selectedCategoryKey.value === 'boissons') {
      matchesCat = catLower.includes('boisson')
    } else if (selectedCategoryKey.value === 'desserts') {
      matchesCat = catLower.includes('dessert') || catLower.includes('douceur')
    }

    const matchesSearch = !q || nameLower.includes(q) || descLower.includes(q)
    return matchesCat && matchesSearch
  })
})

const visibleCart = computed(() => {
  const q = ticketSearch.value.trim().toLowerCase()
  if (!q) return cart.value
  return cart.value.filter((line) => (line.name || '').toLowerCase().includes(q))
})

const subtotal = computed(() =>
  cart.value.reduce((sum, line) => sum + Number(line.price || 0) * Number(line.quantity || 1), 0),
)
const tax = computed(() => Math.round(subtotal.value * 0.18))
const service = computed(() => Math.round(subtotal.value * 0.05))
const total = computed(() => subtotal.value + tax.value + service.value)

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
const modalUnitPrice = computed(
  () => Number(customizingDish.value?.price || 0) + modalDrinkPrice.value + modalExtrasTotal.value,
)
const modalTotalPrice = computed(() => modalUnitPrice.value * modalQty.value)

const formatMoney = (amount) =>
  `${new Intl.NumberFormat('fr-FR').format(Math.round(Number(amount || 0)))} FCFA`

const getItemQtyInCart = (menuItemId) =>
  cart.value
    .filter((l) => l.menu_item_id === menuItemId)
    .reduce((sum, l) => sum + l.quantity, 0)

const directAdd = (item) => {
  const existing = cart.value.find(
    (l) =>
      l.menu_item_id === item.id &&
      !l.special_instructions &&
      (!l.options || l.options.length === 0) &&
      (!l.supplements || l.supplements.length === 0) &&
      Number(l.price) === Number(item.price),
  )
  if (existing) {
    existing.quantity++
  } else {
    cart.value.push({
      uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      menu_item_id: item.id,
      name: item.name,
      price: Number(item.price || 0),
      quantity: 1,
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

  if (modalDrinkObj.value) {
    summaryParts.push(`Boisson : ${modalDrinkObj.value.name} (+${formatMoney(modalDrinkObj.value.price)})`)
  }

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
      cart.value.map((line) => {
        const inlineNote = (line.special_instructions || '').trim()
        const finalInstructions = inlineNote
          ? line.optionsSummary
            ? `${line.optionsSummary} · Note : ${inlineNote}`
            : inlineNote
          : line._backendInstructions || null

        return api.post(`/orders/${orderId}/items`, {
          menu_item_id: line.menu_item_id,
          quantity: line.quantity,
          options: line.options || [],
          supplements: line.supplements || [],
          special_instructions: finalInstructions,
        })
      }),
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
  await Promise.all([loadTables(), loadMenu(), menuStore.loadSupplements()])
})
</script>
<style scoped>
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.pos-page {
  min-height: 100vh;
  background: #f5f4f8;
  padding: 24px 28px;
  font-family: 'DM Sans', sans-serif;
  color: #18181b;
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
  color: #71717a;
  margin-bottom: 4px;
}

.breadcrumb em {
  font-style: normal;
  color: #d97706;
  font-weight: 700;
}

.breadcrumb-active {
  color: #5b21b6;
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
  color: #18181b;
}

.count-pill {
  font-size: 12px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 8px;
  background: #ede9fe;
  color: #5b21b6;
}

.topbar-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.ghost-btn {
  border: 1px solid #e4e4e7;
  background: #ffffff;
  color: #27272a;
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
  background: #f4f4f5;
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
  border: 1px solid #e4e4e7;
  background: #ffffff;
  color: #27272a;
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.cat-pill.active {
  background: #5b21b6;
  border-color: #5b21b6;
  color: #ffffff;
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
  background: #ffffff;
  border: 1px solid #e4e4e7;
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
  color: #18181b;
}

.catalog-num {
  color: #71717a;
}

.search-input {
  width: 260px;
  padding: 8px 12px;
  border-radius: 11px;
  border: 1px solid #e4e4e7;
  background: #f9fafb;
  font-size: 12px;
  color: #18181b;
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
  background: #ffffff;
  border: 1px solid #e4e4e7;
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
  border-color: #7c3aed;
}

.dish-card.unavailable {
  opacity: 0.55;
}

.dish-media {
  position: relative;
  height: 118px;
  background: #f4f4f5;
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
  background: rgba(20, 11, 36, 0.72);
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
}

.dish-soldout-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  background: #e11d48;
  color: #ffffff;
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
  color: #18181b;
}

.dish-desc {
  margin: 4px 0 0;
  font-size: 11px;
  color: #71717a;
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
  color: #5b21b6;
  background: #ede9fe;
  padding: 2px 7px;
  border-radius: 6px;
}

.dish-foot {
  padding-top: 8px;
  border-top: 1px solid #f4f4f5;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.dish-price {
  font-size: 12.5px;
  font-weight: 800;
  color: #5b21b6;
}

.dish-foot-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.in-cart-badge {
  font-size: 10.5px;
  font-weight: 800;
  background: #ede9fe;
  color: #5b21b6;
  padding: 2px 6px;
  border-radius: 999px;
}

.plus-btn {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid #ddd6fe;
  background: #f5f3ff;
  color: #5b21b6;
  font-weight: 800;
  cursor: pointer;
}

.plus-btn:hover:not(:disabled) {
  background: #5b21b6;
  color: #ffffff;
}

.ticket-col {
  background: #ffffff;
  border: 1px solid #e4e4e7;
  border-radius: 20px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  position: sticky;
  top: 20px;
}

.service-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.field-label {
  display: block;
  font-size: 10px;
  font-weight: 700;
  color: #71717a;
  margin-bottom: 4px;
}

.field-select,
.field-readonly {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 9px;
  border-radius: 10px;
  border: 1px solid #e4e4e7;
  background: #f9fafb;
  font-size: 12px;
  font-weight: 600;
  color: #18181b;
}

.field-readonly {
  color: #71717a;
}

.guests-box {
  background: #faf8ff;
  border: 1px solid #ddd6fe;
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
  background: #5b21b6;
  color: #ffffff;
}

.guests-pill.missing {
  background: #fef3c7;
  color: #92400e;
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
  border: 1px solid #e4e4e7;
  background: #ffffff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.guest-num-btn.active {
  background: #5b21b6;
  border-color: #5b21b6;
  color: #ffffff;
}

.guest-stepper {
  display: flex;
  align-items: center;
  border: 1px solid #e4e4e7;
  border-radius: 8px;
  background: #ffffff;
  overflow: hidden;
}

.guest-stepper button {
  width: 26px;
  height: 30px;
  border: 0;
  background: transparent;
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
  color: #c2410c;
  line-height: 1.35;
}

.ticket-meta-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 8px;
  border-top: 1px solid #f4f4f5;
  font-size: 11px;
}

.ticket-title {
  font-weight: 800;
}

.ticket-context {
  font-weight: 700;
  color: #71717a;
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
  border: 1px dashed #e4e4e7;
  border-radius: 14px;
  font-size: 12px;
  color: #71717a;
}

.ticket-line {
  background: #f9fafb;
  border: 1px solid #e4e4e7;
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
  color: #71717a;
}

.ticket-note-chip {
  margin-top: 4px;
  font-size: 10.5px;
  color: #be123c;
  background: #ffe4e6;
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
  border: 1px solid #e4e4e7;
  background: #ffffff;
  font-weight: 700;
  cursor: pointer;
}

.qty-mini.plus {
  background: #e11d48;
  border-color: #e11d48;
  color: #ffffff;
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
  color: #059669;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.inline-note-input {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid #d4d4d8;
  font-size: 11.5px;
}

.ticket-totals {
  border-top: 1px solid #e4e4e7;
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: #52525b;
}

.tot-row {
  display: flex;
  justify-content: space-between;
}

.tot-row.grand {
  padding-top: 8px;
  border-top: 1px solid #e4e4e7;
  font-size: 14px;
  font-weight: 800;
  color: #18181b;
}

.grand-val {
  font-size: 18px;
  color: #e11d48;
}

.submit-pos-btn {
  width: 100%;
  padding: 12px 14px;
  border-radius: 12px;
  border: 0;
  background: #5b21b6;
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

.submit-pos-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(15, 10, 26, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.modal-card {
  width: 100%;
  max-width: 540px;
  max-height: 90vh;
  background: #ffffff;
  border-radius: 22px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-head {
  padding: 16px;
  border-bottom: 1px solid #e4e4e7;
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
  color: #71717a;
}

.modal-base-price {
  font-size: 13px;
  font-weight: 800;
  color: #e11d48;
}

.modal-qty-stepper {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #f4f4f5;
  padding: 4px;
  border-radius: 10px;
}

.modal-qty-stepper button {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 0;
  background: #ffffff;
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
  color: #71717a;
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
  color: #52525b;
}

.req-tag {
  color: #e11d48;
}

.spice-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.spice-btn {
  padding: 10px;
  border-radius: 12px;
  border: 1px solid #e4e4e7;
  background: #f9fafb;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.spice-btn.activeSpicy {
  background: #e11d48;
  border-color: #e11d48;
  color: #ffffff;
}

.spice-btn.activeMild {
  background: #059669;
  border-color: #059669;
  color: #ffffff;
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
  border: 1px solid #e4e4e7;
  background: #f9fafb;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.option-row.selected {
  border-color: #e11d48;
  background: #fff1f2;
  font-weight: 700;
}

.opt-price {
  font-weight: 800;
}

.modal-foot {
  padding: 14px 16px;
  border-top: 1px solid #e4e4e7;
  background: #f9fafb;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.cancel-modal-btn {
  padding: 10px 16px;
  border-radius: 12px;
  border: 1px solid #d4d4d8;
  background: #ffffff;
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
  color: #71717a;
}

.modal-total-box strong {
  font-size: 14px;
  font-weight: 800;
}

.confirm-modal-btn {
  padding: 11px 16px;
  border-radius: 12px;
  border: 0;
  background: #e11d48;
  color: #ffffff;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.dish-skeleton {
  height: 200px;
  border-radius: 16px;
  background: #e4e4e7;
}

.empty-box {
  background: #ffffff;
  border: 1px solid #e4e4e7;
  border-radius: 16px;
  padding: 40px;
  text-align: center;
  color: #71717a;
}

@media (max-width: 960px) {
  .pos-grid {
    grid-template-columns: 1fr;
  }
  .ticket-col {
    position: static;
  }
}
</style>
