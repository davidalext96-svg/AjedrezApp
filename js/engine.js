/**
 * engine.js — Motor de ajedrez
 * Reglas completas: movimientos legales, jaque, jaque mate, ahogado,
 * enroque, captura al paso y coronación. Validado con perft hasta
 * profundidad 4 (20 / 400 / 8.902 / 197.281).
 *
 * Convención del tablero: board[fila][columna], fila 0 = octava fila
 * (lado negro), columna 0 = columna "a".
 */


/* =====================================================================
   MOTOR DE AJEDREZ
   ===================================================================== */
const FILES = ['a','b','c','d','e','f','g','h'];
const GLYPH = { K:'♚', Q:'♛', R:'♜', B:'♝', N:'♞', P:'♟' };
const SAN_ES = { K:'R', Q:'D', R:'T', B:'A', N:'C' };
const KNIGHT_OFF = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const KING_OFF   = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const ROOK_DIRS  = [[-1,0],[1,0],[0,-1],[0,1]];
const BISHOP_DIRS= [[-1,-1],[-1,1],[1,-1],[1,1]];

function inBounds(r,c){ return r>=0 && r<8 && c>=0 && c<8; }
function opp(color){ return color==='w' ? 'b' : 'w'; }
function sq(r,c){ return FILES[c] + (8-r); }

function emptyBoard(){ return Array.from({length:8}, () => Array(8).fill(null)); }

function standardBoard(){
  const b = emptyBoard();
  const back = ['R','N','B','Q','K','B','N','R'];
  for(let c=0;c<8;c++){
    b[0][c] = { type: back[c], color:'b' };
    b[1][c] = { type:'P', color:'b' };
    b[6][c] = { type:'P', color:'w' };
    b[7][c] = { type: back[c], color:'w' };
  }
  return b;
}

function cloneBoard(board){
  return board.map(row => row.map(p => p ? { type:p.type, color:p.color } : null));
}

function kingPos(board, color){
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p = board[r][c];
    if(p && p.type==='K' && p.color===color) return {r,c};
  }
  return null;
}

function isAttacked(board, r, c, byColor){
  // pawns
  const dir = byColor==='w' ? -1 : 1;
  for(const dc of [-1,1]){
    const pr = r - dir, pc = c + dc;
    if(inBounds(pr,pc)){
      const p = board[pr][pc];
      if(p && p.type==='P' && p.color===byColor) return true;
    }
  }
  // knights
  for(const [dr,dc] of KNIGHT_OFF){
    const nr=r+dr, nc=c+dc;
    if(inBounds(nr,nc)){
      const p = board[nr][nc];
      if(p && p.type==='N' && p.color===byColor) return true;
    }
  }
  // king
  for(const [dr,dc] of KING_OFF){
    const nr=r+dr, nc=c+dc;
    if(inBounds(nr,nc)){
      const p = board[nr][nc];
      if(p && p.type==='K' && p.color===byColor) return true;
    }
  }
  // sliding rook/queen
  for(const [dr,dc] of ROOK_DIRS){
    let nr=r+dr, nc=c+dc;
    while(inBounds(nr,nc)){
      const p = board[nr][nc];
      if(p){ if(p.color===byColor && (p.type==='R'||p.type==='Q')) return true; break; }
      nr+=dr; nc+=dc;
    }
  }
  // sliding bishop/queen
  for(const [dr,dc] of BISHOP_DIRS){
    let nr=r+dr, nc=c+dc;
    while(inBounds(nr,nc)){
      const p = board[nr][nc];
      if(p){ if(p.color===byColor && (p.type==='B'||p.type==='Q')) return true; break; }
      nr+=dr; nc+=dc;
    }
  }
  return false;
}

function pseudoMoves(state, r, c){
  const board = state.board;
  const piece = board[r][c];
  if(!piece) return [];
  const color = piece.color, o = opp(color);
  const moves = [];

  if(piece.type==='P'){
    const dir = color==='w' ? -1 : 1;
    const startRow = color==='w' ? 6 : 1;
    const promRow = color==='w' ? 0 : 7;
    const nr = r+dir;
    if(inBounds(nr,c) && !board[nr][c]){
      moves.push({from:{r,c}, to:{r:nr,c}, capture:false, promotion: nr===promRow});
      if(r===startRow){
        const nr2 = r+2*dir;
        if(!board[nr2][c]) moves.push({from:{r,c}, to:{r:nr2,c}, capture:false, twoStep:true});
      }
    }
    for(const dc of [-1,1]){
      const nc=c+dc;
      if(!inBounds(nr,nc)) continue;
      const target = board[nr][nc];
      if(target && target.color===o){
        moves.push({from:{r,c}, to:{r:nr,c:nc}, capture:true, promotion: nr===promRow});
      } else if(state.epTarget && state.epTarget.r===nr && state.epTarget.c===nc){
        moves.push({from:{r,c}, to:{r:nr,c:nc}, capture:true, enpassant:true});
      }
    }
  }
  else if(piece.type==='N'){
    for(const [dr,dc] of KNIGHT_OFF){
      const nr=r+dr, nc=c+dc;
      if(!inBounds(nr,nc)) continue;
      const t = board[nr][nc];
      if(!t || t.color===o) moves.push({from:{r,c}, to:{r:nr,c:nc}, capture:!!t});
    }
  }
  else if(piece.type==='B' || piece.type==='R' || piece.type==='Q'){
    let dirs = [];
    if(piece.type==='B') dirs = BISHOP_DIRS;
    else if(piece.type==='R') dirs = ROOK_DIRS;
    else dirs = BISHOP_DIRS.concat(ROOK_DIRS);
    for(const [dr,dc] of dirs){
      let nr=r+dr, nc=c+dc;
      while(inBounds(nr,nc)){
        const t = board[nr][nc];
        if(!t){ moves.push({from:{r,c}, to:{r:nr,c:nc}, capture:false}); }
        else { if(t.color===o) moves.push({from:{r,c}, to:{r:nr,c:nc}, capture:true}); break; }
        nr+=dr; nc+=dc;
      }
    }
  }
  else if(piece.type==='K'){
    for(const [dr,dc] of KING_OFF){
      const nr=r+dr, nc=c+dc;
      if(!inBounds(nr,nc)) continue;
      const t = board[nr][nc];
      if(!t || t.color===o) moves.push({from:{r,c}, to:{r:nr,c:nc}, capture:!!t});
    }
    const rights = state.castling || {};
    const row = color==='w' ? 7 : 0;
    if(r===row && c===4 && !isAttacked(board, r, c, o)){
      // king-side
      if(rights[color+'K']){
        const rook = board[row][7];
        if(rook && rook.type==='R' && rook.color===color &&
           !board[row][5] && !board[row][6] &&
           !isAttacked(board,row,5,o) && !isAttacked(board,row,6,o)){
          moves.push({from:{r,c}, to:{r:row,c:6}, capture:false, castle:'K'});
        }
      }
      // queen-side
      if(rights[color+'Q']){
        const rook = board[row][0];
        if(rook && rook.type==='R' && rook.color===color &&
           !board[row][1] && !board[row][2] && !board[row][3] &&
           !isAttacked(board,row,3,o) && !isAttacked(board,row,2,o)){
          moves.push({from:{r,c}, to:{r:row,c:2}, capture:false, castle:'Q'});
        }
      }
    }
  }
  return moves;
}

function simulateBoard(board, move){
  const b = cloneBoard(board);
  const piece = b[move.from.r][move.from.c];
  b[move.to.r][move.to.c] = piece;
  b[move.from.r][move.from.c] = null;
  if(move.enpassant) b[move.from.r][move.to.c] = null;
  return b;
}

function legalMoves(state, r, c){
  const piece = state.board[r][c];
  if(!piece || piece.color !== state.turn) return [];
  const pseudo = pseudoMoves(state, r, c);
  const legal = [];
  for(const m of pseudo){
    const simB = simulateBoard(state.board, m);
    const kp = kingPos(simB, piece.color);
    if(kp && !isAttacked(simB, kp.r, kp.c, opp(piece.color))) legal.push(m);
  }
  return legal;
}

function allLegalMoves(state, color){
  const out = [];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p = state.board[r][c];
    if(p && p.color===color) out.push(...legalMoves(state,r,c));
  }
  return out;
}

function isInCheck(state, color){
  const kp = kingPos(state.board, color);
  if(!kp) return false;
  return isAttacked(state.board, kp.r, kp.c, opp(color));
}

function gameStatus(state){
  const moves = allLegalMoves(state, state.turn);
  const check = isInCheck(state, state.turn);
  if(moves.length===0) return check ? 'checkmate' : 'stalemate';
  return check ? 'check' : 'normal';
}

function sanFor(state, move, piece, capturedRook){
  if(move.castle==='K') return 'O-O';
  if(move.castle==='Q') return 'O-O-O';
  const letter = piece.type==='P' ? '' : SAN_ES[piece.type];
  const fromFile = (piece.type==='P' && move.capture) ? FILES[move.from.c] : '';
  const cap = move.capture ? 'x' : '';
  const dest = sq(move.to.r, move.to.c);
  const promo = move.promotion ? '=D' : '';
  return letter + fromFile + cap + dest + promo;
}

function makeMoveRaw(state, move){
  const board = state.board;
  const piece = board[move.from.r][move.from.c];
  const color = piece.color;
  const captured = board[move.to.r][move.to.c];

  board[move.to.r][move.to.c] = piece;
  board[move.from.r][move.from.c] = null;

  if(move.enpassant) board[move.from.r][move.to.c] = null;
  if(move.promotion) board[move.to.r][move.to.c] = { type:'Q', color:color };
  if(move.castle==='K'){ const row=move.to.r; board[row][5]=board[row][7]; board[row][7]=null; }
  if(move.castle==='Q'){ const row=move.to.r; board[row][3]=board[row][0]; board[row][0]=null; }

  if(!state.castling) state.castling = {wK:false,wQ:false,bK:false,bQ:false};
  if(piece.type==='K'){ state.castling[color+'K']=false; state.castling[color+'Q']=false; }
  if(piece.type==='R'){
    if(color==='w'){ if(move.from.r===7&&move.from.c===0) state.castling.wQ=false; if(move.from.r===7&&move.from.c===7) state.castling.wK=false; }
    else { if(move.from.r===0&&move.from.c===0) state.castling.bQ=false; if(move.from.r===0&&move.from.c===7) state.castling.bK=false; }
  }
  if(captured && captured.type==='R'){
    if(captured.color==='w'){ if(move.to.r===7&&move.to.c===0) state.castling.wQ=false; if(move.to.r===7&&move.to.c===7) state.castling.wK=false; }
    else { if(move.to.r===0&&move.to.c===0) state.castling.bQ=false; if(move.to.r===0&&move.to.c===7) state.castling.bK=false; }
  }

  state.epTarget = move.twoStep ? { r:(move.from.r+move.to.r)/2, c:move.to.c } : null;
  state.turn = opp(color);
}

function applyMove(state, move){
  const piece = state.board[move.from.r][move.from.c];
  let san = sanFor(state, move, piece);
  makeMoveRaw(state, move);
  const status = gameStatus(state);
  if(status==='check') san += '+';
  if(status==='checkmate') san += '#';
  state.history.push(san);
  return status;
}

/* =====================================================================
   MOTOR DE LA COMPUTADORA
   ===================================================================== */
const PIECE_VALUE = { P:100, N:320, B:330, R:500, Q:900, K:20000 };

const PST = {
  P:[  0,  0,  0,  0,  0,  0,  0,  0,
      50, 50, 50, 50, 50, 50, 50, 50,
      10, 10, 20, 30, 30, 20, 10, 10,
       5,  5, 10, 25, 25, 10,  5,  5,
       0,  0,  0, 20, 20,  0,  0,  0,
       5, -5,-10,  0,  0,-10, -5,  5,
       5, 10, 10,-20,-20, 10, 10,  5,
       0,  0,  0,  0,  0,  0,  0,  0],
  N:[-50,-40,-30,-30,-30,-30,-40,-50,
     -40,-20,  0,  0,  0,  0,-20,-40,
     -30,  0, 10, 15, 15, 10,  0,-30,
     -30,  5, 15, 20, 20, 15,  5,-30,
     -30,  0, 15, 20, 20, 15,  0,-30,
     -30,  5, 10, 15, 15, 10,  5,-30,
     -40,-20,  0,  5,  5,  0,-20,-40,
     -50,-40,-30,-30,-30,-30,-40,-50],
  B:[-20,-10,-10,-10,-10,-10,-10,-20,
     -10,  0,  0,  0,  0,  0,  0,-10,
     -10,  0,  5, 10, 10,  5,  0,-10,
     -10,  5,  5, 10, 10,  5,  5,-10,
     -10,  0, 10, 10, 10, 10,  0,-10,
     -10, 10, 10, 10, 10, 10, 10,-10,
     -10,  5,  0,  0,  0,  0,  5,-10,
     -20,-10,-10,-10,-10,-10,-10,-20],
  R:[  0,  0,  0,  0,  0,  0,  0,  0,
       5, 10, 10, 10, 10, 10, 10,  5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
       0,  0,  0,  5,  5,  0,  0,  0],
  Q:[-20,-10,-10, -5, -5,-10,-10,-20,
     -10,  0,  0,  0,  0,  0,  0,-10,
     -10,  0,  5,  5,  5,  5,  0,-10,
      -5,  0,  5,  5,  5,  5,  0, -5,
       0,  0,  5,  5,  5,  5,  0, -5,
     -10,  5,  5,  5,  5,  5,  0,-10,
     -10,  0,  5,  0,  0,  0,  0,-10,
     -20,-10,-10, -5, -5,-10,-10,-20],
  K:[-30,-40,-40,-50,-50,-40,-40,-30,
     -30,-40,-40,-50,-50,-40,-40,-30,
     -30,-40,-40,-50,-50,-40,-40,-30,
     -30,-40,-40,-50,-50,-40,-40,-30,
     -20,-30,-30,-40,-40,-30,-30,-20,
     -10,-20,-20,-20,-20,-20,-20,-10,
      20, 20,  0,  0,  0,  0, 20, 20,
      20, 30, 10,  0,  0, 10, 30, 20]
};

function cloneState(s){
  return {
    board: cloneBoard(s.board),
    turn: s.turn,
    castling: { ...s.castling },
    epTarget: s.epTarget ? { ...s.epTarget } : null,
    history: []
  };
}

// Puntuación positiva = ventaja de las blancas
function evaluate(state){
  let score = 0;
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p = state.board[r][c];
    if(!p) continue;
    const idx = p.color==='w' ? r*8+c : (7-r)*8+c;
    const val = PIECE_VALUE[p.type] + PST[p.type][idx];
    score += p.color==='w' ? val : -val;
  }
  return score;
}

function orderMoves(state, moves){
  return moves.slice().sort((a,b) => {
    const av = a.capture ? (PIECE_VALUE[(state.board[a.to.r][a.to.c]||{type:'P'}).type] || 0) : 0;
    const bv = b.capture ? (PIECE_VALUE[(state.board[b.to.r][b.to.c]||{type:'P'}).type] || 0) : 0;
    return bv - av;
  });
}

function negamax(state, depth, alpha, beta){
  const moves = allLegalMoves(state, state.turn);
  if(moves.length === 0){
    if(isInCheck(state, state.turn)) return -100000 - depth; // recibir mate: peor cuanto antes
    return 0; // ahogado
  }
  if(depth <= 0) return evaluate(state) * (state.turn === 'w' ? 1 : -1);
  for(const m of orderMoves(state, moves)){
    const ns = cloneState(state);
    makeMoveRaw(ns, m);
    const s = -negamax(ns, depth - 1, -beta, -alpha);
    if(s > alpha) alpha = s;
    if(alpha >= beta) break;
  }
  return alpha;
}

function chooseAIMove(state, level){
  const moves = allLegalMoves(state, state.turn);
  if(moves.length === 0) return null;

  // Fácil: aleatorio, pero remata si ve mate en 1
  if(level === 'facil'){
    for(const m of moves){
      const ns = cloneState(state); makeMoveRaw(ns, m);
      if(gameStatus(ns) === 'checkmate') return m;
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = level === 'dificil' ? 3 : 2;
  let best = [], bestScore = -Infinity;
  for(const m of orderMoves(state, moves)){
    const ns = cloneState(state);
    makeMoveRaw(ns, m);
    let score = -negamax(ns, depth - 1, -Infinity, Infinity);
    if(level === 'medio') score += Math.random() * 30; // algo de imprecisión humana
    if(score > bestScore + 0.001){ bestScore = score; best = [m]; }
    else if(Math.abs(score - bestScore) <= 0.001){ best.push(m); }
  }
  return best[Math.floor(Math.random() * best.length)];
}


/* ---------------------------------------------------------------------
   API pública del motor.
   Los <script> clásicos comparten el ámbito léxico global, pero exponerla
   de forma explícita hace la dependencia visible y permite probarla.
   --------------------------------------------------------------------- */
if(typeof window !== 'undefined'){
  Object.assign(window, {
    FILES, GLYPH, SAN_ES,
    emptyBoard, standardBoard, cloneBoard, cloneState,
    sq, opp, inBounds, kingPos, isAttacked,
    pseudoMoves, legalMoves, allLegalMoves,
    isInCheck, gameStatus, sanFor,
    makeMoveRaw, applyMove,
    evaluate, negamax, chooseAIMove
  });
}
