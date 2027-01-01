<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useUserStore } from "@/stores/user";
import { useBooksStore } from "@/stores/books";
import { deleteUser } from "@/api/auth";
import Modal from "@/components/Modal/index.vue";
defineProps<{ sidebarOpen: boolean }>();
defineEmits<{ toggle: [] }>();
const user = useUserStore();
const books = useBooksStore();
const router = useRouter();
const confirm = ref(false);
const error = ref("");
const busy = ref(false);
const remove = async () => {
  if (busy.value) return;
  if (!user.token) {
    await router.push("/login");
    return;
  }
  busy.value = true;
  try {
    await deleteUser(user.token);
    confirm.value = false;
    user.clearUser();
    books.clear();
    await router.push("/login");
  } catch {
    error.value = "ユーザーの削除に失敗しました。";
  } finally {
    busy.value = false;
  }
};
</script>
<template>
  <header class="app-header">
    <div class="header-start">
      <button
        class="menu-button"
        type="button"
        :aria-expanded="sidebarOpen"
        aria-controls="sidebar"
        aria-label="単語帳メニュー"
        @click="$emit('toggle')"
      >
        <span aria-hidden="true">☰</span>
      </button>
      <router-link class="wordmark" to="/home"
        ><span class="brand-icon" aria-hidden="true"></span
        >私の単語帳</router-link
      >
    </div>
    <button
      v-if="user.isAuthenticated"
      class="account-button"
      type="button"
      aria-haspopup="dialog"
      @click="
        error = '';
        confirm = true;
      "
    >
      <span class="avatar" aria-hidden="true">{{
        [...(user.userName || "")][0]
      }}</span
      ><span id="account-name">{{ user.userName }}</span>
    </button>
  </header>
  <Modal
    v-model="confirm"
    title-id="account-title"
    description-id="account-description"
  >
    <h2 id="account-title">アカウントを削除しますか？</h2>
    <p id="account-description">
      {{ user.userName }}の単語帳も削除されます。この操作は取り消せません。
    </p>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <div class="form-actions">
      <button
        class="button secondary"
        type="button"
        autofocus
        @click="confirm = false"
      >
        キャンセル
      </button>
      <button
        class="button danger"
        type="button"
        :disabled="busy"
        @click="remove"
      >
        削除
      </button>
    </div>
  </Modal>
</template>
