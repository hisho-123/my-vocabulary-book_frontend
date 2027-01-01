<script setup lang="ts">
import { nextTick, ref } from "vue";
import { useRouter } from "vue-router";
import { createBook, type Word } from "@/api/book";
import Modal from "@/components/Modal/index.vue";
const router = useRouter();
const name = ref("");
const words = ref<Word[]>([]);
const open = ref(false);
const editing = ref<number | null>(null);
const word = ref("");
const translated = ref("");
const error = ref("");
const busy = ref(false);
const addButton = ref<HTMLButtonElement>();
const openWord = (index: number | null = null) => {
  editing.value = index;
  word.value = index === null ? "" : words.value[index].word;
  translated.value = index === null ? "" : words.value[index].translated;
  open.value = true;
};
const saveWord = async () => {
  if (!word.value.trim() || !translated.value.trim()) return;
  const index = editing.value ?? words.value.length;
  words.value[index] = {
    word: word.value.trim(),
    translated: translated.value.trim(),
  };
  open.value = false;
  error.value = "";
  await nextTick();
  document
    .querySelector<HTMLButtonElement>(`[data-draft-index="${index}"]`)
    ?.focus();
};
const save = async () => {
  if (busy.value || !name.value.trim()) return;
  if (!words.value.length) {
    error.value = "単語と翻訳を1組以上追加してください。";
    addButton.value?.focus();
    return;
  }
  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");
  if (!token || !userId) {
    await router.push("/login");
    return;
  }
  busy.value = true;
  error.value = "";
  try {
    await createBook(token, Number(userId), name.value.trim(), words.value);
    await router.push("/home");
  } catch (e) {
    error.value = e instanceof Error ? e.message : "単語帳の保存に失敗しました";
  } finally {
    busy.value = false;
  }
};
</script>
<template>
  <section aria-labelledby="create-title">
    <router-link class="back-link" to="/home">← ホーム</router-link>
    <div class="page-heading">
      <h1 id="create-title" tabindex="-1">単語帳を作成する</h1>
    </div>
    <form class="create-form" @submit.prevent="save">
      <label for="book-name">単語帳名</label
      ><input
        id="book-name"
        v-model="name"
        name="bookName"
        required
        pattern=".*\S.*"
        placeholder="例：旅行英語"
      />
      <div class="section-heading draft-heading">
        <h2 id="draft-title">単語リスト</h2>
        <button
          ref="addButton"
          class="button secondary"
          type="button"
          @click="openWord()"
        >
          ＋ 単語を追加
        </button>
      </div>
      <p v-if="!words.length" class="empty-message">
        単語と翻訳を1組以上追加してください。
      </p>
      <ul class="draft-list" aria-labelledby="draft-title">
        <li v-for="(item, index) in words" :key="index">
          <button
            class="button secondary draft-word"
            type="button"
            :data-draft-index="index"
            :aria-label="`${item.word}を編集`"
            @click="openWord(index)"
          >
            <span
              >{{ item.word }}<small>{{ item.translated }}</small></span
            >編集
          </button>
        </li>
      </ul>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <div class="form-actions">
        <router-link class="button secondary" to="/home">戻る</router-link
        ><button class="button primary" type="submit" :disabled="busy">
          保存
        </button>
      </div>
    </form>
  </section>
  <Modal v-model="open" title-id="word-title">
    <form @submit.prevent="saveWord">
      <h2 id="word-title">
        {{ editing === null ? "単語を追加" : "単語の編集" }}
      </h2>
      <label for="word">単語</label
      ><input
        id="word"
        v-model="word"
        name="word"
        required
        pattern=".*\S.*"
        autofocus
      />
      <label for="translation">翻訳</label
      ><input
        id="translation"
        v-model="translated"
        name="translation"
        required
        pattern=".*\S.*"
      />
      <div class="form-actions">
        <button class="button secondary" type="button" @click="open = false">
          キャンセル</button
        ><button class="button primary" type="submit">保存</button>
      </div>
    </form>
  </Modal>
</template>
