<template>
  <div class="changelog">
    <div class="a-head">
      <button class="btn ghost" @click="back()">
        <svg width="14" height="14" viewBox="0 0 16 16"><path d="M10.5 3L5.5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
        返回
      </button>
      <div class="a-title">更新日志</div>
    </div>

    <div class="a-scroll scroll">
      <div class="a-wrap">
        <section class="intro">
          <div class="intro-main">
            <div class="intro-title">CharacterCenter 更新日志</div>
            <div class="intro-desc">记录从初版到现在的全部功能开发与问题修复，每个条目对应一个版本号，最新版本在最上方。</div>
          </div>
          <div class="intro-cur">
            <div class="cur-label">当前版本</div>
            <div class="cur-ver mono">v{{ state.info.version || '1.1.4' }}</div>
          </div>
        </section>

        <div class="timeline">
          <article class="rel" v-for="(v, i) in CHANGELOG" :key="v.version" :class="{ latest: i === 0 }">
            <div class="rel-side">
              <div class="rel-ver mono">v{{ v.version }}</div>
              <div class="rel-date mono">{{ v.date }}</div>
            </div>
            <div class="rel-card">
              <div class="rel-head">
                <span class="rel-title">{{ v.title }}</span>
                <span v-if="i === 0" class="rel-tag">当前版本</span>
              </div>
              <ul class="rel-list">
                <li v-for="(it, j) in v.items" :key="j">{{ it }}</li>
              </ul>
            </div>
          </article>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { state, back } from '../store';
import { CHANGELOG } from '../lib/changelog';
</script>

<style scoped>
.changelog {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 14px 22px 0;
  overflow: hidden;
}
.a-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 0 12px;
  border-bottom: 1px solid var(--border-soft);
  flex: none;
}
.a-title {
  font-size: 14px;
  font-weight: 600;
  color: #e7e7e7;
}
.a-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.a-wrap {
  max-width: 900px;
  width: 100%;
  margin: 0 auto;
  padding: 16px 0 30px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.intro {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: #252526;
  border: 1px solid var(--border-soft);
  border-top: 3px solid var(--accent);
  border-radius: 3px;
  padding: 14px 18px;
}
.intro-main {
  min-width: 0;
}
.intro-title {
  font-size: 15px;
  font-weight: 600;
  color: #f0f0f0;
}
.intro-desc {
  margin-top: 4px;
  font-size: 12.5px;
  color: var(--text-2);
  line-height: 1.7;
}
.intro-cur {
  flex: none;
  text-align: right;
  padding-left: 16px;
  border-left: 1px solid #2f2f2f;
}
.cur-label {
  font-size: 11px;
  color: var(--text-3);
}
.cur-ver {
  margin-top: 3px;
  font-size: 16px;
  font-weight: 600;
  color: #6cb8ff;
}
.timeline {
  display: flex;
  flex-direction: column;
}
.rel {
  display: flex;
  align-items: flex-start;
  gap: 18px;
  padding-bottom: 14px;
}
.rel:last-child {
  padding-bottom: 0;
}
.rel-side {
  flex: none;
  width: 92px;
  padding-right: 16px;
  text-align: right;
  position: relative;
}
.rel-side::before {
  content: '';
  position: absolute;
  right: -4px;
  top: 6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #3c3c3c;
}
.rel-side::after {
  content: '';
  position: absolute;
  right: 0;
  top: 16px;
  bottom: -18px;
  width: 1px;
  background: #303030;
}
.rel:last-child .rel-side::after {
  display: none;
}
.rel.latest .rel-side::before {
  background: var(--accent);
  box-shadow: 0 0 0 3px rgba(0, 120, 212, 0.22);
}
.rel-ver {
  font-size: 13px;
  font-weight: 600;
  color: #d8d8d8;
}
.rel.latest .rel-ver {
  color: #6cb8ff;
}
.rel-date {
  margin-top: 3px;
  font-size: 11px;
  color: var(--text-3);
}
.rel-card {
  flex: 1;
  min-width: 0;
  background: #252526;
  border: 1px solid var(--border-soft);
  border-radius: 3px;
  padding: 13px 16px 14px;
}
.rel.latest .rel-card {
  border-top: 3px solid var(--accent);
  padding-top: 12px;
}
.rel-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 9px;
}
.rel-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #e7e7e7;
}
.rel-tag {
  flex: none;
  height: 19px;
  padding: 0 7px;
  display: inline-flex;
  align-items: center;
  border: 1px solid rgba(0, 120, 212, 0.45);
  border-radius: 2px;
  background: rgba(0, 120, 212, 0.18);
  color: #6cb8ff;
  font-size: 10.5px;
}
.rel-list {
  margin: 0;
  padding-left: 17px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.rel-list li {
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--text-2);
}
.rel-list li::marker {
  color: #5a5a5a;
}
@media (max-width: 720px) {
  .rel {
    flex-direction: column;
    gap: 6px;
  }
  .rel-side {
    width: 100%;
    padding-right: 0;
    text-align: left;
    display: flex;
    align-items: baseline;
    gap: 10px;
  }
  .rel-side::before,
  .rel-side::after {
    display: none;
  }
  .rel-date {
    margin-top: 0;
  }
}
</style>
