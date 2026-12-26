<template>
  <div class="new-wrap scroll">
    <div class="panel">
      <!-- 头部 -->
      <header class="panel-head">
        <div class="mark">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </div>
        <div class="head-text">
          <div class="kicker">NEW PROJECT</div>
          <h2>新建角色工程</h2>
          <p>给角色起个名字，再选一种类型，就能开始配置外观参数。</p>
        </div>
      </header>

      <!-- 表单 -->
      <div class="panel-body">
        <section class="block">
          <div class="block-label">
            <span class="lbl">角色名</span>
            <span class="req">必填</span>
            <span class="count">{{ name.length }} / 24</span>
          </div>
          <input
            ref="nameInput"
            v-model="name"
            class="name-input"
            type="text"
            maxlength="24"
            placeholder="请输入角色名，例如：林小满"
            @keydown.enter="submit"
          />
          <div class="hint">角色名会显示在工程封面、历史记录与导出文件名中</div>
        </section>

        <section class="block">
          <div class="block-label">
            <span class="lbl">角色类型</span>
            <span class="lbl-note">决定默认的参考图与提示词方向，创建后也可在工程里调整</span>
          </div>
          <div class="types">
            <button class="type-card" :class="{ active: type === 'person' }" @click="type = 'person'">
              <div class="tc-top">
                <span class="tc-ico person">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
                    <rect x="3" y="4" width="18" height="16" rx="2" />
                    <circle cx="12" cy="10" r="2.6" />
                    <path d="M7 17.6c1.3-2.5 3-3.7 5-3.7s3.7 1.2 5 3.7" />
                  </svg>
                </span>
                <span class="check">
                  <svg v-if="type === 'person'" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M3.2 8.4l3.2 3.2 6.4-7" />
                  </svg>
                </span>
              </div>
              <div class="tc-name">真人 <span class="tc-tag">person</span></div>
              <div class="tc-desc">写实照片质感，适合真人短剧、写真与实拍风格的角色参考图</div>
            </button>

            <button class="type-card cg" :class="{ active: type === 'cg' }" @click="type = 'cg'">
              <div class="tc-top">
                <span class="tc-ico cg">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
                    <path d="M12 3l2.3 4.9 5.2.7-3.8 3.7.9 5.3L12 15.1 7.4 17.6l.9-5.3L4.5 8.6l5.2-.7z" />
                  </svg>
                </span>
                <span class="check">
                  <svg v-if="type === 'cg'" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M3.2 8.4l3.2 3.2 6.4-7" />
                  </svg>
                </span>
              </div>
              <div class="tc-name">CG <span class="tc-tag">cg</span></div>
              <div class="tc-desc">二次元 / 游戏 CG 风格，适合游戏角色立绘与动画角色素材</div>
            </button>
          </div>
        </section>
      </div>

      <!-- 底栏 -->
      <footer class="panel-foot">
        <div class="loc" title="工程会保存在软件运行目录下的 CharacterCenterData/projects 中，以时间戳 ID 建独立文件夹">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M1.8 4.4c0-.6.5-1.1 1.1-1.1h3l1.3 1.4h5.9c.6 0 1.1.5 1.1 1.1v5.8c0 .6-.5 1.1-1.1 1.1H2.9c-.6 0-1.1-.5-1.1-1.1V4.4z" />
          </svg>
          <span class="loc-label">保存位置</span>
          <span class="loc-path mono ellipsis">CharacterCenterData/projects</span>
        </div>
        <span class="spacer"></span>
        <button class="btn flat-cancel" @click="back()">取消</button>
        <button class="btn primary flat-create" :disabled="!name.trim() || creating" @click="submit">
          {{ creating ? '创建中…' : '创建工程' }}
        </button>
      </footer>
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
  const ok = await createProject(name.value.trim(), type.value);
  creating.value = false;
  if (!ok) nameInput.value && nameInput.value.focus();
}

onMounted(() => {
  setTimeout(() => nameInput.value && nameInput.value.focus(), 60);
});
</script>

<style scoped>
.new-wrap {
  height: 100%;
  overflow-y: auto;
  padding: 36px 24px 40px;
  background: var(--bg);
}
.panel {
  width: 800px;
  max-width: 100%;
  margin: 0 auto;
  background: #252526;
  border: 1px solid #343537;
  border-top: 3px solid #0078d4;
  border-radius: 6px;
}

/* ---------- 头部 ---------- */
.panel-head {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 24px 28px 22px;
  border-bottom: 1px solid #2e2f31;
}
.mark {
  width: 48px;
  height: 48px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: #0078d4;
  color: #fff;
}
.kicker {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1.5px;
  color: #8a8a8a;
  margin-bottom: 3px;
}
.head-text h2 {
  margin: 0 0 5px;
  font-size: 22px;
  font-weight: 700;
  color: #ffffff;
  line-height: 1.3;
}
.head-text p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.65;
  color: #9a9a9a;
}

/* ---------- 表单 ---------- */
.panel-body {
  padding: 22px 28px 24px;
}
.block + .block {
  margin-top: 22px;
}
.block-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 9px;
}
.lbl {
  font-size: 13px;
  font-weight: 600;
  color: #e7e7e7;
}
.req {
  padding: 1px 6px;
  border-radius: 3px;
  background: #16364d;
  color: #4fc1ff;
  font-size: 10.5px;
  font-weight: 600;
}
.lbl-note {
  font-size: 11.5px;
  color: #7d7d7d;
}
.count {
  margin-left: auto;
  font-family: var(--mono);
  font-size: 11px;
  color: #7a7a7a;
}
.name-input {
  width: 100%;
  height: 44px;
  padding: 0 14px;
  border: 1px solid #3a3b3e;
  border-radius: 4px;
  background: #1a1b1d;
  color: #ffffff;
  font-size: 15px;
  font-family: inherit;
  outline: none;
  caret-color: #4fc1ff;
  transition: border-color 0.12s, background 0.12s;
}
.name-input::placeholder {
  color: #676767;
  font-size: 14px;
}
.name-input:hover {
  border-color: #4a4b4f;
}
.name-input:focus {
  border-color: #4fc1ff;
  background: #1c1d1f;
}
.hint {
  margin-top: 8px;
  font-size: 11.5px;
  color: #8a8a8a;
}

.types {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.type-card {
  display: block;
  padding: 15px 16px 16px;
  border: 1px solid #38393c;
  border-radius: 6px;
  background: #1f2022;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.12s, background 0.12s;
}
.type-card:hover {
  border-color: #4a4b4f;
  background: #232426;
}
.type-card.active {
  border-color: #4fc1ff;
  background: #1d2a33;
}
.tc-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 13px;
}
.tc-ico {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  color: #fff;
}
.tc-ico.person {
  background: #0e639c;
}
.tc-ico.cg {
  background: #5c3f7a;
}
.check {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid #4a4b4f;
  border-radius: 4px;
  color: #fff;
}
.type-card.active .check {
  background: #0078d4;
  border-color: #0078d4;
}
.tc-name {
  font-size: 15px;
  font-weight: 700;
  color: #ffffff;
  margin-bottom: 5px;
}
.tc-tag {
  margin-left: 4px;
  font-size: 10.5px;
  font-weight: 500;
  color: #8a8a8a;
  letter-spacing: 0.3px;
}
.tc-desc {
  font-size: 12px;
  line-height: 1.65;
  color: #9a9a9a;
}

/* ---------- 底栏 ---------- */
.panel-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 15px 28px;
  border-top: 1px solid #2e2f31;
  background: #212224;
  border-radius: 0 0 5px 5px;
}
.loc {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: #8a8a8a;
  font-size: 11.5px;
}
.loc-path {
  color: #9a9a9a;
  font-size: 11px;
  max-width: 250px;
}
.flat-cancel {
  height: 34px;
  padding: 0 18px;
  border: 1px solid #454548;
  border-radius: 4px;
  background: #2d2d30;
  color: #d4d4d4;
  font-size: 13px;
}
.flat-cancel:hover {
  background: #37373d;
  border-color: #55565a;
  color: #fff;
}
.flat-create {
  height: 34px;
  padding: 0 22px;
  border: 1px solid #0078d4;
  border-radius: 4px;
  background: #0078d4;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
}
.flat-create:hover {
  background: #1a8ce8;
  border-color: #1a8ce8;
}
.flat-create:disabled {
  background: #2b3d4a;
  border-color: #2b3d4a;
  color: #8fa6b5;
  opacity: 1;
}

@media (max-width: 640px) {
  .types {
    grid-template-columns: 1fr;
  }
  .loc-path {
    display: none;
  }
}
</style>
