<template>
  <div class="overlay" @mousedown.self="closeModal(false)">
    <div class="dialog" role="dialog">
      <div class="d-title">{{ m.title || '请确认' }}</div>
      <div class="d-text">{{ m.text }}</div>
      <div class="d-actions">
        <button class="btn ghost" @click="closeModal(false)">{{ m.cancelText || '取消' }}</button>
        <span class="spacer"></span>
        <button v-if="m.altText" class="btn" :class="{ danger: m.danger }" @click="closeModal('alt')">{{ m.altText }}</button>
        <button class="btn" :class="m.danger ? 'danger' : 'primary'" @click="closeModal(true)">{{ m.okText || '确定' }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { state, closeModal } from '../store';

const m = computed(() => state.modal || {});
</script>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
  animation: fadeIn 0.12s ease;
}
.dialog {
  width: 460px;
  max-width: calc(100vw - 48px);
  background: #252526;
  border: 1px solid #454545;
  border-radius: 4px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);
  padding: 16px 18px 14px;
}
.d-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #e7e7e7;
  margin-bottom: 8px;
}
.d-text {
  font-size: 13px;
  color: var(--text-2);
  white-space: pre-wrap;
  line-height: 1.65;
  word-break: break-all;
  max-height: 320px;
  overflow: auto;
}
.d-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
}
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
