<template>
  <div class="password">
    <input v-bind="$attrs" :type="visible ? 'text' : 'password'" :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)" />
    <button type="button" class="eye" :aria-label="visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
      :title="visible ? 'Masquer' : 'Afficher'" @click="visible = !visible">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
        <path v-if="visible" d="M4 4l16 16" />
      </svg>
    </button>
  </div>
</template>

<script setup>
import { ref } from 'vue'

defineOptions({ inheritAttrs: false })
defineProps({ modelValue: { type: String, default: '' } })
defineEmits(['update:modelValue'])

const visible = ref(false)
</script>

<style scoped>
.password { position: relative; }
input { width: 100%; min-height: 40px; padding: 8px 46px 8px 12px; border-radius: 12px; border: 1px solid #dddce3; background: #f8f8fa; font: inherit; font-size: 13px; letter-spacing: normal; }
.eye { position: absolute; top: 50%; right: 4px; transform: translateY(-50%); width: 38px; height: 36px; display: grid; place-items: center; border: none; background: none; color: #6f6a78; cursor: pointer; }
@media (max-width: 720px) {
  input { font-size: 16px; min-height: 44px; }
}
</style>
