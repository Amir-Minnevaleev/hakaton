"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const RC = window.ReadingChallenge;
  const elements = {
    platformName: document.getElementById("platform-name"),
    platformTagline: document.getElementById("platform-tagline"),
    platformDescription: document.getElementById("platform-description"),
    globalMetrics: document.getElementById("global-metrics"),
    continueReading: document.getElementById("continue-reading"),
    featuredBooks: document.getElementById("featured-books"),
    challengePreview: document.getElementById("challenge-preview"),
    leaderboard: document.getElementById("leaderboard"),
    activityFeed: document.getElementById("activity-feed"),
  };

  function renderMetrics() {
    const stats = RC.getGlobalStats();
    const items = [
      { value: RC.formatNumber(stats.readers), label: "читателей" },
      { value: RC.formatNumber(stats.booksInLibrary), label: "книг в каталоге" },
      { value: RC.formatNumber(stats.totalPagesRead), label: "страниц прочитано" },
      { value: RC.formatNumber(stats.activeChallenges), label: "активных челленджей" },
    ];

    elements.globalMetrics.innerHTML = "";
    items.forEach((item) => {
      const card = document.createElement("article");
      card.className = "metric-card";
      card.innerHTML = `<strong>${item.value}</strong><span>${item.label}</span>`;
      elements.globalMetrics.append(card);
    });
  }

  function renderContinueReading() {
    const user = RC.getCurrentUser();
    elements.continueReading.innerHTML = "";

    if (!user) {
      elements.continueReading.append(
        RC.createEmptyStateCard(
          "Войдите в аккаунт",
          "После входа здесь появятся ваши текущие книги и быстрый переход в браузерную читалку."
        )
      );
      return;
    }

    const currentBooks = RC.getContinueReading(user.id);

    if (!currentBooks.length) {
      elements.continueReading.append(
        RC.createEmptyStateCard(
          "Чтение ещё не началось",
          "Перейдите в библиотеку, добавьте книгу на полку и начните читать."
        )
      );
      return;
    }

    currentBooks.forEach((entry) => {
      const card = document.createElement("article");
      card.className = "media-card";
      card.innerHTML = `
        <div class="media-meta">
          <span class="pill pill-soft">${entry.book.genre}</span>
          <span class="pill">${RC.getShelfStatusLabel(entry.status)}</span>
        </div>
        <h3>${entry.book.title}</h3>
        <p class="meta-text">${entry.book.author}</p>
        <p class="meta-text">${entry.book.description}</p>
        ${RC.createProgressMarkup(entry.currentPage, entry.totalPages)}
        <div class="hero-actions compact-actions">
          <a class="primary-button" href="reader.html?book=${entry.book.id}">Читать</a>
          <a class="ghost-button" href="profile.html">Профиль</a>
        </div>
      `;
      elements.continueReading.append(card);
    });
  }

  function renderFeaturedBooks() {
    const user = RC.getCurrentUser();
    const shelf = user ? RC.getUserShelf(user.id) : [];
    const shelfBookIds = new Set(shelf.map((entry) => entry.bookId));
    elements.featuredBooks.innerHTML = "";

    RC.getFeaturedBooks().forEach((book) => {
      const onShelf = shelfBookIds.has(book.id);
      const card = document.createElement("article");
      card.className = "media-card";
      card.innerHTML = `
        <div class="media-meta">
          <span class="pill pill-${book.accent}">${book.genre}</span>
          <span class="pill">${RC.getDifficultyLabel(book.difficulty)}</span>
        </div>
        <h3>${book.title}</h3>
        <p class="meta-text">${book.author}</p>
        <p class="meta-text">${book.description}</p>
        <div class="hero-actions compact-actions">
          ${
            onShelf
              ? `<a class="primary-button" href="reader.html?book=${book.id}">Читать</a>`
              : `<button class="ghost-button" data-add-book="${book.id}" type="button">${
                  user ? "Добавить на полку" : "Войти и добавить"
                }</button>`
          }
          <a class="ghost-button" href="readers.html">Открыть каталог</a>
        </div>
      `;
      elements.featuredBooks.append(card);
    });
  }

  function renderChallenges() {
    const user = RC.getCurrentUser();
    const challenges = RC.getPublicChallenges().slice(0, 4);
    elements.challengePreview.innerHTML = "";

    challenges.forEach((challenge) => {
      const availability = user
        ? RC.getChallengeAvailability(user.id, challenge)
        : { eligible: false, joined: false, reason: "Нужен вход в аккаунт." };
      const card = document.createElement("article");
      card.className = "stack-card";
      card.innerHTML = `
        <div class="card-header">
          <div>
            <h3>${challenge.title}</h3>
            <p class="meta-text">${challenge.description}</p>
          </div>
          <span class="pill ${challenge.difficulty === "hard" ? "pill-hard" : "pill-soft"}">${RC.getDifficultyLabel(challenge.difficulty)}</span>
        </div>
        <p class="meta-text">
          Цель: ${challenge.targetPages} стр. / ${challenge.targetBooks} книг
        </p>
        <p class="meta-text">
          ${
            availability.joined
              ? "Вы уже участвуете"
              : availability.eligible
                ? "Можно вступить"
                : availability.reason
          }
        </p>
      `;
      elements.challengePreview.append(card);
    });
  }

  function renderLeaderboard() {
    elements.leaderboard.innerHTML = "";

    RC.getLeaderboard()
      .slice(0, 6)
      .forEach((item, index) => {
        const card = document.createElement("article");
        card.className = "leader-row";
        card.innerHTML = `
          <div class="rank-badge">${index + 1}</div>
          <div>
            <h3>${item.user.name}</h3>
            <p class="meta-text">${item.user.className} • ${item.stats.topGenre}</p>
          </div>
          <div class="score-box">
            ${RC.formatNumber(item.stats.totalPagesRead)} стр.
            <span>${item.stats.finishedBooks} книг • LVL ${item.stats.level}</span>
          </div>
        `;
        elements.leaderboard.append(card);
      });
  }

  function renderActivity() {
    elements.activityFeed.innerHTML = "";

    RC.getRecentActivity()
      .slice(0, 6)
      .forEach((event) => {
        const card = document.createElement("article");
        card.className = "media-card";
        card.innerHTML = `
          <div class="media-meta">
            <span class="pill">${event.user.name}</span>
            <span class="pill pill-soft">${RC.formatDateTime(event.at)}</span>
          </div>
          <h3>${event.book.title}</h3>
          <p class="meta-text">${event.user.className} • прогресс ${event.fromPage} → ${event.toPage}</p>
          ${RC.createProgressMarkup(event.toPage, event.book.totalPages)}
        `;
        elements.activityFeed.append(card);
      });
  }

  function renderPage() {
    RC.renderShellNavigation("home");

    const db = RC.readDb();
    elements.platformName.textContent = db.platform.name;
    elements.platformTagline.textContent = db.platform.tagline;
    elements.platformDescription.textContent = db.platform.description;

    renderMetrics();
    renderContinueReading();
    renderFeaturedBooks();
    renderChallenges();
    renderLeaderboard();
    renderActivity();
  }

  document.body.addEventListener("click", (event) => {
    const addButton = event.target.closest("[data-add-book]");
    if (!addButton) {
      return;
    }

    const user = RC.getCurrentUser();
    if (!user) {
      window.location.href = "login.html?next=readers.html";
      return;
    }

    RC.addBookToShelf(user.id, addButton.dataset.addBook);
  });

  window.addEventListener(RC.events.dbUpdated, renderPage);
  window.addEventListener(RC.events.sessionUpdated, renderPage);
  renderPage();
});
