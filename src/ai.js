const VALUES = {p: 100, n: 320, b: 330, r: 500, q: 900, k: 0};
const MATE = 100_000;

/** Bonuses for each tile, as white sees the board. Black reads them upside down. */
const PLACES = {
    p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20]
};

/** Without queens and rooks, the king belongs in the middle. */
const KING_AT_THE_END = Array.from({length: 64}, (_, i) => 30 - 10 * Math.floor(Math.abs(i % 8 - 3.5) + Math.abs(Math.floor(i / 8) - 3.5)));

const PIECE_SCORES = {};
for (const kind of Object.keys(VALUES)) {
    // Upside down, tile 1 changes places with tile 57: the row turns, and the column stays.
    PIECE_SCORES[kind.toUpperCase()] = [0, ...PLACES[kind].map((bonus) => VALUES[kind] + bonus)];
    PIECE_SCORES[kind] = [0, ...PLACES[kind].map((_, i) => -(VALUES[kind] + PLACES[kind][i ^ 56]))];
}

/** Hundredths of a pawn, for the side to move. */
export function evaluate(engine) {
    let score = 0;
    let heavyPieces = 0;
    for (let tile = 1; tile <= 64; tile++) {
        const piece = engine.tiles[tile];
        if (piece !== '' && piece !== 'K' && piece !== 'k') {
            score += PIECE_SCORES[piece][tile];
            heavyPieces += 'QqRr'.includes(piece) ? 1 : 0;
        }
    }
    const {w, b} = engine.kings;
    score += heavyPieces < 3 ? KING_AT_THE_END[w - 1] - KING_AT_THE_END[b - 1] : PIECE_SCORES.K[w] + PIECE_SCORES.k[b];
    return engine.turn === 'w' ? score : -score;
}

class OutOfTime extends Error {}

/** Looks deeper one move at a time, until the depth or the time is reached. */
export function chooseMove(engine, {depth, milliseconds = Infinity, blunders = 0, random = Math.random}) {
    const moves = order(engine.getMoves());
    if (moves.length === 1 || random() < blunders) {
        return moves[Math.floor(random() * moves.length)];
    }
    const deadline = performance.now() + milliseconds;
    const played = engine.history.length;
    let best = moves[0];
    try {
        for (let i = 1; i <= depth; i++) {
            let alpha = -Infinity;
            let found = best;
            // The best of the last round first: it leaves the least to look at.
            for (const move of [best, ...moves.filter((other) => other !== best)]) {
                engine.play(move);
                const score = -search(engine, i - 1, -Infinity, -alpha, 1, deadline);
                engine.undo();
                if (score > alpha) {
                    alpha = score;
                    found = move;
                }
            }
            best = found;
            if (alpha > MATE - 100) {
                break;
            }
        }
    } catch (e) {
        if (!(e instanceof OutOfTime)) {
            throw e;
        }
        while (engine.history.length > played) {
            engine.undo();
        }
    }
    return best;
}

function search(engine, depth, alpha, beta, distance, deadline) {
    if (performance.now() > deadline) {
        throw new OutOfTime();
    }
    // Going back to a position is as good as a draw.
    if (engine.halfMoves >= 100 || engine.positions.lastIndexOf(engine.positions.at(-1), -2) !== -1 && engine.halfMoves >= 4) {
        return 0;
    }
    const moves = engine.getMoves();
    if (moves.length === 0) {
        return engine.isCheck() ? distance - MATE : 0;
    }
    if (depth <= 0) {
        return settle(engine, moves, alpha, beta, distance, deadline);
    }
    for (const move of order(moves)) {
        engine.play(move);
        const score = -search(engine, depth - 1, -beta, -alpha, distance + 1, deadline);
        engine.undo();
        if (score >= beta) {
            return score;
        }
        alpha = Math.max(alpha, score);
    }
    return alpha;
}

/** Plays the captures out, so that no position is judged in the middle of an exchange. */
function settle(engine, moves, alpha, beta, distance, deadline) {
    const score = evaluate(engine);
    const captures = moves.filter((move) => move.captured !== '' || move.promotion === 'q');
    // Whoever has to take cannot stand still.
    const isForced = engine.isCaptureCompulsory && captures.length > 0;
    if (!isForced) {
        if (score >= beta) {
            return score;
        }
        alpha = Math.max(alpha, score);
    }
    if (distance > 12) {
        return Math.max(alpha, score);
    }
    for (const move of order(captures)) {
        engine.play(move);
        const next = engine.getMoves();
        const answer = next.length === 0 ? (engine.isCheck() ? distance + 1 - MATE : 0) : settle(engine, next, -beta, -alpha, distance + 1, deadline);
        engine.undo();
        if (-answer >= beta) {
            return -answer;
        }
        alpha = Math.max(alpha, -answer);
    }
    return alpha;
}

/** The most valuable piece taken by the least valuable one first. */
function order(moves) {
    const worthOf = ({piece, captured, promotion}) => (captured === '' ? 0 : 10 * VALUES[captured.toLowerCase()] - VALUES[piece.toLowerCase()] + 1000) + (promotion ? VALUES[promotion] : 0);
    return moves.map((move) => ({move, worth: worthOf(move)})).sort((first, second) => second.worth - first.worth).map(({move}) => move);
}
