import {Engine, sideOf, START} from './engine.js';
import {toNotation} from './notation.js';

/** One game. A move is remembered by its place in the list of possible moves, which is enough to play it again. */
export class Game {
    constructor({isCaptureCompulsory = false} = {}) {
        this.engine = new Engine(START, {isCaptureCompulsory});
        this.indexes = [];
        this.notation = [];
        this.selected = 0;
        this.refresh();
    }

    /** `null` when what was saved makes no sense. */
    static restore({isCaptureCompulsory, indexes}) {
        const game = new Game({isCaptureCompulsory});
        for (const index of indexes) {
            if (!game.moves[index]) {
                return null;
            }
            game.play(index);
        }
        return game;
    }

    refresh() {
        this.selected = 0;
        this.moves = this.engine.getMoves();
        this.result = this.engine.getResult();
    }

    get lastMove() {
        return this.engine.history.at(-1)?.move;
    }

    select(tile) {
        const piece = this.engine.tiles[tile];
        this.selected = piece !== '' && sideOf(piece) === this.engine.turn && tile !== this.selected ? tile : 0;
    }

    getSelectedMoves() {
        return this.moves.filter((move) => move.from === this.selected);
    }

    play(index) {
        const move = this.moves[index];
        this.notation.push(toNotation(this.engine, move));
        this.indexes.push(index);
        this.engine.play(move);
        this.refresh();
    }

    undo() {
        this.engine.undo();
        this.indexes.pop();
        this.notation.pop();
        this.refresh();
    }
}
