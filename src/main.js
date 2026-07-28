import {Board, createPiece, NAMES} from './board.js';
import {Game} from './game.js';

const KEY = 'chess-js.v1';
const LEVELS = {
    easy: {depth: 1, blunders: .25},
    medium: {depth: 3, milliseconds: 1200},
    hard: {depth: 12, milliseconds: 2500}
};
const SIDE_NAMES = {w: 'White', b: 'Black'};

const elements = Object.fromEntries(['board', 'status', 'new-game', 'undo', 'numbers', 'compulsory', 'moves', 'promotion', 'side'].map((id) => [id, document.getElementById(id)]));
const settings = {opponent: 'medium', side: 'w', numbers: false, compulsory: false};
const board = new Board(elements.board, press);
const worker = new Worker(new URL('worker.js', import.meta.url), {type: 'module'});
let game = load() ?? new Game({isCaptureCompulsory: settings.compulsory});
/** Ignore stale worker replies. */
let requestId = 0;

function load() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY));
        if (saved) {
            Object.assign(settings, saved.settings);
            return Game.restore({isCaptureCompulsory: saved.isCaptureCompulsory, indexes: saved.indexes});
        }
    } catch (e) {
        console.warn('The saved game could not be read.', e);
    }
    return null;
}

function save() {
    try {
        localStorage.setItem(KEY, JSON.stringify({settings, isCaptureCompulsory: game.engine.isCaptureCompulsory, indexes: game.indexes}));
    } catch (e) {
        console.warn('The game could not be saved.', e);
    }
}

function isComputerTurn() {
    return settings.opponent !== 'person' && game.result === null && game.engine.turn !== settings.side;
}

async function press(tile) {
    if (isComputerTurn() || game.result !== null) {
        return;
    }
    const moves = game.getSelectedMoves().filter((move) => move.to === tile);
    if (moves.length > 0) {
        const played = game;
        const promotion = moves.length > 1 ? await choosePromotion() : undefined;
        const move = moves.find((candidate) => candidate.promotion === promotion);
        if (move && game === played) {
            game.play(game.moves.indexOf(move));
        }
    } else {
        game.select(tile);
    }
    update();
}

/** Return the piece code or an empty string on cancel. */
function choosePromotion() {
    const {promotion} = elements;
    promotion.querySelector('form').replaceChildren(...['q', 'r', 'b', 'n'].map((kind) => {
        const button = document.createElement('button');
        button.value = kind;
        button.setAttribute('aria-label', NAMES[kind]);
        button.append(createPiece(game.engine.turn === 'w' ? kind.toUpperCase() : kind));
        return button;
    }));
    promotion.returnValue = '';
    promotion.showModal();
    return new Promise((resolve) => promotion.addEventListener('close', () => resolve(promotion.returnValue), {once: true}));
}

function update() {
    requestId++;
    const isWaiting = isComputerTurn();
    board.render(game, {
        isLocked: isWaiting || game.result !== null,
        isTurned: settings.opponent !== 'person' && settings.side === 'b',
        showsNumbers: settings.numbers
    });
    elements.status.textContent = getStatus(isWaiting);
    elements.undo.disabled = !canUndo();
    elements.side.disabled = settings.opponent === 'person';
    renderMoves();
    save();
    if (isWaiting) {
        const {engine, indexes} = game;
        worker.postMessage({id: requestId, moves: indexes, isCaptureCompulsory: engine.isCaptureCompulsory, level: LEVELS[settings.opponent]});
    }
}

function getStatus(isWaiting) {
    const {engine, result, moves} = game;
    if (result !== null) {
        return result.winner ? `${SIDE_NAMES[result.winner]} wins by ${result.reason}.` : `Draw: ${result.reason}.`;
    }
    const name = SIDE_NAMES[engine.turn];
    if (isWaiting) {
        return `${name} is thinking...`;
    }
    const mustCapture = engine.isCaptureCompulsory && moves[0].captured !== '';
    return `${name} to move${engine.isCheck() ? ', and in check' : ''}${mustCapture ? ', and must capture' : ''}.`;
}

function renderMoves() {
    const {notation} = game;
    const rows = Array.from({length: Math.ceil(notation.length / 2)}, (_, i) => {
        const row = document.createElement('li');
        row.append(...notation.slice(i * 2, i * 2 + 2).map((text) => {
            const move = document.createElement('span');
            move.textContent = text;
            return move;
        }));
        return row;
    });
    elements.moves.replaceChildren(...rows);
    elements.moves.scrollTop = elements.moves.scrollHeight;
}

/** Against the computer, there has to be a move of one's own to take back. */
function canUndo() {
    return game.indexes.length > (settings.opponent !== 'person' && settings.side === 'b' ? 1 : 0);
}

function start() {
    game = new Game({isCaptureCompulsory: settings.compulsory});
    update();
}

worker.addEventListener('message', ({data: {id, index}}) => {
    if (id === requestId) {
        game.play(index);
        update();
    }
});
worker.addEventListener('error', (e) => {
    console.error(e.message);
    elements.status.textContent = 'The computer cannot play in this browser. Choose "Another person".';
});
elements['new-game'].addEventListener('click', start);
elements.undo.addEventListener('click', () => {
    game.undo();
    if (isComputerTurn()) {
        game.undo();
    }
    update();
});
elements.numbers.checked = settings.numbers;
elements.numbers.addEventListener('change', () => {
    settings.numbers = elements.numbers.checked;
    update();
});
elements.compulsory.checked = settings.compulsory;
elements.compulsory.addEventListener('change', () => {
    settings.compulsory = elements.compulsory.checked;
    start();
});
for (const name of ['opponent', 'side']) {
    document.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
        input.checked = input.value === settings[name];
        input.addEventListener('change', () => {
            settings[name] = input.value;
            update();
        });
    });
}

update();
