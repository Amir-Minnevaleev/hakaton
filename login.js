"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const RC = window.ReadingChallenge;
  const params = new URLSearchParams(window.location.search);
  const nextPage = params.get("next") || "profile.html";

  const elements = {
    tabs: document.querySelectorAll("[data-auth-tab]"),
    loginForm: document.getElementById("login-form"),
    registerForm: document.getElementById("register-form"),
    loginIdentifier: document.getElementById("login-identifier"),
    loginPassword: document.getElementById("login-password"),
    loginMessage: document.getElementById("login-message"),
    registerName: document.getElementById("register-name"),
    registerLogin: document.getElementById("register-login"),
    registerEmail: document.getElementById("register-email"),
    registerClass: document.getElementById("register-class"),
    registerPassword: document.getElementById("register-password"),
    registerBio: document.getElementById("register-bio"),
    registerMessage: document.getElementById("register-message"),
    currentSession: document.getElementById("current-session"),
  };

  function setMessage(node, text, tone) {
    node.textContent = text;
    node.className = "auth-message";
    if (tone) {
      node.classList.add(tone);
    }
  }

  function switchTab(tab) {
    const isLogin = tab === "login";
    elements.tabs.forEach((button) => {
      button.classList.toggle("active", button.dataset.authTab === tab);
    });
    elements.loginForm.classList.toggle("hidden", !isLogin);
    elements.registerForm.classList.toggle("hidden", isLogin);
  }

  function renderSession() {
    RC.renderShellNavigation("login");
    const user = RC.getCurrentUser();

    if (!user) {
      elements.currentSession.innerHTML = `
        <strong>Сессия не открыта</strong>
        <span>После входа откроется доступ к профилю, полке и читалке.</span>
      `;
      return;
    }

    elements.currentSession.innerHTML = `
      <strong>${user.name}</strong>
      <span>${user.className} • ${RC.getRoleLabel(user.role)}</span>
      <span>${user.bio || "Пока без описания"}</span>
      <div class="hero-actions compact-actions">
        <a class="primary-button" href="${user.role === "admin" ? "admin.html" : nextPage}">Продолжить</a>
      </div>
    `;
  }

  elements.tabs.forEach((button) => {
    button.addEventListener("click", () => {
      switchTab(button.dataset.authTab);
    });
  });

  elements.loginForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const result = RC.loginUser({
      identifier: elements.loginIdentifier.value,
      password: elements.loginPassword.value,
    });

    if (!result.ok) {
      setMessage(elements.loginMessage, result.message, "error");
      renderSession();
      return;
    }

    setMessage(elements.loginMessage, "Вход выполнен. Сейчас откроется нужная страница.", "success");
    renderSession();
    window.setTimeout(() => {
      window.location.href = result.user.role === "admin" ? "admin.html" : nextPage;
    }, 350);
  });

  elements.registerForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const result = RC.registerUser({
      name: elements.registerName.value,
      login: elements.registerLogin.value,
      email: elements.registerEmail.value,
      className: elements.registerClass.value,
      password: elements.registerPassword.value,
      bio: elements.registerBio.value,
    });

    if (!result.ok) {
      setMessage(elements.registerMessage, result.message, "error");
      renderSession();
      return;
    }

    setMessage(elements.registerMessage, "Аккаунт создан. Сейчас откроется профиль.", "success");
    renderSession();
    window.setTimeout(() => {
      window.location.href = "profile.html";
    }, 350);
  });

  window.addEventListener(RC.events.sessionUpdated, renderSession);
  renderSession();
  switchTab("login");
});
