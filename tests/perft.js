/**
 * tests/perft.js — Validación del motor de ajedrez.
 * Ejecutar con:  node tests/perft.js
 *
 * Comprueba:
 *   1. Perft desde la posición inicial hasta profundidad 4.
 *   2. Patrones de movimiento de cada pieza.
 *   3. Que los tres puzzles tengan exactamente una solución de mate en 1.
 *   4. Enroque, captura al paso y coronación.
 *   5. Que el motor vea el mate en 1 en todas las dificultades.
 */

const fs = require('fs');
const path = require('path');

// engine.js es un script clásico sin exports: lo evaluamos en este ámbito.
const enginePath = path.join(__dirname, '..', 'js', 'engine.js');
eval(fs.readFileSync(enginePath, 'utf8'));

let failures = 0;

function check(label, actual, expected){
  const ok = String(actual) === String(expected);
  if(!ok) failures++;
  console.log(`${ok ? 'OK  ' : 'FALLA'}  ${label}${ok ? '' : `  (obtenido: ${actual}, esperado: ${expected})`}`);
}

function makeState(board, turn = 'w', castling = {wK:false,wQ:false,bK:false,bQ:false}, ep = null){
  return { board, turn, castling, epTarget: ep, history: [] };
}

/* ---------- 1. Perft ---------- */

function perft(state, depth){
  if(depth === 0) return 1;
  let nodes = 0;
  for(const m of allLegalMoves(state, state.turn)){
    const next = cloneState(state);
    makeMoveRaw(next, m);
    nodes += perft(next, depth - 1);
  }
  return nodes;
}

console.log('\n== Perft desde la posición inicial ==');
const initial = makeState(standardBoard(), 'w', {wK:true,wQ:true,bK:true,bQ:true});
const PERFT_EXPECTED = [20, 400, 8902, 197281];
PERFT_EXPECTED.forEach((expected, i) => {
  check(`perft(${i + 1})`, perft(cloneState(initial), i + 1), expected);
});

/* ---------- 2. Patrones de movimiento ---------- */

console.log('\n== Patrones de movimiento ==');
const dests = (state, r, c) => legalMoves(state, r, c).map(m => sq(m.to.r, m.to.c)).sort().join(' ');

let b = emptyBoard();
b[3][3] = {type:'B', color:'w'}; b[7][4] = {type:'K', color:'w'};
check('alfil en d5 se mueve solo en diagonal',
  dests(makeState(b), 3, 3),
  'a2 a8 b3 b7 c4 c6 e4 e6 f3 f7 g2 g8 h1');

b = emptyBoard();
b[3][3] = {type:'N', color:'w'}; b[7][4] = {type:'K', color:'w'};
check('caballo en d5 salta en L',
  dests(makeState(b), 3, 3),
  'b4 b6 c3 c7 e3 e7 f4 f6');

b = emptyBoard();
b[3][3] = {type:'R', color:'w'}; b[7][4] = {type:'K', color:'w'};
check('torre en d5 se mueve en línea recta',
  dests(makeState(b), 3, 3),
  'a5 b5 c5 d1 d2 d3 d4 d6 d7 d8 e5 f5 g5 h5');

b = emptyBoard();
b[6][4] = {type:'P', color:'w'}; b[5][3] = {type:'P', color:'b'};
b[5][5] = {type:'P', color:'b'}; b[7][0] = {type:'K', color:'w'};
check('peón en e2 avanza recto y captura en diagonal',
  dests(makeState(b), 6, 4),
  'd3 e3 e4 f3');

/* ---------- 3. Puzzles de mate en 1 ---------- */

console.log('\n== Puzzles de mate en 1 ==');

function matesIn1(state){
  const found = [];
  for(const m of allLegalMoves(state, state.turn)){
    const next = cloneState(state);
    makeMoveRaw(next, m);
    if(gameStatus(next) === 'checkmate'){
      found.push(sanFor(state, m, state.board[m.from.r][m.from.c]) + '#');
    }
  }
  return found;
}

const PUZZLES = [
  ['Puzzle 1 (mate de pasillo)', () => {
    const p = emptyBoard();
    p[0][6] = {type:'K', color:'b'};
    p[1][5] = {type:'P', color:'b'}; p[1][6] = {type:'P', color:'b'}; p[1][7] = {type:'P', color:'b'};
    p[7][0] = {type:'R', color:'w'}; p[7][4] = {type:'K', color:'w'};
    return p;
  }, 'Ta8#'],
  ['Puzzle 2 (dama a la última fila)', () => {
    const p = emptyBoard();
    p[0][6] = {type:'K', color:'b'};
    p[1][5] = {type:'P', color:'b'}; p[1][6] = {type:'P', color:'b'}; p[1][7] = {type:'P', color:'b'};
    p[4][3] = {type:'Q', color:'w'}; p[7][4] = {type:'K', color:'w'};
    return p;
  }, 'Dd8#'],
  ['Puzzle 3 (escalera de torres)', () => {
    const p = emptyBoard();
    p[0][7] = {type:'K', color:'b'};
    p[1][0] = {type:'R', color:'w'}; p[7][4] = {type:'R', color:'w'}; p[7][1] = {type:'K', color:'w'};
    return p;
  }, 'Te8#']
];

for(const [label, setup, solution] of PUZZLES){
  const state = makeState(setup());
  check(`${label}: no empieza en jaque`, isInCheck(state, 'b'), false);
  check(`${label}: solución única`, matesIn1(state).join(', '), solution);
}

/* ---------- 4. Jugadas especiales ---------- */

console.log('\n== Jugadas especiales ==');

// Enroque
b = emptyBoard();
b[7][4] = {type:'K', color:'w'}; b[7][0] = {type:'R', color:'w'}; b[7][7] = {type:'R', color:'w'};
b[0][4] = {type:'K', color:'b'}; b[0][0] = {type:'R', color:'b'}; b[0][7] = {type:'R', color:'b'};
let state = makeState(b, 'w', {wK:true, wQ:true, bK:true, bQ:true});
const castles = legalMoves(state, 7, 4).filter(m => m.castle);
check('ambos enroques disponibles', castles.length, 2);
makeMoveRaw(state, castles.find(m => m.castle === 'K'));
check('tras O-O el rey queda en g1', state.board[7][6].type, 'K');
check('tras O-O la torre queda en f1', state.board[7][5].type, 'R');
check('tras O-O la casilla h1 queda vacía', state.board[7][7], null);

// Captura al paso
b = emptyBoard();
b[7][4] = {type:'K', color:'w'}; b[0][4] = {type:'K', color:'b'};
b[6][4] = {type:'P', color:'w'}; b[4][3] = {type:'P', color:'b'};
state = makeState(b);
const twoStep = legalMoves(state, 6, 4).find(m => m.to.r === 4 && m.to.c === 4);
makeMoveRaw(state, twoStep);
check('casilla al paso registrada en e3', sq(state.epTarget.r, state.epTarget.c), 'e3');
const ep = legalMoves(state, 4, 3).find(m => m.enpassant);
check('captura al paso disponible', Boolean(ep), true);
makeMoveRaw(state, ep);
check('el peón capturado al paso desaparece de e4', state.board[4][4], null);

// Coronación
b = emptyBoard();
b[7][4] = {type:'K', color:'w'}; b[0][0] = {type:'K', color:'b'}; b[1][4] = {type:'P', color:'w'};
state = makeState(b);
const promotion = legalMoves(state, 1, 4).find(m => m.promotion);
check('avance a la octava fila marcado como coronación', Boolean(promotion), true);
makeMoveRaw(state, promotion);
check('el peón corona en dama', state.board[0][4].type, 'Q');

/* ---------- 5. El motor ve el mate en 1 ---------- */

console.log('\n== Motor de la computadora ==');
b = emptyBoard();
b[7][6] = {type:'K', color:'w'};
b[6][5] = {type:'P', color:'w'}; b[6][6] = {type:'P', color:'w'}; b[6][7] = {type:'P', color:'w'};
b[0][0] = {type:'R', color:'b'}; b[0][4] = {type:'K', color:'b'};
const mateState = makeState(b, 'b');
for(const level of ['facil', 'medio', 'dificil']){
  const move = chooseAIMove(cloneState(mateState), level);
  const next = cloneState(mateState);
  makeMoveRaw(next, move);
  check(`nivel ${level} encuentra el mate en 1`, gameStatus(next), 'checkmate');
}

// Estabilidad: autopartida sin excepciones
state = makeState(standardBoard(), 'w', {wK:true, wQ:true, bK:true, bQ:true});
let plies = 0, crashed = false;
try {
  while(plies < 40){
    const status = gameStatus(state);
    if(status === 'checkmate' || status === 'stalemate') break;
    const move = chooseAIMove(state, state.turn === 'w' ? 'medio' : 'dificil');
    if(!move) break;
    applyMove(state, move);
    plies++;
  }
} catch(e){
  crashed = true;
  console.error(e);
}
check('autopartida de 40 medias jugadas sin errores', crashed, false);

/* ---------- Resultado ---------- */

console.log('\n' + (failures === 0
  ? 'Todas las pruebas pasaron.'
  : `${failures} prueba(s) fallaron.`));
process.exit(failures === 0 ? 0 : 1);
