<template>
  <span class="op-logo-wrap" :class="[`op-${operator}`, `size-${size}`]">
    <img
      v-if="logoSrc && !imgFailed"
      :src="logoSrc"
      :alt="label"
      class="op-logo-img"
      @error="imgFailed = true"
    />
    <span v-else class="op-fallback">{{ shortLabel }}</span>
  </span>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import mtnMomoLogo from '@/assets/images/operators/mtn-momo.png'
import moovMoneyLogo from '@/assets/images/operators/moov-money.png'
import celtiisCashLogo from '@/assets/images/operators/celtiis-cash.png'

const props = defineProps({
  operator: { type: String, required: true }, // 'mtn_momo' | 'moov_money' | 'celtiis_cash'
  size: { type: String, default: 'sm' }, // 'xs' | 'sm' | 'md'
})

const imgFailed = ref(false)

watch(
  () => props.operator,
  () => {
    imgFailed.value = false
  },
)

const LOGO_MAP = {
  mtn_momo: mtnMomoLogo,
  moov_money: moovMoneyLogo,
  celtiis_cash: celtiisCashLogo,
}

const LABEL_MAP = {
  mtn_momo: 'MTN MoMo',
  moov_money: 'Moov Money',
  celtiis_cash: 'Celtiis Cash',
}

const SHORT_MAP = {
  mtn_momo: 'MoMo',
  moov_money: 'Moov',
  celtiis_cash: 'Celtiis',
}

const label = computed(() => LABEL_MAP[props.operator] || props.operator)
const shortLabel = computed(() => SHORT_MAP[props.operator] || 'MoMo')
const logoSrc = computed(() => LOGO_MAP[props.operator] || null)
</script>

<style scoped>
.op-logo-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 8px;
}

.size-xs {
  width: 18px;
  height: 18px;
  border-radius: 5px;
}

.size-sm {
  width: 24px;
  height: 24px;
  border-radius: 7px;
}

.size-md {
  width: 44px;
  height: 44px;
  border-radius: 10px;
}

.op-logo-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.op-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  font-size: 10px;
  font-weight: 700;
}

.op-mtn_momo .op-fallback {
  background: #fef08a;
  color: #854d0e;
}

.op-moov_money .op-fallback {
  background: #ffedd5;
  color: #9a3412;
}

.op-celtiis_cash .op-fallback {
  background: #dbeafe;
  color: #1e40af;
}
</style>
