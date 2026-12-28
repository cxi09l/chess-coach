# Third-party notices

The Chess Coach source code uses the MIT license. The parts below come from other projects and keep their own licenses.

## Stockfish

- What: the chess engine. It runs as a separate program in a Web Worker, and the app talks to it with text commands.
- License: GNU General Public License, version 3 (GPL-3.0).
- Source: https://github.com/official-stockfish/Stockfish and the browser build at https://github.com/nmrugg/stockfish.js (npm package `stockfish`, version 19).
- The license text is served with the engine at `/engine/COPYING.txt`.

## Chess pieces

- What: the piece images in `public/pieces/`.
- Author: Colin M.L. Burnett.
- License: GNU General Public License, version 2 or later. See `public/pieces/LICENSE.txt`.
- Source: https://github.com/lichess-org/lila/tree/master/public/piece/cburnett

## Opening names

- What: the tables in `data/`.
- License: CC0 1.0 (public domain).
- Source: https://github.com/lichess-org/chess-openings

## chess.js

- What: move rules and PGN reading.
- License: BSD 2-Clause.
- Source: https://github.com/jhlywa/chess.js

## React

- License: MIT.
- Source: https://github.com/facebook/react

## Voice clips

- What: the clips in `public/voice/`. They are part of this project and use the MIT license.
- They were made with the Kokoro text-to-speech model (Apache License 2.0), voice `am_puck`.
