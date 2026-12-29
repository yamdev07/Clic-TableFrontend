<template>
  <div class="rs-view">
    <header class="rs-head">
      <div class="rs-title">
        <h1>Mon restaurant</h1>
        <span class="rs-badge" data-test="role-badge">{{ roleBadge }}</span>
      </div>
      <p>Ces informations apparaissent en en-tête des factures.</p>
    </header>

    <div v-if="loading" class="rs-card">Chargement…</div>

    <template v-else>
      <!-- Identité de l'établissement -->
      <form class="rs-card" data-test="identity-form" @submit.prevent="saveIdentity">
        <div class="rs-card-head">
          <span class="rs-ico"><CashIcon name="store" :size="18" /></span>
          <div>
            <h2>Identité de l’établissement</h2>
            <p>Coordonnées affichées sur les reçus clients et les Rapports Z</p>
          </div>
        </div>

        <div class="rs-field">
          <label for="r-name">Nom de l’établissement</label>
          <input id="r-name" v-model="identity.name" required maxlength="255" data-test="r-name" />
        </div>
        <div class="rs-field">
          <label for="r-address">Adresse</label>
          <input id="r-address" v-model="identity.address" maxlength="500" placeholder="Quartier, ville, pays" data-test="r-address" />
        </div>
        <div class="rs-row">
          <div class="rs-field">
            <label for="r-phone">Téléphone</label>
            <input id="r-phone" v-model="identity.phone" type="tel" maxlength="30" data-test="r-phone" />
          </div>
          <div class="rs-field">
            <label for="r-email">E-mail</label>
            <input id="r-email" v-model="identity.email" type="email" required maxlength="255" data-test="r-email" />
          </div>
        </div>

        <div class="rs-preview">
          <span class="rs-preview-label">Aperçu de l’en-tête de facture</span>
          <strong data-test="preview-name">{{ preview.name }}</strong>
          <span v-if="preview.address" data-test="preview-address">{{ preview.address }}</span>
          <span v-if="preview.contact" data-test="preview-contact">{{ preview.contact }}</span>
          <span v-if="preview.legal" class="rs-mono" data-test="preview-legal">{{ preview.legal }}</span>
        </div>

        <div class="rs-actions">
          <button type="submit" class="rs-btn" :disabled="savingIdentity" data-test="save-identity">
            {{ savingIdentity ? 'Enregistrement…' : 'Enregistrer' }}
          </button>
        </div>
      </form>

      <!-- Apparence -->
      <section class="rs-card rs-card--row">
        <div class="rs-card-head">
          <span class="rs-ico is-gold">{{ theme === 'dark' ? '☾' : '☀' }}</span>
          <div>
            <h2>Apparence &amp; Mode sombre</h2>
            <p>Choisissez le thème visuel de l’application (mémorisé sur cet appareil)</p>
          </div>
        </div>
        <div class="rs-seg" role="group" aria-label="Thème">
          <button type="button" :class="{ active: theme === 'light' }" data-test="theme-light" @click="setTheme('light')">Mode clair</button>
          <button type="button" :class="{ active: theme === 'dark' }" data-test="theme-dark" @click="setTheme('dark')">Mode sombre</button>
        </div>
      </section>

      <!-- Paramètres fiscaux -->
      <section v-if="fiscalLoaded" class="rs-card">
        <div class="rs-card-head">
          <span class="rs-ico"><CashIcon name="receipt" :size="18" /></span>
          <div>
            <h2>Paramètres fiscaux &amp; Facturation</h2>
            <p>Numéros légaux (IFU / RCCM) et activation TVA 18 % / Frais de service 5 %</p>
          </div>
        </div>

        <p class="rs-info">
          <strong>Règle de figement des commandes :</strong> Toute modification enregistrée ici ne s’applique qu’aux
          <u>nouvelles commandes</u>. Les commandes passées ou payées conservent définitivement leurs totaux, TVA et
          frais d’origine intacts.
        </p>

        <div class="rs-section-title"><span>IDENTITÉ FISCALE (RAPPORT Z &amp; REÇUS)</span><small>Modifiable · Optionnel</small></div>
        <div class="rs-row">
          <div class="rs-field">
            <label for="f-ifu">Numéro IFU (Identifiant Fiscal Unique)</label>
            <div class="rs-counter-wrap">
              <input id="f-ifu" v-model="fiscal.ifu" :maxlength="FISCAL_MAX_LENGTH" data-test="ifu" />
              <small data-test="ifu-counter">{{ counterLabel(fiscal.ifu) }}</small>
            </div>
            <span class="rs-help">Identité fiscale légale apparaissant sur le Rapport Z et les tickets.</span>
          </div>
          <div class="rs-field">
            <label for="f-rccm">Numéro RCCM (Registre du Commerce)</label>
            <div class="rs-counter-wrap">
              <input id="f-rccm" v-model="fiscal.rccm" :maxlength="FISCAL_MAX_LENGTH" data-test="rccm" />
              <small data-test="rccm-counter">{{ counterLabel(fiscal.rccm) }}</small>
            </div>
            <span class="rs-help">Immatriculation au registre du commerce.</span>
          </div>
        </div>

        <div class="rs-section-title"><span>RÉGIME FISCAL &amp; FRAIS DE SERVICE (TAUX FIXES)</span><small>Taux légaux fixes non modifiables</small></div>

        <div class="rs-switch-card">
          <div>
            <div class="rs-switch-title">Application de la TVA (Taxe sur la Valeur Ajoutée) <span class="rs-chip">Fixe : 18 % (Loi béninoise)</span></div>
            <p>{{ tax.text }}</p>
          </div>
          <div class="rs-switch-side">
            <span :class="{ on: fiscal.taxEnabled }" data-test="tax-status">{{ tax.status }}</span>
            <button type="button" class="rs-switch" :class="{ on: fiscal.taxEnabled }" role="switch" :aria-checked="fiscal.taxEnabled" aria-label="Application de la TVA" data-test="switch-tax" @click="fiscal.taxEnabled = !fiscal.taxEnabled"><i></i></button>
          </div>
        </div>

        <div class="rs-switch-card">
          <div>
            <div class="rs-switch-title">Frais de service en salle <span class="rs-chip is-gold">Fixe : 5 % (Norme commerciale)</span></div>
            <p>{{ service.text }}</p>
          </div>
          <div class="rs-switch-side">
            <span :class="{ on: fiscal.serviceEnabled }" data-test="service-status">{{ service.status }}</span>
            <button type="button" class="rs-switch" :class="{ on: fiscal.serviceEnabled }" role="switch" :aria-checked="fiscal.serviceEnabled" aria-label="Frais de service" data-test="switch-service" @click="fiscal.serviceEnabled = !fiscal.serviceEnabled"><i></i></button>
          </div>
        </div>

        <div class="rs-presets">
          <span class="rs-section-title"><span>PRÉRÉGLAGES RAPIDES (CAS D’USAGE RÉELS) :</span></span>
          <div class="rs-preset-row">
            <button
              v-for="preset in FISCAL_PRESETS"
              :key="preset.key"
              type="button"
              class="rs-preset"
              :class="{ active: currentPreset === preset.key }"
              :data-test="`preset-${preset.key}`"
              @click="applyPreset(preset)"
            >
              {{ preset.label }}
            </button>
          </div>
        </div>

        <div class="rs-sim">
          <div class="rs-sim-head"><strong>Simulation interactive sur un ticket type</strong><small>Aperçu · mise à jour en direct</small></div>
          <div class="rs-sim-box">
            <div><span>Sous-total articles :</span><strong data-test="sim-subtotal">{{ formatMoney(sim.subtotal) }}</strong></div>
            <div><span>TVA (18 %) :</span><strong :class="{ off: !fiscal.taxEnabled }" data-test="sim-tax">{{ fiscal.taxEnabled ? `+ ${formatMoney(sim.tax)}` : '0 F CFA (Désactivée)' }}</strong></div>
            <div><span>Frais de service (5 %) :</span><strong :class="{ off: !fiscal.serviceEnabled }" data-test="sim-service">{{ fiscal.serviceEnabled ? `+ ${formatMoney(sim.service)}` : '0 F CFA (Désactivé)' }}</strong></div>
            <div class="rs-sim-total"><span>Total TTC calculé :</span><strong data-test="sim-total">{{ formatMoney(sim.total) }}</strong></div>
          </div>
        </div>

        <div class="rs-actions">
          <button type="button" class="rs-btn" :disabled="savingFiscal" data-test="save-fiscal" @click="saveFiscal">
            {{ savingFiscal ? 'Enregistrement…' : 'Enregistrer les paramètres fiscaux' }}
          </button>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import api from '@/services/api'
import { toast } from '@/composables/useNotif'
import { useTheme } from '@/composables/useTheme'
import { useAuthStore } from '@/stores/auth'
import CashIcon from '@/components/cash/CashIcons.vue'
import { formatMoney } from '@/utils/cashDisplay'
import {
  FISCAL_MAX_LENGTH,
  FISCAL_PRESETS,
  activePreset,
  buildFiscalPayload,
  buildIdentityPayload,
  counterLabel,
  invoiceHeaderPreview,
  serviceCopy,
  simulateTicket,
  taxCopy,
} from '@/utils/restaurantSettings'

const authStore = useAuthStore()
const { theme, setTheme } = useTheme()

const identity = reactive({ name: '', address: '', phone: '', email: '' })
const fiscal = reactive({ ifu: '', rccm: '', taxEnabled: true, serviceEnabled: true })
const loading = ref(true)
const fiscalLoaded = ref(false)
const savingIdentity = ref(false)
const savingFiscal = ref(false)

const roleBadge = computed(() => (authStore.isAdmin ? 'Administrateur · Accès complet' : authStore.userRoleLabel))
const preview = computed(() => invoiceHeaderPreview({ ...identity, ifu: fiscal.ifu, rccm: fiscal.rccm }))
const tax = computed(() => taxCopy(fiscal.taxEnabled))
const service = computed(() => serviceCopy(fiscal.serviceEnabled))
const sim = computed(() => simulateTicket(fiscal.taxEnabled, fiscal.serviceEnabled))
const currentPreset = computed(() => activePreset(fiscal.taxEnabled, fiscal.serviceEnabled))

const applyPreset = (preset) => {
  fiscal.taxEnabled = preset.tax
  fiscal.serviceEnabled = preset.service
}

onMounted(async () => {
  // Les erreurs sont déjà notifiées par l'intercepteur de services/api.js
  const [restaurant, settings] = await Promise.allSettled([
    api.get('/restaurant'),
    api.get('/restaurant/settings'),
  ])

  if (restaurant.status === 'fulfilled') {
    const data = restaurant.value.data
    Object.assign(identity, {
      name: data.name || '',
      address: data.address || '',
      phone: data.phone || '',
      email: data.email || '',
    })
  }

  if (settings.status === 'fulfilled') {
    const data = settings.value.data
    fiscal.ifu = data.ifu || ''
    fiscal.rccm = data.rccm || ''
    fiscal.taxEnabled = data.settings?.tax_enabled ?? true
    fiscal.serviceEnabled = data.settings?.service_charge_enabled ?? true
    fiscalLoaded.value = true
  }

  loading.value = false
})

async function saveIdentity() {
  if (savingIdentity.value) return
  savingIdentity.value = true
  try {
    await api.put('/restaurant', buildIdentityPayload(identity))
    toast.success('Informations enregistrées')
    await authStore.fetchMe()
  } catch {
    // erreur déjà notifiée par l'intercepteur
  } finally {
    savingIdentity.value = false
  }
}

async function saveFiscal() {
  if (savingFiscal.value) return
  savingFiscal.value = true
  try {
    await api.patch('/restaurant/settings', buildFiscalPayload(fiscal))
    toast.success('Paramètres fiscaux enregistrés')
  } catch {
    // erreur déjà notifiée par l'intercepteur
  } finally {
    savingFiscal.value = false
  }
}
</script>

<style scoped>
.rs-view { display: flex; flex-direction: column; gap: 18px; max-width: 900px; margin: 0 auto; padding: 26px 24px 48px; color: var(--text); font-family: var(--font-sans); }
.rs-title { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.rs-head h1 { margin: 0; font-family: var(--font-serif); font-size: 26px; }
.rs-head p { margin: 4px 0 0; font-size: 13px; color: var(--text-muted); }
.rs-badge { padding: 3px 10px; border-radius: 99px; font-size: 11px; font-weight: 700; background: color-mix(in srgb, var(--success) 12%, transparent); color: var(--success); border: 1px solid color-mix(in srgb, var(--success) 30%, transparent); }
.rs-card { display: flex; flex-direction: column; gap: 16px; padding: 22px; border-radius: 18px; background: var(--surface); border: 1px solid var(--border); }
.rs-card--row { flex-direction: row; align-items: center; justify-content: space-between; flex-wrap: wrap; }
.rs-card-head { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--border); }
.rs-card--row .rs-card-head { padding-bottom: 0; border-bottom: 0; }
.rs-card-head h2 { margin: 0; font-size: 15px; }
.rs-card-head p { margin: 2px 0 0; font-size: 12px; color: var(--text-muted); }
.rs-ico { width: 38px; height: 38px; display: grid; place-items: center; flex-shrink: 0; border-radius: 12px; background: var(--brand-soft); color: var(--brand-text); font-size: 18px; }
.rs-ico.is-gold { background: color-mix(in srgb, var(--gold) 15%, transparent); color: var(--gold-text); }
.rs-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.rs-field { display: flex; flex-direction: column; gap: 6px; }
.rs-field label { font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--text-muted); }
.rs-field input { padding: 11px 13px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); color: var(--text); font: inherit; font-size: 14px; outline: none; }
.rs-field input:focus { border-color: var(--brand-text); box-shadow: 0 0 0 3px color-mix(in srgb, var(--brand-text) 15%, transparent); }
.rs-help { font-size: 11px; color: var(--text-muted); }
.rs-counter-wrap { position: relative; display: flex; }
.rs-counter-wrap input { flex: 1; padding-right: 56px; }
.rs-counter-wrap small { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); font-size: 11px; color: var(--text-muted); }
.rs-preview { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 16px; border: 1px dashed var(--border); border-radius: 12px; background: var(--surface-2); font-size: 13px; color: var(--text-muted); text-align: center; }
.rs-preview strong { font-size: 16px; color: var(--text); }
.rs-preview-label { margin-bottom: 6px; font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; }
.rs-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.rs-actions { display: flex; justify-content: flex-end; }
.rs-btn { padding: 11px 20px; border: 0; border-radius: 12px; background: var(--brand-button); color: #fff; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.rs-btn:hover:not(:disabled) { background: var(--brand-hover); }
.rs-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.rs-seg { display: flex; padding: 4px; border-radius: 12px; background: var(--surface-2); border: 1px solid var(--border); }
.rs-seg button { padding: 8px 16px; border: 0; border-radius: 9px; background: transparent; color: var(--text-muted); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
.rs-seg button.active { background: var(--surface); color: var(--text); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }
.rs-info { margin: 0; padding: 14px 16px; border-radius: 12px; font-size: 13px; background: var(--brand-soft); color: var(--brand-text); border: 1px solid color-mix(in srgb, var(--brand-text) 25%, transparent); }
.rs-section-title { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 12px; font-weight: 800; letter-spacing: 0.05em; color: var(--text-muted); }
.rs-section-title small { font-weight: 600; letter-spacing: 0; }
.rs-switch-card { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 18px; border-radius: 14px; background: var(--surface-2); border: 1px solid var(--border); }
.rs-switch-card p { margin: 4px 0 0; font-size: 12px; color: var(--text-muted); }
.rs-switch-title { font-size: 13px; font-weight: 700; }
.rs-chip { margin-left: 6px; padding: 2px 8px; border-radius: 6px; font-size: 10.5px; font-weight: 700; background: var(--brand-soft); color: var(--brand-text); }
.rs-chip.is-gold { background: color-mix(in srgb, var(--gold) 15%, transparent); color: var(--gold-text); }
.rs-switch-side { display: flex; align-items: center; gap: 12px; flex-shrink: 0; font-size: 12px; font-weight: 700; color: var(--text-muted); }
.rs-switch-side span.on { color: var(--success); }
.rs-switch { position: relative; width: 46px; height: 26px; border: 0; border-radius: 99px; background: var(--chart-inactive); cursor: pointer; transition: background 0.15s ease; }
.rs-switch.on { background: var(--brand-button); }
.rs-switch i { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform 0.15s ease; }
.rs-switch.on i { transform: translateX(20px); }
.rs-presets { display: flex; flex-direction: column; gap: 10px; padding: 14px 16px; border-radius: 14px; background: var(--surface-2); border: 1px solid var(--border); }
.rs-preset-row { display: flex; gap: 8px; flex-wrap: wrap; }
.rs-preset { padding: 8px 12px; border-radius: 10px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.rs-preset.active { background: var(--brand-button); border-color: var(--brand-button); color: #fff; }
.rs-sim { display: flex; flex-direction: column; gap: 10px; padding: 16px; border-radius: 14px; background: var(--brand-soft); border: 1px solid color-mix(in srgb, var(--brand-text) 25%, transparent); }
.rs-sim-head { display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
.rs-sim-head small { color: var(--brand-text); font-weight: 600; }
.rs-sim-box { display: flex; flex-direction: column; gap: 6px; padding: 14px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; }
.rs-sim-box > div { display: flex; justify-content: space-between; }
.rs-sim-box .off { color: var(--text-muted); text-decoration: line-through; }
.rs-sim-total { padding-top: 8px; border-top: 1px solid var(--border); font-weight: 800; }
.rs-sim-total strong { color: var(--success); }
@media (max-width: 640px) { .rs-row { grid-template-columns: 1fr; } .rs-switch-card { flex-direction: column; align-items: flex-start; } }
/* ── Téléphone ── */
@media (max-width: 720px) {
  .rs-view { padding: 12px 12px 32px; gap: 14px; }
  .rs-head h1 { font-size: 22px; }
  .rs-card { padding: 14px; }
  .rs-field input { min-height: 44px; font-size: 16px; }
  .rs-seg { width: 100%; }
  .rs-seg button { flex: 1; min-height: 44px; }
  .rs-preset { min-height: 44px; }
  .rs-switch { width: 52px; height: 30px; }
  .rs-switch i { width: 24px; height: 24px; }
  .rs-switch.on i { transform: translateX(22px); }
  .rs-switch-side { width: 100%; justify-content: space-between; }
  .rs-section-title { flex-direction: column; align-items: flex-start; gap: 2px; }
  .rs-sim-head { flex-direction: column; align-items: flex-start; gap: 2px; }
  .rs-actions { justify-content: stretch; }
  .rs-btn { width: 100%; min-height: 48px; }
}
/* ── Mode sombre : fond crème, cartes foncées (cet onglet seulement) ── */
:global([data-theme="dark"] .rs-view) {
  width: 100%;
  max-width: none;
  min-height: 100vh;
  margin: 0;
  box-sizing: border-box;
  background: #F3EBDD;
}
:global([data-theme="dark"] .rs-view .rs-head h1) { color: #1F3D2B; }
:global([data-theme="dark"] .rs-view .rs-head p) { color: #5C665F; }
:global([data-theme="dark"] .rs-view .rs-badge) { color: #15803D; }

@media (min-width: 721px) {
  :global([data-theme="dark"] .rs-view) {
    padding-inline: max(24px, calc((100% - 852px) / 2));
  }
}
</style>
