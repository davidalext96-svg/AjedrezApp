/**
 * tests/ui-smoke.js — Prueba de humo de la interfaz con un DOM simulado.
 * Requiere jsdom:  npm install
 * Ejecutar con:    node tests/ui-smoke.js
 *
 * Carga index.html y los tres scripts por separado (igual que el navegador)
 * y comprueba que los diez tableros se rendericen, que un puzzle se resuelva,
 * que la computadora responda y que el progreso se guarde.
 */

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
process.chdir(path.join(__dirname, '..'));
const dom = new JSDOM(fs.readFileSync('index.html','utf8'), { runScripts:'outside-only', url:'http://localhost/' });
const w = dom.window;
// Cada archivo en su propio eval: replica <script> separados y comprueba
// que las dependencias explícitas via window funcionan.
['js/engine.js','js/ui.js','js/app.js'].forEach(f => w.eval(fs.readFileSync(f,'utf8')));

const d = w.document;
let fails = 0;
const ck = (l,a,e)=>{const ok=String(a)===String(e); if(!ok)fails++; console.log(`${ok?'OK   ':'FALLA'} ${l}${ok?'':`  (${a} vs ${e})`}`);};

ck('secciones de nivel', d.querySelectorAll('section.level').length, 5);
ck('pestañas de navegación', d.querySelectorAll('#levelNav button').length, 5);
['board-pattern','board-free','board-castle','board-enpassant','board-promotion',
 'board-puzzle1','board-puzzle2','board-puzzle3','board-final','board-ai']
 .forEach(id => ck(`tablero ${id}`, d.getElementById(id).querySelectorAll('.sq').length, 64));
ck('preguntas del cuestionario', d.querySelectorAll('#quiz .quiz-q').length, 6);
ck('32 piezas en la partida vs. computadora', d.getElementById('board-ai').querySelectorAll('.piece').length, 32);
ck('botón de instalación oculto al inicio', d.getElementById('installBtn').hidden, true);

// Cambio de pestaña
d.querySelector('#levelNav button[data-level="jugar"]').click();
ck('pestaña "jugar" activa', d.getElementById('jugar').classList.contains('active'), true);
ck('pestaña guardada', JSON.parse(w.localStorage.getItem('ajedrez-desde-cero:v1')).tab, 'jugar');

// Puzzle: jugar la solución Ta8#
w.handleClick('board-puzzle1', 7, 0);
w.handleClick('board-puzzle1', 0, 0);
ck('puzzle 1 resuelto con Ta8#', w.BOARDS['board-puzzle1'].solved, true);

// Partida contra la computadora
const ai = w.BOARDS['board-ai'];
w.handleClick('board-ai', 6, 4);
ck('jugadas legales del peón e2', ai.legal.length, 2);
w.handleClick('board-ai', 4, 4);
ck('historial tras la jugada del jugador', ai.state.history.join(' '), 'e4');
ck('la computadora empieza a pensar', ai.thinking, true);

setTimeout(()=>{
  ck('la computadora respondió', ai.state.history.length, 2);
  ck('turno devuelto al jugador', ai.state.turn, 'w');
  const saved = JSON.parse(w.localStorage.getItem('ajedrez-desde-cero:v1'));
  ck('partida guardada en localStorage', saved.game.history.join(' '), ai.state.history.join(' '));
  console.log('\nJugadas:', ai.state.history.join(' '));
  console.log('Estado en pantalla:', d.getElementById('board-ai-status').textContent);
  console.log(fails===0 ? '\nInterfaz: todas las comprobaciones pasaron.' : `\n${fails} fallo(s).`);
  process.exit(fails===0?0:1);
},1200);
