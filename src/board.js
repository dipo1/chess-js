import {sideOf} from './engine.js';
import {columnOf, nameOf, rowOf} from './tiles.js';

export const NAMES = {p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king'};

// The selector after each figure keeps phones from drawing it as an emoji.
const FIGURES = {p: '♟\uFE0E', n: '♞\uFE0E', b: '♝\uFE0E', r: '♜\uFE0E', q: '♛\uFE0E', k: '♚\uFE0E'};

export function createPiece(piece) {
    const element = document.createElement('span');
    element.className = `piece ${sideOf(piece) === 'w' ? 'white' : 'black'}`;
    element.textContent = FIGURES[piece.toLowerCase()];
    element.setAttribute('aria-hidden', 'true');
    return element;
}

/** Draws a game on a table with one button in each cell. */
export class Board {
    constructor(table, onPress) {
        this.table = table;
        this.onPress = onPress;
        this.build(false);
    }

    build(isTurned) {
        this.isTurned = isTurned;
        this.buttons = [];
        const body = document.createElement('tbody');
        for (let i = 0; i < 8; i++) {
            const row = body.insertRow();
            for (let j = 0; j < 8; j++) {
                const position = i * 8 + j + 1;
                const tile = isTurned ? 65 - position : position;
                const button = document.createElement('button');
                button.type = 'button';
                button.addEventListener('click', () => this.onPress(tile));
                button.addEventListener('keydown', (e) => this.moveFocus(e, position));
                button.tabIndex = -1;
                this.buttons[tile] = button;
                const cell = row.insertCell();
                cell.className = (rowOf(tile) + columnOf(tile)) % 2 === 0 ? 'light' : 'dark';
                cell.append(button);
            }
        }
        this.buttons[isTurned ? 5 : 61].tabIndex = 0;
        this.table.replaceChildren(body);
    }

    moveFocus(e, position) {
        const change = {ArrowUp: -8, ArrowDown: 8, ArrowLeft: position % 8 === 1 ? 0 : -1, ArrowRight: position % 8 === 0 ? 0 : 1}[e.key];
        if (change === undefined) {
            return;
        }
        e.preventDefault();
        const next = position + change;
        if (next >= 1 && next <= 64) {
            const target = this.buttons[this.isTurned ? 65 - next : next];
            this.buttons.forEach((button) => {
                button.tabIndex = button === target ? 0 : -1;
            });
            target.focus();
        }
    }

    render(game, {isLocked, isTurned, showsNumbers}) {
        if (isTurned !== this.isTurned) {
            this.build(isTurned);
        }
        const {engine, lastMove, selected} = game;
        const targets = new Set(game.getSelectedMoves().map((move) => move.to));
        const playable = new Set(isLocked ? [] : game.moves.map((move) => move.from));
        const checked = engine.isCheck() ? engine.kings[engine.turn] : 0;
        for (let tile = 1; tile <= 64; tile++) {
            const button = this.buttons[tile];
            const piece = engine.tiles[tile];
            const isTarget = targets.has(tile);
            button.className = [
                playable.has(tile) && 'playable',
                tile === selected && 'selected',
                isTarget && (piece === '' ? 'target' : 'target taken'),
                tile === checked && 'checked',
                lastMove && (tile === lastMove.from || tile === lastMove.to) && 'last'
            ].filter(Boolean).join(' ');
            button.dataset.name = showsNumbers ? tile : '';
            button.setAttribute('aria-label', [nameOf(tile), piece === '' ? 'empty' : `${sideOf(piece) === 'w' ? 'white' : 'black'} ${NAMES[piece.toLowerCase()]}`, isTarget && 'can be moved to'].filter(Boolean).join(', '));
            button.setAttribute('aria-pressed', tile === selected);
            if (button.dataset.piece !== piece) {
                button.dataset.piece = piece;
                button.replaceChildren(...(piece === '' ? [] : [createPiece(piece)]));
            }
        }
    }
}
