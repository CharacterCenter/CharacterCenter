<template>
  <div class="app-root">
    <TopBar />
    <main class="stage">
      <Transition name="view" mode="out-in">
        <WelcomeView v-if="state.view === 'welcome'" key="welcome" />
        <NewProjectView v-else-if="state.view === 'new'" key="new" />
        <ProjectView v-else-if="state.view === 'project' && state.project" key="project" />
        <HistoryView v-else-if="state.view === 'history' && state.project" key="history" />
        <SettingsView v-else-if="state.view === 'settings'" key="settings" />
        <PresetsView v-else-if="state.view === 'presets'" key="presets" />
        <ModelsView v-else-if="state.view === 'models'" key="models" />
        <AboutView v-else-if="state.view === 'about'" key="about" />
        <ChangelogView v-else-if="state.view === 'changelog'" key="changelog" />
        <PoseLibraryView v-else-if="state.view === 'poses'" key="poses" />
        <PoseEditorView v-else-if="state.view === 'pose-edit'" key="pose-edit" />
      </Transition>
    </main>
    <Modal v-if="state.modal" />
    <AiDecomposeDialog />
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount } from 'vue';
import { state, bootstrap, saveProject, cancelEdit, closeModal, closeAiDialog } from './store';
import TopBar from './components/TopBar.vue';
import Modal from './components/Modal.vue';
import AiDecomposeDialog from './components/AiDecomposeDialog.vue';
import WelcomeView from './views/WelcomeView.vue';
import NewProjectView from './views/NewProjectView.vue';
import ProjectView from './views/ProjectView.vue';
import HistoryView from './views/HistoryView.vue';
import SettingsView from './views/SettingsView.vue';
import PresetsView from './views/PresetsView.vue';
import ModelsView from './views/ModelsView.vue';
import AboutView from './views/AboutView.vue';
import ChangelogView from './views/ChangelogView.vue';
import PoseLibraryView from './views/PoseLibraryView.vue';
import PoseEditorView from './views/PoseEditorView.vue';

function onKey(e) {
  if (e.ctrlKey && e.key.toLowerCase() === 's') {
    e.preventDefault();
    if (state.project && !state.generating) saveProject(false);
    return;
  }
  if (e.key === 'Escape') {
    if (state.ai.open) {
      if (!state.ai.running) closeAiDialog();
      return;
    }
    if (state.modal) closeModal(false);
    else if (state.activeParam) cancelEdit();
  }
}

onMounted(() => {
  bootstrap();
  window.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<style scoped>
.app-root {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg);
}
.stage {
  flex: 1;
  min-height: 0;
  position: relative;
  overflow: hidden;
}
.view-enter-active,
.view-leave-active {
  transition: opacity 0.14s ease;
}
.view-enter-from,
.view-leave-to {
  opacity: 0;
}
</style>
