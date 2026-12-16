<template>
  <div class="tables-root">

    <!-- ── Main ── -->
    <div class="main">

      <!-- Topbar -->
      <div class="topbar">
        <div>
          <h1 class="page-title">Plan des tables</h1>
          <p class="page-sub">
            <span class="occ-pill">{{ occupiedCount }} occupée{{ occupiedCount !== 1 ? 's' : '' }}</span>
            · {{ tables.length }} tables au total
          </p>
        </div>
        <div class="topbar-actions">
          <button class="btn-ghost" @click="loadTables">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
              <path d="M1 4v6h6M23 20v-6h-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            Actualiser
          </button>
          <button v-if="canManageFloor" data-test="new-space-button" class="btn-ghost" @click="openNewSpace">
            + Créer un espace
          </button>
          <button
            v-if="canManageFloor"
            data-test="move-button"
            class="btn-drag"
            :class="{ active: dragMode }"
            @click="toggleDragMode"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
              <path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M12 12v.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            {{ dragMode ? 'Terminer déplacement' : 'Déplacer tables' }}
          </button>
          <button v-if="canManageFloor" data-test="config-button" class="btn-config" @click="openConfig">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="currentColor" stroke-width="2"/>
            </svg>
            Configurer les tables
          </button>
        </div>
      </div>

      <p v-if="isReadOnly" data-test="readonly-note" class="readonly-note">
        Consultation seule · Encaissement uniquement dans Paiements &amp; Caisse
      </p>

      <div v-if="!loading && spaces.length" class="space-bar" data-test="space-bar">
        <span class="space-label">Espaces :</span>
        <button
          v-for="s in spaces"
          :key="s.name"
          data-test="space-tab"
          class="space-tab"
          :class="{ active: currentSpace === s.name }"
          @click="selectSpace(s.name)"
        >
          {{ s.name }} <span class="space-count">{{ s.count }}</span>
        </button>
      </div>

      <!-- Skeleton chargement -->
      <div v-if="loading" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:16px;padding:24px;">
        <div v-for="n in 10" :key="n" class="sk" style="height:100px;border-radius:12px;"></div>
      </div>

      <!-- Floor plan -->
      <div v-else class="floor-wrap">
        <!-- Légende statut -->
        <div class="floor-legend">
          <div class="legend-item"><span class="ldot free"></span>Libre</div>
          <div class="legend-item"><span class="ldot occupied"></span>Occupée</div>
          <div class="legend-item"><span class="ldot reserved"></span>Réservée</div>
          <div class="legend-item"><span class="ldot dirty"></span>À nettoyer</div>
        </div>
        <div class="floor-plan" ref="floorPlan">

          <!-- ── Comptoir ── -->
          <div
            class="comptoir"
            :class="{ dragging: draggingComptoir, 'drag-mode': dragMode }"
            :style="{ left: comptoir.x + 'px', top: comptoir.y + 'px' }"
            @mousedown="startDragComptoir"
          >
            <!-- Bar stools (tabourets) -->
            <div class="bar-stools">
              <div v-for="i in 5" :key="i" class="bar-stool"></div>
            </div>
            <!-- Counter surface -->
            <div class="counter-surface">
              <div class="counter-inner">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" class="counter-icon">
                  <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
                </svg>
                <span class="counter-label">Comptoir</span>
              </div>
              <div class="counter-edge"></div>
            </div>
            <div v-if="dragMode" class="drag-handle comptoir-handle">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                <circle cx="9" cy="5" r="1.5" fill="currentColor"/>
                <circle cx="15" cy="5" r="1.5" fill="currentColor"/>
                <circle cx="9" cy="12" r="1.5" fill="currentColor"/>
                <circle cx="15" cy="12" r="1.5" fill="currentColor"/>
                <circle cx="9" cy="19" r="1.5" fill="currentColor"/>
                <circle cx="15" cy="19" r="1.5" fill="currentColor"/>
              </svg>
            </div>
          </div>

          <div
            v-for="table in visibleTables"
            :key="table.id"
            data-test="table-item"
            class="table-item"
            :class="[table.status, { selected: selectedTableId === table.id, dragging: draggingTable === table.id, 'drag-mode': dragMode, 'drag-collision': draggingTable === table.id && table._collision }]"
            :style="{ left: table.x_position + 'px', top: table.y_position + 'px' }"
            @mousedown="startDrag($event, table)"
            @click="!dragMode && selectTable(table)"
            @dblclick="!dragMode && openOrder(table)"
          >
            <div class="table-body" :style="table.rotation ? { transform: `rotate(${table.rotation}deg)` } : null">
              <!-- Table surface -->
              <div
                class="table-surface"
                :class="{ round: table.capacity <= 4, rect: table.capacity > 4 }"
              >
                <span class="table-num">{{ table.number }}</span>
                <span v-if="table.current_order" class="table-order-tag">#{{ shortOrderCode(table.current_order.order_number) }}</span>
              </div>

              <!-- Chairs -->
              <div class="chairs-wrap">
                <div
                  v-for="chair in getChairPositions(table.capacity, table.capacity > 4)"
                  :key="chair.key"
                  class="chair"
                  :style="chair.style"
                ></div>
              </div>
            </div>

            <!-- Status dot -->
            <div class="status-dot" :class="table.status"></div>

            <!-- Drag handle -->
            <div v-if="dragMode" class="drag-handle">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                <circle cx="9" cy="5" r="1.5" fill="currentColor"/>
                <circle cx="15" cy="5" r="1.5" fill="currentColor"/>
                <circle cx="9" cy="12" r="1.5" fill="currentColor"/>
                <circle cx="15" cy="12" r="1.5" fill="currentColor"/>
                <circle cx="9" cy="19" r="1.5" fill="currentColor"/>
                <circle cx="15" cy="19" r="1.5" fill="currentColor"/>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Panneau de détail de la table (fixe, sous le plan) ── -->
    <div class="detail-wrap" data-test="detail-panel">
      <div v-if="selectedTable && !dragMode" class="detail-card">
        <div class="detail-head">
          <div>
            <p class="modal-eyebrow">Détails</p>
            <h2 class="modal-title">Table {{ selectedTable.number }}</h2>
          </div>
          <span class="status-pill" :class="selectedTable.status">{{ getStatusLabel(selectedTable.status) }}</span>
        </div>

        <div class="detail-grid">
          <div class="info-cell">
            <span class="info-label">Capacité</span>
            <span class="info-val">{{ selectedTable.capacity }} personnes</span>
          </div>
          <div v-if="selectedTable.current_order" class="info-cell">
            <span class="info-label">Commande en cours</span>
            <span class="info-val mono">#{{ selectedTable.current_order.order_number }}</span>
            <ul class="order-items">
              <li v-for="item in selectedTable.current_order.items || []" :key="item.id">{{ item.quantity }}x {{ item.item_name }}</li>
            </ul>
            <span v-if="orderTotal" data-test="order-total" class="order-total">Total {{ orderTotal }}</span>
          </div>
        </div>

        <template v-if="canChangeStatus">
          <div class="status-grid">
            <button
              v-for="s in statusOptions"
              :key="s.value"
              :data-test="`status-${s.value}`"
              class="status-btn"
              :class="{ active: selectedTable.status === s.value }"
              :disabled="isStatusDisabled(s.value)"
              @click="setStatus(s.value)"
            >
              <span class="ldot" :class="s.value"></span>{{ s.label }}
            </button>
          </div>
          <p v-if="selectedTable.current_order" class="detail-note">
            Commande en cours : les statuts sont bloqués tant que la table est occupée par une commande.
          </p>
        </template>

        <div class="detail-actions">
          <button v-if="!isReadOnly && selectedTable.status === 'free'" @click="newOrder" class="action-btn primary">Nouvelle commande</button>
          <button v-if="!isReadOnly && selectedTable.status === 'occupied'" @click="viewOrder" class="action-btn secondary">Voir commandes</button>
                   <button v-if="canRotate" data-test="rotate-button" @click="rotateTable" class="action-btn secondary">Pivoter 90°</button>
          <template v-if="canRenameTable">
            <button
              v-if="renamingId !== selectedTable.id"
              data-test="rename-button"
              class="action-btn secondary"
              @click="startRename"
            >Modifier N°</button>
            <template v-else>
              <input
                data-test="rename-input"
                class="space-input"
                style="max-width: 110px"
                type="text"
                inputmode="numeric"
                maxlength="3"
                v-model="renameValue"
                placeholder="1 à 999"
                @keyup.enter="saveRename"
                @keyup.esc="cancelRename"
              />
              <button data-test="rename-save" class="action-btn primary" :disabled="!renameValid || renameLoading" @click="saveRename">Enregistrer</button>
              <button data-test="rename-cancel" class="action-btn ghost" @click="cancelRename">Annuler</button>
              <span class="detail-note">Entier de 1 à 999, unique dans l'espace « {{ currentSpace }} ».</span>
            </template>
          </template>
          <template v-if="canDelete">
            <button
              v-if="!confirmingDelete"
              data-test="delete-button"
              class="action-btn danger"
              :disabled="!isDeletable"
              @click="confirmingDelete = true"
            >{{ isDeletable ? 'Supprimer la table' : 'Table non libre (non supprimable)' }}</button>
            <template v-else>
              <span class="detail-note">Supprimer définitivement la table {{ selectedTable.number }} ?</span>
              <button data-test="delete-confirm" class="action-btn danger" @click="deleteTable">Confirmer la suppression</button>
              <button data-test="delete-cancel" class="action-btn ghost" @click="confirmingDelete = false">Annuler</button>
            </template>
          </template>
        </div>
      </div>
      <div v-else class="detail-empty">Cliquez sur une table pour voir son détail</div>
    </div>

    <!-- ── Modale création d'un espace ── -->
    <Transition name="modal">
      <div v-if="showNewSpace" class="modal-overlay" @click="closeNewSpace">
        <div class="config-card" @click.stop>
          <div class="modal-header">
            <div>
              <p class="modal-eyebrow">Salle de restaurant</p>
              <h2 class="modal-title">Créer un nouvel espace</h2>
            </div>
            <button class="modal-close" @click="closeNewSpace">×</button>
          </div>

          <div class="config-section">
            <p class="config-section-label">Nom de l'espace</p>
            <input
              data-test="space-name-input"
              class="space-input"
              type="text"
              maxlength="60"
              v-model="newSpaceName"
              placeholder="ex : Jardin du restaurant, Terrasse..."
            />
          </div>

          <div class="config-section">
            <p class="config-section-label">Suggestions rapides</p>
            <div class="space-suggestions">
              <button
                v-for="s in spaceSuggestions"
                :key="s"
                data-test="space-suggestion"
                class="btn-apply-all"
                @click="newSpaceName = s"
              >{{ s }}</button>
            </div>
          </div>

          <div class="config-section">
            <p class="config-section-label">Nombre de tables initiales</p>
            <input data-test="space-count-input" class="space-input" type="number" min="1" max="30" v-model.number="newSpaceCount" />
          </div>

          <div class="modal-actions">
            <button data-test="space-submit" class="action-btn primary" :disabled="!canCreateSpace" @click="createSpace">
              {{ spaceLoading ? 'Création en cours…' : "Créer l'espace" }}
            </button>
            <button class="action-btn ghost" @click="closeNewSpace">Annuler</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ── Modale configuration des tables ── -->
    <Transition name="modal">
      <div v-if="showConfig" class="modal-overlay" @click="closeConfig">
        <div class="config-card" @click.stop>
          <div class="modal-header">
            <div>
              <p class="modal-eyebrow">{{ currentSpace }}</p>
              <h2 class="modal-title">Configuration des tables</h2>
            </div>
            <button class="modal-close" @click="closeConfig">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </button>
          </div>

          <!-- Paramètres généraux -->
          <div class="config-section">
            <p class="config-section-label">Paramètres généraux</p>
            <div class="config-row">
              <div class="config-row-label">
                <span>Nombre de tables</span>
                <small>Total des tables dans la salle</small>
              </div>
              <div class="stepper">
                <button class="stepper-btn" @click="configForm.tableCount = Math.max(1, configForm.tableCount - 1)">−</button>
                <input class="stepper-input" type="number" v-model.number="configForm.tableCount" min="1" max="50" />
                <button class="stepper-btn" @click="configForm.tableCount = Math.min(50, configForm.tableCount + 1)">+</button>
              </div>
            </div>
            <div class="config-row">
              <div class="config-row-label">
                <span>Couverts par défaut</span>
                <small>Appliqué aux nouvelles tables</small>
              </div>
              <div class="stepper">
                <button class="stepper-btn" @click="configForm.defaultCapacity = Math.max(1, configForm.defaultCapacity - 1)">−</button>
                <input class="stepper-input" type="number" v-model.number="configForm.defaultCapacity" min="1" max="20" />
                <button class="stepper-btn" @click="configForm.defaultCapacity = Math.min(20, configForm.defaultCapacity + 1)">+</button>
              </div>
            </div>
          </div>

          <!-- Couverts par table -->
          <div class="config-section">
            <div class="config-section-head">
              <p class="config-section-label">Couverts par table</p>
              <button class="btn-apply-all" @click="applyDefaultToAll">
                Tout mettre à {{ configForm.defaultCapacity }}
              </button>
            </div>
            <div class="config-table-list">
              <div v-for="(t, i) in configForm.tables" :key="i" class="config-table-row">
                <div class="config-table-num">
                  <span class="table-num-badge">{{ t.number ?? '+' }}</span>
                  <span>{{ t.number ? 'Table ' + t.number : 'Nouvelle table' }}</span>
                </div>
                <div class="stepper small">
                  <button class="stepper-btn" @click="t.capacity = Math.max(1, t.capacity - 1)">−</button>
                  <span class="stepper-val">{{ t.capacity }}</span>
                  <button class="stepper-btn" @click="t.capacity = Math.min(20, t.capacity + 1)">+</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Réduction impossible tant qu'une table à retirer n'est pas libre -->
          <div v-if="configBlocked > 0" class="config-warning">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" stroke="currentColor" stroke-width="2"/>
              <path d="M12 9v4M12 17h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            Réduction impossible : {{ configBlocked }} table{{ configBlocked > 1 ? 's' : '' }} à retirer ne {{ configBlocked > 1 ? 'sont' : 'est' }} pas libre{{ configBlocked > 1 ? 's' : '' }}
          </div>

          <div class="modal-actions">
            <button class="action-btn primary" @click="applyConfig" :disabled="configLoading || configBlocked > 0">
              <svg v-if="!configLoading" width="15" height="15" viewBox="0 0 24 24" fill="none">
                <path d="M5 12l5 5L20 7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
              {{ configLoading ? 'Application en cours…' : 'Appliquer la configuration' }}
            </button>
            <button class="action-btn ghost" @click="closeConfig">Annuler</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script>
import api from '@/services/api'
import { toast } from '@/composables/useNotif'
import { useAuthStore } from '@/stores/auth'
import { formatMoney } from '@/utils/cashDisplay'

export default {
  name: 'TablesView',
  setup() {
    return { authStore: useAuthStore() }
  },
  data() {
    const savedComptoir = JSON.parse(localStorage.getItem('comptoir_position') || 'null')
    return {
      tables: [],
      loading: true,
      selectedTableId: null,
      activeSpace: null,
      confirmingDelete: false,
      renamingId: null,
      renameValue: '',
      renameLoading: false,
      showNewSpace: false,
      newSpaceName: '',
      newSpaceCount: 8,
      spaceLoading: false,
      spaceSuggestions: ['Terrasse', 'Jardin du restaurant', 'Salle principale', 'Rooftop VIP', 'Véranda Panoramique'],
      statusOptions: [
        { value: 'free', label: 'Libre' },
        { value: 'occupied', label: 'Occupée' },
        { value: 'reserved', label: 'Réservée' },
        { value: 'dirty', label: 'À nettoyer' },
      ],
      dragMode: false,
      draggingTable: null,
      dragStartX: 0,
      dragStartY: 0,
      dragOriginalX: 0,
      dragOriginalY: 0,
      comptoir: savedComptoir || { x: 40, y: 520 },
      draggingComptoir: false,
      comptoirDragStartX: 0,
      comptoirDragStartY: 0,
      showConfig: false,
      configLoading: false,
      configForm: {
        tableCount: 0,
        defaultCapacity: 4,
        tables: [],
      },
    }
  },
  computed: {
    canManageFloor() {
      const role = this.authStore.user?.role
      return role === 'admin' || role === 'manager'
    },
    isReadOnly() {
      return this.authStore.user?.role === 'cashier'
    },
    canRotate() {
      return ['admin', 'manager', 'waiter'].includes(this.authStore.user?.role)
    },
    selectedTable() {
      return this.tables.find((t) => t.id === this.selectedTableId) ?? null
    },
    orderTotal() {
      return formatMoney(this.selectedTable?.current_order?.total)
    },
    canChangeStatus() {
      return ['admin', 'manager', 'waiter'].includes(this.authStore.user?.role)
    },
       canDelete() {
      return this.canManageFloor
    },
    canRenameTable() {
      return this.canManageFloor
    },
    renameValid() {
      return /^[1-9][0-9]{0,2}$/.test(String(this.renameValue).trim())
    },
    isDeletable() {
      return !!this.selectedTable && this.selectedTable.status === 'free' && !this.selectedTable.current_order
    },
    spaces() {
      const counts = new Map()
      for (const t of this.tables) {
        const name = this.spaceOf(t)
        counts.set(name, (counts.get(name) ?? 0) + 1)
      }
      return [...counts].map(([name, count]) => ({ name, count }))
    },
    currentSpace() {
      return this.spaces.some((s) => s.name === this.activeSpace) ? this.activeSpace : (this.spaces[0]?.name ?? null)
    },
    visibleTables() {
      return this.tables.filter((t) => this.spaceOf(t) === this.currentSpace)
    },
    canCreateSpace() {
      const count = Number(this.newSpaceCount)
      return !this.spaceLoading && this.newSpaceName.trim() !== '' && Number.isInteger(count) && count >= 1 && count <= 30
    },
    occupiedCount() {
      return this.tables.filter(t => t.status === 'occupied').length
    },
    spaceTablesSorted() {
      return [...this.visibleTables].sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0))
    },
    configBlocked() {
      return this.spaceTablesSorted
        .slice(this.configForm.tableCount)
        .filter((t) => t.status !== 'free' || t.current_order).length
    },
  },
  watch: {
    selectedTableId() {
      this.confirmingDelete = false
    },
    'configForm.tableCount'(newVal) {
      const target = Math.max(1, Math.min(50, parseInt(newVal) || 1))
      if (this.configForm.tableCount !== target) {
        this.configForm.tableCount = target
        return
      }
      const current = this.configForm.tables.length
      if (target > current) {
        for (let i = current; i < target; i++) {
          this.configForm.tables.push({ capacity: this.configForm.defaultCapacity, number: null })
        }
      } else {
        this.configForm.tables = this.configForm.tables.slice(0, target)
      }
    },
  },
  mounted() {
    this.loadTables()
    window.addEventListener('mousemove', this.onDrag)
    window.addEventListener('mouseup', this.stopDrag)
  },
  beforeUnmount() {
    window.removeEventListener('mousemove', this.onDrag)
    window.removeEventListener('mouseup', this.stopDrag)
  },
  methods: {
    async loadTables() {
      try {
        const response = await api.get('/tables')
        this.tables = response.data
      } catch (error) {
        console.error('Erreur chargement tables', error)
      } finally {
        this.loading = false
      }
    },
    toggleDragMode() {
      if (!this.canManageFloor) return
      this.dragMode = !this.dragMode
      this.selectedTableId = null
    },
    spaceOf(table) {
      return table.space || 'Salle principale'
    },
    selectSpace(name) {
      this.activeSpace = name
      this.selectedTableId = null
    },
    openNewSpace() {
      if (!this.canManageFloor) return
      this.newSpaceName = ''
      this.newSpaceCount = 8
      this.showNewSpace = true
    },
    closeNewSpace() {
      this.showNewSpace = false
    },
    async createSpace() {
      if (!this.canManageFloor || !this.canCreateSpace) return
      const name = this.newSpaceName.trim()
      this.spaceLoading = true
      try {
        await api.post('/tables/spaces', { name, table_count: Number(this.newSpaceCount) })
        await this.loadTables()
        this.selectSpace(name)
        this.showNewSpace = false
      } catch {
        // api.js affiche déjà l'erreur
      } finally {
        this.spaceLoading = false
      }
    },
    async deleteTable() {
      const table = this.selectedTable
      if (!this.canDelete || !table || !this.isDeletable) return
      try {
        await api.delete(`/tables/${table.id}`)
        this.selectedTableId = null
        await this.loadTables()
      } catch {
        // api.js affiche déjà l'erreur
      } finally {
        this.confirmingDelete = false
      }
    },
    selectTable(table) {
      this.selectedTableId = this.selectedTableId === table.id ? null : table.id
    },
    newOrder() {
      this.$router.push(`/orders/new/${this.selectedTable.id}`)
    },
    viewOrder() {
      this.$router.push('/orders')
    },
    isStatusDisabled(status) {
      return !this.canChangeStatus || !!this.selectedTable?.current_order || status === 'occupied'
    },
    async setStatus(status) {
      const table = this.selectedTable
      if (!table || this.isStatusDisabled(status) || status === table.status) return
      try {
        await api.patch(`/tables/${table.id}/status`, { status })
        await this.loadTables()
      } catch {
        // api.js affiche déjà l'erreur
      }
    },
    async rotateTable() {
      if (!this.canRotate || !this.selectedTable) return
      const rotation = this.selectedTable.rotation === 90 ? 0 : 90
      try {
        await api.patch(`/tables/${this.selectedTable.id}/rotate`, { rotation })
        await this.loadTables()
      } catch {
        // api.js affiche déjà l'erreur
      }
    },
    openOrder(table) {
      if (this.isReadOnly) return
      if (table.status === 'free') this.$router.push(`/orders/new/${table.id}`)
      else if (table.status === 'occupied') this.$router.push('/orders')
    },
    shortOrderCode(orderNumber) {
      return String(orderNumber ?? '').split('-').pop()
    },
    getChairPositions(capacity, isRect = false) {
      const count = Math.max(0, Math.min(20, Number.parseInt(capacity, 10) || 0))
      if (count === 0) return []

      const center = 55
      const radius = isRect ? 46 : 42
      const size = count <= 4 ? 16 : count <= 8 ? 14 : 11

      return Array.from({ length: count }, (_, idx) => {
        const angleDeg = -90 + (360 / count) * idx
        const angleRad = (angleDeg * Math.PI) / 180
        const x = Number((center + radius * Math.cos(angleRad)).toFixed(2))
        const y = Number((center + radius * Math.sin(angleRad)).toFixed(2))

        return {
          key: `chair-${count}-${idx}`,
          style: {
            width: `${size}px`,
            height: `${size}px`,
            left: `${x}px`,
            top: `${y}px`,
            transform: `translate(-50%, -50%) rotate(${angleDeg + 90}deg)`,
          },
        }
      })
    },
    getStatusLabel(status) {
      return { free: 'Libre', occupied: 'Occupée', reserved: 'Réservée', dirty: 'À nettoyer' }[status] || status
    },
    startDrag(event, table) {
      if (!this.canManageFloor || !this.dragMode) return
      event.preventDefault()
      this.draggingTable = table.id
      this.dragStartX = event.clientX - table.x_position
      this.dragStartY = event.clientY - table.y_position
      this.dragOriginalX = table.x_position
      this.dragOriginalY = table.y_position
    },
    onDrag(event) {
      if (this.draggingComptoir) {
        this.comptoir.x = Math.max(0, Math.min(event.clientX - this.comptoirDragStartX, 1100))
        this.comptoir.y = Math.max(0, Math.min(event.clientY - this.comptoirDragStartY, 700))
        return
      }
      if (!this.draggingTable) return
      const table = this.tables.find(t => t.id === this.draggingTable)
      if (!table) return
      table.x_position = Math.max(0, Math.min(event.clientX - this.dragStartX, 1000))
      table.y_position = Math.max(0, Math.min(event.clientY - this.dragStartY, 700))
      table._collision = this.hasCollision(table)
    },
    async stopDrag() {
      if (this.draggingComptoir) {
        this.draggingComptoir = false
        localStorage.setItem('comptoir_position', JSON.stringify({ x: this.comptoir.x, y: this.comptoir.y }))
        return
      }
      if (!this.draggingTable) return
      const table = this.tables.find(t => t.id === this.draggingTable)
      if (table) {
        table._collision = false
        if (this.hasCollision(table)) {
          table.x_position = this.dragOriginalX
          table.y_position = this.dragOriginalY
          this.draggingTable = null
          toast.error('Position occupée', { description: 'Déplacez la table ailleurs.' })
          return
        }
        try {
          await api.put(`/tables/${table.id}`, {
            x_position: table.x_position,
            y_position: table.y_position,
          })
        } catch {
          await this.loadTables()
        }
      }
      this.draggingTable = null
    },
    hasCollision(movingTable) {
      const SIZE = 110
      const MARGIN = 8
      const step = SIZE + MARGIN
      for (const other of this.tables) {
        if (other.id === movingTable.id) continue
        if (this.spaceOf(other) !== this.spaceOf(movingTable)) continue
        const dx = Math.abs(movingTable.x_position - other.x_position)
        const dy = Math.abs(movingTable.y_position - other.y_position)
        if (dx < step && dy < step) return true
      }
      return false
    },
    startDragComptoir(event) {
      if (!this.canManageFloor || !this.dragMode) return
      event.preventDefault()
      event.stopPropagation()
      this.draggingComptoir = true
      this.comptoirDragStartX = event.clientX - this.comptoir.x
      this.comptoirDragStartY = event.clientY - this.comptoir.y
    },
       startRename() {
      if (!this.canRenameTable || !this.selectedTable) return
      this.renameValue = String(this.selectedTable.number)
      this.renamingId = this.selectedTable.id
    },
    cancelRename() {
      this.renamingId = null
      this.renameValue = ''
    },
    async saveRename() {
      if (!this.canRenameTable || !this.selectedTable || !this.renameValid || this.renameLoading) return
      const number = String(this.renameValue).trim()
      if (number === String(this.selectedTable.number)) {
        this.cancelRename()
        return
      }
      this.renameLoading = true
      try {
        await api.put(`/tables/${this.selectedTable.id}`, { number })
        await this.loadTables()
        this.cancelRename()
        toast.success('Numéro modifié', { description: `La table porte maintenant le numéro ${number}.` })
      } catch {
        // api.js affiche déjà l'erreur ; on reste en édition pour corriger
      } finally {
        this.renameLoading = false
      }
    },
    openConfig() {
      if (!this.canManageFloor || !this.currentSpace) return
      const sorted = this.spaceTablesSorted
      this.configForm.tableCount = sorted.length
      this.configForm.defaultCapacity = Math.round(sorted.reduce((s, t) => s + t.capacity, 0) / sorted.length)
      this.configForm.tables = sorted.map((t) => ({ capacity: t.capacity, number: t.number }))
      this.showConfig = true
    },
    closeConfig() {
      this.showConfig = false
    },
    applyDefaultToAll() {
      this.configForm.tables.forEach(t => { t.capacity = this.configForm.defaultCapacity })
    },
    async applyConfig() {
      const target = Math.max(1, Math.min(50, parseInt(this.configForm.tableCount) || 1))
      if (target !== this.configForm.tableCount) {
        this.configForm.tableCount = target
        return
      }
      if (this.configBlocked > 0 || !this.currentSpace) return
      this.configLoading = true
      try {
        await api.put('/tables/spaces/config', {
          space: this.currentSpace,
          tables: this.configForm.tables.map((t) => ({ capacity: t.capacity })),
        })
        await this.loadTables()
        this.showConfig = false
        toast.success('Configuration appliquée', {
          description: `${target} table${target > 1 ? 's' : ''} configurée${target > 1 ? 's' : ''}`,
        })
      } catch {
        await this.loadTables()
      } finally {
        this.configLoading = false
      }
    },
  },
}
</script>

<style scoped>
/* ── Root ── */
.tables-root {
  min-height: 100vh;
  font-family: var(--font-sans);
  background: var(--bg);
  color: var(--text);
}

/* ── Main ── */
.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 32px 36px;
  gap: 20px;
}

/* ── Topbar ── */
.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.page-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--text);
  letter-spacing: -0.03em;
  margin: 0 0 4px;
}

.page-sub {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}

.occ-pill {
  display: inline-block;
  background: color-mix(in srgb, var(--danger) 14%, transparent);
  color: var(--danger);
  font-size: 11px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 99px;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.btn-ghost {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-muted);
  cursor: pointer;
  font-family: var(--font-sans);
  transition: all 0.15s;
}

.btn-ghost:hover {
  border-color: color-mix(in srgb, var(--brand-text) 40%, var(--border));
  color: var(--brand-text);
  background: var(--brand-soft);
}

.btn-drag {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text);
  cursor: pointer;
  font-family: var(--font-sans);
  transition: all 0.15s;
}

.btn-drag:hover {
  background: var(--surface);
  border-color: color-mix(in srgb, var(--brand-text) 35%, var(--border));
}

.btn-drag.active {
  background: var(--brand-button);
  border-color: var(--brand-button);
  color: var(--sidebar-text-active);
  animation: pulse-btn 1.8s ease-in-out infinite;
}

@keyframes pulse-btn {
  0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--brand-button) 40%, transparent); }
  50% { box-shadow: 0 0 0 6px color-mix(in srgb, var(--brand-button) 0%, transparent); }
}

/* ── Floor plan — parquet chaud ── */
.floor-wrap {
  flex: 1;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid #0e0806;
  background-color: #1a0e06;
  background-image:
    repeating-linear-gradient(
      90deg,
      transparent 0px,
      transparent 79px,
      rgba(255, 200, 100, 0.045) 79px,
      rgba(255, 200, 100, 0.045) 80px
    ),
    repeating-linear-gradient(
      0deg,
      transparent 0px,
      transparent 59px,
      rgba(255, 200, 100, 0.028) 59px,
      rgba(255, 200, 100, 0.028) 60px
    ),
    radial-gradient(ellipse at 50% 45%, #26150a 0%, #120804 100%);
  box-shadow: inset 0 0 80px rgba(0, 0, 0, 0.55);
  min-height: 580px;
  position: relative;
}

.floor-plan {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 700px;
}

/* ── Table item ── */
.table-item {
  position: absolute;
  width: 110px;
  height: 110px;
  cursor: pointer;
  user-select: none;
  transition: filter 0.2s;
}

.table-item.drag-mode { cursor: grab; }
.table-item.dragging  { cursor: grabbing; z-index: 100; }

.table-item.free     { filter: drop-shadow(0 0 10px color-mix(in srgb, var(--success) 18%, transparent)); }
.table-item.occupied { filter: drop-shadow(0 0 14px color-mix(in srgb, var(--danger) 30%, transparent)); }
.table-item.reserved { filter: drop-shadow(0 0 14px color-mix(in srgb, var(--gold) 25%, transparent)); }
.table-item.dirty    { filter: drop-shadow(0 0 14px color-mix(in srgb, var(--silver) 25%, transparent)); }
.table-item.dragging { filter: brightness(1.2) drop-shadow(0 8px 24px rgba(0,0,0,0.7)) !important; }
.table-item.drag-collision { filter: brightness(1.1) drop-shadow(0 0 18px rgba(255, 60, 60, 0.9)) !important; }

.table-item:not(.drag-mode):hover .table-surface {
  filter: brightness(1.08);
  transform: translate(-50%, -50%) scale(1.05);
}

/* ── Table surface ── */
.table-surface {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  z-index: 2;
  transition: all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.table-surface.round {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background:
    radial-gradient(
      circle at center,
      #fffdf8 0%,
      #f6e9d2 72%,
      #ecd4a8 86%,
      rgba(160, 108, 48, 0.55) 91%,
      transparent 100%
    ) center / 56px 56px no-repeat,
    radial-gradient(
      ellipse at 38% 30%,
      #eca874 0%,
      #c07a3e 22%,
      #8c4e20 52%,
      #52280e 80%,
      #2c1406 100%
    );
  border: 2.5px solid #1c0c02;
  box-shadow:
    0 0 0 1px rgba(255, 165, 60, 0.2),
    0 3px 8px  rgba(0, 0, 0, 0.75),
    0 10px 28px rgba(0, 0, 0, 0.55),
    0 20px 50px rgba(0, 0, 0, 0.28),
    inset 0 1px 0  rgba(255, 205, 100, 0.25),
    inset 0 -3px 8px rgba(0, 0, 0, 0.5);
}

.table-surface.rect {
  width: 90px;
  height: 54px;
  border-radius: 9px;
  background:
    linear-gradient(
      160deg,
      #fffdf8 0%,
      #f6e9d2 60%,
      #ecd4a8 90%
    ) center / 70px 34px no-repeat,
    linear-gradient(
      148deg,
      #d8966e 0%,
      #b26838 22%,
      #7e401c 52%,
      #4e260e 80%,
      #2c1406 100%
    );
  border: 2.5px solid #1c0c02;
  box-shadow:
    0 0 0 1px rgba(255, 165, 60, 0.2),
    0 3px 8px  rgba(0, 0, 0, 0.75),
    0 10px 28px rgba(0, 0, 0, 0.55),
    0 20px 50px rgba(0, 0, 0, 0.28),
    inset 0 1px 0  rgba(255, 205, 100, 0.25),
    inset 0 -3px 8px rgba(0, 0, 0, 0.5);
}

.table-num {
  font-size: 16px;
  font-weight: 700;
  color: #3c2010;
  letter-spacing: -0.02em;
  line-height: 1;
}

.table-order-tag {
  font-size: 8px;
  font-weight: 600;
  color: rgba(80, 44, 12, 0.6);
  letter-spacing: 0.04em;
}

/* ── Chaises — nombre exact selon table.capacity ── */
.chairs-wrap {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 3;
}

.chair {
  position: absolute;
  border: 1.5px solid #1a0c02;
  border-radius: 5px 5px 4px 4px;
  background: linear-gradient(
    180deg,
    #251006 0%,
    #251006 36%,
    #7e5030 36%,
    #a87040 100%
  );
  box-shadow:
    0 3px 7px rgba(0, 0, 0, 0.6),
    inset 0 1px 0 rgba(255, 180, 80, 0.1);
}

/* ── Indicateur de statut — point lumineux ── */
.status-dot {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid #1a0e06;
  z-index: 5;
}

.status-dot.free {
  background: var(--success);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--success) 30%, transparent), 0 0 9px color-mix(in srgb, var(--success) 70%, transparent);
}
.status-dot.occupied {
  background: var(--danger);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--danger) 30%, transparent), 0 0 9px color-mix(in srgb, var(--danger) 70%, transparent);
}
.status-dot.reserved {
  background: var(--gold);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--gold) 30%, transparent), 0 0 9px color-mix(in srgb, var(--gold) 70%, transparent);
}
.status-dot.dirty {
  background: var(--silver);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--silver) 30%, transparent), 0 0 9px color-mix(in srgb, var(--silver) 70%, transparent);
}

/* ── Drag handle ── */
.drag-handle {
  position: absolute;
  top: 4px;
  left: 50%;
  transform: translateX(-50%);
  color: rgba(255, 255, 255, 0.35);
  z-index: 6;
}

/* ── Modal ── */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: color-mix(in srgb, var(--sidebar-bg) 72%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(4px);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
}

.modal-eyebrow {
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
  margin: 0 0 4px;
}

.modal-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--text);
  letter-spacing: -0.03em;
  margin: 0;
}

.modal-close {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--text-muted);
  padding: 4px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  transition: all 0.15s;
}

.modal-close:hover {
  background: var(--surface-2);
  color: var(--text);
}

.info-cell {
  display: flex;
  flex-direction: column;
  gap: 5px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 14px;
}

.info-label {
  font-size: 10px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
}

.info-val {
  font-size: 14px;
  font-weight: 500;
  color: var(--text);
}

.info-val.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.status-pill {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 500;
  align-self: flex-start;
}

.status-pill.free { background: color-mix(in srgb, var(--success) 15%, transparent); color: var(--success); }
.status-pill.occupied { background: color-mix(in srgb, var(--danger) 15%, transparent); color: var(--danger); }
.status-pill.reserved { background: color-mix(in srgb, var(--gold) 16%, transparent); color: var(--gold-text); }
.status-pill.dirty { background: color-mix(in srgb, var(--brand-button) 15%, transparent); color: var(--brand-text); }

.modal-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.action-btn {
  width: 100%;
  padding: 11px;
  border: none;
  border-radius: 9px;
  font-size: 13.5px;
  font-weight: 500;
  font-family: var(--font-sans);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.15s;
}

.action-btn.primary { background: var(--brand-button); color: var(--sidebar-text-active); }
.action-btn.primary:hover { background: var(--brand-hover); }
.action-btn.secondary { background: var(--brand-soft); color: var(--brand-text); }
.action-btn.secondary:hover { background: color-mix(in srgb, var(--brand-soft) 80%, var(--brand-button) 20%); }
.action-btn.ghost {
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-muted);
}
.action-btn.ghost:hover { background: var(--surface-2); color: var(--text); }

/* ═══════════════════════════════════════
   COMPTOIR
═══════════════════════════════════════ */
.comptoir {
  position: absolute;
  width: 230px;
  user-select: none;
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.comptoir.drag-mode { cursor: grab; }
.comptoir.dragging {
  cursor: grabbing;
  z-index: 20;
  filter: drop-shadow(0 8px 24px rgba(0,0,0,0.5)) brightness(1.08);
}

.bar-stools {
  display: flex;
  gap: 12px;
  justify-content: center;
  padding: 0 20px;
}

.bar-stool {
  width: 28px;
  height: 14px;
  border-radius: 50% 50% 5px 5px / 8px 8px 5px 5px;
  background: radial-gradient(ellipse at 40% 35%, #a07850 0%, #6b4c2a 55%, #4a3218 100%);
  box-shadow:
    0 2px 4px rgba(0,0,0,0.5),
    inset 0 1px 2px rgba(255,255,255,0.15);
  position: relative;
}

.bar-stool::after {
  content: '';
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
  width: 3px;
  height: 7px;
  background: linear-gradient(to bottom, #6b4c2a, #4a3218);
  border-radius: 0 0 2px 2px;
}

.counter-surface {
  width: 100%;
  height: 56px;
  border-radius: 10px;
  background:
    repeating-linear-gradient(
      88deg,
      transparent 0px,
      transparent 18px,
      rgba(0,0,0,0.06) 18px,
      rgba(0,0,0,0.06) 19px
    ),
    repeating-linear-gradient(
      2deg,
      transparent 0px,
      transparent 40px,
      rgba(255,255,255,0.03) 40px,
      rgba(255,255,255,0.03) 41px
    ),
    linear-gradient(160deg, #8b5e3c 0%, #5c3317 30%, #3d1f0a 65%, #2a1508 100%);
  box-shadow:
    0 4px 16px rgba(0,0,0,0.55),
    0 1px 0 rgba(255,255,255,0.08) inset,
    0 -2px 0 rgba(0,0,0,0.3) inset;
  border: 1px solid rgba(255,255,255,0.07);
  position: relative;
  overflow: hidden;
}

.counter-surface::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 40%;
  background: linear-gradient(to bottom,
    rgba(255,255,255,0.12) 0%,
    rgba(255,255,255,0.04) 60%,
    transparent 100%);
  border-radius: 10px 10px 0 0;
  pointer-events: none;
}

.counter-edge {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 8px;
  background: linear-gradient(to bottom, #1a0a03, #0d0502);
  border-radius: 0 0 10px 10px;
}

.counter-inner {
  position: absolute;
  inset: 0;
  bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  z-index: 1;
}

.counter-label {
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 600;
  color: rgba(255, 220, 170, 0.9);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  text-shadow: 0 1px 3px rgba(0,0,0,0.6);
}

.counter-icon {
  color: rgba(255, 200, 130, 0.7);
  flex-shrink: 0;
}

.comptoir-handle {
  position: absolute;
  top: 16px;
  right: 6px;
  background: rgba(0,0,0,0.35);
  border-radius: 5px;
  padding: 3px;
  color: rgba(255,255,255,0.5);
  z-index: 10;
}

/* ── Modal transition ── */
.modal-enter-active, .modal-leave-active {
  transition: all 0.2s ease;
}

.modal-enter-from, .modal-leave-to {
  opacity: 0;
  transform: scale(0.97);
}

/* ── Bouton configurer ── */
.btn-config {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  background: var(--brand-button);
  border: none;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--sidebar-text-active);
  cursor: pointer;
  font-family: var(--font-sans);
  transition: all 0.15s;
  box-shadow: 0 2px 8px color-mix(in srgb, var(--brand-button) 35%, transparent);
}
.btn-config:hover {
  background: var(--brand-hover);
  box-shadow: 0 4px 12px color-mix(in srgb, var(--brand-button) 50%, transparent);
  transform: translateY(-1px);
}

/* ── Légende statut ── */
.floor-legend {
  position: absolute;
  bottom: 14px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 20px;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 999px;
  padding: 7px 18px;
  z-index: 10;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: rgba(255,255,255,0.65);
  font-family: var(--font-sans);
  white-space: nowrap;
}
.ldot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.ldot.free     { background: var(--success); box-shadow: 0 0 5px color-mix(in srgb, var(--success) 70%, transparent); }
.ldot.occupied { background: var(--danger);  box-shadow: 0 0 5px color-mix(in srgb, var(--danger) 70%, transparent); }
.ldot.reserved { background: var(--gold);    box-shadow: 0 0 5px color-mix(in srgb, var(--gold) 70%, transparent); }
.ldot.dirty    { background: var(--silver);  box-shadow: 0 0 5px color-mix(in srgb, var(--silver) 70%, transparent); }

/* ── Config card ── */
.config-card {
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 28px;
  width: 90%;
  max-width: 520px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 24px 60px color-mix(in srgb, var(--sidebar-bg) 35%, transparent);
  display: flex;
  flex-direction: column;
  gap: 0;
}

.config-section {
  margin: 20px 0 0;
}
.config-section + .config-section {
  border-top: 1px solid var(--border);
  padding-top: 20px;
}

.config-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.config-section-label {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--text-muted);
  margin: 0 0 14px;
}
.config-section-head .config-section-label {
  margin-bottom: 0;
}

.config-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 14px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 10px;
  margin-bottom: 8px;
}
.config-row-label {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.config-row-label span {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text);
}
.config-row-label small {
  font-size: 11.5px;
  color: var(--text-muted);
}

/* ── Stepper ── */
.stepper {
  display: flex;
  align-items: center;
  gap: 0;
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
}
.stepper-btn {
  width: 32px;
  height: 32px;
  background: var(--surface-2);
  border: none;
  font-size: 17px;
  font-weight: 400;
  color: var(--text);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-sans);
  transition: background 0.1s;
  line-height: 1;
}
.stepper-btn:hover { background: var(--surface); }
.stepper-input {
  width: 52px;
  height: 32px;
  border: none;
  border-left: 1px solid var(--border);
  border-right: 1px solid var(--border);
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  font-family: var(--font-sans);
  outline: none;
  background: var(--surface);
}
.stepper-input::-webkit-inner-spin-button,
.stepper-input::-webkit-outer-spin-button { -webkit-appearance: none; }

.stepper.small .stepper-btn { width: 26px; height: 26px; font-size: 15px; }
.stepper.small .stepper-val {
  width: 32px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  background: var(--surface);
  border-left: 1px solid var(--border);
  border-right: 1px solid var(--border);
}

/* ── Liste tables ── */
.btn-apply-all {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--brand-text);
  background: var(--brand-soft);
  border: 1px solid color-mix(in srgb, var(--brand-text) 30%, transparent);
  border-radius: 6px;
  padding: 4px 10px;
  cursor: pointer;
  font-family: var(--font-sans);
  transition: all 0.12s;
}
.btn-apply-all:hover { background: color-mix(in srgb, var(--brand-soft) 75%, var(--brand-button) 25%); }

.config-table-list {
  max-height: 220px;
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
}
.config-table-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 14px;
  border-bottom: 1px solid var(--border);
  transition: background 0.1s;
}
.config-table-row:last-child { border-bottom: none; }
.config-table-row:hover { background: var(--surface-2); }

.config-table-num {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--text);
}
.table-num-badge {
  width: 24px;
  height: 24px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}

/* ── Avertissement ── */
.config-warning {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: color-mix(in srgb, var(--gold) 16%, transparent);
  border: 1px solid color-mix(in srgb, var(--gold) 35%, transparent);
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--gold-text);
  margin-top: 16px;
}

/* ── Rotation ── */
.table-body {
  position: absolute;
  inset: 0;
  transition: transform 0.3s ease;
}

/* ── Panneau de détail fixe ── */
.detail-wrap { padding: 0 36px 32px; }
.detail-card,
.detail-empty {
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 24px;
}
.detail-empty { text-align: center; font-size: 13px; color: var(--text-muted); }
.detail-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; }
.detail-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 16px; }
.order-items { margin: 4px 0 0; padding-left: 16px; font-size: 13px; color: var(--text); }
.status-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin-bottom: 12px; }
.status-btn {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  padding: 9px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 9px;
  font-size: 13px; font-weight: 500;
  color: var(--text);
  font-family: var(--font-sans);
  cursor: pointer;
}
.status-btn.active { border-color: var(--brand-button); background: var(--brand-soft); color: var(--brand-text); font-weight: 600; }
.status-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.detail-note { margin: 0 0 12px; font-size: 12px; color: var(--text-muted); }
.detail-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.detail-actions .action-btn { width: auto; padding: 10px 18px; }
.table-item.selected .table-surface { outline: 3px solid var(--gold); outline-offset: 3px; }
/* ── Téléphone : le plan défile au doigt au lieu d'être coupé ── */
@media (max-width: 900px) {
  .floor-wrap {
    overflow: auto;
    -webkit-overflow-scrolling: touch;
  }

  .floor-plan {
    min-width: 1150px;
  }
}
@media (max-width: 820px) { .detail-wrap { padding: 0 16px 20px; } }
.order-total { margin-top: 6px; font-size: 14px; font-weight: 600; color: var(--text); }

/* ── Espaces ── */
.space-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.space-label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); }
.space-tab {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 13px; font-weight: 500;
  color: var(--text-muted);
  font-family: var(--font-sans);
  cursor: pointer;
}
.space-tab.active { background: var(--brand-soft); border-color: var(--brand-button); color: var(--brand-text); font-weight: 600; }
.space-count {
  font-size: 11px; padding: 1px 8px; border-radius: 99px;
  background: var(--surface-2); color: var(--text-muted);
}
.space-tab.active .space-count { background: var(--brand-button); color: var(--sidebar-text-active); }
.space-input {
  width: 100%; box-sizing: border-box;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 9px;
  font-size: 14px;
  color: var(--text);
  font-family: var(--font-sans);
}
.space-suggestions { display: flex; flex-wrap: wrap; gap: 8px; }

/* ── Suppression d'une table ── */
.action-btn.danger { background: color-mix(in srgb, var(--danger) 14%, transparent); color: var(--danger); }
.action-btn.danger:hover:not(:disabled) { background: color-mix(in srgb, var(--danger) 22%, transparent); }
.action-btn:disabled { opacity: 0.45; cursor: not-allowed; }

/* ── Consultation seule (caissier) ── */
.readonly-note {
  margin: 0;
  padding: 10px 14px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-muted);
}

/* ── Responsive ── */
@media (max-width: 820px) {
  .main { padding: 20px 16px; }
  .floor-legend { gap: 12px; padding: 6px 14px; }
}
/* ── Téléphone : en-tête du plan ── */
@media (max-width: 720px) {
  .topbar { flex-direction: column; align-items: stretch; gap: 14px; }
  .page-sub { flex-wrap: wrap; }
  .topbar-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .topbar-actions .btn-ghost,
  .topbar-actions .btn-drag,
  .topbar-actions .btn-config { min-height: 44px; justify-content: center; text-align: center; }
}
</style>
