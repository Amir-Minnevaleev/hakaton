"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const RC = window.ReadingChallenge;
  const elements = {
    profileGuard: document.getElementById("profile-guard"),
    profileShell: document.getElementById("profile-shell"),
    profileHero: document.getElementById("profile-hero"),
    profileMetrics: document.getElementById("profile-metrics"),
    profileForm: document.getElementById("profile-form"),
    profileName: document.getElementById("profile-name"),
    profileClass: document.getElementById("profile-class"),
    profileBio: document.getElementById("profile-bio"),
    achievementGrid: document.getElementById("achievement-grid"),
    profileShelf: document.getElementById("profile-shelf"),
    profileChallenges: document.getElementById("profile-challenges"),
    readingRhythm: document.getElementById("reading-rhythm"),
  };

  function renderHero(user, stats) {
    elements.profileHero.innerHTML = `
      <div>
        <p class="section-kicker">Мой профиль</p>
        <h1>${user.name}</h1>
        <p class="page-text">${user.className} • ${RC.getRoleLabel(user.role)}</p>
        <p class="page-text">${user.bio || "Добавьте описание, чтобы профиль выглядел живым."}</p>
      </div>
      <div class="profile-summary">
        <div class="profile-level">
          <strong>LVL ${stats.level}</strong>
          <span>${RC.formatNumber(stats.xp)} XP</span>
        </div>
        <div class="profile-level">
          <strong>${stats.streak} дн.</strong>
          <span>серия чтения</span>
        </div>
      </div>
    `;
  }

  function renderMetrics(stats) {
    const items = [
      { value: RC.formatNumber(stats.totalBooks), label: "книг на полке" },
      { value: RC.formatNumber(stats.finishedBooks), label: "завершённых книг" },
      { value: RC.formatNumber(stats.totalPagesRead), label: "прочитанных страниц" },
      { value: `${stats.progressPercent}%`, label: "общий прогресс" },
      { value: RC.formatNumber(stats.completedChallenges), label: "выполненных челленджей" },
      { value: stats.topGenre, label: "любимый жанр" },
    ];

    elements.profileMetrics.innerHTML = "";
    items.forEach((item) => {
      const card = document.createElement("article");
      card.className = "metric-card";
      card.innerHTML = `<strong>${item.value}</strong><span>${item.label}</span>`;
      elements.profileMetrics.append(card);
    });
  }

  function renderAchievements(stats) {
    elements.achievementGrid.innerHTML = "";

    if (!stats.achievements.length) {
      elements.achievementGrid.append(
        RC.createEmptyStateCard(
          "Ачивки пока не открыты",
          "Начните читать, завершайте книги и вступайте в челленджи."
        )
      );
      return;
    }

    stats.achievements.forEach((achievement) => {
      const card = document.createElement("article");
      card.className = "achievement-card";
      card.innerHTML = `
        <div class="achievement-icon">${achievement.icon}</div>
        <div>
          <h3>${achievement.title}</h3>
          <p class="meta-text">${achievement.description}</p>
        </div>
      `;
      elements.achievementGrid.append(card);
    });
  }

  function renderShelf(userId) {
    elements.profileShelf.innerHTML = "";
    const shelf = RC.getUserShelf(userId);

    if (!shelf.length) {
      elements.profileShelf.append(
        RC.createEmptyStateCard(
          "Полка пуста",
          "Добавьте книги из библиотеки, чтобы они появились здесь."
        )
      );
      return;
    }

    shelf.forEach((entry) => {
      const card = document.createElement("article");
      card.className = "media-card";
      card.innerHTML = `
        <div class="media-meta">
          <span class="pill pill-${entry.book.accent}">${entry.book.genre}</span>
          <span class="pill">${RC.getShelfStatusLabel(entry.status)}</span>
        </div>
        <h3>${entry.book.title}</h3>
        <p class="meta-text">${entry.book.author}</p>
        ${RC.createProgressMarkup(entry.currentPage, entry.totalPages)}
        <div class="hero-actions compact-actions">
          <a class="primary-button" href="reader.html?book=${entry.book.id}">Читать</a>
          <a class="ghost-button" href="readers.html">Каталог</a>
        </div>
      `;
      elements.profileShelf.append(card);
    });
  }

  function renderChallenges(userId) {
    const entries = RC.getUserChallengeEntries(userId);
    elements.profileChallenges.innerHTML = "";

    if (!entries.length) {
      elements.profileChallenges.append(
        RC.createEmptyStateCard(
          "Челленджей пока нет",
          "На странице библиотеки можно вступить в доступные испытания."
        )
      );
      return;
    }

    entries.forEach((entry) => {
      const card = document.createElement("article");
      card.className = "stack-card";
      card.innerHTML = `
        <div class="card-header">
          <div>
            <h3>${entry.challenge.title}</h3>
            <p class="meta-text">${entry.challenge.description}</p>
          </div>
          <span class="pill ${entry.challenge.difficulty === "hard" ? "pill-hard" : "pill-soft"}">${RC.getDifficultyLabel(entry.challenge.difficulty)}</span>
        </div>
        ${RC.createProgressMarkup(
          entry.pagesProgress + entry.booksProgress * 100,
          entry.challenge.targetPages + entry.challenge.targetBooks * 100
        )}
        <p class="meta-text">
          ${entry.completed ? `Завершён ${RC.formatDate(entry.completedAt || entry.joinedAt)}` : `Прогресс: ${entry.progressPercent}%`}
        </p>
      `;
      elements.profileChallenges.append(card);
    });
  }

  function renderRhythm(stats) {
    elements.readingRhythm.innerHTML = `
      <div class="rhythm-card">
        <strong>${stats.streak} дней подряд</strong>
        <span>активная серия</span>
      </div>
      <div class="rhythm-card">
        <strong>${RC.formatNumber(stats.minutesReading)} мин</strong>
        <span>накопленное чтение</span>
      </div>
      <div class="rhythm-card">
        <strong>${RC.formatNumber(stats.readingEvents)}</strong>
        <span>зафиксированных сессий</span>
      </div>
    `;
  }

  function renderPage() {
    RC.renderShellNavigation("profile");

    const user = RC.requireAuth({
      redirect: "profile.html",
    });

    if (!user) {
      elements.profileGuard.classList.remove("hidden");
      elements.profileShell.classList.add("hidden");
      return;
    }

    elements.profileGuard.classList.add("hidden");
    elements.profileShell.classList.remove("hidden");

    const stats = RC.getUserStats(user.id);
    renderHero(user, stats);
    renderMetrics(stats);
    renderAchievements(stats);
    renderShelf(user.id);
    renderChallenges(user.id);
    renderRhythm(stats);

    elements.profileName.value = user.name;
    elements.profileClass.value = user.className;
    elements.profileBio.value = user.bio;
  }

  elements.profileForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const user = RC.getCurrentUser();
    if (!user) {
      return;
    }

    RC.updateProfile(user.id, {
      name: elements.profileName.value,
      className: elements.profileClass.value,
      bio: elements.profileBio.value,
    });
  });

  window.addEventListener(RC.events.dbUpdated, renderPage);
  window.addEventListener(RC.events.sessionUpdated, renderPage);
  renderPage();
});
