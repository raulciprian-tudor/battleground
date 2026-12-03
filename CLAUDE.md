# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Battleground: type two fighters, get a comedic AI verdict on who would win, plus creature-card art for each. A small app for friends. The stack is HTML, CSS and vanilla JS (ES modules), with Claude for verdicts, OpenAI for art, localStorage for saved characters and Vercel for hosting.

`project-brief.md` defines the scope. `project-build.md` is the staged plan: work one stage at a time, meet its "Done when" checks before starting the next, and tick off its checkboxes. Stages 1-6 are local only; Vercel is set up in stage 7.

## Commands

```bash
npm run dev            # http://localhost:3000, loads .env.local if present (Node >= 22.9)
PORT=4000 npm run dev  # another port
npm run attacks        # prompt injection tests against the real APIs (costs money; add -- --art for images)
```

Both endpoints refuse every request unless `ACCESS_CODE` is set in `.env.local`.

Run `npm install` first. There is no build step, linter or unit test suite.

Restart the server after editing anything in `api/` or `lib/`, or `.env.local`: handlers are loaded with `import()` and stay cached. Files in `public/` are read on each request.

## Architecture

- `server.js` is a local-only stand-in for Vercel. It serves `public/` and maps `/api/<name>` to `api/<name>.js`, calling the export named after the HTTP method.
- API handlers use the web-standard signature (`export async function POST(request)` returning a `Response`) so they can move to Vercel in stage 7. Keep Node-specific `req`/`res` code in `server.js`. Request bodies are capped at 10 KB there.
- `lib/` holds server-only modules, such as the judge's system prompt and the art prompt. Anything under `public/` is served to the browser, so keys and prompts stay out of it.
- `public/js/validate.js` holds the input rules for both sides: the browser and both API handlers import the same file.

### Verdict flow (stage 2)

`public/js/app.js` posts `{ fighters: [a, b] }` to `/api/verdict` and expects `{ fighters: [{ name, label, odds }, { name, label, odds }], winnerIndex, story }`. `name` is the cleaned input; `label` is what to display, and differs only for identical fighters ("The left duck").

Claude does not choose the winner. It returns odds and one story per possible winner, and the server does a weighted random roll and sends only the matching story. The reply's shape comes from a Zod schema passed as structured output, so `lib/judge-prompt.js` deliberately contains no format instructions. Odds limits, story length and the fallback for refusals are listed in stage 2 of `project-build.md`.

`api/verdict.js` validates input, `lib/judge.js` calls Claude (retry once, generic fallback on refusal or a second bad reply, API errors become a 502), `lib/verdict-schema.js` holds the schema and `lib/verdict-rules.js` holds the server checks, the roll, labels and the fallback.

### Art flow (stage 3)

After showing the verdict, `app.js` posts `{ fighter: name }` to `/api/art` once per card, in parallel, and gets `{ image }` as a JPEG data URL. It sends `name`, not `label`. Each card handles its own failure with `placeholder.svg`, and art that arrives after a newer fight has started is dropped. Fighters saved in the BattleDex reuse their art and make no request.

`api/art.js` validates input and maps errors (422 for a moderation refusal, 502 otherwise), `lib/art.js` calls OpenAI and `lib/art-prompt.js` holds the fixed style prompt. The model and request settings are listed in stage 3 of `project-build.md`. Every art request costs money.

### BattleDex (stage 4)

`public/js/storage.js` is the only file that touches localStorage (the BattleDex and the access code); keep it that way so a backend can replace it. Names match through `matchKey` (case and extra spaces ignored). A fight is counted when its verdict arrives, or when a fighter is saved right after it, and each character's `lastFightId` stops it being counted twice. Mirror matches (the same name on both sides) don't change records. Damaged data is never overwritten until the player resets or removes it.

`app.js` runs the fight and the Save controls, `dex-view.js` draws the BattleDex view, and `image.js` downsizes art before it is saved.

### Access and failures (stage 5)

Both handlers call `denyAccess` (`lib/access.js`) before doing anything else, and report API errors through `failureResponse` (`lib/failure.js`). In the browser, all API calls go through `postJson` (`public/js/request.js`), and a 401 opens the access code panel. The Fight button stays disabled until the verdict and both pictures have arrived or failed. Status codes and timeouts are listed in stage 5 of `project-build.md`.

To test failures without cost, point `ANTHROPIC_BASE_URL` and `OPENAI_BASE_URL` at a local fake server.

### Prompt injection defense (stage 6)

Run `npm run attacks` after any change to `lib/judge-prompt.js`, `lib/art-prompt.js` or how names reach them, and read the stories. The cases are in `test/attacks.js`. Names that read like instructions are judged as odd fighter names. The layers of defense are listed in stage 6 of `project-build.md`.

### Look and screens

The design is a retro creature-battle arena, with original artwork only: no logos, characters or card designs from existing franchises. The Arena tab moves through three stages (setup, loading, result); `draw()` in `app.js` shows the right one and sets `body[data-scene]`, which `styles.css` uses to switch backgrounds. The crowd, pennants and floodlights are SVG tiles in `public/art/`. Fonts come from Google Fonts. Animations stop under `prefers-reduced-motion`.

## Rules

- Insert fighter names and AI-generated text with `textContent` only.
- Fighter names are untrusted input that ends up inside prompts.
- Any kind of fighter is allowed, including groups ("10 cows" is one fighter with one image) and silly ones.
