// The board is one list of tiles, 1 to 64, read like a page: 1 is a8, 8 is h8 and 64 is h1.
// Tile numbers run on from one row to the next, so the edges have to be listed.
const range = (start, end, step) => Array.from({length: Math.floor((end - start) / step) + 1}, (_, i) => start + i * step);

const NONE = new Set();
const LEFT = new Set(range(1, 57, 8));
const RIGHT = new Set(range(8, 64, 8));
const LEFT_TWO = new Set([...LEFT, ...range(2, 58, 8)]);
const RIGHT_TWO = new Set([...RIGHT, ...range(7, 63, 8)]);

/** What a step adds to the tile, and the tiles it cannot be taken from. */
const STRAIGHT = [[-8, NONE], [8, NONE], [-1, LEFT], [1, RIGHT]];
const DIAGONAL = [[-9, LEFT], [7, LEFT], [-7, RIGHT], [9, RIGHT]];
const JUMP = [[-17, LEFT], [15, LEFT], [-15, RIGHT], [17, RIGHT], [-10, LEFT_TWO], [6, LEFT_TWO], [-6, RIGHT_TWO], [10, RIGHT_TWO]];

/** The tile a step leads to, or 0 when it leaves the board. */
function step(tile, [change, edge]) {
    const next = tile + change;
    return edge.has(tile) || next < 1 || next > 64 ? 0 : next;
}

function ray(tile, direction) {
    const tiles = [];
    for (let next = step(tile, direction); next !== 0; next = step(next, direction)) {
        tiles.push(next);
    }
    return tiles;
}

/** One entry for each tile; 0 is not a tile. */
const forEachTile = (make) => [[], ...range(1, 64, 1).map((tile) => make(tile))];
const steps = (directions) => forEachTile((tile) => directions.map((direction) => step(tile, direction)).filter((next) => next !== 0));
const rays = (directions) => forEachTile((tile) => directions.map((direction) => ray(tile, direction)).filter((tiles) => tiles.length > 0));

export const KNIGHT_STEPS = steps(JUMP);
export const KING_STEPS = steps([...STRAIGHT, ...DIAGONAL]);
export const STRAIGHT_RAYS = rays(STRAIGHT);
export const DIAGONAL_RAYS = rays(DIAGONAL);
export const PAWN_CAPTURES = {
    w: steps([[-9, LEFT], [-7, RIGHT]]),
    b: steps([[7, LEFT], [9, RIGHT]])
};

/** 1 is the row at the top, and the eighth rank. */
export const rowOf = (tile) => Math.ceil(tile / 8);
export const columnOf = (tile) => (tile - 1) % 8 + 1;
export const nameOf = (tile) => 'abcdefgh'[columnOf(tile) - 1] + (9 - rowOf(tile));
export const tileOf = (name) => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]) + 1;
