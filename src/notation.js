import {nameOf} from './tiles.js';

/** Format standard algebraic notation without changing the position. */
export function toNotation(engine, move) {
    const {from, to, piece, captured, promotion, castling} = move;
    const kind = piece.toUpperCase();
    let text;
    if (castling) {
        text = to > from ? 'O-O' : 'O-O-O';
    } else {
        const target = (captured === '' ? '' : 'x') + nameOf(to);
        if (kind === 'P') {
            text = (captured === '' ? '' : nameOf(from)[0]) + target + (promotion ? '=' + promotion.toUpperCase() : '');
        } else {
            text = kind + getOrigin(engine, move) + target;
        }
    }
    engine.play(move);
    const suffix = engine.isCheck() ? (engine.getMoves().length === 0 ? '#' : '+') : '';
    engine.undo();
    return text + suffix;
}

/** Disambiguate the starting square. */
function getOrigin(engine, {from, to, piece}) {
    const twins = engine.getMoves().filter((move) => move.piece === piece && move.to === to && move.from !== from).map((move) => nameOf(move.from));
    const [column, row] = nameOf(from);
    if (twins.length === 0) {
        return '';
    }
    if (twins.every((twin) => twin[0] !== column)) {
        return column;
    }
    return twins.every((twin) => twin[1] !== row) ? row : column + row;
}
