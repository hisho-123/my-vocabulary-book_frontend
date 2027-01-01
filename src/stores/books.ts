import { defineStore } from "pinia";
import { getBookList, type BookListItem } from "@/api/book";

export const useBooksStore = defineStore("books", {
  state: () => ({ books: [] as BookListItem[], loading: false, request: 0 }),
  actions: {
    async refresh() {
      const token = localStorage.getItem("token");
      const request = ++this.request;
      if (!token) {
        this.books = [];
        return;
      }
      this.loading = true;
      try {
        const books = await getBookList(token);
        // 作成・削除後の一覧を、先に開始した取得結果で上書きしない。
        if (request === this.request) this.books = books ?? [];
      } finally {
        if (request === this.request) this.loading = false;
      }
    },
    remove(id: string) {
      this.request++;
      this.books = this.books.filter((book) => String(book.bookId) !== id);
      this.loading = false;
    },
    clear() {
      this.request++;
      this.books = [];
      this.loading = false;
    },
  },
});
