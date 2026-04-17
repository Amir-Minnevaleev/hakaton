"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const RC = window.ReadingChallenge;
  const elements = {
    bookSearch: document.getElementById("book-search"),
    genreFilter: document.getElementById("genre-filter"),
    libraryGrid: document.getElementById("library-grid"),
    shelfPreview: document.getElementById("shelf-preview"),
    challengeList: document.getElementById("challenge-list"),
    leaderboardList: document.getElementById("leaderboard-list"),
  };

  function buildGenreOptions() {
    const genres = ["Все жанры", ...new Set(RC.readDb().books.map((book) => book.genre))];
    elements.genreFilter.innerHTML = "";

    genres.forEach((genre) => {
      const option = document.createElement("option");
      option.value = genre === "Все жанры" ? "" : genre;
      option.textContent = genre;
      elements.genreFilter.append(option);
    });
  }

  function renderCatalog() {
    const user = RC.getCurrentUser();
    const query = elements.bookSearch.value.trim().toLowerCase();
    const genre = elements.genreFilter.value;
    const shelf = user ? RC.getUserShelf(user.id) : [];
    const shelfMap = new Map(shelf.map((entry) => [entry.bookId, entry]));
    const books = RC.readDb().books.filter((book) => {
      const matchesQuery =
        !query ||
        [book.title, book.author, book.genre, book.description].some((field) =>
          field.toLowerCase().includes(query)
        );
      const matchesGenre = !genre || book.genre === genre;
      return matchesQuery && matchesGenre;
    });

    elements.libraryGrid.innerHTML = "";

    if (!books.length) {
      elements.libraryGrid.append(
        RC.createEmptyStateCard(
          "Ничего не найдено",
          "Попробуйте изменить запрос или выбрать другой жанр."
        )
      );
      return;
    }

    books.forEach((book) => {
      const shelfEntry = shelfMap.get(book.id) || null;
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
        ${shelfEntry ? RC.createProgressMarkup(shelfEntry.currentPage, shelfEntry.totalPages) : ""}
        <div class="hero-actions compact-actions">
          ${
            shelfEntry
              ? `<a class="primary-button" href="reader.html?book=${book.id}">Читать</a>`
              : `<button class="ghost-button" data-add-book="${book.id}" type="button">${
                  user ? "На полку" : "Войти"
                }</button>`
          }
          <a class="ghost-button" href="reader.html?book=${book.id}">Открыть</a>
        </div>
      `;
      elements.libraryGrid.append(card);
    });
  }

  function renderShelfPreview() {
    const user = RC.getCurrentUser();
    elements.shelfPreview.innerHTML = "";

    if (!user) {
      elements.shelfPreview.append(
        RC.createEmptyStateCard(
          "Нужен вход",
          "После входа здесь появятся ваши книги и текущий прогресс."
        )
      );
      return;
    }

    const shelf = RC.getUserShelf(user.id).slice(0, 5);
    if (!shelf.length) {
      elements.shelfPreview.append(
        RC.createEmptyStateCard(
          "Полка пока пустая",
          "Выберите книгу из каталога и добавьте её к себе."
        )
      );
      return;
    }

    shelf.forEach((entry) => {
      const card = document.createElement("article");
      card.className = "stack-card";
      card.innerHTML = `
        <div class="card-header">
          <div>
            <h3>${entry.book.title}</h3>
            <p class="meta-text">${entry.book.author}</p>
          </div>
          <span class="pill">${RC.getShelfStatusLabel(entry.status)}</span>
        </div>
        ${RC.createProgressMarkup(entry.currentPage, entry.totalPages)}
        <div class="hero-actions compact-actions">
          <a class="primary-button" href="reader.html?book=${entry.book.id}">Читать</a>
          <a class="ghost-button" href="profile.html">Профиль</a>
        </div>
      `;
      elements.shelfPreview.append(card);
    });
  }

  function renderChallenges() {
    const user = RC.getCurrentUser();
    const challenges = RC.getPublicChallenges();
    const joinedMap = new Map(
      user
        ? RC.getUserChallengeEntries(user.id).map((entry) => [entry.challengeId, entry])
        : []
    );

    elements.challengeList.innerHTML = "";

    challenges.forEach((challenge) => {
      const joinedEntry = joinedMap.get(challenge.id) || null;
      const availability = user
        ? RC.getChallengeAvailability(user.id, challenge)
        : { eligible: false, joined: false, reason: "Войдите, чтобы участвовать." };
      const progressMarkup = joinedEntry
        ? RC.createProgressMarkup(
            joinedEntry.pagesProgress + joinedEntry.booksProgress * 100,
            challenge.targetPages + challenge.targetBooks * 100
          )
        : "";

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
        ${
          joinedEntry
            ? `
              ${progressMarkup}
              <p class="meta-text">${joinedEntry.completed ? "Челлендж завершён" : `Прогресс: ${joinedEntry.progressPercent}%`}</p>
            `
            : `<p class="meta-text">${availability.eligible ? "Можно вступить" : availability.reason}</p>`
        }
        <div class="hero-actions compact-actions">
          ${
            joinedEntry
              ? `<a class="ghost-button" href="profile.html">Посмотреть</a>`
              : `<button class="primary-button" data-join-challenge="${challenge.id}" type="button" ${
                  availability.eligible ? "" : "disabled"
                }>Вступить</button>`
          }
        </div>
      `;
      elements.challengeList.append(card);
    });
  }

  function renderLeaderboard() {
    elements.leaderboardList.innerHTML = "";

    RC.getLeaderboard()
      .slice(0, 10)
      .forEach((item, index) => {
        const card = document.createElement("article");
        card.className = "leader-row";
        card.innerHTML = `
          <div class="rank-badge">${index + 1}</div>
          <div>
            <h3>${item.user.name}</h3>
            <p class="meta-text">${item.user.className}</p>
          </div>
          <div class="score-box">
            ${RC.formatNumber(item.stats.totalPagesRead)} стр.
            <span>${item.stats.finishedBooks} книг • LVL ${item.stats.level}</span>
          </div>
        `;
        elements.leaderboardList.append(card);
      });
  }

  function renderPage() {
    RC.renderShellNavigation("library");
    buildGenreOptions();
    renderCatalog();
    renderShelfPreview();
    renderChallenges();
    renderLeaderboard();
  }

  elements.bookSearch.addEventListener("input", renderCatalog);
  elements.genreFilter.addEventListener("change", renderCatalog);

  document.body.addEventListener("click", (event) => {
    const addButton = event.target.closest("[data-add-book]");
    if (addButton) {
      const user = RC.getCurrentUser();
      if (!user) {
        window.location.href = "login.html?next=readers.html";
        return;
      }

      RC.addBookToShelf(user.id, addButton.dataset.addBook);
      return;
    }

    const joinButton = event.target.closest("[data-join-challenge]");
    if (!joinButton) {
      return;
    }

    const user = RC.getCurrentUser();
    if (!user) {
      window.location.href = "login.html?next=readers.html";
      return;
    }

    const result = RC.joinChallenge(user.id, joinButton.dataset.joinChallenge);
    if (!result.ok) {
      window.alert(result.message);
    }
  });

  window.addEventListener(RC.events.dbUpdated, renderPage);
  window.addEventListener(RC.events.sessionUpdated, renderPage);
  renderPage();
});
