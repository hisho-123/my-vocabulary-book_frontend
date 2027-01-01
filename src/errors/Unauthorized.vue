<template>
  <section class="standalone" aria-labelledby="unauthorized-title">
    <div class="auth-panel">
      <h1 id="unauthorized-title" tabindex="-1">認証エラー</h1>
      <p>有効な認証情報が見つかりませんでした。</p>
      <router-link class="button primary" to="/login"
        >ログイン画面へ戻る</router-link
      >
    </div>
  </section>
</template>
