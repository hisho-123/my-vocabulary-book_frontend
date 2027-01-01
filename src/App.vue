<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted, nextTick } from "vue";
import { useRoute } from "vue-router";
import Sidebar from "@/navigation/Sidebar.vue";
import Header from "@/navigation/Header.vue";
import { useUserStore } from "@/stores/user";
import { useNotificationStore } from "@/stores/notification";
import { useBooksStore } from "@/stores/books";
const route = useRoute();
const standalone = computed(() => route.meta.hideLayout === true);
const smallScreen = window.matchMedia("(max-width: 510px)");
const sidebarOpen = ref(!smallScreen.matches);
const user = useUserStore();
const books = useBooksStore();
const notification = useNotificationStore();
user.initializeFromStorage();
const resize = () => {
  sidebarOpen.value = !smallScreen.matches;
};
watch(
  () => route.fullPath,
  async () => {
    if (smallScreen.matches) sidebarOpen.value = false;
    await nextTick();
    document.querySelector<HTMLElement>("main h1")?.focus();
  },
);
watch(
  () => user.token,
  () => books.clear(),
);
onMounted(() => smallScreen.addEventListener("change", resize));
let notificationTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => [notification.visible, notification.message, notification.timeout],
  () => {
    clearTimeout(notificationTimer);
    if (notification.visible && notification.timeout > 0) {
      notificationTimer = setTimeout(
        () => notification.hide(),
        notification.timeout,
      );
    }
  },
);
onUnmounted(() => {
  smallScreen.removeEventListener("change", resize);
  clearTimeout(notificationTimer);
});
</script>
<template>
  <Header
    v-if="!standalone"
    :sidebar-open="sidebarOpen"
    @toggle="sidebarOpen = !sidebarOpen"
  />
  <div
    class="workspace"
    :class="{ 'sidebar-closed': !sidebarOpen, 'is-standalone': standalone }"
  >
    <Sidebar
      v-if="!standalone"
      v-show="sidebarOpen"
      @navigate="smallScreen.matches && (sidebarOpen = false)"
    />
    <main class="main"><router-view /></main>
  </div>
  <div
    v-if="notification.visible"
    class="notification"
    :class="notification.type"
    role="alert"
  >
    <span>{{ notification.message }}</span
    ><button type="button" @click="notification.hide()">閉じる</button>
  </div>
</template>
