# Contributing to Chess Coach

Thank you for your interest. Anyone can contribute.

## How it works

1. For a small fix, open a pull request directly.
2. For a larger change, open an issue first and describe what you want to do. This prevents work that cannot be merged.
3. Fork the repo and create a branch from `main`.
4. Make your change and add or update tests.
5. Run `npm run build` and `npm test`. Both must pass.
6. Open a pull request against `main` and fill in the template.

## What happens to your pull request

- Automatic tests run first.
- A maintainer reviews the change. You can expect a first answer in about one week.
- The maintainer can ask for changes, merge it, or close it with a reason.
- A merged change goes live on the site automatically.

## Good places to start

- Issues with the label `good first issue`.
- A new gambit: add the moves to `src/gambits.json`.
- New coach lines in `src/lines.ts`.
- Cases where a move rating is wrong. Add the game as a test.

## Getting started

You need Node 24.

    npm install
    npm run dev

## Rules of the project

- **The engine decides what is true.** Text only explains what the board or the engine line shows. Do not add a chess claim that the engine did not confirm.
- **The voice is original.** Do not clone or imitate the voice, name or signature lines of a real person.
- **Finished games only.** Do not add anything that helps a player during a live game.
- **The rating rules are our own.** Do not say that they match another site.

## Code guidelines

- TypeScript in strict mode. No `any`, no `!` assertions, no `as` casts except `as const`.
- Use `null` for a missing value, not `undefined`.
- Do not hide errors. No empty `catch`.
- Check all outside input (API replies, saved data, pasted text) before use.
- Text in the UI is short and uses plain punctuation (no em dash).
- No native `confirm`, `alert`, `prompt` or `<select>`. Use the components of the project.
- Every new colour needs a light and a dark value.
- Keep the code lean. Add a comment only when the reason is not clear from the code.
- One logical change per commit, with a clear message.
- Do not copy code from projects with a license that does not fit the MIT license.

## Voice clips

A new line that the coach speaks needs a recorded clip. `tests/voice.test.ts` fails when a clip is missing. If you cannot record clips, say so in the pull request, and a maintainer records them.

## Conduct and security

- Everyone who takes part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
- Report a security problem in private. See [SECURITY.md](SECURITY.md).
