// The computer thinks here, so that the page never freezes.
import {chooseMove} from './ai.js';
import {Engine} from './engine.js';

addEventListener('message', ({data: {id, moves, isCaptureCompulsory, level}}) => {
    const engine = new Engine(undefined, {isCaptureCompulsory});
    // Played again from the start, for the draw by repetition to be seen coming.
    moves.forEach((index) => engine.play(engine.getMoves()[index]));
    const chosen = chooseMove(engine, level);
    postMessage({id, index: engine.getMoves().findIndex(({from, to, promotion}) => from === chosen.from && to === chosen.to && promotion === chosen.promotion)});
});
