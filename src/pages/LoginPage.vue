<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { register, login } from "@/api/auth";
import { common } from "@/term";
import { useUserStore } from "@/stores/user";
import { useNotificationStore } from "@/stores/notification";
const router = useRouter();
const user = useUserStore();
const notification = useNotificationStore();
const username = ref("");
const password = ref("");
const busy = ref(false);
const submit = async (event: Event) => {
  if (busy.value || !username.value || !password.value) return;
  const registering =
    (event as SubmitEvent).submitter instanceof HTMLButtonElement &&
    ((event as SubmitEvent).submitter as HTMLButtonElement).value ===
      "register";
  // 応答待ちの入力変更で、送信した資格情報と保存する利用者名がずれないようにする。
  const credentials = { username: username.value, password: password.value };
  busy.value = true;
  try {
    const response = await (registering ? register : login)(
      credentials.username,
      credentials.password,
    );
    user.setUser(String(response.userId), response.token, credentials.username);
    notification.hide();
    await router.push("/home");
  } catch (e) {
    notification.showError(
      registering
        ? e instanceof Error
          ? e.message
          : "サインインに失敗しました"
        : e instanceof Error && e.message === "UNAUTHORIZED"
          ? common.errors.loginAuthFailed
          : "ログインに失敗しました。",
    );
  } finally {
    busy.value = false;
  }
};
</script>
<template>
  <section class="standalone" aria-labelledby="login-title">
    <div class="auth-panel">
      <span class="wordmark"
        ><span class="brand-icon" aria-hidden="true"></span>私の単語帳</span
      >
      <h1 id="login-title" tabindex="-1">ログイン / サインイン</h1>
      <form @submit.prevent="submit">
        <label for="username">ユーザー名</label
        ><input
          id="username"
          v-model="username"
          name="username"
          required
          autocomplete="username"
        />
        <label for="password">パスワード</label
        ><input
          id="password"
          v-model="password"
          name="password"
          type="password"
          required
          autocomplete="current-password"
        />
        <div class="form-actions">
          <button
            class="button primary"
            type="submit"
            value="login"
            :disabled="busy"
          >
            ログイン</button
          ><button
            class="button secondary"
            type="submit"
            value="register"
            :disabled="busy"
          >
            サインイン
          </button>
        </div>
      </form>
    </div>
  </section>
</template>
