# chess-js

Chess in plain JavaScript on an HTML `<table>`. No dependencies and no build step.

**Play it:** https://dipo1.github.io/chess-js/

- All the rules: castling, en passant, promotion, and draws by stalemate, repetition, 50 moves or too few pieces
- Another person or the computer, on three levels
- Undo, a score sheet, and a game that is still there after a reload
- Works on phones, with a keyboard and with a screen reader

## Where it comes from

One of my first JavaScript projects was a chess game for a community site written in PHP. The board was a `<table>` with cells numbered 1 to 64, and the rules were arithmetic on those numbers. This 2026 rebuild keeps that idea and corrects what the first version got wrong:

| | First version | This one |
|---|---|---|
| Where the game is kept | In the page. The rules read it back from the `id` of each image | In a list of 64 tiles. The page only draws it |
| Edges of the board | Lists of edge tiles, checked again in every branch | The same lists, used once to work out where each step leads |
| A pinned piece | Could move and leave the king in check | Every move is tried out first |
| En passant, promotion | Missing | There |
| Checkmate | When a checked king could not move, even if another piece could help | When no move is left |
| Captures | Compulsory, as in checkers | Free, or compulsory as an option |

[checkers-js](https://github.com/dipo1/checkers-js) compares this kind of board with a two-dimensional one.

## Run

Requires Node 20 or later.

```bash
npm start            # http://localhost:8092, or set PORT
npm test
```

Any static server will do, since browsers do not load modules from `file://`.

## How it fits together

| File | |
|---|---|
| `src/tiles.js` | The 64 tiles, their edges, and where each step from them leads |
| `src/engine.js` | The rules, and FEN |
| `src/notation.js` | Moves as a score sheet writes them |
| `src/ai.js`, `src/worker.js` | The computer: alpha-beta search with iterative deepening, away from the page's own thread |
| `src/game.js` | One game: selection, history and undo |
| `src/board.js`, `src/main.js` | The page |

The tests count every position that can be reached from five starting points, up to four moves deep, and compare the totals with the [published ones](https://www.chessprogramming.org/Perft_Results).

## License

[MIT](LICENSE)
