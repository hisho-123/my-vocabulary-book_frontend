// API設定
import { useNotificationStore } from "@/stores/notification";
import { useUserStore } from "@/stores/user";
import { common } from "@/term/common";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// 共通のAPIクライアント関数
const handleError = async (
  status: number,
  signal?: AbortSignal,
  isCurrent?: () => boolean,
) => {
  const notificationStore = useNotificationStore();
  const router = (await import("@/router")).default;
  if (signal?.aborted || isCurrent?.() === false) return;

  switch (status) {
    case 400:
      notificationStore.showError(common.errors.badRequest.message);
      break;
    case 401:
      notificationStore.showError(common.errors.unauthorized.message);
      // ユーザー情報をクリアしてログイン画面へ
      const userStore = useUserStore();
      userStore.clearUser();
      await router.push("/login");
      break;
    case 403:
      // 不正なアクセスの場合はエラー画面に遷移
      await router.push("/forbidden");
      break;
    case 404:
      notificationStore.showError(common.errors.notFound.message);
      break;
    case 422:
      notificationStore.showError(common.errors.unprocessableEntity.message);
      break;
    case 500:
      notificationStore.showError(common.errors.serverError.message);
      break;
    default:
      notificationStore.showError(common.errors.otherError.message);
      break;
  }
};

export const apiClient = {
  get: async (endpoint: string, token?: string, signal?: AbortSignal) => {
    const headers: Record<string, string> = {};
    if (token) {
      headers["Token"] = token;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "GET",
      headers,
      signal,
    });

    if (!response.ok) {
      await handleError(response.status, signal);
      throw new Error(`API request failed: ${response.status}`);
    }

    return response.json();
  },

  post: async (endpoint: string, data?: any, token?: string) => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Token"] = token;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      headers,
      body: data ? JSON.stringify(data) : undefined,
    });

    if (!response.ok) {
      await handleError(response.status);
      throw new Error(`API request failed: ${response.status}`);
    }

    return response.json();
  },

  delete: async (
    endpoint: string,
    data?: any,
    token?: string,
    isCurrent?: () => boolean,
  ) => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Token"] = token;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "DELETE",
      headers,
      body: data ? JSON.stringify(data) : undefined,
    });

    if (!response.ok) {
      // 削除自体は完了させ、失敗の通知と遷移だけを要求元の画面に限定する。
      await handleError(response.status, undefined, isCurrent);
      throw new Error(`API request failed: ${response.status}`);
    }
  },

  // ログイン専用: エラー時に自動遷移しない
  postForAuth: async (endpoint: string, data?: any) => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      headers,
      body: data ? JSON.stringify(data) : undefined,
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }

    return response.json();
  },
};
