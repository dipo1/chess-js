import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chooseMove} from '../src/ai.js';
import {Engine, START} from '../src/engine.js';
import {toNotation} from '../src/notation.js';
import {nameOf, tileOf} from '../src/tiles.js';

function count(engine, depth) {
    const moves = engine.getMoves();
    if (depth === 1) {
        return moves.length;
    }
    return moves.reduce((total, move) => {
        engine.move(move);
        const found = count(engine, depth - 1);
        engine.takeBack();
        return total + found;
    }, 0);
}

function play(engine, ...names) {
    for (const name of names) {
        const move = engine.getMoves().find((candidate) => toNotation(engine, candidate) === name);
        assert.ok(move, `${name} is not possible in ${engine.toFen()}`);
        engine.play(move);
    }
    return engine;
}

// https://www.chessprogramming.org/Perft_Results
const KNOWN = {
    [START]: [20, 400, 8902, 197281],
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1': [48, 2039, 97862],
    '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1': [14, 191, 2812, 43238],
    'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1': [6, 264, 9467],
    'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8': [44, 1486, 62379]
};

for (const [fen, counts] of Object.entries(KNOWN)) {
    test(`finds the published number of positions from ${fen}`, () => {
        const engine = new Engine(fen);
        const before = engine.toFen();
        counts.forEach((expected, i) => assert.equal(count(engine, i + 1), expected));
        assert.equal(engine.toFen(), before);
    });
}

test('names every tile', () => {
    assert.deepEqual([1, 8, 57, 64, 37].map(nameOf), ['a8', 'h8', 'a1', 'h1', 'e4']);
    for (let tile = 1; tile <= 64; tile++) {
        assert.equal(tileOf(nameOf(tile)), tile);
    }
});

test('knows how a game ends', () => {
    assert.deepEqual(play(new Engine(), 'f3', 'e5', 'g4', 'Qh4#').getResult(), {winner: 'b', reason: 'checkmate'});
    assert.equal(new Engine('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').getResult().reason, 'stalemate');
    assert.equal(new Engine('7k/8/6K1/8/8/8/8/R7 w - - 100 90').getResult().reason, '50 moves without a capture or a pawn move');
    assert.equal(new Engine('7k/8/6K1/8/8/8/8/N7 w - - 0 1').getResult().reason, 'too few pieces to win');
    assert.equal(new Engine('7k/8/6K1/8/8/8/8/NN6 w - - 0 1').getResult(), null);
    const shuffle = ['Nf3', 'Nf6', 'Ng1', 'Ng8'];
    assert.equal(play(new Engine(), ...shuffle).getResult(), null);
    assert.equal(play(new Engine(), ...shuffle, ...shuffle).getResult().reason, 'the same position three times');
});

test('writes castling, en passant, promotion and twins as a score sheet does', () => {
    const from = (fen) => {
        const engine = new Engine(fen);
        return engine.getMoves().map((move) => toNotation(engine, move));
    };
    const castling = from('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    assert.ok(castling.includes('O-O') && castling.includes('O-O-O'));
    assert.ok(play(new Engine(), 'e4', 'a6', 'e5', 'd5').getMoves().some((move) => move.capturedAt === tileOf('d5')));
    assert.ok(from('3r3k/4P3/8/8/8/8/8/K7 w - - 0 1').includes('exd8=Q+'));
    const knights = from('7k/8/8/8/8/5N2/8/KN6 w - - 0 1');
    assert.ok(knights.includes('Nbd2') && knights.includes('Nfd2'));
});

test('undoes a whole random game', () => {
    let seed = 7;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const engine = new Engine();
    for (let i = 0; i < 200 && engine.getResult() === null; i++) {
        const moves = engine.getMoves();
        engine.play(moves[Math.floor(random() * moves.length)]);
        assert.equal(new Engine(engine.toFen()).toFen(), engine.toFen());
    }
    while (engine.history.length > 0) {
        engine.undo();
    }
    assert.equal(engine.toFen(), START);
});

test('makes captures compulsory only when asked', () => {
    const fen = '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1';
    assert.ok(new Engine(fen).getMoves().length > 1);
    assert.deepEqual(new Engine(fen, {isCaptureCompulsory: true}).getMoves().map((move) => nameOf(move.to)), ['d5']);
});

test('the computer mates in two, takes what is free and stops in time', () => {
    const mate = new Engine('7k/8/8/8/8/8/R7/1R4K1 w - - 0 1');
    for (let i = 0; i < 3 && mate.getResult() === null; i++) {
        mate.play(chooseMove(mate, {depth: 4}));
    }
    assert.equal(mate.getResult()?.reason, 'checkmate');
    const free = new Engine('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1');
    assert.equal(nameOf(chooseMove(free, {depth: 3}).to), 'd5');
    const engine = new Engine(Object.keys(KNOWN)[1]);
    const before = engine.toFen();
    const start = performance.now();
    assert.ok(chooseMove(engine, {depth: 20, milliseconds: 300}));
    assert.ok(performance.now() - start < 1500);
    assert.equal(engine.toFen(), before);
    assert.equal(engine.positions.length, 1);
});
