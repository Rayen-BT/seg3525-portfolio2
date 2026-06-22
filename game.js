/* ---- DATA ---- */

var THEMES = {
  animaux: {
    label: 'Animaux',
    icon: '🐾',
    emojis: ['🐶', '🐱', '🐻', '🦊', '🐼', '🐨', '🦁', '🐯', '🐸', '🦋', '🐧', '🦜', '🐬', '🦄', '🐙', '🦀', '🦩', '🐝']
  },
  nature: {
    label: 'Nature',
    icon: '🌿',
    emojis: ['🌸', '🌊', '🌙', '🌈', '🍄', '🌺', '🍀', '🌵', '🌻', '🌴', '🍁', '❄️', '🔥', '🌿', '🏔️', '🌾', '🌰', '🌍']
  },
  espace: {
    label: 'Espace',
    icon: '🚀',
    emojis: ['🚀', '🌍', '🌕', '⭐', '☄️', '🛸', '🔭', '💫', '🌟', '🪐', '👨‍🚀', '🛰️', '🌠', '🌙', '☀️', '🪨', '🌌', '🔬']
  }
};

var LEVELS = {
  debutant: { label: 'Debutant', icon: '🌱', pairs: 8, cols: 4, time: 120 },
  avance: { label: 'Avance', icon: '🔥', pairs: 18, cols: 6, time: 180 }
};

/* ---- GAME STATE ---- */

var state = {
  level: 'debutant',
  theme: 'animaux',
  cards: [],
  flipped: [],
  matchCount: 0,
  moves: 0,
  timeLeft: 120,
  locked: false,
  timerInterval: null,
  toastTimeout: null
};

/* ---- UTILITIES ---- */

function shuffle(arr) {
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

function buildDeck(theme, pairs) {
  var pool = THEMES[theme].emojis.slice(0, pairs);
  var doubled = pool.concat(pool);
  var shuffled = shuffle(doubled);
  return shuffled.map(function (emoji, i) {
    return { id: i, emoji: emoji, flipped: false, matched: false };
  });
}

function formatTime(seconds) {
  var m = Math.floor(seconds / 60);
  var s = seconds % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}

function calcScore(moves, timeUsed) {
  return Math.max(0, 1000 - moves * 8 - Math.floor(timeUsed / 3));
}

/* ---- SCREEN SWITCHING ---- */

function showScreen(id) {
  var screens = document.querySelectorAll('.screen');
  screens.forEach(function (screen) {
    screen.classList.add('hidden');
  });
  document.getElementById(id).classList.remove('hidden');
}

/* ---- TOAST ---- */

function showToast(msg) {
  var toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(state.toastTimeout);
  state.toastTimeout = setTimeout(function () {
    toast.classList.add('hidden');
  }, 1500);
}

/* ---- SETUP SCREEN ---- */

function initSetup() {
  /* Level buttons */
  var levelBtns = document.querySelectorAll('[data-level]');
  levelBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.level = btn.getAttribute('data-level');
      levelBtns.forEach(function (b) { b.classList.remove('option-btn--selected'); });
      btn.classList.add('option-btn--selected');
    });
  });

  /* Theme buttons */
  var themeBtns = document.querySelectorAll('[data-theme]');
  themeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.theme = btn.getAttribute('data-theme');
      themeBtns.forEach(function (b) { b.classList.remove('option-btn--selected'); });
      btn.classList.add('option-btn--selected');
    });
  });

  /* Start button */
  document.getElementById('start-btn').addEventListener('click', function () {
    startGame();
  });
}

/* ---- GAME ---- */

function startGame() {
  var levelCfg = LEVELS[state.level];
  var themeCfg = THEMES[state.theme];

  /* Reset state */
  state.cards = buildDeck(state.theme, levelCfg.pairs);
  state.flipped = [];
  state.matchCount = 0;
  state.moves = 0;
  state.timeLeft = levelCfg.time;
  state.locked = false;
  clearInterval(state.timerInterval);

  /* Update header badges */
  document.getElementById('level-badge').textContent = levelCfg.icon + ' ' + levelCfg.label;
  document.getElementById('theme-label').textContent = themeCfg.icon + ' ' + themeCfg.label;

  /* Update stats */
  updateStats();

  /* Build the card grid */
  renderGrid();

  /* Start timer */
  state.timerInterval = setInterval(function () {
    state.timeLeft--;
    updateStats();

    var timeEl = document.getElementById('stat-time');
    if (state.timeLeft <= 20) {
      timeEl.classList.add('stat-value--warning');
    }

    if (state.timeLeft <= 0) {
      clearInterval(state.timerInterval);
      showGameOver();
    }
  }, 1000);

  showScreen('screen-game');
}

function renderGrid() {
  var levelCfg = LEVELS[state.level];
  var grid = document.getElementById('card-grid');
  grid.innerHTML = '';
  grid.className = 'card-grid card-grid--' + levelCfg.cols;

  state.cards.forEach(function (card, idx) {
    var cardEl = document.createElement('div');
    cardEl.className = 'memory-card';
    cardEl.setAttribute('data-index', idx);
    cardEl.setAttribute('role', 'button');
    cardEl.setAttribute('aria-label', 'Carte cachee');

    cardEl.innerHTML =
      '<div class="card-inner">' +
      '<div class="card-face card-back">' +
      '<div class="card-back-mark"></div>' +
      '</div>' +
      '<div class="card-face card-front">' + card.emoji + '</div>' +
      '</div>';

    cardEl.addEventListener('click', function () {
      handleCardClick(idx);
    });

    grid.appendChild(cardEl);
  });
}

function handleCardClick(idx) {
  if (state.locked) return;
  if (state.cards[idx].matched) return;
  if (state.flipped.includes(idx)) return;
  if (state.flipped.length >= 2) return;

  /* Flip the card */
  state.cards[idx].flipped = true;
  state.flipped.push(idx);
  updateCardEl(idx);

  if (state.flipped.length === 2) {
    state.moves++;
    state.locked = true;
    updateStats();

    var a = state.flipped[0];
    var b = state.flipped[1];

    if (state.cards[a].emoji === state.cards[b].emoji) {
      /* Match */
      setTimeout(function () {
        state.cards[a].matched = true;
        state.cards[b].matched = true;
        updateCardEl(a);
        updateCardEl(b);

        state.matchCount++;
        state.flipped = [];
        state.locked = false;
        updateStats();

        var levelCfg = LEVELS[state.level];
        if (state.matchCount === levelCfg.pairs) {
          clearInterval(state.timerInterval);
          showToast('Toutes les paires trouvees !');
          setTimeout(showWin, 800);
        } else {
          showToast('Paire trouvee !');
        }
      }, 420);

    } else {
      /* No match - flip back */
      setTimeout(function () {
        state.cards[a].flipped = false;
        state.cards[b].flipped = false;
        updateCardEl(a);
        updateCardEl(b);
        state.flipped = [];
        state.locked = false;
      }, 900);
    }
  }
}

function updateCardEl(idx) {
  var card = state.cards[idx];
  var el = document.querySelector('[data-index="' + idx + '"]');
  if (!el) return;

  el.classList.toggle('flipped', card.flipped);
  el.classList.toggle('matched', card.matched);
  el.setAttribute('aria-label', card.flipped || card.matched ? card.emoji : 'Carte cachee');
}

function updateStats() {
  var levelCfg = LEVELS[state.level];

  document.getElementById('stat-time').textContent = formatTime(state.timeLeft);
  document.getElementById('stat-pairs').textContent = state.matchCount + '/' + levelCfg.pairs;
  document.getElementById('stat-moves').textContent = state.moves;

  var progress = state.matchCount / levelCfg.pairs;
  document.getElementById('progress-fill').style.width = (progress * 100) + '%';
}

/* ---- WIN SCREEN ---- */

function showWin() {
  var levelCfg = LEVELS[state.level];
  var timeUsed = levelCfg.time - state.timeLeft;
  var score = calcScore(state.moves, timeUsed);

  document.getElementById('win-moves').textContent = state.moves;
  document.getElementById('win-time').textContent = formatTime(timeUsed);
  document.getElementById('win-score').textContent = score;

  showScreen('screen-win');
}

/* ---- GAME OVER SCREEN ---- */

function showGameOver() {
  var levelCfg = LEVELS[state.level];
  var missed = levelCfg.pairs - state.matchCount;

  document.getElementById('over-subtitle').textContent =
    'Vous avez trouve ' + state.matchCount + ' paire' + (state.matchCount !== 1 ? 's' : '') +
    ' sur ' + levelCfg.pairs + '. Reessayez !';

  document.getElementById('over-found').textContent = state.matchCount;
  document.getElementById('over-missed').textContent = missed;
  document.getElementById('over-moves').textContent = state.moves;

  showScreen('screen-gameover');
}

/* ---- BUTTON LISTENERS ---- */

document.getElementById('menu-btn').addEventListener('click', function () {
  clearInterval(state.timerInterval);
  showScreen('screen-setup');
});

document.getElementById('win-replay-btn').addEventListener('click', function () {
  startGame();
});

document.getElementById('win-menu-btn').addEventListener('click', function () {
  showScreen('screen-setup');
});

document.getElementById('over-replay-btn').addEventListener('click', function () {
  startGame();
});

document.getElementById('over-menu-btn').addEventListener('click', function () {
  showScreen('screen-setup');
});

/* ---- INIT ---- */

initSetup();
