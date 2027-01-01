import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia } from "pinia";
import { useUserStore } from "../../src/stores/user";

const credentials = { userId: "42", token: "test-token", userName: "まなび" };
const keys = Object.keys(credentials) as (keyof typeof credentials)[];

describe("FU-01 利用者情報の保存と復元", () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    storage.clear();
    vi.stubGlobal("localStorage", {
      setItem: (key: string, value: string) => storage.set(key, value),
      getItem: (key: string) => storage.get(key) ?? null,
      removeItem: (key: string) => storage.delete(key),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("保存した情報を新しいストアで復元し、認証情報をすべて消去する", () => {
    const store = useUserStore(createPinia());
    store.setUser(credentials.userId, credentials.token, credentials.userName);
    expect(Object.fromEntries(storage)).toEqual(credentials);

    const restoredStore = useUserStore(createPinia());
    restoredStore.initializeFromStorage();
    expect(restoredStore.$state).toEqual(credentials);
    expect(restoredStore.isAuthenticated).toBe(true);

    restoredStore.clearUser();
    expect(restoredStore.$state).toEqual({
      userId: null,
      token: null,
      userName: null,
    });
    expect(restoredStore.isAuthenticated).toBe(false);
    expect(storage.size).toBe(0);
  });

  it.each(keys)("%s が欠ける場合は認証情報を復元しない", (missingKey) => {
    for (const key of keys) {
      if (key !== missingKey) storage.set(key, credentials[key]);
    }

    const store = useUserStore(createPinia());
    store.initializeFromStorage();

    expect(store.$state).toEqual({ userId: null, token: null, userName: null });
    expect(store.isAuthenticated).toBe(false);
  });
});
