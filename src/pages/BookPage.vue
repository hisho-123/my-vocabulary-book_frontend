<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getBook, deleteBook, type Word } from "@/api/book";
import { useBooksStore } from "@/stores/books";
import Modal from "@/components/Modal/index.vue";
const route = useRoute();
const router = useRouter();
const books = useBooksStore();
const bookName = ref("");
const words = ref<Word[]>([]);
const index = ref(0);
const translation = ref(false);
const confirm = ref(false);
const busy = ref(false);
const loaded = ref(false);
const isShared = ref(false);
const error = ref("");
const current = computed(() => words.value[index.value]);
let request = 0;
watch(
  () => route.params.id,
  async (id, _, onCleanup) => {
    const active = ++request;
    const controller = new AbortController();
    // 同一コンポーネント内の切替でも、古い取得結果とカードの表裏を持ち越さない。
    onCleanup(() => {
      request++;
      controller.abort();
    });
    words.value = [];
    bookName.value = "";
    index.value = 0;
    translation.value = false;
    confirm.value = false;
    loaded.value = false;
    isShared.value = false;
    error.value = "";
    const token = localStorage.getItem("token");
    if (!token) {
      await router.push("/login");
      return;
    }
    try {
      const result = await getBook(token, String(id), controller.signal);
      if (active !== request) return;
      bookName.value = result.bookName;
      isShared.value = result.isShared === true;
      words.value = result.words ?? [];
      loaded.value = true;
    } catch (e) {
      if (active === request)
        error.value =
          e instanceof Error ? e.message : "単語帳の取得に失敗しました";
    }
  },
  { immediate: true },
);
const move = (amount: number) => {
  const next = index.value + amount;
  if (next < 0 || next >= words.value.length) return;
  index.value = next;
  translation.value = false;
};
const remove = async () => {
  // 表示制御だけでなく操作側でも共通教材への削除送信を防ぐ。
  if (busy.value || isShared.value) return;
  const token = localStorage.getItem("token");
  if (!token) {
    await router.push("/login");
    return;
  }
  // 削除対象は送信時点に固定し、履歴移動後の別画面へ結果を持ち越さない。
  const bookId = String(route.params.id);
  const context = request;
  const isCurrent = () =>
    context === request && localStorage.getItem("token") === token;
  busy.value = true;
  error.value = "";
  try {
    await deleteBook(token, Number(bookId), isCurrent);
    if (localStorage.getItem("token") === token) books.remove(bookId);
    if (isCurrent()) {
      confirm.value = false;
      await router.push("/home");
    }
  } catch (e) {
    if (isCurrent())
      error.value =
        e instanceof Error ? e.message : "単語帳の削除に失敗しました";
  } finally {
    busy.value = false;
  }
};
</script>
<template>
  <section aria-labelledby="book-title">
    <router-link class="back-link" to="/home">← ホーム</router-link>
    <div class="page-heading">
      <h1 id="book-title" tabindex="-1">{{ bookName || "単語帳" }}</h1>
      <span v-if="loaded && isShared" class="shared-badge">共通教材</span>
      <button
        v-if="loaded && !isShared"
        class="button danger-outline"
        type="button"
        :disabled="!loaded || busy"
        @click="
          error = '';
          confirm = true;
        "
      >
        削除
      </button>
    </div>
    <p v-if="error && !confirm" class="form-error" role="alert">{{ error }}</p>
    <div v-if="current" class="study">
      <button
        class="flashcard"
        :class="{ 'is-translation': translation }"
        type="button"
        @click="translation = !translation"
      >
        <span class="card-label">{{ translation ? "翻訳" : "単語" }}</span>
        <strong class="card-word">{{
          translation ? current.translated : current.word
        }}</strong>
        <span class="card-hint">{{
          translation ? "押して単語を表示" : "押して翻訳を表示"
        }}</span>
      </button>
      <nav class="study-controls" aria-label="カードの移動">
        <button
          class="button secondary"
          type="button"
          :disabled="index === 0"
          @click="move(-1)"
        >
          ← 前へ
        </button>
        <p class="position" aria-live="polite">
          {{ index + 1 }} / {{ words.length }}
        </p>
        <button
          class="button secondary"
          type="button"
          :disabled="index === words.length - 1"
          @click="move(1)"
        >
          次へ →
        </button>
      </nav>
    </div>
  </section>
  <Modal
    v-model="confirm"
    title-id="delete-title"
    description-id="delete-description"
    :prevent-close="busy"
  >
    <h2 id="delete-title">{{ bookName }}を削除しますか？</h2>
    <p id="delete-description">この単語帳に含まれる単語も削除されます。</p>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <div class="form-actions">
      <button
        class="button secondary"
        type="button"
        autofocus
        :disabled="busy"
        @click="confirm = false"
      >
        キャンセル</button
      ><button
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
