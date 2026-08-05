/**
 * app.js — Capa de aplicación: guarda el progreso, registra el service
 * worker y gestiona el botón de instalación.
 * Depende de engine.js y ui.js (deben cargarse antes).
 */

const STORAGE_KEY = 'ajedrez-desde-cero:v1';

function loadStore(){
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch(e){
    return {};
  }
}

function saveStore(patch){
  try {
    const data = Object.assign(loadStore(), patch);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch(e){
    // Almacenamiento no disponible (modo privado): la app sigue funcionando sin guardar.
  }
}

/* ---------- Partida contra la computadora ---------- */

window.onBoardChange = function(id){
  if(id !== 'board-ai') return;
  const b = BOARDS[id];
  if(!b || b.thinking) return;
  saveStore({
    game: {
      board: b.state.board,
      turn: b.state.turn,
      castling: b.state.castling,
      epTarget: b.state.epTarget,
      history: b.state.history,
      level: b.level
    }
  });
};

function restoreGame(){
  const saved = loadStore().game;
  if(!saved || !saved.board) return;
  const b = BOARDS['board-ai'];
  if(!b) return;
  b.state = {
    board: saved.board,
    turn: saved.turn || 'w',
    castling: saved.castling || {wK:true,wQ:true,bK:true,bQ:true},
    epTarget: saved.epTarget || null,
    history: saved.history || []
  };
  b.level = saved.level || 'facil';
  b.selected = null;
  b.legal = [];
  b.thinking = false;

  document.querySelectorAll('#aiLevelPicker button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.ai === b.level);
  });
  const desc = document.getElementById('aiLevelDesc');
  if(desc && typeof AI_LEVEL_DESC !== 'undefined') desc.textContent = AI_LEVEL_DESC[b.level];

  render('board-ai');
  updateStatus('board-ai');

  // Si al recargar le tocaba a la computadora, que responda.
  if(b.state.turn === b.aiColor) scheduleAIMove('board-ai');
}

/* ---------- Cuestionario ---------- */

window.onQuizAnswer = function(questionIndex, optionIndex, score, answered){
  const quiz = loadStore().quiz || {};
  quiz[questionIndex] = optionIndex;
  saveStore({ quiz: quiz, quizScore: { score: score, answered: answered } });
};

function restoreQuiz(){
  const store = loadStore();
  const answers = store.quiz;
  if(!answers) return;
  const blocks = document.querySelectorAll('#quiz .quiz-q');
  Object.keys(answers).forEach(qi => {
    const block = blocks[Number(qi)];
    if(!block) return;
    const btn = block.querySelectorAll('.quiz-options button')[answers[qi]];
    if(btn) btn.click();
  });
}

/* ---------- Pestaña activa ---------- */

function restoreTab(){
  const level = loadStore().tab;
  if(!level) return;
  const btn = document.querySelector(`#levelNav button[data-level="${level}"]`);
  if(btn) btn.click();
}

document.getElementById('levelNav').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-level]');
  if(btn) saveStore({ tab: btn.dataset.level });
});

/* ---------- Botón de reinicio total ---------- */

const resetAllBtn = document.getElementById('resetProgress');
if(resetAllBtn){
  resetAllBtn.addEventListener('click', () => {
    try { localStorage.removeItem(STORAGE_KEY); } catch(e){}
    location.reload();
  });
}

/* ---------- Instalación (PWA) ---------- */

let deferredPrompt = null;
const installBtn = document.getElementById('installBtn');

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if(installBtn) installBtn.hidden = false;
});

if(installBtn){
  installBtn.addEventListener('click', async () => {
    if(!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn.hidden = true;
  });
}

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  if(installBtn) installBtn.hidden = true;
});

/* ---------- Service worker ---------- */

if('serviceWorker' in navigator){
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Sin service worker la app funciona igual, solo pierde el modo sin conexión.
    });
  });
}

/* ---------- Arranque ---------- */

restoreTab();
restoreQuiz();
restoreGame();
