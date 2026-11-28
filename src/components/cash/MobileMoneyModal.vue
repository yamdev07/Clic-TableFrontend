<template>
  <Transition name="modal">
    <div v-if="open" class="mm-overlay" @click="$emit('close')">
      <div class="mm-modal" @click.stop>
        <div class="mm-header">
          <div class="mm-eyebrow">
            <span class="mm-dot" aria-hidden="true"></span>
            <span>PARAMÈTRES DE CAISSE</span>
          </div>
          <div class="mm-title-row">
            <h2>Gestion des numéros Mobile Money</h2>
            <button type="button" class="mm-close" aria-label="Fermer" @click="$emit('close')">✕</button>
          </div>
          <p class="mm-sub">Enregistrez les numéros MTN MoMo, Moov Money et Celtiis Cash du restaurant</p>
        </div>

        <div class="mm-body">
          <button
            v-if="!showForm"
            type="button"
            class="mm-dashed-add"
            @click="openCreateForm"
          >
            <span class="mm-plus">+</span>
            <span>Ajouter un nouveau numéro Mobile Money</span>
          </button>

          <form v-else class="mm-form" @submit.prevent="handleCreate">
            <div class="mm-form-title">Nouveau numéro Mobile Money</div>

            <div class="mm-grid-2">
              <div class="mm-field">
                <label>Opérateur</label>
                <select v-model="form.operator" required>
                  <option value="mtn_momo">MTN MoMo</option>
                  <option value="moov_money">Moov Money</option>
                  <option value="celtiis_cash">Celtiis Cash</option>
                </select>
              </div>
              <div class="mm-field">
                <label>Numéro de téléphone</label>
                <input
                  v-model.trim="form.phone_number"
                  type="text"
                  placeholder="+229 01 97 00 00 00"
                  required
                />
              </div>
            </div>

            <div class="mm-field">
              <label>Bénéficiaire / Libellé</label>
              <input
                v-model.trim="form.beneficiary_name"
                type="text"
                placeholder="Caisse principale"
              />
            </div>

            <div class="mm-form-actions">
              <button type="button" class="mm-btn-light" @click="showForm = false">Annuler</button>
              <button type="submit" class="mm-btn-dark" :disabled="submitting">
                {{ submitting ? 'Enregistrement...' : 'Enregistrer le numéro' }}
              </button>
            </div>
          </form>

          <div class="mm-list-label">NUMÉROS CONFIGURÉS ({{ numbers.length }})</div>

          <p v-if="!numbers.length" class="mm-empty">
            Aucun numéro Mobile Money configuré pour le moment.
          </p>

          <div v-else class="mm-list">
            <div v-for="item in numbers" :key="item.id" class="mm-card">
              <div class="mm-card-left">
                <img
                  :src="getOperatorLogo(item.operator)"
                  :alt="operatorLabel(item.operator)"
                  class="mm-op-logo"
                />
                <div class="mm-card-info">
                  <div class="mm-op-line">
                    <strong class="mm-op-name">{{ operatorLabel(item.operator) }}</strong>
                    <span class="mm-status-badge" :class="item.is_active ? 'is-on' : 'is-off'">
                      {{ item.is_active ? 'Actif' : 'Inactif' }}
                    </span>
                  </div>
                  <div class="mm-phone">{{ item.phone_number }}</div>
                  <div class="mm-benef">
                    Bénéficiaire : {{ item.beneficiary_name || 'Caisse principale' }}
                  </div>
                </div>
              </div>

              <div class="mm-card-right">
                <button
                  type="button"
                  class="mm-toggle-btn"
                  :class="item.is_active ? 'is-on' : 'is-off'"
                  :disabled="submitting"
                  @click="$emit('toggle', item)"
                >
                  {{ item.is_active ? 'Actif' : 'Inactif' }}
                </button>
                <button
                  type="button"
                  class="mm-del-btn"
                  title="Supprimer"
                  aria-label="Supprimer"
                  :disabled="submitting"
                  @click="$emit('delete', item.id)"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="mm-footer">
          <button type="button" class="mm-btn-close-footer" @click="$emit('close')">Fermer</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import mtnMomoLogo from '@/assets/images/operators/mtn-momo.png'
import moovMoneyLogo from '@/assets/images/operators/moov-money.png'
import celtiisCashLogo from '@/assets/images/operators/celtiis-cash.png'

const props = defineProps({
  open: { type: Boolean, default: false },
  numbers: { type: Array, default: () => [] },
  submitting: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'create', 'toggle', 'delete'])

const showForm = ref(false)
const form = reactive({
  operator: 'mtn_momo',
  phone_number: '',
  beneficiary_name: 'Caisse principale',
})

const OPERATOR_LOGOS = {
  mtn_momo: mtnMomoLogo,
  moov_money: moovMoneyLogo,
  celtiis_cash: celtiisCashLogo,
}

const OPERATOR_LABELS = {
  mtn_momo: 'MTN MoMo',
  moov_money: 'Moov Money',
  celtiis_cash: 'Celtiis Cash',
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) showForm.value = false
  },
)

const getOperatorLogo = (op) => OPERATOR_LOGOS[op] || mtnMomoLogo
const operatorLabel = (op) => OPERATOR_LABELS[op] || op

const openCreateForm = () => {
  form.operator = 'mtn_momo'
  form.phone_number = ''
  form.beneficiary_name = 'Caisse principale'
  showForm.value = true
}

const handleCreate = () => {
  if (!form.phone_number.trim() || props.submitting) return
  emit('create', {
    operator: form.operator,
    phone_number: form.phone_number.trim(),
    beneficiary_name: form.beneficiary_name.trim() || 'Caisse principale',
    is_active: true,
  })
  showForm.value = false
}
</script>

<style scoped>
.mm-overlay {
  position: fixed;
  inset: 0;
  z-index: 1050;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(15, 10, 25, 0.52);
  backdrop-filter: blur(2px);
}

.mm-modal {
  width: 100%;
  max-width: 560px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #ffffff;
  color: #18181b;
  border-radius: 22px;
  box-shadow: 0 24px 64px rgba(15, 10, 25, 0.28);
}

.mm-header {
  padding: 22px 24px 16px;
  border-bottom: 1px solid #f1f0f5;
}

.mm-eyebrow {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: #d97706;
  text-transform: uppercase;
  margin-bottom: 6px;
}

.mm-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f59e0b;
}

.mm-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.mm-title-row h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  color: #111827;
}

.mm-close {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #6b7280;
  font-size: 17px;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.mm-close:hover {
  background: #f3f4f6;
  color: #111827;
}

.mm-sub {
  margin: 4px 0 0;
  font-size: 13px;
  color: #6b7280;
}

.mm-body {
  padding: 20px 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.mm-dashed-add {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 15px 18px;
  border: 1.5px dashed #f59e0b;
  border-radius: 14px;
  background: #fffbeb;
  color: #92400e;
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease;
}

.mm-dashed-add:hover {
  background: #fef3c7;
}

.mm-plus {
  font-size: 17px;
  font-weight: 700;
}

.mm-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  background: #fafafa;
}

.mm-form-title {
  font-size: 13.5px;
  font-weight: 700;
  color: #111827;
}

.mm-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.mm-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.mm-field label {
  font-size: 12px;
  font-weight: 600;
  color: #4b5563;
}

.mm-field input,
.mm-field select {
  padding: 9px 11px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  background: #ffffff;
  color: #111827;
  font: inherit;
  font-size: 13px;
}

.mm-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.mm-btn-light {
  padding: 8px 14px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  background: #ffffff;
  color: #374151;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.mm-btn-dark {
  padding: 8px 14px;
  border: 0;
  border-radius: 10px;
  background: #1e1633;
  color: #ffffff;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.mm-list-label {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: #6b7280;
  text-transform: uppercase;
}

.mm-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mm-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 16px;
  border: 1px solid #e5e7eb;
  border-radius: 15px;
  background: #ffffff;
}

.mm-card-left {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.mm-op-logo {
  width: 44px;
  height: 44px;
  border-radius: 11px;
  object-fit: contain;
  flex-shrink: 0;
  border: 1px solid #f3f4f6;
  background: #ffffff;
  padding: 4px;
}

.mm-card-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.mm-op-line {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.mm-op-name {
  font-size: 14.5px;
  font-weight: 700;
  color: #111827;
}

.mm-status-badge {
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
}

.mm-status-badge.is-on {
  background: #dcfce7;
  color: #15803d;
}

.mm-status-badge.is-off {
  background: #f3f4f6;
  color: #6b7280;
}

.mm-phone {
  font-size: 14px;
  font-weight: 800;
  color: #111827;
}

.mm-benef {
  font-size: 12px;
  color: #6b7280;
}

.mm-card-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.mm-toggle-btn {
  padding: 6px 13px;
  border-radius: 9px;
  border: 1px solid #bbf7d0;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

.mm-toggle-btn.is-on {
  background: #f0fdf4;
  color: #15803d;
}

.mm-toggle-btn.is-off {
  background: #f9fafb;
  color: #6b7280;
  border-color: #e5e7eb;
}

.mm-del-btn {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.mm-del-btn:hover {
  background: #fef2f2;
  color: #dc2626;
}

.mm-empty {
  margin: 0;
  padding: 16px;
  text-align: center;
  font-size: 13px;
  color: #6b7280;
}

.mm-footer {
  display: flex;
  justify-content: flex-end;
  padding: 14px 24px 20px;
  border-top: 1px solid #f1f0f5;
}

.mm-btn-close-footer {
  padding: 9px 20px;
  border: 0;
  border-radius: 10px;
  background: #1e1633;
  color: #ffffff;
  font: inherit;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
}

@media (max-width: 540px) {
  .mm-grid-2 {
    grid-template-columns: 1fr;
  }

  .mm-card {
    flex-direction: column;
    align-items: flex-start;
  }

  .mm-card-right {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
