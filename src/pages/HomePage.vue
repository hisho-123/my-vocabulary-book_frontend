<script setup lang="ts">
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { checkHomeAuth } from "@/api/home";
import { useBooksStore } from "@/stores/books";
import { useNotificationStore } from "@/stores/notification";
const router = useRouter();
const books = useBooksStore();
onMounted(async () => {
  const token = localStorage.getItem("token");
  if (!token) {
    await router.push("/unauthorized");
    return;
  }
  try {
    const status = await checkHomeAuth(token);
    if (status === 401) await router.push("/unauthorized");
    else if (status === 403) await router.push("/forbidden");
    else if (status !== 200)
      useNotificationStore().showError("認証チェックに失敗しました。");
    else await books.refresh();
  } catch {
    useNotificationStore().showError("認証チェックに失敗しました。");
  }
});
</script>
<template>
  <section aria-labelledby="home-title">
    <div class="page-heading">
      <div>
        <h1 id="home-title" tabindex="-1">ホーム</h1>
        <p class="muted">
          自分の単語帳や共通教材を開いて、単語と翻訳を確認できます。
        </p>
      </div>
      <router-link class="button primary" to="/create"
        ><span aria-hidden="true">＋</span> 単語帳を作成する</router-link
      >
    </div>
    <section class="library" aria-labelledby="library-title">
      <div class="section-heading">
        <h2 id="library-title">単語帳</h2>
        <span class="muted">{{ books.books.length }} 件</span>
      </div>
      <div class="book-grid">
        <router-link
          v-for="(book, index) in books.books"
          :key="book.bookId"
          class="book-tile"
          :class="`tone-${index % 3}`"
          :to="`/book/${book.bookId}`"
        >
          <div class="tile-cover" aria-hidden="true">
            <span></span><span></span><span></span>
          </div>
          <div class="tile-info">
            <div>
              <strong>{{ book.bookName }}</strong
              ><span v-if="book.isShared" class="shared-badge">共通教材</span
              ><small v-if="book.wordCount !== undefined"
                >{{ book.wordCount }} 語</small
              >
            </div>
            <span class="tile-arrow" aria-hidden="true">↗</span>
          </div>
        </router-link>
      </div>
      <p v-if="!books.loading && !books.books.length" class="empty-message">
        単語帳はまだありません。
      </p>
    </section>
    <div class="home-actions">
      <section class="option-panel" aria-labelledby="review-title">
        <h2 id="review-title">復習する</h2>
        <p>復習のタイミングに合わせて単語を確認します。</p>
        <button class="button secondary" type="button" disabled>
          復習を始める
        </button>
      </section>
      <section class="option-panel" aria-labelledby="edit-title">
        <h2 id="edit-title">単語帳を編集</h2>
        <p>保存済みの単語帳の名前や単語を変更します。</p>
        <button class="button secondary" type="button" disabled>
          編集を始める
        </button>
      </section>
    </div>
  </section>
</template>
