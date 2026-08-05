/**
 * ui.js — Interfaz, tableros interactivos, lecciones y cuestionario.
 * Depende de engine.js (debe cargarse antes).
 */

/* =====================================================================
   RENDER + INTERACCIÓN
   ===================================================================== */
const BOARDS = {};

function mountBoard(id, opts){
  const container = document.getElementById(id);
  BOARDS[id] = {
    container,
    mode: opts.mode,               // 'pattern' | 'full' | 'puzzle'
    setup: opts.setup,
    castling: opts.castling || {wK:false,wQ:false,bK:false,bQ:false},
    startTurn: opts.startTurn || 'w',
    statusEl: opts.statusId ? document.getElementById(opts.statusId) : null,
    historyEl: opts.historyId ? document.getElementById(opts.historyId) : null,
    aiColor: opts.aiColor || null,
    level: opts.level || 'facil',
    thinking: false,
    selected: null,
    legal: [],
    onSolved: opts.onSolved || null
  };
  resetBoard(id);
}

function resetBoard(id){
  const b = BOARDS[id];
  b.state = {
    board: b.setup(),
    turn: b.startTurn,
    castling: { ...b.castling },
    epTarget: null,
    history: []
  };
  b.selected = null;
  b.legal = [];
  b.solved = false;
  b.thinking = false;
  render(id);
  updateStatus(id);
}

function render(id){
  const b = BOARDS[id];
  const { board } = b.state;
  b.container.innerHTML = '';
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const div = document.createElement('div');
      div.className = 'sq ' + (((r+c)%2===0) ? 'light':'dark');
      div.dataset.r = r; div.dataset.c = c;
      const piece = board[r][c];
      if(piece){
        div.classList.add('piece-'+piece.color);
        const span = document.createElement('span');
        span.className='piece';
        span.textContent = GLYPH[piece.type];
        div.appendChild(span);
      }
      if(b.selected && b.selected.r===r && b.selected.c===c) div.classList.add('selected');
      if(b.legal.some(m=>m.to.r===r && m.to.c===c)){
        const dot = document.createElement('div');
        const isCap = board[r][c] || b.legal.find(m=>m.to.r===r&&m.to.c===c && m.enpassant);
        dot.className = isCap ? 'ring' : 'dot';
        div.appendChild(dot);
      }
      if(c===0){ const l=document.createElement('span'); l.className='coord rank'; l.textContent=8-r; div.appendChild(l); }
      if(r===7){ const l=document.createElement('span'); l.className='coord file'; l.textContent=FILES[c]; div.appendChild(l); }
      div.addEventListener('click', () => handleClick(id,r,c));
      b.container.appendChild(div);
    }
  }
  // check highlight
  const status = gameStatus(b.state);
  if(status==='check' || status==='checkmate'){
    const kp = kingPos(b.state.board, b.state.turn);
    if(kp){
      const idx = kp.r*8+kp.c;
      b.container.children[idx].classList.add('in-check');
    }
  }
}

function updateStatus(id){
  const b = BOARDS[id];
  if(!b.statusEl) return;
  const status = gameStatus(b.state);
  const turnName = b.state.turn==='w' ? 'blancas' : 'negras';
  b.statusEl.classList.remove('check','win');
  let text = 'Turno de ' + turnName + '.';
  if(status==='check'){ text = '¡Jaque! Turno de ' + turnName + '.'; b.statusEl.classList.add('check'); }
  if(status==='checkmate'){
    const winner = b.state.turn==='w' ? 'negras' : 'blancas';
    text = '¡Jaque mate! Ganan ' + winner + '.';
    b.statusEl.classList.add('win');
  }
  if(status==='stalemate') text = 'Ahogado — tablas.';
  b.statusEl.textContent = text;

  if(b.historyEl){
    b.historyEl.textContent = b.state.history.length ? b.state.history.join('   ') : '—';
  }

  if(typeof window.onBoardChange === 'function') window.onBoardChange(id);

  if(b.mode==='puzzle' && !b.solved){
    if(status==='checkmate'){
      b.solved = true;
      b.statusEl.textContent = '¡Correcto! Jaque mate. ' + (b.state.history.slice(-1)[0]||'');
    } else if(b.state.history.length > 0){
      b.statusEl.textContent = 'Esa jugada no da mate. Reiniciando...';
      setTimeout(() => resetBoard(id), 1000);
    }
  }
}

function handleClick(id, r, c){
  const b = BOARDS[id];
  const state = b.state;
  const piece = state.board[r][c];

  if(b.mode==='pattern'){
    if(piece){
      b.selected = {r,c};
      b.legal = pseudoMoves(state, r, c);
    } else {
      b.selected = null; b.legal = [];
    }
    render(id);
    return;
  }

  // full / puzzle / vs modes
  if(b.solved || b.thinking) return;
  if(b.aiColor && state.turn === b.aiColor) return;

  if(b.selected){
    const move = b.legal.find(m => m.to.r===r && m.to.c===c);
    if(move){
      applyMove(state, move);
      b.selected = null; b.legal = [];
      render(id);
      updateStatus(id);
      if(b.aiColor) scheduleAIMove(id);
      return;
    }
    if(piece && piece.color===state.turn){
      b.selected = {r,c};
      b.legal = legalMoves(state, r, c);
      render(id);
      return;
    }
    b.selected = null; b.legal = [];
    render(id);
    return;
  }

  if(piece && piece.color===state.turn){
    b.selected = {r,c};
    b.legal = legalMoves(state, r, c);
    render(id);
  }
}

/* =====================================================================
   TURNO DE LA COMPUTADORA
   ===================================================================== */
function scheduleAIMove(id){
  const b = BOARDS[id];
  if(b.state.turn !== b.aiColor) return;
  const st = gameStatus(b.state);
  if(st === 'checkmate' || st === 'stalemate') return;

  b.thinking = true;
  if(b.statusEl){
    b.statusEl.classList.remove('check','win');
    b.statusEl.textContent = 'La computadora está pensando…';
  }
  setTimeout(() => {
    const move = chooseAIMove(b.state, b.level);
    if(move) applyMove(b.state, move);
    b.thinking = false;
    render(id);
    updateStatus(id);
  }, 80);
}

/* =====================================================================
   CONFIGURACIÓN DE CADA TABLERO
   ===================================================================== */

// --- Principiante: visor de patrones ---
const PATTERN_SETUPS = {
  P: () => { const b=emptyBoard(); b[6][4]={type:'P',color:'w'}; b[5][3]={type:'P',color:'b'}; b[5][5]={type:'P',color:'b'}; return b; },
  N: () => { const b=emptyBoard(); b[4][4]={type:'N',color:'w'}; return b; },
  B: () => { const b=emptyBoard(); b[4][4]={type:'B',color:'w'}; return b; },
  R: () => { const b=emptyBoard(); b[4][4]={type:'R',color:'w'}; return b; },
  Q: () => { const b=emptyBoard(); b[4][4]={type:'Q',color:'w'}; return b; },
  K: () => { const b=emptyBoard(); b[4][4]={type:'K',color:'w'}; return b; },
};
const PATTERN_DESC = {
  P: 'El peón avanza una casilla (dos en su primer movimiento) pero solo captura en diagonal — nunca hacia adelante. Aquí hay dos peones negros listos para ser capturados en diagonal.',
  N: 'El caballo se mueve en forma de "L": dos casillas en una dirección y una perpendicular. Es la única pieza que salta sobre otras.',
  B: 'El alfil se mueve en diagonal, cualquier número de casillas. Un alfil siempre permanece en casillas del mismo color durante toda la partida.',
  R: 'La torre se mueve en línea recta, horizontal o vertical, cualquier número de casillas.',
  Q: 'La dama combina el movimiento de la torre y el alfil: en cualquier dirección, cualquier distancia. Es la pieza más poderosa.',
  K: 'El rey se mueve una casilla en cualquier dirección, pero nunca a una casilla donde pueda ser capturado.'
};

function mountPatternBoard(){
  mountBoard('board-pattern', { mode:'pattern', setup: PATTERN_SETUPS['P'] });
  document.getElementById('patternDesc').textContent = PATTERN_DESC['P'];
  // auto-select the piece so dots show immediately
  const b = BOARDS['board-pattern'];
  b.selected = {r:6,c:4}; b.legal = pseudoMoves(b.state,6,4);
  render('board-pattern');

  document.querySelectorAll('#patternPicker button').forEach(btn=>{
    btn.addEventListener('click', () => {
      document.querySelectorAll('#patternPicker button').forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      const type = btn.dataset.piece;
      const bb = BOARDS['board-pattern'];
      bb.setup = PATTERN_SETUPS[type];
      resetBoard('board-pattern');
      // find the white piece and auto-select
      for(let r=0;r<8;r++) for(let c=0;c<8;c++){
        const p = bb.state.board[r][c];
        if(p && p.color==='w'){ bb.selected={r,c}; bb.legal=pseudoMoves(bb.state,r,c); }
      }
      render('board-pattern');
      document.getElementById('patternDesc').textContent = PATTERN_DESC[type];
    });
  });
}

// --- Principiante: modo libre ---
function mountFreeBoard(){
  mountBoard('board-free', {
    mode:'full',
    setup: standardBoard,
    castling: {wK:true,wQ:true,bK:true,bQ:true},
    statusId:'board-free-status',
    historyId:'board-free-history'
  });
}

// --- Básico: enroque ---
function castleSetup(){
  const b = emptyBoard();
  b[7][4]={type:'K',color:'w'}; b[7][0]={type:'R',color:'w'}; b[7][7]={type:'R',color:'w'};
  b[0][4]={type:'K',color:'b'}; b[0][0]={type:'R',color:'b'}; b[0][7]={type:'R',color:'b'};
  return b;
}
function mountCastleBoard(){
  mountBoard('board-castle', { mode:'full', setup: castleSetup, castling:{wK:true,wQ:true,bK:true,bQ:true}, statusId:'board-castle-status' });
}

// --- Básico: en passant ---
function enPassantSetup(){
  const b = emptyBoard();
  b[7][4]={type:'K',color:'w'}; b[0][4]={type:'K',color:'b'};
  b[6][4]={type:'P',color:'w'};   // e2
  b[4][3]={type:'P',color:'b'};   // d4
  return b;
}
function mountEnPassantBoard(){
  mountBoard('board-enpassant', { mode:'full', setup: enPassantSetup, statusId:'board-enpassant-status' });
}

// --- Básico: coronación ---
function promotionSetup(){
  const b = emptyBoard();
  b[7][4]={type:'K',color:'w'}; b[0][0]={type:'K',color:'b'};
  b[1][4]={type:'P',color:'w'}; // e7
  return b;
}
function mountPromotionBoard(){
  mountBoard('board-promotion', { mode:'full', setup: promotionSetup, statusId:'board-promotion-status' });
}

// --- Intermedio: puzzles mate en 1 ---
function puzzle1Setup(){ // mate de pasillo
  const b = emptyBoard();
  b[0][6]={type:'K',color:'b'};
  b[1][5]={type:'P',color:'b'}; b[1][6]={type:'P',color:'b'}; b[1][7]={type:'P',color:'b'};
  b[7][0]={type:'R',color:'w'};
  b[7][4]={type:'K',color:'w'};
  return b; // Ta1-a8# (torre sube a la octava fila)
}
function puzzle2Setup(){ // dama da mate en la última fila
  const b = emptyBoard();
  b[0][6]={type:'K',color:'b'};   // g8
  b[1][5]={type:'P',color:'b'}; b[1][6]={type:'P',color:'b'}; b[1][7]={type:'P',color:'b'}; // f7,g7,h7
  b[4][3]={type:'Q',color:'w'};   // d4  ->  Qd8# es la solución
  b[7][4]={type:'K',color:'w'};   // e1
  return b;
}
function puzzle3Setup(){ // dos torres: una corta la fila, la otra da mate
  const b = emptyBoard();
  b[0][7]={type:'K',color:'b'};   // h8
  b[1][0]={type:'R',color:'w'};   // a7 — controla toda la séptima fila
  b[7][4]={type:'R',color:'w'};   // e1 -> Re8# es la solución
  b[7][1]={type:'K',color:'w'};   // b1
  return b;
}
function mountPuzzles(){
  mountBoard('board-puzzle1', { mode:'puzzle', setup: puzzle1Setup, statusId:'board-puzzle1-status' });
  mountBoard('board-puzzle2', { mode:'puzzle', setup: puzzle2Setup, statusId:'board-puzzle2-status' });
  mountBoard('board-puzzle3', { mode:'puzzle', setup: puzzle3Setup, statusId:'board-puzzle3-status' });
}

// --- Avanzado: final de oposición ---
function finalSetup(){
  const b = emptyBoard();
  b[3][4]={type:'K',color:'w'}; // e5
  b[1][4]={type:'K',color:'b'}; // e7
  b[4][4]={type:'P',color:'w'}; // e4
  return b;
}
function mountFinalBoard(){
  mountBoard('board-final', { mode:'full', setup: finalSetup, statusId:'board-final-status' });
}

// --- Jugar vs computadora ---
const AI_LEVEL_DESC = {
  facil: 'Fácil — juega movimientos legales al azar, pero da jaque mate si lo tiene disponible en una jugada. Ideal para practicar los movimientos sin presión.',
  medio: 'Medio — calcula dos jugadas por adelantado y valora material y posición, con algo de imprecisión deliberada. Castiga las piezas que dejes sin defender.',
  dificil: 'Difícil — calcula tres jugadas por adelantado con poda alfa-beta y tablas de posición. Tarda un momento en responder y no regala material.'
};

function mountAIBoard(){
  mountBoard('board-ai', {
    mode:'vs',
    setup: standardBoard,
    castling: {wK:true,wQ:true,bK:true,bQ:true},
    statusId:'board-ai-status',
    historyId:'board-ai-history',
    aiColor:'b',
    level:'facil'
  });
  document.getElementById('aiLevelDesc').textContent = AI_LEVEL_DESC.facil;

  document.querySelectorAll('#aiLevelPicker button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#aiLevelPicker button').forEach(x=>x.classList.remove('active'));
      btn.classList.add('active');
      const level = btn.dataset.ai;
      BOARDS['board-ai'].level = level;
      document.getElementById('aiLevelDesc').textContent = AI_LEVEL_DESC[level];
      resetBoard('board-ai');
    });
  });
}

/* =====================================================================
   NAVEGACIÓN DE NIVELES
   ===================================================================== */
document.getElementById('levelNav').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-level]');
  if(!btn) return;
  document.querySelectorAll('#levelNav button').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('section.level').forEach(s=>s.classList.remove('active'));
  document.getElementById(btn.dataset.level).classList.add('active');
});

document.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-reset]');
  if(btn) resetBoard(btn.dataset.reset);
});

/* =====================================================================
   CUESTIONARIO (AVANZADO)
   ===================================================================== */
const QUIZ = [
  { q:'¿Cuántas casillas puede avanzar un peón en su primer movimiento?', opts:['Una','Dos','Tres','Las que quiera'], correct:1, exp:'En su primer movimiento el peón puede avanzar una o dos casillas.' },
  { q:'¿Qué pieza es la única que puede saltar sobre otras piezas?', opts:['El alfil','La torre','El caballo','El rey'], correct:2, exp:'El caballo se mueve en "L" y puede saltar sobre cualquier pieza.' },
  { q:'¿Qué significa el símbolo "#" en la notación?', opts:['Captura','Jaque','Jaque mate','Enroque'], correct:2, exp:'El símbolo "#" indica jaque mate; "+" indica jaque simple.' },
  { q:'¿Cuál es el valor aproximado de la dama?', opts:['3','5','7','9'], correct:3, exp:'La dama vale aproximadamente 9 puntos, la pieza más poderosa después del rey.' },
  { q:'¿Cuál de estas piezas queda siempre en casillas del mismo color?', opts:['El alfil','La torre','El caballo','El peón'], correct:0, exp:'Cada alfil se mueve solo en diagonal, por lo que nunca cambia de color de casilla.' },
  { q:'¿Qué condición NO es necesaria para enrocar?', opts:['El rey no debe haberse movido','La torre no debe haberse movido','El rey debe estar en el centro del tablero','El rey no debe estar en jaque'], correct:2, exp:'El rey no necesita estar "en el centro"; esa condición no existe. Sí debe estar en su casilla original, no haberse movido, y no estar ni pasar por jaque.' },
];

function buildQuiz(){
  const container = document.getElementById('quiz');
  let score = 0, answered = 0;
  QUIZ.forEach((item, qi) => {
    const wrap = document.createElement('div');
    wrap.className = 'quiz-q';
    const p = document.createElement('p');
    p.className = 'question';
    p.textContent = (qi+1) + '. ' + item.q;
    wrap.appendChild(p);
    const optsWrap = document.createElement('div');
    optsWrap.className = 'quiz-options';
    const explain = document.createElement('p');
    explain.className = 'quiz-explain';
    explain.textContent = item.exp;

    item.opts.forEach((opt, oi) => {
      const b = document.createElement('button');
      b.textContent = opt;
      b.addEventListener('click', () => {
        if(b.dataset.done) return;
        Array.from(optsWrap.children).forEach(x=>x.dataset.done='1');
        if(oi===item.correct){
          b.classList.add('correct');
          score++;
        } else {
          b.classList.add('wrong');
          optsWrap.children[item.correct].classList.add('correct');
        }
        explain.style.display='block';
        answered++;
        if(typeof window.onQuizAnswer === 'function') window.onQuizAnswer(qi, oi, score, answered);
        document.getElementById('quizScore').textContent = 'Puntaje: ' + score + ' / ' + QUIZ.length + (answered===QUIZ.length ? '  —  ¡Cuestionario completo!' : '');
      });
      optsWrap.appendChild(b);
    });
    wrap.appendChild(optsWrap);
    wrap.appendChild(explain);
    container.appendChild(wrap);
  });
}

/* =====================================================================
   INICIALIZACIÓN
   ===================================================================== */
mountPatternBoard();
mountFreeBoard();
mountCastleBoard();
mountEnPassantBoard();
mountPromotionBoard();
mountPuzzles();
mountFinalBoard();
mountAIBoard();
buildQuiz();

/* ---------------------------------------------------------------------
   API pública de la interfaz, usada por app.js.
   --------------------------------------------------------------------- */
if(typeof window !== 'undefined'){
  Object.assign(window, {
    BOARDS, AI_LEVEL_DESC,
    mountBoard, resetBoard, render, updateStatus,
    handleClick, scheduleAIMove
  });
}
