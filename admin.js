"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const RC = window.ReadingChallenge;
  const elements = {
    adminGuard: document.getElementById("admin-guard"),
    adminShell: document.getElementById("admin-shell"),
    adminMetrics: document.getElementById("admin-metrics"),
    platformForm: document.getElementById("platform-form"),
    platformName: document.getElementById("platform-name"),
    platformSeason: document.getElementById("platform-season"),
    platformTagline: document.getElementById("platform-tagline"),
    platformDescription: document.getElementById("platform-description"),
    bookForm: document.getElementById("book-form"),
    bookTitle: document.getElementById("book-title"),
    bookAuthor: document.getElementById("book-author"),
    bookGenre: document.getElementById("book-genre"),
    bookDifficulty: document.getElementById("book-difficulty"),
    bookDescription: document.getElementById("book-description"),
    bookFile: document.getElementById("book-file"),
    bookContent: document.getElementById("book-content"),
    bookAssignUser: document.getElementById("book-assign-user"),
    bookMessage: document.getElementById("book-message"),
    challengeForm: document.getElementById("challenge-form"),
    challengeTitle: document.getElementById("challenge-title"),
    challengeDescription: document.getElementById("challenge-description"),
    challengeDifficulty: document.getElementById("challenge-difficulty"),
    challengeTargetPages: document.getElementById("challenge-target-pages"),
    challengeTargetBooks: document.getElementById("challenge-target-books"),
    challengeMinPages: document.getElementById("challenge-min-pages"),
    challengeMinBooks: document.getElementById("challenge-min-books"),
    challengeReward: document.getElementById("challenge-reward"),
    challengeMessage: document.getElementById("challenge-message"),
    userGrid: document.getElementById("user-grid"),
    adminBookGrid: document.getElementById("admin-book-grid"),
  };

  function setMessage(node, text, tone) {
    node.textContent = text;
    node.className = "auth-message";
    if (tone) {
      node.classList.add(tone);
    }
  }

  function fillAssignUsers() {
    const db = RC.readDb();
    const options = [
      {
        value: "",
        label: "Не выдавать сразу",
      },
      ...db.users
        .filter((user) => user.role === "reader")
        .map((user) => ({
          value: user.id,
          label: `${user.name} (${user.className})`,
        })),
    ];

    elements.bookAssignUser.innerHTML = "";
    options.forEach((item) => {
      const option = document.createElement("option");
      option.value = item.value;
      option.textContent = item.label;
      elements.bookAssignUser.append(option);
    });
  }

  function renderMetrics() {
    const stats = RC.getGlobalStats();
    const metrics = [
      { value: RC.formatNumber(stats.readers), label: "читателей" },
      { value: RC.formatNumber(stats.booksInLibrary), label: "книг в каталоге" },
      { value: RC.formatNumber(stats.finishedBooks), label: "завершённых книг" },
      { value: RC.formatNumber(stats.totalPagesRead), label: "страниц прочитано" },
    ];

    elements.adminMetrics.innerHTML = "";
    metrics.forEach((item) => {
      const card = document.createElement("article");
      card.className = "metric-card";
      card.innerHTML = `<strong>${item.value}</strong><span>${item.label}</span>`;
      elements.adminMetrics.append(card);
    });
  }

  function renderUsers() {
    const db = RC.readDb();
    elements.userGrid.innerHTML = "";

    db.users
      .filter((user) => user.role === "reader")
      .forEach((user) => {
        const stats = RC.getUserStats(user.id, db);
        const card = document.createElement("article");
        card.className = "media-card";
        card.innerHTML = `
          <div class="media-meta">
            <span class="pill">${user.className}</span>
            <span class="pill pill-soft">LVL ${stats.level}</span>
          </div>
          <h3>${user.name}</h3>
          <p class="meta-text">${user.bio || "Без описания"}</p>
          <p class="meta-text">${stats.finishedBooks} книг • ${stats.totalPagesRead} стр. • серия ${stats.streak} дн.</p>
          <div class="hero-actions compact-actions">
            <a class="ghost-button" href="profile.html">Профиль</a>
          </div>
        `;
        elements.userGrid.append(card);
      });
  }

  function renderBooks() {
    elements.adminBookGrid.innerHTML = "";

    RC.readDb().books.forEach((book) => {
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
        <p class="meta-text">${book.totalPages} стр. в браузерной читалке</p>
        <div class="hero-actions compact-actions">
          <a class="primary-button" href="reader.html?book=${book.id}">Открыть</a>
        </div>
      `;
      elements.adminBookGrid.append(card);
    });
  }

  function syncPlatformForm() {
    const db = RC.readDb();
    elements.platformName.value = db.platform.name;
    elements.platformSeason.value = db.platform.season;
    elements.platformTagline.value = db.platform.tagline;
    elements.platformDescription.value = db.platform.description;
  }

  function renderPage() {
    RC.renderShellNavigation("admin");

    const user = RC.requireAuth({
      admin: true,
    });

    if (!user) {
      elements.adminGuard.classList.remove("hidden");
      elements.adminShell.classList.add("hidden");
      return;
    }

    elements.adminGuard.classList.add("hidden");
    elements.adminShell.classList.remove("hidden");

    syncPlatformForm();
    fillAssignUsers();
    renderMetrics();
    renderUsers();
    renderBooks();
  }

  elements.bookFile.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const text = await file.text();
    elements.bookContent.value = text;
  });

  elements.platformForm.addEventListener("submit", (event) => {
    event.preventDefault();

    RC.updatePlatform({
      name: elements.platformName.value,
      season: elements.platformSeason.value,
      tagline: elements.platformTagline.value,
      description: elements.platformDescription.value,
    });
  });

  elements.bookForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const user = RC.getCurrentUser();
    const result = RC.addBookToLibrary(
      {
        title: elements.bookTitle.value,
        author: elements.bookAuthor.value,
        genre: elements.bookGenre.value,
        difficulty: elements.bookDifficulty.value,
        description: elements.bookDescription.value,
        content: elements.bookContent.value,
        assignUserId: elements.bookAssignUser.value || null,
        featured: true,
      },
      user.id
    );

    if (!result.ok) {
      setMessage(elements.bookMessage, result.message, "error");
      return;
    }

    setMessage(elements.bookMessage, "Книга добавлена в каталог и готова к чтению.", "success");
    elements.bookForm.reset();
    fillAssignUsers();
  });

  elements.challengeForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const user = RC.getCurrentUser();
    const result = RC.createChallenge(
      {
        title: elements.challengeTitle.value,
        description: elements.challengeDescription.value,
        difficulty: elements.challengeDifficulty.value,
        targetPages: elements.challengeTargetPages.value,
        targetBooks: elements.challengeTargetBooks.value,
        minPagesRead: elements.challengeMinPages.value,
        minFinishedBooks: elements.challengeMinBooks.value,
        rewardTitle: elements.challengeReward.value,
      },
      user.id
    );

    if (!result.ok) {
      setMessage(elements.challengeMessage, result.message, "error");
      return;
    }

    setMessage(elements.challengeMessage, "Челлендж сохранён.", "success");
    elements.challengeForm.reset();
  });

  window.addEventListener(RC.events.dbUpdated, renderPage);
  window.addEventListener(RC.events.sessionUpdated, renderPage);
  renderPage();
});
