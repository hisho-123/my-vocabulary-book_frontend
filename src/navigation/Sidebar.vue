<script setup lang="ts">
import { onMounted } from "vue";
import { useRoute } from "vue-router";
import { useBooksStore } from "@/stores/books";
const route = useRoute();
const store = useBooksStore();
defineEmits<{ navigate: [] }>();
// ホームでは認証確認の完了を待ち、401 の遷移先が競合しないようにする。
onMounted(() => {
  if (route.path !== "/home") store.refresh().catch(() => {});
});
</script>
<template>
  <aside id="sidebar" class="sidebar">
    <nav aria-label="単語帳メニュー">
      <router-link
        class="side-link home-link"
        to="/home"
        :aria-current="route.path === '/home' ? 'page' : undefined"
        @click="$emit('navigate')"
        ><span aria-hidden="true">⌂</span> ホーム</router-link
      >
      <h2>単語帳</h2>
      <ul class="book-list">
        <li v-for="(book, index) in store.books" :key="book.bookId">
          <router-link
            class="side-link"
            :to="`/book/${book.bookId}`"
            :aria-current="
              route.path === `/book/${book.bookId}` ? 'page' : undefined
            "
            @click="$emit('navigate')"
            ><span
              class="swatch"
              :class="`tone-${index % 3}`"
              aria-hidden="true"
            ></span
            >{{ book.bookName
            }}<span v-if="book.isShared" class="shared-badge"
              >共通教材</span
            ></router-link
          >
        </li>
      </ul>
    </nav>
  </aside>
</template>
