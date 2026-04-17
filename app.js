"use strict";

(() => {
  const DB_KEY = "reading-challenge-product-v1";
  const SESSION_KEY = "reading-challenge-session-v1";
  const PAGE_CHARS = 1300;

  const APP_EVENTS = {
    dbUpdated: "reading-challenge:db-updated",
    sessionUpdated: "reading-challenge:session-updated",
  };

  const PLATFORM_DEFAULTS = {
    name: "Reading Challenge",
    season: "Весна 2026",
    tagline: "Платформа для чтения, челленджей, рейтингов и браузерной библиотеки.",
    description:
      "Читатели собирают книги на полку, читают прямо в браузере, открывают ачивки и участвуют в обычных и hard-челленджах.",
  };

  const ACHIEVEMENTS = [
    {
      id: "first-book",
      icon: "A1",
      title: "Первая вершина",
      description: "Завершить первую книгу.",
      unlocked: (stats) => stats.finishedBooks >= 1,
    },
    {
      id: "page-500",
      icon: "500",
      title: "500 страниц",
      description: "Прочитать не меньше 500 страниц.",
      unlocked: (stats) => stats.totalPagesRead >= 500,
    },
    {
      id: "page-1500",
      icon: "1500",
      title: "Марафонец",
      description: "Прочитать не меньше 1500 страниц.",
      unlocked: (stats) => stats.totalPagesRead >= 1500,
    },
    {
      id: "triple-finish",
      icon: "3X",
      title: "Сильный темп",
      description: "Закрыть 3 книги.",
      unlocked: (stats) => stats.finishedBooks >= 3,
    },
    {
      id: "streak-3",
      icon: "S3",
      title: "Серия 3 дня",
      description: "Читать 3 дня подряд.",
      unlocked: (stats) => stats.streak >= 3,
    },
    {
      id: "genre-master",
      icon: "GM",
      title: "Исследователь жанров",
      description: "Собрать на полке книги 3 разных жанров.",
      unlocked: (stats) => stats.uniqueGenres >= 3,
    },
    {
      id: "hard-mode",
      icon: "H+",
      title: "Hard Mode",
      description: "Закрыть хотя бы один hard-челлендж.",
      unlocked: (stats) => stats.hardChallengesCompleted >= 1,
    },
    {
      id: "elite-reader",
      icon: "XP",
      title: "Elite Reader",
      description: "Дойти до 5 уровня читателя.",
      unlocked: (stats) => stats.level >= 5,
    },
  ];

  function createId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return `${prefix}-${window.crypto.randomUUID()}`;
    }

    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function formatNumber(value) {
    return new Intl.NumberFormat("ru-RU").format(value);
  }

  function formatDate(dateString) {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(dateString));
  }

  function formatDateTime(dateString) {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateString));
  }

  function getRoleLabel(role) {
    return role === "admin" ? "администратор" : "читатель";
  }

  function getDifficultyLabel(difficulty) {
    return difficulty === "hard" ? "Hard" : "Стандарт";
  }

  function getShelfStatusLabel(status) {
    if (status === "finished") {
      return "Завершена";
    }

    if (status === "reading") {
      return "В процессе";
    }

    return "На полке";
  }

  function slugify(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9а-яё]+/gi, "-")
      .replace(/^-+|-+$/g, "");
  }

  // Небольшой локальный хэш нужен, чтобы не хранить пароль в открытом виде.
  function hashPassword(password, salt) {
    const source = `${salt}::${String(password || "")}`;
    let hashA = 2166136261;
    let hashB = 2166136261;

    for (let index = 0; index < source.length; index += 1) {
      const code = source.charCodeAt(index);
      hashA ^= code;
      hashA = Math.imul(hashA, 16777619);
      hashB ^= code + index;
      hashB = Math.imul(hashB, 1099511627);
    }

    return `${(hashA >>> 0).toString(16).padStart(8, "0")}${(hashB >>> 0)
      .toString(16)
      .padStart(8, "0")}`;
  }

  function uniqueBy(array, keyBuilder) {
    const map = new Map();
    array.forEach((item) => {
      map.set(keyBuilder(item), item);
    });
    return [...map.values()];
  }

  function getTodayDateKey(dateString = new Date().toISOString()) {
    return new Date(dateString).toISOString().slice(0, 10);
  }

  function paginateContent(content) {
    const paragraphs = String(content || "")
      .split(/\n\s*\n/g)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean);

    if (!paragraphs.length) {
      return ["Текст книги пока не добавлен."];
    }

    const pages = [];
    let buffer = [];
    let size = 0;

    paragraphs.forEach((paragraph) => {
      const nextSize = size + paragraph.length;

      if (buffer.length && nextSize > PAGE_CHARS) {
        pages.push(buffer.join("\n\n"));
        buffer = [paragraph];
        size = paragraph.length;
        return;
      }

      buffer.push(paragraph);
      size = nextSize;
    });

    if (buffer.length) {
      pages.push(buffer.join("\n\n"));
    }

    return pages.length ? pages : ["Текст книги пока не добавлен."];
  }

  function buildStory(definition) {
    return [
      `${definition.hero} любил(а) приходить в ${definition.place} раньше всех. В эти минуты там ещё не было шума, зато было слышно, как скрипят ступени, как просыпаются лампы и как по стеклу ползёт утренний свет. Именно в такие минуты появлялось чувство, что сегодня случится что-то большее, чем обычный школьный день.`,
      `Однажды у двери ${definition.place} ${definition.hero} заметил(а) ${definition.finding}. На первый взгляд это казалось случайностью, но у этой находки был слишком продуманный вид. На ней виднелся знак ${definition.symbol}, который в городе знали только те, кто умел замечать скрытые истории.`,
      `${definition.friend} сначала не поверил(а), что у находки есть смысл. Но когда из неё выпала крошечная записка с фразой «${definition.secret}», сомнения исчезли. Записка вела к месту, о котором взрослые давно перестали вспоминать.`,
      `Дорога к ${definition.destination} оказалась не самой простой. Надо было пройти мимо ${definition.obstacle}, не шуметь возле ${definition.guardian} и не пропустить поворот, который появлялся только в определённый час. ${definition.hero} записывал(а) все детали, потому что понимал(а): позже именно мелочи спасут их от ошибки.`,
      `Когда друзья добрались до ${definition.destination}, там было тише, чем в библиотеке перед экзаменом. Пахло бумагой, дождём и немного озоном, словно место всё ещё помнило старую бурю. На стене они увидели карту, на которой были отмечены не улицы, а человеческие решения.`,
      `Карта подсказывала: если хочешь понять следующий шаг, нужно не искать короткий путь, а выбрать честный. Поэтому вместо того чтобы открыть ближайший ящик, ${definition.hero} решил(а) сначала прочитать заметки предыдущих исследователей. Там говорилось, что главный ключ — это способность делиться найденным, а не прятать его.`,
      `В одном из блокнотов обнаружился рассказ про ${definition.legend}. Никто не знал, выдумка это или нет, но в тексте повторялась мысль: те, кто слишком спешит к результату, обычно теряют главное открытие. ${definition.friend} усмехнулся(лась), потому что это звучало как прямое замечание в их адрес.`,
      `Следующая подсказка была встроена в старый механизм, который реагировал не на силу, а на ритм. Друзья поняли: если читать строки вслух и не сбиваться, шестерёнки начинают двигаться. Так они нашли скрытую нишу с письмами, написанными разными поколениями учеников.`,
      `Письма рассказывали, как ${definition.mission}. Многие из авторов давно выросли и уехали, но их слова продолжали работать как маяки. Чем дальше ${definition.hero} читал(а), тем яснее становилось: настоящее сокровище вовсе не предмет, а возможность запустить перемены сейчас.`,
      `Последний конверт содержал простое задание: вернуться туда, откуда всё началось, и оставить новую инструкцию для тех, кто придёт после. Друзья поняли, что приключение не заканчивается находкой. Оно заканчивается только тогда, когда открытие становится полезным для других.`,
      `Вечером ${definition.hero} снова стоял(а) в ${definition.place}, только теперь видел(а) его совсем иначе. Каждая полка, каждая дверь и каждая тень будто говорили: «Если присмотрись внимательнее, история начнётся снова».`,
      `На следующий день в городе заговорили о том, что старые места будто ожили. Но только ${definition.hero}, ${definition.friend} и ещё несколько внимательных читателей знали: дело не в магии. Просто кто-то наконец начал читать мир так же внимательно, как хорошую книгу.`,
    ].join("\n\n");
  }

  function buildSeedBooks(adminId, now) {
    const definitions = [
      {
        id: "book-wind",
        title: "Ловцы северного ветра",
        author: "Редакция Reading Challenge",
        genre: "Приключение",
        difficulty: "medium",
        accent: "sunset",
        description:
          "Школьная история о тайных картах, старых письмах и городе, который умеет отвечать тем, кто внимательно читает его следы.",
        hero: "Мира",
        place: "старую читальню у набережной",
        finding: "узкий латунный ключ на синей ленте",
        symbol: "северной стрелы",
        secret: "Слушай ветер между страницами",
        destination: "мастерской на верхнем этаже",
        obstacle: "полутёмных архивных стеллажей",
        guardian: "стеклянного шкафа с картами",
        legend: "городских ловцов ветра",
        mission:
          "несколько учеников смогли вернуть школьной библиотеке уважение, когда начали собирать забытые истории района",
      },
      {
        id: "book-lighthouse",
        title: "Тайна маяка на Лунном мысе",
        author: "Редакция Reading Challenge",
        genre: "Детектив",
        difficulty: "easy",
        accent: "ocean",
        description:
          "Морской подростковый детектив про записки, маяк и команду друзей, которая умеет замечать несостыковки раньше взрослых.",
        hero: "Тим",
        place: "мастерскую смотрителя маяка",
        finding: "карманный компас с треснувшим стеклом",
        symbol: "полумесяца",
        secret: "Истина слышна только на высоте",
        destination: "закрытой площадке под фонарём маяка",
        obstacle: "скользких камней у пирса",
        guardian: "ржавого прожектора",
        legend: "последнем смотрителе, который передавал сигналы без слов",
        mission:
          "ребята спасли прибрежный музей от закрытия, когда доказали, что старая карта вела к реальной истории города",
      },
      {
        id: "book-phoenix",
        title: "Код библиотеки Феникс",
        author: "Редакция Reading Challenge",
        genre: "Sci-Fi",
        difficulty: "hard",
        accent: "ember",
        description:
          "Технологическая история о библиотеке будущего, алгоритмах рекомендаций и подростках, которые защищают право человека выбирать книги сам.",
        hero: "Ясмин",
        place: "медиацентре школы Феникс",
        finding: "пластину памяти с незавершённым кодом",
        symbol: "восходящей спирали",
        secret: "Выбор важнее алгоритма",
        destination: "серверной комнате под актовым залом",
        obstacle: "датчиков движения и закрытых шлюзов",
        guardian: "тихого дрона-архивариуса",
        legend: "первой версии системы, которую выключили за слишком идеальные прогнозы",
        mission:
          "старшие читатели нашли способ сделать цифровую библиотеку честной и вернули ручные рекомендации живых кураторов",
      },
      {
        id: "book-garden",
        title: "Сад из стеклянных писем",
        author: "Редакция Reading Challenge",
        genre: "Фэнтези",
        difficulty: "medium",
        accent: "forest",
        description:
          "Атмосферная история о саде, где письма вырастают на стеклянных ветках и исполняют не желания, а самые честные решения.",
        hero: "Лея",
        place: "оранжерею за старой школой",
        finding: "прозрачный конверт с зелёной печатью",
        symbol: "листа в круге",
        secret: "Сначала пойми, потом проси",
        destination: "зимнему саду под стеклянным куполом",
        obstacle: "запотевших проходов между клумбами",
        guardian: "часов без стрелок",
        legend: "садовнике, который записывал решения вместо желаний",
        mission:
          "несколько учеников научились решать конфликты школы, когда начали читать письма, оставленные теми, кто уже проходил через похожие трудности",
      },
      {
        id: "book-snow",
        title: "Письма через метель",
        author: "Редакция Reading Challenge",
        genre: "Драма",
        difficulty: "medium",
        accent: "night",
        description:
          "Тёплая зимняя история о маленьком городе, письмах, передаваемых из дома в дом, и людях, которые заново учатся слышать друг друга.",
        hero: "Арсен",
        place: "почтовом зале старого вокзала",
        finding: "сумку с недоставленными письмами",
        symbol: "снежной звезды",
        secret: "Самое важное письмо не ждёт идеальной погоды",
        destination: "мастерской часовщика на станции",
        obstacle: "снежных коридоров между платформами",
        guardian: "огромных напольных часов",
        legend: "курьере, который доставлял письма даже во время большой метели",
        mission:
          "подростки помогли городу снова говорить друг с другом, когда доставили письма, которые слишком долго ждали смелого читателя",
      },
    ];

    return definitions.map((definition) => {
      const content = buildStory(definition);
      return {
        id: definition.id,
        title: definition.title,
        author: definition.author,
        genre: definition.genre,
        difficulty: definition.difficulty,
        accent: definition.accent,
        description: definition.description,
        content,
        totalPages: paginateContent(content).length,
        createdAt: now,
        createdBy: adminId,
        featured: true,
      };
    });
  }

  function createUserRecord({
    id,
    name,
    login,
    email,
    className,
    password,
    role,
    bio,
    avatarTone,
    createdAt,
  }) {
    const salt = createId("salt");

    return {
      id,
      name,
      login: String(login || "").trim().toLowerCase(),
      email: String(email || "").trim().toLowerCase(),
      className: String(className || ""),
      role,
      bio: bio || "",
      avatarTone: avatarTone || "ember",
      createdAt,
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
    };
  }

  function buildSeedDatabase() {
    const now = new Date().toISOString();
    const admin = createUserRecord({
      id: "user-admin",
      name: "Главный админ",
      login: "admin",
      email: "admin@reading.local",
      className: "Команда",
      password: "Admin2026!",
      role: "admin",
      bio: "Управляет каталогом, челленджами и общей платформой.",
      avatarTone: "sunset",
      createdAt: now,
    });

    const readers = [
      createUserRecord({
        id: "user-alina",
        name: "Алина",
        login: "alina7b",
        email: "alina7b@reading.local",
        className: "7Б",
        password: "Reader2026!",
        role: "reader",
        bio: "Люблю атмосферные приключения и книги с тайнами.",
        avatarTone: "forest",
        createdAt: now,
      }),
      createUserRecord({
        id: "user-timur",
        name: "Тимур",
        login: "timur8a",
        email: "timur8a@reading.local",
        className: "8А",
        password: "Reader2026!",
        role: "reader",
        bio: "Люблю динамичные истории и детективы.",
        avatarTone: "ocean",
        createdAt: now,
      }),
      createUserRecord({
        id: "user-sofia",
        name: "София",
        login: "sofia7a",
        email: "sofia7a@reading.local",
        className: "7А",
        password: "Reader2026!",
        role: "reader",
        bio: "Читаю каждый вечер и собираю жанры.",
        avatarTone: "night",
        createdAt: now,
      }),
      createUserRecord({
        id: "user-leyla",
        name: "Лейла",
        login: "leyla7v",
        email: "leyla7v@reading.local",
        className: "7В",
        password: "Reader2026!",
        role: "reader",
        bio: "Фэнтези, тёплые истории и челленджи на выносливость.",
        avatarTone: "ember",
        createdAt: now,
      }),
    ];

    const books = buildSeedBooks(admin.id, now);

    const shelves = [
      {
        id: "shelf-alina-1",
        userId: "user-alina",
        bookId: "book-wind",
        currentPage: 3,
        lastPage: 3,
        status: "reading",
        addedAt: now,
        startedAt: now,
        updatedAt: now,
        source: "seed",
      },
      {
        id: "shelf-alina-2",
        userId: "user-alina",
        bookId: "book-garden",
        currentPage: 2,
        lastPage: 2,
        status: "reading",
        addedAt: now,
        startedAt: now,
        updatedAt: now,
        source: "seed",
      },
      {
        id: "shelf-timur-1",
        userId: "user-timur",
        bookId: "book-lighthouse",
        currentPage: books.find((book) => book.id === "book-lighthouse").totalPages,
        lastPage: books.find((book) => book.id === "book-lighthouse").totalPages,
        status: "finished",
        addedAt: now,
        startedAt: now,
        finishedAt: now,
        updatedAt: now,
        source: "seed",
      },
      {
        id: "shelf-sofia-1",
        userId: "user-sofia",
        bookId: "book-garden",
        currentPage: books.find((book) => book.id === "book-garden").totalPages,
        lastPage: books.find((book) => book.id === "book-garden").totalPages,
        status: "finished",
        addedAt: now,
        startedAt: now,
        finishedAt: now,
        updatedAt: now,
        source: "seed",
      },
      {
        id: "shelf-sofia-2",
        userId: "user-sofia",
        bookId: "book-phoenix",
        currentPage: 2,
        lastPage: 2,
        status: "reading",
        addedAt: now,
        startedAt: now,
        updatedAt: now,
        source: "seed",
      },
      {
        id: "shelf-leyla-1",
        userId: "user-leyla",
        bookId: "book-snow",
        currentPage: books.find((book) => book.id === "book-snow").totalPages,
        lastPage: books.find((book) => book.id === "book-snow").totalPages,
        status: "finished",
        addedAt: now,
        startedAt: now,
        finishedAt: now,
        updatedAt: now,
        source: "seed",
      },
      {
        id: "shelf-leyla-2",
        userId: "user-leyla",
        bookId: "book-wind",
        currentPage: 4,
        lastPage: 4,
        status: "reading",
        addedAt: now,
        startedAt: now,
        updatedAt: now,
        source: "seed",
      },
    ];

    const challenges = [
      {
        id: "challenge-starter",
        title: "Старт сезона",
        description: "Прочитай 120 новых страниц и закрой одну книгу.",
        difficulty: "standard",
        targetPages: 120,
        targetBooks: 1,
        minPagesRead: 0,
        minFinishedBooks: 0,
        rewardTitle: "Стартовый рывок",
        createdBy: admin.id,
        createdAt: now,
      },
      {
        id: "challenge-deep",
        title: "Глубокое чтение",
        description: "Набери 350 страниц после вступления в челлендж.",
        difficulty: "standard",
        targetPages: 350,
        targetBooks: 0,
        minPagesRead: 120,
        minFinishedBooks: 1,
        rewardTitle: "Глубокий читатель",
        createdBy: admin.id,
        createdAt: now,
      },
      {
        id: "challenge-hardcore",
        title: "Hard: Читательский марафон",
        description:
          "Закрой 2 книги и 500 страниц после вступления. Доступ только активным читателям.",
        difficulty: "hard",
        targetPages: 500,
        targetBooks: 2,
        minPagesRead: 600,
        minFinishedBooks: 2,
        rewardTitle: "Hard Winner",
        createdBy: admin.id,
        createdAt: now,
      },
    ];

    const challengeEntries = [
      {
        id: "entry-leyla-start",
        userId: "user-leyla",
        challengeId: "challenge-starter",
        joinedAt: now,
        basePagesRead: 0,
        baseFinishedBooks: 0,
        completedAt: now,
      },
      {
        id: "entry-sofia-deep",
        userId: "user-sofia",
        challengeId: "challenge-deep",
        joinedAt: now,
        basePagesRead: 100,
        baseFinishedBooks: 0,
        completedAt: null,
      },
    ];

    const readingEvents = [
      {
        id: "event-1",
        userId: "user-alina",
        bookId: "book-wind",
        fromPage: 0,
        toPage: 3,
        at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
        source: "seed",
      },
      {
        id: "event-2",
        userId: "user-sofia",
        bookId: "book-phoenix",
        fromPage: 0,
        toPage: 2,
        at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        source: "seed",
      },
      {
        id: "event-3",
        userId: "user-leyla",
        bookId: "book-wind",
        fromPage: 2,
        toPage: 4,
        at: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
        source: "seed",
      },
    ];

    return {
      version: 1,
      platform: { ...PLATFORM_DEFAULTS },
      users: [admin, ...readers],
      books,
      shelves,
      challenges,
      challengeEntries,
      readingEvents,
      createdAt: now,
      updatedAt: now,
    };
  }

  function normalizeBook(rawBook) {
    const content = String(rawBook.content || "").trim();
    const totalPages = content ? paginateContent(content).length : Math.max(1, Number(rawBook.totalPages) || 1);

    return {
      id: rawBook.id || createId("book"),
      title: String(rawBook.title || "Без названия"),
      author: String(rawBook.author || "Автор не указан"),
      genre: String(rawBook.genre || "Разное"),
      difficulty: rawBook.difficulty === "hard" ? "hard" : "medium",
      accent: String(rawBook.accent || "sunset"),
      description: String(rawBook.description || ""),
      content,
      totalPages,
      createdAt: rawBook.createdAt || new Date().toISOString(),
      createdBy: rawBook.createdBy || null,
      featured: Boolean(rawBook.featured),
    };
  }

  function normalizeUser(rawUser) {
    return {
      id: rawUser.id || createId("user"),
      name: String(rawUser.name || "Без имени"),
      login: String(rawUser.login || "").trim().toLowerCase(),
      email: String(rawUser.email || "").trim().toLowerCase(),
      className: String(rawUser.className || ""),
      role: rawUser.role === "admin" ? "admin" : "reader",
      bio: String(rawUser.bio || ""),
      avatarTone: String(rawUser.avatarTone || "sunset"),
      createdAt: rawUser.createdAt || new Date().toISOString(),
      passwordSalt: String(rawUser.passwordSalt || createId("salt")),
      passwordHash: String(rawUser.passwordHash || ""),
    };
  }

  function normalizeShelfEntry(rawEntry, db) {
    const book = db.books.find((item) => item.id === rawEntry.bookId);
    const totalPages = book ? book.totalPages : Math.max(1, Number(rawEntry.totalPages) || 1);
    const currentPage = clamp(Number(rawEntry.currentPage) || 0, 0, totalPages);
    const lastPage = clamp(Number(rawEntry.lastPage) || currentPage || 1, 1, totalPages);
    const status =
      currentPage >= totalPages ? "finished" : currentPage > 0 ? "reading" : "planned";

    return {
      id: rawEntry.id || createId("shelf"),
      userId: rawEntry.userId,
      bookId: rawEntry.bookId,
      currentPage,
      lastPage,
      status,
      addedAt: rawEntry.addedAt || new Date().toISOString(),
      startedAt: rawEntry.startedAt || (currentPage > 0 ? rawEntry.updatedAt || new Date().toISOString() : null),
      finishedAt: status === "finished" ? rawEntry.finishedAt || rawEntry.updatedAt || new Date().toISOString() : null,
      updatedAt: rawEntry.updatedAt || new Date().toISOString(),
      source: rawEntry.source || "self",
      addedBy: rawEntry.addedBy || null,
    };
  }

  function normalizeChallenge(rawChallenge) {
    return {
      id: rawChallenge.id || createId("challenge"),
      title: String(rawChallenge.title || "Без названия"),
      description: String(rawChallenge.description || ""),
      difficulty: rawChallenge.difficulty === "hard" ? "hard" : "standard",
      targetPages: Math.max(0, Number(rawChallenge.targetPages) || 0),
      targetBooks: Math.max(0, Number(rawChallenge.targetBooks) || 0),
      minPagesRead: Math.max(0, Number(rawChallenge.minPagesRead) || 0),
      minFinishedBooks: Math.max(0, Number(rawChallenge.minFinishedBooks) || 0),
      rewardTitle: String(rawChallenge.rewardTitle || "Новая ачивка"),
      createdBy: rawChallenge.createdBy || null,
      createdAt: rawChallenge.createdAt || new Date().toISOString(),
    };
  }

  function normalizeChallengeEntry(rawEntry) {
    return {
      id: rawEntry.id || createId("challenge-entry"),
      userId: rawEntry.userId,
      challengeId: rawEntry.challengeId,
      joinedAt: rawEntry.joinedAt || new Date().toISOString(),
      basePagesRead: Math.max(0, Number(rawEntry.basePagesRead) || 0),
      baseFinishedBooks: Math.max(0, Number(rawEntry.baseFinishedBooks) || 0),
      completedAt: rawEntry.completedAt || null,
    };
  }

  function normalizeReadingEvent(rawEvent) {
    return {
      id: rawEvent.id || createId("event"),
      userId: rawEvent.userId,
      bookId: rawEvent.bookId,
      fromPage: Math.max(0, Number(rawEvent.fromPage) || 0),
      toPage: Math.max(0, Number(rawEvent.toPage) || 0),
      at: rawEvent.at || new Date().toISOString(),
      source: rawEvent.source || "reader",
    };
  }

  function normalizeDb(rawDb) {
    if (!rawDb || typeof rawDb !== "object") {
      return buildSeedDatabase();
    }

    const db = {
      version: 1,
      platform: {
        ...PLATFORM_DEFAULTS,
        ...(rawDb.platform || {}),
      },
      users: Array.isArray(rawDb.users) ? rawDb.users.map((user) => normalizeUser(user)) : [],
      books: Array.isArray(rawDb.books) ? rawDb.books.map((book) => normalizeBook(book)) : [],
      challenges: Array.isArray(rawDb.challenges)
        ? rawDb.challenges.map((challenge) => normalizeChallenge(challenge))
        : [],
      challengeEntries: Array.isArray(rawDb.challengeEntries)
        ? rawDb.challengeEntries.map((entry) => normalizeChallengeEntry(entry))
        : [],
      readingEvents: Array.isArray(rawDb.readingEvents)
        ? rawDb.readingEvents.map((event) => normalizeReadingEvent(event))
        : [],
      shelves: [],
      createdAt: rawDb.createdAt || new Date().toISOString(),
      updatedAt: rawDb.updatedAt || new Date().toISOString(),
    };

    db.shelves = Array.isArray(rawDb.shelves)
      ? rawDb.shelves
          .filter((entry) => entry && entry.userId && entry.bookId)
          .map((entry) => normalizeShelfEntry(entry, db))
      : [];

    return db;
  }

  function dispatchAppEvent(eventName, detail) {
    window.dispatchEvent(
      new CustomEvent(eventName, {
        detail,
      })
    );
  }

  function readDb() {
    try {
      const raw = window.localStorage.getItem(DB_KEY);
      if (!raw) {
        const seededDb = buildSeedDatabase();
        window.localStorage.setItem(DB_KEY, JSON.stringify(seededDb));
        return seededDb;
      }

      return normalizeDb(JSON.parse(raw));
    } catch (error) {
      console.error("Failed to read database:", error);
      const seededDb = buildSeedDatabase();
      window.localStorage.setItem(DB_KEY, JSON.stringify(seededDb));
      return seededDb;
    }
  }

  function writeDb(nextDb) {
    const normalizedDb = normalizeDb({
      ...nextDb,
      updatedAt: new Date().toISOString(),
    });
    window.localStorage.setItem(DB_KEY, JSON.stringify(normalizedDb));
    dispatchAppEvent(APP_EVENTS.dbUpdated, normalizedDb);
    return normalizedDb;
  }

  function updateDb(updater) {
    const currentDb = readDb();
    const nextDb = typeof updater === "function" ? updater(currentDb) : updater;
    return writeDb(nextDb);
  }

  function getSession() {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (!raw) {
        return null;
      }

      const session = JSON.parse(raw);
      if (!session || !session.userId || !session.token) {
        return null;
      }

      return session;
    } catch (error) {
      console.error("Failed to read session:", error);
      return null;
    }
  }

  function setSession(session) {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
      dispatchAppEvent(APP_EVENTS.sessionUpdated, null);
      return null;
    }

    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    dispatchAppEvent(APP_EVENTS.sessionUpdated, session);
    return session;
  }

  function getCurrentUser(db = readDb()) {
    const session = getSession();
    if (!session) {
      return null;
    }

    return db.users.find((user) => user.id === session.userId) || null;
  }

  function isAdmin(user = getCurrentUser()) {
    return Boolean(user && user.role === "admin");
  }

  function createSession(userId) {
    return setSession({
      userId,
      token: createId("session"),
      createdAt: new Date().toISOString(),
    });
  }

  function logout() {
    return setSession(null);
  }

  function getBookById(bookId, db = readDb()) {
    return db.books.find((book) => book.id === bookId) || null;
  }

  function getUserById(userId, db = readDb()) {
    return db.users.find((user) => user.id === userId) || null;
  }

  function getShelfEntry(userId, bookId, db = readDb()) {
    return db.shelves.find((entry) => entry.userId === userId && entry.bookId === bookId) || null;
  }

  function getUserShelf(userId, db = readDb()) {
    return db.shelves
      .filter((entry) => entry.userId === userId)
      .map((entry) => {
        const book = getBookById(entry.bookId, db);
        const totalPages = book ? book.totalPages : Math.max(1, entry.currentPage || 1);
        const percent = totalPages ? Math.round((entry.currentPage / totalPages) * 100) : 0;

        return {
          ...entry,
          book,
          totalPages,
          percent,
        };
      })
      .filter((entry) => Boolean(entry.book))
      .sort((left, right) => {
        if (left.status !== right.status) {
          const order = { reading: 0, planned: 1, finished: 2 };
          return order[left.status] - order[right.status];
        }

        return new Date(right.updatedAt) - new Date(left.updatedAt);
      });
  }

  function getBookPercent(entry) {
    const totalPages = entry.totalPages || entry.book?.totalPages || 1;
    return Math.round(((entry.currentPage || 0) / totalPages) * 100);
  }

  function getReadingStreak(userId, db = readDb()) {
    const dayKeys = uniqueBy(
      db.readingEvents
        .filter((event) => event.userId === userId)
        .map((event) => ({
          dayKey: getTodayDateKey(event.at),
        })),
      (item) => item.dayKey
    )
      .map((item) => item.dayKey)
      .sort((left, right) => new Date(right) - new Date(left));

    if (!dayKeys.length) {
      return 0;
    }

    let streak = 0;
    let cursor = new Date(dayKeys[0]);

    for (const dayKey of dayKeys) {
      const candidate = new Date(dayKey);
      const diff = Math.round((cursor - candidate) / (1000 * 60 * 60 * 24));

      if (streak === 0 && diff === 0) {
        streak += 1;
        continue;
      }

      if (diff === 1) {
        streak += 1;
        cursor = candidate;
        continue;
      }

      if (diff === 0) {
        continue;
      }

      break;
    }

    return streak;
  }

  function getBaseUserStats(userId, db = readDb()) {
    const shelf = getUserShelf(userId, db);
    const readingEvents = db.readingEvents.filter((event) => event.userId === userId);
    const finishedBooks = shelf.filter((entry) => entry.status === "finished").length;
    const readingBooks = shelf.filter((entry) => entry.status === "reading").length;
    const plannedBooks = shelf.filter((entry) => entry.status === "planned").length;
    const totalPagesRead = shelf.reduce((sum, entry) => sum + entry.currentPage, 0);
    const totalPagesAvailable = shelf.reduce((sum, entry) => sum + entry.totalPages, 0);
    const totalBooks = shelf.length;
    const progressPercent = totalPagesAvailable
      ? Math.round((totalPagesRead / totalPagesAvailable) * 100)
      : 0;
    const minutesReading = readingEvents.reduce(
      (sum, event) => sum + Math.max(6, (event.toPage - event.fromPage) * 5),
      0
    );
    const genres = uniqueBy(
      shelf
        .filter((entry) => entry.book && entry.book.genre)
        .map((entry) => entry.book.genre),
      (genre) => genre
    );
    const genreFrequency = shelf.reduce((accumulator, entry) => {
      if (!entry.book) {
        return accumulator;
      }

      accumulator[entry.book.genre] = (accumulator[entry.book.genre] || 0) + 1;
      return accumulator;
    }, {});
    const topGenre =
      Object.entries(genreFrequency).sort((left, right) => right[1] - left[1])[0]?.[0] || "Разное";
    const streak = getReadingStreak(userId, db);

    return {
      shelf,
      readingEvents,
      totalBooks,
      finishedBooks,
      readingBooks,
      plannedBooks,
      totalPagesRead,
      totalPagesAvailable,
      progressPercent,
      minutesReading,
      uniqueGenres: genres.length,
      topGenre,
      streak,
    };
  }

  function getUserChallengeEntries(userId, db = readDb()) {
    const stats = getBaseUserStats(userId, db);

    return db.challengeEntries
      .filter((entry) => entry.userId === userId)
      .map((entry) => {
        const challenge = db.challenges.find((item) => item.id === entry.challengeId);
        if (!challenge) {
          return null;
        }

        const pagesProgress = Math.max(0, stats.totalPagesRead - entry.basePagesRead);
        const booksProgress = Math.max(0, stats.finishedBooks - entry.baseFinishedBooks);
        const pagesPercent = challenge.targetPages
          ? Math.min(100, Math.round((pagesProgress / challenge.targetPages) * 100))
          : 100;
        const booksPercent = challenge.targetBooks
          ? Math.min(100, Math.round((booksProgress / challenge.targetBooks) * 100))
          : 100;
        const progressPercent =
          challenge.targetPages && challenge.targetBooks
            ? Math.min(100, Math.round((pagesPercent + booksPercent) / 2))
            : Math.max(pagesPercent, booksPercent);
        const completed =
          pagesProgress >= challenge.targetPages && booksProgress >= challenge.targetBooks;

        return {
          ...entry,
          challenge,
          pagesProgress,
          booksProgress,
          progressPercent,
          completed,
        };
      })
      .filter(Boolean)
      .sort((left, right) => new Date(right.joinedAt) - new Date(left.joinedAt));
  }

  function getUserStats(userId, db = readDb()) {
    const baseStats = getBaseUserStats(userId, db);
    const challengeEntries = getUserChallengeEntries(userId, db);
    const completedChallenges = challengeEntries.filter((entry) => entry.completed).length;
    const hardChallengesCompleted = challengeEntries.filter(
      (entry) => entry.completed && entry.challenge.difficulty === "hard"
    ).length;
    const xp =
      baseStats.totalPagesRead * 3 +
      baseStats.finishedBooks * 120 +
      completedChallenges * 180 +
      hardChallengesCompleted * 100;
    const level = Math.max(1, Math.floor(Math.sqrt(xp / 180)) + 1);

    const fullStats = {
      totalBooks: baseStats.totalBooks,
      finishedBooks: baseStats.finishedBooks,
      readingBooks: baseStats.readingBooks,
      plannedBooks: baseStats.plannedBooks,
      totalPagesRead: baseStats.totalPagesRead,
      totalPagesAvailable: baseStats.totalPagesAvailable,
      progressPercent: baseStats.progressPercent,
      completedChallenges,
      hardChallengesCompleted,
      readingEvents: baseStats.readingEvents.length,
      minutesReading: baseStats.minutesReading,
      uniqueGenres: baseStats.uniqueGenres,
      topGenre: baseStats.topGenre,
      streak: baseStats.streak,
      xp,
      level,
    };

    const achievements = ACHIEVEMENTS.filter((achievement) => achievement.unlocked(fullStats)).map(
      (achievement) => ({
        ...achievement,
      })
    );

    return {
      ...fullStats,
      achievements,
    };
  }

  function getLeaderboard(db = readDb()) {
    return db.users
      .filter((user) => user.role === "reader")
      .map((user) => ({
        user,
        stats: getUserStats(user.id, db),
      }))
      .sort((left, right) => {
        if (right.stats.totalPagesRead !== left.stats.totalPagesRead) {
          return right.stats.totalPagesRead - left.stats.totalPagesRead;
        }

        if (right.stats.finishedBooks !== left.stats.finishedBooks) {
          return right.stats.finishedBooks - left.stats.finishedBooks;
        }

        return left.user.name.localeCompare(right.user.name, "ru");
      });
  }

  function getGlobalStats(db = readDb()) {
    const leaderboard = getLeaderboard(db);
    const readers = leaderboard.length;
    const booksInLibrary = db.books.length;
    const totalPagesRead = leaderboard.reduce((sum, item) => sum + item.stats.totalPagesRead, 0);
    const finishedBooks = leaderboard.reduce((sum, item) => sum + item.stats.finishedBooks, 0);
    const activeChallenges = db.challenges.length;

    return {
      readers,
      booksInLibrary,
      totalPagesRead,
      finishedBooks,
      activeChallenges,
    };
  }

  function getChallengeAvailability(userId, challenge, db = readDb()) {
    const stats = getUserStats(userId, db);
    const joined = db.challengeEntries.find(
      (entry) => entry.userId === userId && entry.challengeId === challenge.id
    );
    const eligible =
      stats.totalPagesRead >= challenge.minPagesRead &&
      stats.finishedBooks >= challenge.minFinishedBooks;

    let reason = "";
    if (!eligible) {
      const pagesMissing = Math.max(0, challenge.minPagesRead - stats.totalPagesRead);
      const booksMissing = Math.max(0, challenge.minFinishedBooks - stats.finishedBooks);
      const parts = [];

      if (pagesMissing > 0) {
        parts.push(`ещё ${pagesMissing} стр.`);
      }

      if (booksMissing > 0) {
        parts.push(`ещё ${booksMissing} заверш. книг`);
      }

      reason = `Откроется, когда будет ${parts.join(" и ")}.`;
    }

    return {
      joined: Boolean(joined),
      eligible,
      reason,
    };
  }

  function reconcileChallengeCompletions(db, userId) {
    const stats = getUserStats(userId, db);

    return {
      ...db,
      challengeEntries: db.challengeEntries.map((entry) => {
        if (entry.userId !== userId || entry.completedAt) {
          return entry;
        }

        const challenge = db.challenges.find((item) => item.id === entry.challengeId);
        if (!challenge) {
          return entry;
        }

        const pagesProgress = Math.max(0, stats.totalPagesRead - entry.basePagesRead);
        const booksProgress = Math.max(0, stats.finishedBooks - entry.baseFinishedBooks);
        const completed =
          pagesProgress >= challenge.targetPages && booksProgress >= challenge.targetBooks;

        if (!completed) {
          return entry;
        }

        return {
          ...entry,
          completedAt: new Date().toISOString(),
        };
      }),
    };
  }

  function registerUser(payload) {
    const db = readDb();
    const name = String(payload.name || "").trim();
    const login = String(payload.login || "").trim().toLowerCase();
    const email = String(payload.email || "").trim().toLowerCase();
    const password = String(payload.password || "");
    const className = String(payload.className || "").trim().toUpperCase();
    const bio = String(payload.bio || "").trim();

    if (!name || !login || !email || !password || !className) {
      return {
        ok: false,
        message: "Заполните все обязательные поля регистрации.",
      };
    }

    if (password.length < 6) {
      return {
        ok: false,
        message: "Пароль должен содержать минимум 6 символов.",
      };
    }

    if (db.users.some((user) => user.login === login)) {
      return {
        ok: false,
        message: "Такой логин уже занят.",
      };
    }

    if (db.users.some((user) => user.email === email)) {
      return {
        ok: false,
        message: "Такой email уже зарегистрирован.",
      };
    }

    const user = createUserRecord({
      id: createId("user"),
      name,
      login,
      email,
      className,
      password,
      role: "reader",
      bio,
      avatarTone: ["sunset", "forest", "ocean", "night"][db.users.length % 4],
      createdAt: new Date().toISOString(),
    });

    const nextDb = writeDb({
      ...db,
      users: [...db.users, user],
    });

    createSession(user.id);

    return {
      ok: true,
      user,
      db: nextDb,
    };
  }

  function loginUser(payload) {
    const db = readDb();
    const identifier = String(payload.identifier || "").trim().toLowerCase();
    const password = String(payload.password || "");

    const user =
      db.users.find((candidate) => candidate.login === identifier) ||
      db.users.find((candidate) => candidate.email === identifier);

    if (!user) {
      return {
        ok: false,
        message: "Пользователь не найден.",
      };
    }

    if (user.passwordHash !== hashPassword(password, user.passwordSalt)) {
      return {
        ok: false,
        message: "Неверный пароль.",
      };
    }

    createSession(user.id);

    return {
      ok: true,
      user,
    };
  }

  function updateProfile(userId, payload) {
    const db = readDb();

    return writeDb({
      ...db,
      users: db.users.map((user) => {
        if (user.id !== userId) {
          return user;
        }

        return {
          ...user,
          name: String(payload.name || user.name).trim(),
          className: String(payload.className || user.className).trim().toUpperCase(),
          bio: String(payload.bio || "").trim(),
        };
      }),
    });
  }

  function updatePlatform(payload) {
    return updateDb((db) => ({
      ...db,
      platform: {
        ...db.platform,
        name: String(payload.name || db.platform.name).trim(),
        season: String(payload.season || db.platform.season).trim(),
        tagline: String(payload.tagline || db.platform.tagline).trim(),
        description: String(payload.description || db.platform.description).trim(),
      },
    }));
  }

  function addBookToLibrary(payload, actorUserId) {
    const content = String(payload.content || "").trim();
    if (!content) {
      return {
        ok: false,
        message: "Чтобы читать книгу в браузере, добавьте текст книги или импортируйте TXT.",
      };
    }

    const title = String(payload.title || "").trim();
    const author = String(payload.author || "").trim();

    if (!title || !author) {
      return {
        ok: false,
        message: "У книги должны быть название и автор.",
      };
    }

    const book = normalizeBook({
      id: createId(slugify(title) || "book"),
      title,
      author,
      genre: String(payload.genre || "Разное").trim(),
      difficulty: payload.difficulty === "hard" ? "hard" : "medium",
      accent: String(payload.accent || "sunset").trim(),
      description: String(payload.description || "").trim(),
      content,
      createdBy: actorUserId,
      createdAt: new Date().toISOString(),
      featured: Boolean(payload.featured),
    });

    const db = updateDb((currentDb) => ({
      ...currentDb,
      books: [book, ...currentDb.books],
    }));

    if (payload.assignUserId) {
      addBookToShelf(payload.assignUserId, book.id, {
        source: "admin",
        addedBy: actorUserId,
      });
    }

    return {
      ok: true,
      book,
      db,
    };
  }

  function addBookToShelf(userId, bookId, meta = {}) {
    const db = readDb();
    const existingEntry = getShelfEntry(userId, bookId, db);

    if (existingEntry) {
      return {
        ok: true,
        entry: existingEntry,
        alreadyExists: true,
      };
    }

    const book = getBookById(bookId, db);
    if (!book) {
      return {
        ok: false,
        message: "Книга не найдена.",
      };
    }

    const entry = normalizeShelfEntry(
      {
        id: createId("shelf"),
        userId,
        bookId,
        currentPage: 0,
        lastPage: 1,
        status: "planned",
        addedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        source: meta.source || "self",
        addedBy: meta.addedBy || null,
      },
      db
    );

    const nextDb = writeDb({
      ...db,
      shelves: [entry, ...db.shelves],
    });

    return {
      ok: true,
      entry,
      db: nextDb,
    };
  }

  function updateReadingProgress(userId, bookId, payload = {}) {
    const db = readDb();
    const book = getBookById(bookId, db);
    if (!book) {
      return {
        ok: false,
        message: "Книга не найдена.",
      };
    }

    const existingEntry =
      getShelfEntry(userId, bookId, db) ||
      normalizeShelfEntry(
        {
          id: createId("shelf"),
          userId,
          bookId,
          currentPage: 0,
          lastPage: 1,
          status: "planned",
          addedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          source: payload.source || "reader",
        },
        db
      );

    const requestedPage = clamp(
      Number(payload.page ?? existingEntry.currentPage ?? 0),
      0,
      book.totalPages
    );
    const preserveMax = payload.preserveMax !== false;
    const currentPage = preserveMax
      ? Math.max(existingEntry.currentPage || 0, requestedPage)
      : requestedPage;
    const lastPage = clamp(Number((payload.lastPage ?? requestedPage) || 1), 1, book.totalPages);
    const status =
      currentPage >= book.totalPages ? "finished" : currentPage > 0 ? "reading" : "planned";
    const updatedAt = new Date().toISOString();

    const updatedEntry = {
      ...existingEntry,
      currentPage,
      lastPage,
      status,
      startedAt:
        existingEntry.startedAt || (currentPage > 0 ? updatedAt : existingEntry.startedAt || null),
      finishedAt: status === "finished" ? existingEntry.finishedAt || updatedAt : null,
      updatedAt,
      source: payload.source || existingEntry.source || "reader",
      addedBy: payload.addedBy || existingEntry.addedBy || null,
    };

    const didProgressChange = currentPage !== existingEntry.currentPage || lastPage !== existingEntry.lastPage;

    let nextDb = {
      ...db,
      shelves: db.shelves.some((entry) => entry.id === existingEntry.id)
        ? db.shelves.map((entry) => (entry.id === existingEntry.id ? updatedEntry : entry))
        : [updatedEntry, ...db.shelves],
    };

    if (didProgressChange) {
      nextDb = {
        ...nextDb,
        readingEvents: [
          {
            id: createId("event"),
            userId,
            bookId,
            fromPage: existingEntry.currentPage || 0,
            toPage: currentPage,
            at: updatedAt,
            source: payload.source || "reader",
          },
          ...nextDb.readingEvents,
        ],
      };
    }

    nextDb = reconcileChallengeCompletions(nextDb, userId);

    return {
      ok: true,
      entry: updatedEntry,
      db: writeDb(nextDb),
    };
  }

  function joinChallenge(userId, challengeId) {
    const db = readDb();
    const challenge = db.challenges.find((item) => item.id === challengeId);
    if (!challenge) {
      return {
        ok: false,
        message: "Челлендж не найден.",
      };
    }

    const availability = getChallengeAvailability(userId, challenge, db);
    if (!availability.eligible) {
      return {
        ok: false,
        message: availability.reason || "Челлендж пока закрыт.",
      };
    }

    if (availability.joined) {
      return {
        ok: false,
        message: "Вы уже участвуете в этом челлендже.",
      };
    }

    const stats = getUserStats(userId, db);
    const entry = {
      id: createId("challenge-entry"),
      userId,
      challengeId,
      joinedAt: new Date().toISOString(),
      basePagesRead: stats.totalPagesRead,
      baseFinishedBooks: stats.finishedBooks,
      completedAt: null,
    };

    const nextDb = writeDb({
      ...db,
      challengeEntries: [entry, ...db.challengeEntries],
    });

    return {
      ok: true,
      entry,
      db: nextDb,
    };
  }

  function createChallenge(payload, actorUserId) {
    const title = String(payload.title || "").trim();
    const description = String(payload.description || "").trim();

    if (!title || !description) {
      return {
        ok: false,
        message: "Для челленджа нужны название и описание.",
      };
    }

    const challenge = normalizeChallenge({
      id: createId(slugify(title) || "challenge"),
      title,
      description,
      difficulty: payload.difficulty === "hard" ? "hard" : "standard",
      targetPages: payload.targetPages,
      targetBooks: payload.targetBooks,
      minPagesRead: payload.minPagesRead,
      minFinishedBooks: payload.minFinishedBooks,
      rewardTitle: payload.rewardTitle,
      createdBy: actorUserId,
      createdAt: new Date().toISOString(),
    });

    return {
      ok: true,
      challenge,
      db: updateDb((db) => ({
        ...db,
        challenges: [challenge, ...db.challenges],
      })),
    };
  }

  function getContinueReading(userId, db = readDb()) {
    return getUserShelf(userId, db)
      .filter((entry) => entry.status === "reading")
      .slice(0, 3);
  }

  function getFeaturedBooks(db = readDb()) {
    return db.books
      .slice()
      .sort((left, right) => {
        if (left.featured !== right.featured) {
          return left.featured ? -1 : 1;
        }

        return new Date(right.createdAt) - new Date(left.createdAt);
      })
      .slice(0, 6);
  }

  function getRecentActivity(db = readDb(), limit = 8) {
    return db.readingEvents
      .slice()
      .sort((left, right) => new Date(right.at) - new Date(left.at))
      .slice(0, limit)
      .map((event) => ({
        ...event,
        user: getUserById(event.userId, db),
        book: getBookById(event.bookId, db),
      }))
      .filter((event) => event.user && event.book);
  }

  function getPublicChallenges(db = readDb()) {
    return db.challenges
      .slice()
      .sort((left, right) => {
        if (left.difficulty !== right.difficulty) {
          return left.difficulty === "standard" ? -1 : 1;
        }

        return new Date(right.createdAt) - new Date(left.createdAt);
      });
  }

  function requireAuth(options = {}) {
    const user = getCurrentUser();
    if (!user) {
      if (options.redirect) {
        const next = encodeURIComponent(options.redirect);
        window.location.href = `login.html?next=${next}`;
      }
      return null;
    }

    if (options.admin && user.role !== "admin") {
      if (options.redirectAdmin) {
        window.location.href = options.redirectAdmin;
      }
      return null;
    }

    return user;
  }

  function createEmptyStateCard(title, text) {
    const card = document.createElement("article");
    card.className = "empty-state";
    card.innerHTML = `<h3 class="empty-title">${title}</h3><p class="empty-text">${text}</p>`;
    return card;
  }

  function createProgressMarkup(currentPage, totalPages) {
    const percent = totalPages ? Math.round((currentPage / totalPages) * 100) : 0;

    return `
      <div class="progress-shell">
        <div class="progress-bar">
          <span style="width: ${percent}%"></span>
        </div>
        <div class="progress-caption">
          <span>${formatNumber(currentPage)} из ${formatNumber(totalPages)} стр.</span>
          <strong>${percent}%</strong>
        </div>
      </div>
    `;
  }

  // Общая навигация и бейдж сессии синхронизируются на всех страницах.
  function renderShellNavigation(activePage) {
    const db = readDb();
    const user = getCurrentUser(db);

    document.querySelectorAll("[data-nav-item]").forEach((link) => {
      link.classList.toggle("active", link.dataset.navItem === activePage);
    });

    document.querySelectorAll("[data-session-chip]").forEach((chip) => {
      chip.textContent = user ? `${user.name} • ${getRoleLabel(user.role)}` : "Гость";
    });

    document.querySelectorAll("[data-login-link]").forEach((link) => {
      if (!user) {
        link.textContent = "Вход";
        link.setAttribute("href", "login.html");
        return;
      }

      link.textContent = "Профиль";
      link.setAttribute("href", "profile.html");
    });

    document.querySelectorAll("[data-profile-link]").forEach((link) => {
      link.classList.toggle("locked", !user);
    });

    document.querySelectorAll("[data-admin-link]").forEach((link) => {
      link.classList.toggle("locked", !isAdmin(user));
    });

    document.querySelectorAll("[data-logout-button]").forEach((button) => {
      button.hidden = !user;
      button.onclick = () => {
        logout();
        const target = button.dataset.redirect || "index.html";
        window.location.href = target;
      };
    });

    document.querySelectorAll("[data-admin-indicator]").forEach((node) => {
      node.hidden = !isAdmin(user);
    });
  }

  function bootstrap() {
    const db = readDb();
    writeDb(db);

    const session = getSession();
    if (session) {
      dispatchAppEvent(APP_EVENTS.sessionUpdated, session);
    }
  }

  window.addEventListener("storage", (event) => {
    if (event.key === DB_KEY) {
      dispatchAppEvent(APP_EVENTS.dbUpdated, readDb());
    }

    if (event.key === SESSION_KEY) {
      dispatchAppEvent(APP_EVENTS.sessionUpdated, getSession());
    }
  });

  bootstrap();

  window.ReadingChallenge = {
    events: APP_EVENTS,
    achievements: ACHIEVEMENTS,
    createEmptyStateCard,
    createProgressMarkup,
    formatDate,
    formatDateTime,
    formatNumber,
    getBookById,
    getBookPercent,
    getChallengeAvailability,
    getContinueReading,
    getCurrentUser,
    getDifficultyLabel,
    getFeaturedBooks,
    getGlobalStats,
    getLeaderboard,
    getPublicChallenges,
    getRecentActivity,
    getRoleLabel,
    getSession,
    getShelfEntry,
    getShelfStatusLabel,
    getUserById,
    getUserChallengeEntries,
    getUserShelf,
    getUserStats,
    isAdmin,
    joinChallenge,
    loginUser,
    logout,
    paginateContent,
    readDb,
    registerUser,
    renderShellNavigation,
    requireAuth,
    updateDb,
    updatePlatform,
    updateProfile,
    updateReadingProgress,
    addBookToLibrary,
    addBookToShelf,
    createChallenge,
  };
})();
