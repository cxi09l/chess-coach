# Chess Coach

Review your chess games in the browser. Every move gets a rating, a better move, and a coach who comments on it out loud.

**Try it:** https://chess-coach-bry.pages.dev

Stockfish runs in your own browser. There is no account and no analysis server.

## Features

- Import finished games by username from Chess.com or Lichess, or paste a PGN.
- Every move is rated, with the better move and the idea behind it.
- Try your own moves on the board at any point, and see where a line leads.
- Find brilliant moves, and play a winning position out to checkmate.
- A recorded coach voice with its own lines.
- Mistakes become puzzles that come back after 1, 3 and 7 days.
- Play against Stockfish at five levels, or practise a gambit.
- Light and dark mode. Works on phones.

## Run it on your computer

You need Node 24.

    npm install
    npm run dev

## Checks

    npm run build
    npm test

`npm run build` also checks the types.

## Project layout

```
src/                  the app: analysis, review, play, puzzles, voice
src/ideas/            the ideas page
server/, functions/   the small API for the ideas page
migrations/           database schema for the ideas page
scripts/              builds the opening table, the guide pages, and the voice clips
data/                 opening names
public/               pieces, voice clips, static files
tests/                unit tests
prototype/            the first hand-written replay, kept as the quality target
```

## Contributing

Chess Coach is open source, and contributions are welcome.

- **Bug reports and ideas:** open an [issue](https://github.com/sadiq2697/chess-coach/issues), or use the [ideas page](https://chess-coach-bry.pages.dev/ideas).
- **Code changes:** fork the repo, make your change, and open a pull request against `main`.
- **Review:** automatic tests run on each pull request. A maintainer then reviews it. Changes that pass the tests and fit the project are merged.

Read [CONTRIBUTING.md](CONTRIBUTING.md) before you start. Everyone who takes part follows the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems as described in [SECURITY.md](SECURITY.md).

## Deploy (maintainers)

Every push to `main` builds, tests and deploys the site through GitHub Actions.

## License and credits

The Chess Coach source code, coach lines and voice clips use the [MIT license](LICENSE).

Some parts come from other projects and keep their own licenses, for example the Stockfish engine (GPL-3.0) and the chess pieces. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
