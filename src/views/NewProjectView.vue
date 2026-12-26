<template>
  <div class="new-wrap scroll">
    <div class="card">
      <div class="head">
        <div class="eyebrow">NEW PROJECT</div>
        <h2>新建角色工程</h2>
        <p class="muted">工程会在软件运行目录的 CharacterCenterData/projects 下以时间戳 ID 创建独立文件夹，保存该角色的全部参数与素材。</p>
      </div>

      <div class="field">
        <label>角色名</label>
        <input
          ref="nameInput"
          v-model="name"
          class="input lg-input"
          type="text"
          maxlength="24"
          placeholder="请输入角色名"
          @keydown.enter="submit"
        />
        <div class="hint">角色名会显示在工程封面、历史记录与导出文件名中</div>
      </div>

      <div class="field">
        <label>角色类型</label>
        <div class="types">
          <button class="type-card selectable" :class="{ active: type === 'person' }" @click="type = 'person'">
            <div class="type-ico photo">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <circle cx="12" cy="10" r="2.6" />
                <path d="M7 17.6c1.3-2.5 3-3.7 5-3.7s3.7 1.2 5 3.7" />
              </svg>
            </div>
            <div class="type-body">
              <div class="type-name">真人 <span class="tag">person</span></div>
              <div class="type-desc">写实照片质感，适合真人短剧、写真与实拍风格的角色参考图</div>
            </div>
            <div class="radio"><i></i></div>
          </button>

          <button class="type-card selectable" :class="{ active: type === 'cg' }" @click="type = 'cg'">
            <div class="type-ico cg">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">
                <path d="M12 3l2.3 4.9 5.2.7-3.8 3.7.9 5.3L12 15.1 7.4 17.6l.9-5.3L4.5 8.6l5.2-.7z" />
              </svg>
            </div>
            <div class="type-body">
              <div class="type-name">CG <span class="tag purple">cg</span></div>
              <div class="type-desc">二次元 / 游戏 CG 风格，适合游戏角色立绘与动画角色素材</div>
            </div>
            <div class="radio"><i></i></div>
          </button>
        </div>
      </div>

      <div class="actions">
        <button class="btn" @click="back()">取消</button>
        <span class="spacer"></span>
        <button class="btn primary lg" :disabled="!name.trim() || creating" @click="submit">
          {{ creating ? '创建中…' : '创建工程' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { back, createProject } from '../store';

const name = ref('');
const type = ref('person');
const creating = ref(false);
const nameInput = ref(null);

async function submit() {
  if (!name.value.trim() || creating.value) return;
  creating.value = true;
  await createProject(name.value.trim(), type.value);
  creating.value = false;
}

onMounted(() => {
  setTimeout(() => nameInput.value && nameInput.value.focus(), 60);
});
</script>

<style scoped>
.new-wrap {
  height: 100%;
  overflow-y: auto;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 40px 24px;
  background: var(--bg);
}
.card {
  width: 600px;
  max-width: 100%;
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 4px;
  padding: 24px 26px 22px;
}
.head {
  margin-bottom: 20px;
}
.eyebrow {
  font-size: 11px;
  letter-spacing: 1.4px;
  color: var(--accent-2);
  font-weight: 600;
  margin-bottom: 6px;
}
.head h2 {
  margin: 0 0 6px;
  font-size: 19px;
  font-weight: 600;
  color: #e7e7e7;
}
.head p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.7;
}
.field {
  margin-bottom: 18px;
}
.lg-input {
  height: 32px;
  font-size: 13px;
  padding: 0 10px;
}
.types {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.type-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  border-radius: 3px;
  border: 1px solid #3c3c3c;
  background: #1f1f1f;
  text-align: left;
}
.type-card:hover {
  border-color: #4a4a4a;
  background: #2a2d2e;
}
.type-card.active {
  border-color: var(--focus);
  background: var(--accent-soft);
}
.type-ico {
  width: 36px;
  height: 36px;
  border-radius: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.type-ico.photo {
  background: rgba(0, 120, 212, 0.2);
  color: #75beff;
}
.type-ico.cg {
  background: rgba(197, 134, 192, 0.18);
  color: #d7a6d3;
}
.type-body {
  flex: 1;
  min-width: 0;
}
.type-name {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 600;
  color: #e7e7e7;
  margin-bottom: 2px;
}
.type-desc {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.55;
}
.radio {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 1.5px solid #5a5a5a;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.type-card.active .radio {
  border-color: var(--accent);
}
.radio i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: transparent;
  transition: background 0.12s;
}
.type-card.active .radio i {
  background: var(--accent);
}
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
}
</style>
