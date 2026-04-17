"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const RC = window.ReadingChallenge;
  const params = new URLSearchParams(window.location.search);
  const bookId = params.get("book");

  const elements = {
    readerGuard: document.getElementById("reader-guard"),
    readerShell: document.getElementById("reader-shell"),
    readerBookTitle: document.getElementById("reader-book-title"),
    readerBookMeta: document.getElementById("reader-book-meta"),
    readerMetrics: document.getElementById("reader-metrics"),
    prevPage: document.getElementById("prev-page"),
    nextPage: document.getElementById("next-page"),
    pageSlider: document.getElementById("page-slider"),
    fontMinus: document.getElementById("font-minus"),
    fontPlus: document.getElementById("font-plus"),
    readerProgress: document.getElementById("reader-progress"),
    currentPageLabel: document.getElementById("current-page-label"),
    currentPageHint: document.getElementById("current-page-hint"),
    readerContent: document.getElementById("reader-content"),
  };

  let pageChunks = [];
  let currentPage = 1;
  let fontScale = 1;

  function renderMetrics(entry, stats) {
    elements.readerMetrics.innerHTML = "";
    const items = [
      { value: `${currentPage}/${pageChunks.length}`, label: "страница" },
      { value: `${entry.currentPage}/${entry.totalPages}`, label: "прогресс" },
      { value: `${stats.level}`, label: "уровень" },
      { value: `${stats.streak} дн.`, label: "серия чтения" },
    ];

    items.forEach((item) => {
      const card = document.createElement("article");
      card.className = "metric-card";
      card.innerHTML = `<strong>${item.value}</strong><span>${item.label}</span>`;
      elements.readerMetrics.append(card);
    });
  }

  function updateReaderState() {
    const user = RC.getCurrentUser();
    const book = RC.getBookById(bookId);
    const entry = RC.getShelfEntry(user.id, bookId) || RC.addBookToShelf(user.id, bookId).entry;
    const stats = RC.getUserStats(user.id);

    pageChunks = RC.paginateContent(book.content);
    currentPage = Math.max(1, Math.min(entry.lastPage || entry.currentPage || 1, pageChunks.length));
    elements.pageSlider.max = String(pageChunks.length);
    elements.pageSlider.value = String(currentPage);

    elements.readerBookTitle.textContent = book.title;
    elements.readerBookMeta.textContent = `${book.author} • ${book.genre} • ${book.totalPages} стр.`;
    elements.currentPageLabel.textContent = `Страница ${currentPage} из ${pageChunks.length}`;
    elements.currentPageHint.textContent = `Сохранённый прогресс: ${entry.currentPage}/${entry.totalPages}`;
    elements.readerContent.style.fontSize = `${1.06 * fontScale}rem`;
    elements.readerContent.innerHTML = pageChunks[currentPage - 1]
      .split(/\n\n/g)
      .map((paragraph) => `<p>${paragraph}</p>`)
      .join("");

    elements.readerProgress.innerHTML = RC.createProgressMarkup(entry.currentPage, entry.totalPages);
    renderMetrics(entry, stats);

    elements.prevPage.disabled = currentPage <= 1;
    elements.nextPage.disabled = currentPage >= pageChunks.length;
  }

  function syncProgress(page, preserveMax) {
    const user = RC.getCurrentUser();
    if (!user) {
      return;
    }

    RC.updateReadingProgress(user.id, bookId, {
      page,
      lastPage: page,
      preserveMax,
      source: "reader",
    });
  }

  function renderPage() {
    RC.renderShellNavigation("library");
    const user = RC.requireAuth({
      redirect: `reader.html?book=${bookId || ""}`,
    });

    if (!user || !bookId || !RC.getBookById(bookId)) {
      elements.readerGuard.classList.remove("hidden");
      elements.readerShell.classList.add("hidden");
      return;
    }

    elements.readerGuard.classList.add("hidden");
    elements.readerShell.classList.remove("hidden");
    updateReaderState();
  }

  elements.prevPage.addEventListener("click", () => {
    currentPage = Math.max(1, currentPage - 1);
    syncProgress(currentPage, true);
  });

  elements.nextPage.addEventListener("click", () => {
    currentPage = Math.min(pageChunks.length, currentPage + 1);
    syncProgress(currentPage, true);
  });

  elements.pageSlider.addEventListener("input", (event) => {
    currentPage = Number(event.target.value);
    syncProgress(currentPage, true);
  });

  elements.fontMinus.addEventListener("click", () => {
    fontScale = Math.max(0.9, fontScale - 0.1);
    updateReaderState();
  });

  elements.fontPlus.addEventListener("click", () => {
    fontScale = Math.min(1.5, fontScale + 0.1);
    updateReaderState();
  });

  window.addEventListener(RC.events.dbUpdated, renderPage);
  window.addEventListener(RC.events.sessionUpdated, renderPage);
  renderPage();
});
