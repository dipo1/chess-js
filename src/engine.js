import {DIAGONAL_RAYS, KING_STEPS, KNIGHT_STEPS, nameOf, PAWN_CAPTURES, rowOf, STRAIGHT_RAYS, tileOf} from './tiles.js';

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const PROMOTIONS = ['q', 'r', 'b', 'n'];

/** Where the king and the rook go, and which tiles have to be empty or safe. */
const CASTLINGS = {
    w: [
        {right: 'K', from: 61, to: 63, rookFrom: 64, rookTo: 62, empty: [62, 63], safe: [61, 62, 63]},
        {right: 'Q', from: 61, to: 59, rookFrom: 57, rookTo: 60, empty: [58, 59, 60], safe: [61, 60, 59]}
    ],
    b: [
        {right: 'k', from: 5, to: 7, rookFrom: 8, rookTo: 6, empty: [6, 7], safe: [5, 6, 7]},
        {right: 'q', from: 5, to: 3, rookFrom: 1, rookTo: 4, empty: [2, 3, 4], safe: [5, 4, 3]}
    ]
};

/** A move from or to one of these ends the rights that need it. */
const RIGHTS_LOST = {1: 'q', 5: 'kq', 8: 'k', 57: 'Q', 61: 'KQ', 64: 'K'};

export const sideOf = (piece) => piece < 'a' ? 'w' : 'b';
export const otherSide = (side) => side === 'w' ? 'b' : 'w';

/** The rules. Pieces are letters as in FEN: capitals are white, and an empty tile is an empty string. */
export class Engine {
    constructor(fen = START, {isCaptureCompulsory = false} = {}) {
        const [rows, turn, rights, enPassant, halfMoves, fullMoves] = fen.trim().split(/\s+/);
        this.tiles = ['', ...rows.replaceAll('/', '').replace(/\d/g, (count) => ' '.repeat(Number(count)))].map((piece) => piece.trim());
        this.turn = turn;
        this.rights = rights === '-' ? '' : rights;
        this.enPassant = enPassant === '-' ? 0 : tileOf(enPassant);
        this.halfMoves = Number(halfMoves ?? 0);
        this.fullMoves = Number(fullMoves ?? 1);
        this.isCaptureCompulsory = isCaptureCompulsory;
        this.kings = {w: this.tiles.indexOf('K'), b: this.tiles.indexOf('k')};
        this.history = [];
        this.positions = [this.getPosition()];
    }

    getMoves() {
        const side = this.turn;
        const moves = this.getCandidates().filter((move) => {
            this.move(move);
            const isSafe = !this.isAttacked(this.kings[side], otherSide(side));
            this.takeBack();
            return isSafe;
        });
        const captures = this.isCaptureCompulsory ? moves.filter((move) => move.captured !== '') : [];
        return captures.length > 0 ? captures : moves;
    }

    /** Every move the pieces can make, even those that leave the king in check. */
    getCandidates() {
        const moves = [];
        for (let tile = 1; tile <= 64; tile++) {
            const piece = this.tiles[tile];
            if (piece === '' || sideOf(piece) !== this.turn) {
                continue;
            }
            switch (piece.toLowerCase()) {
                case 'p':
                    this.addPawnMoves(moves, tile, piece);
                    break;
                case 'n':
                    this.addSteps(moves, tile, piece, KNIGHT_STEPS[tile]);
                    break;
                case 'b':
                    this.addRays(moves, tile, piece, DIAGONAL_RAYS[tile]);
                    break;
                case 'r':
                    this.addRays(moves, tile, piece, STRAIGHT_RAYS[tile]);
                    break;
                case 'q':
                    this.addRays(moves, tile, piece, STRAIGHT_RAYS[tile]);
                    this.addRays(moves, tile, piece, DIAGONAL_RAYS[tile]);
                    break;
                case 'k':
                    this.addSteps(moves, tile, piece, KING_STEPS[tile]);
                    this.addCastlings(moves, piece);
                    break;
            }
        }
        return moves;
    }

    addSteps(moves, from, piece, targets) {
        for (const to of targets) {
            const captured = this.tiles[to];
            if (captured === '' || sideOf(captured) !== this.turn) {
                moves.push({from, to, piece, captured});
            }
        }
    }

    addRays(moves, from, piece, rays) {
        for (const ray of rays) {
            for (const to of ray) {
                const captured = this.tiles[to];
                if (captured === '' || sideOf(captured) !== this.turn) {
                    moves.push({from, to, piece, captured});
                }
                if (captured !== '') {
                    break;
                }
            }
        }
    }

    addPawnMoves(moves, from, piece) {
        const forward = this.turn === 'w' ? -8 : 8;
        const isAtStart = rowOf(from) === (this.turn === 'w' ? 7 : 2);
        const add = (to, captured) => {
            const row = rowOf(to);
            if (row === 1 || row === 8) {
                PROMOTIONS.forEach((promotion) => moves.push({from, to, piece, captured, promotion}));
            } else {
                moves.push({from, to, piece, captured});
            }
        };
        if (this.tiles[from + forward] === '') {
            add(from + forward, '');
            if (isAtStart && this.tiles[from + 2 * forward] === '') {
                moves.push({from, to: from + 2 * forward, piece, captured: ''});
            }
        }
        for (const to of PAWN_CAPTURES[this.turn][from]) {
            const captured = this.tiles[to];
            if (captured !== '' && sideOf(captured) !== this.turn) {
                add(to, captured);
            } else if (to === this.enPassant) {
                moves.push({from, to, piece, captured: this.turn === 'w' ? 'p' : 'P', capturedAt: to - forward});
            }
        }
    }

    addCastlings(moves, piece) {
        for (const castling of CASTLINGS[this.turn]) {
            const {right, from, to, empty, safe} = castling;
            if (this.rights.includes(right) && empty.every((tile) => this.tiles[tile] === '') && !safe.some((tile) => this.isAttacked(tile, otherSide(this.turn)))) {
                moves.push({from, to, piece, captured: '', castling});
            }
        }
    }

    /** Looks from the tile outwards, for a piece that could reach it. */
    isAttacked(tile, side) {
        const toPiece = (letter) => side === 'w' ? letter.toUpperCase() : letter;
        const [pawn, knight, bishop, rook, queen, king] = ['p', 'n', 'b', 'r', 'q', 'k'].map(toPiece);
        const isSeen = (rays, piece) => rays.some((ray) => {
            const found = ray.find((next) => this.tiles[next] !== '');
            return found !== undefined && (this.tiles[found] === piece || this.tiles[found] === queen);
        });
        return PAWN_CAPTURES[otherSide(side)][tile].some((from) => this.tiles[from] === pawn)
            || KNIGHT_STEPS[tile].some((from) => this.tiles[from] === knight)
            || KING_STEPS[tile].some((from) => this.tiles[from] === king)
            || isSeen(DIAGONAL_RAYS[tile], bishop)
            || isSeen(STRAIGHT_RAYS[tile], rook);
    }

    isCheck() {
        return this.isAttacked(this.kings[this.turn], otherSide(this.turn));
    }

    play(move) {
        this.move(move);
        this.positions.push(this.getPosition());
    }

    undo() {
        this.positions.pop();
        this.takeBack();
    }

    /** Changes the board without recording the position, for trying a move out. */
    move(move) {
        const {from, to, piece, captured, promotion, castling, capturedAt} = move;
        this.history.push({move, rights: this.rights, enPassant: this.enPassant, halfMoves: this.halfMoves});
        this.tiles[from] = '';
        if (capturedAt) {
            this.tiles[capturedAt] = '';
        }
        this.tiles[to] = promotion ? (this.turn === 'w' ? promotion.toUpperCase() : promotion) : piece;
        if (castling) {
            this.tiles[castling.rookTo] = this.tiles[castling.rookFrom];
            this.tiles[castling.rookFrom] = '';
        }
        const isPawn = piece === 'P' || piece === 'p';
        if (piece === 'K' || piece === 'k') {
            this.kings[this.turn] = to;
        }
        if (this.rights !== '') {
            const lost = (RIGHTS_LOST[from] ?? '') + (RIGHTS_LOST[to] ?? '');
            if (lost !== '') {
                this.rights = [...this.rights].filter((right) => !lost.includes(right)).join('');
            }
        }
        // Only counts when a pawn stands ready to take.
        const passed = (from + to) / 2;
        const enemyPawn = this.turn === 'w' ? 'p' : 'P';
        this.enPassant = isPawn && Math.abs(to - from) === 16 && PAWN_CAPTURES[this.turn][passed].some((tile) => this.tiles[tile] === enemyPawn) ? passed : 0;
        this.halfMoves = isPawn || captured !== '' ? 0 : this.halfMoves + 1;
        if (this.turn === 'b') {
            this.fullMoves++;
        }
        this.turn = otherSide(this.turn);
    }

    takeBack() {
        const {move: {from, to, piece, captured, castling, capturedAt}, rights, enPassant, halfMoves} = this.history.pop();
        this.turn = otherSide(this.turn);
        this.tiles[to] = capturedAt ? '' : captured;
        if (capturedAt) {
            this.tiles[capturedAt] = captured;
        }
        this.tiles[from] = piece;
        if (castling) {
            this.tiles[castling.rookFrom] = this.tiles[castling.rookTo];
            this.tiles[castling.rookTo] = '';
        }
        if (piece === 'K' || piece === 'k') {
            this.kings[this.turn] = from;
        }
        if (this.turn === 'b') {
            this.fullMoves--;
        }
        Object.assign(this, {rights, enPassant, halfMoves});
    }

    /** `null` while the game goes on. */
    getResult() {
        if (this.getMoves().length === 0) {
            return this.isCheck() ? {winner: otherSide(this.turn), reason: 'checkmate'} : {winner: null, reason: 'stalemate'};
        }
        if (this.halfMoves >= 100) {
            return {winner: null, reason: '50 moves without a capture or a pawn move'};
        }
        if (this.positions.filter((position) => position === this.positions.at(-1)).length >= 3) {
            return {winner: null, reason: 'the same position three times'};
        }
        return this.isMaterialInsufficient() ? {winner: null, reason: 'too few pieces to win'} : null;
    }

    /** Bare kings, one knight or bishop, or bishops that all stand on one colour. */
    isMaterialInsufficient() {
        const others = [];
        for (let tile = 1; tile <= 64; tile++) {
            const kind = this.tiles[tile].toLowerCase();
            if (kind !== '' && kind !== 'k') {
                others.push({kind, shade: (rowOf(tile) + tile) % 2});
            }
        }
        return others.length <= 1 && others.every(({kind}) => kind === 'n' || kind === 'b')
            || others.every(({kind, shade}) => kind === 'b' && shade === others[0].shade);
    }

    /** What has to be the same for a position to count as repeated. */
    getPosition() {
        const rows = Array.from({length: 8}, (_, i) => this.tiles.slice(i * 8 + 1, i * 8 + 9).map((piece) => piece || ' ').join('').replace(/ +/g, (gap) => gap.length));
        return `${rows.join('/')} ${this.turn} ${this.rights || '-'} ${this.enPassant ? nameOf(this.enPassant) : '-'}`;
    }

    toFen() {
        return `${this.getPosition()} ${this.halfMoves} ${this.fullMoves}`;
    }
}
