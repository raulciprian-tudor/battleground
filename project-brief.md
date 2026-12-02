# Battleground - Project Brief

## 1. What are we actually building? (Scope)

A web app where you type in two fighters and get an AI generated verdict on who'd win, plus AI generated character art for both.

It's a fun app for me and my friends. Any kind of fighter is allowed, and creative matchups are encouraged. A fighter can be a group ("10 cows" vs "10 lions"): each side counts as one fighter and gets one image.

## 2. What's the smallest, simplest version worth shipping (MVP)?

Two text inputs, a Fight button, a working verdict with art, a loading state while we wait on the API, and a basic BattleDex saved to localStorage. Type two fighters, get a real result, save it if you want.

### Verdict

- Comedic tone.
- Not deterministic: the same matchup shouldn't always have the same winner. There's a luck factor.

### Art

- Pokémon card style.
- One image per fighter.
- If a fighter is already saved in the BattleDex, reuse its art instead of generating a new image.

### BattleDex

- Saves characters, each with a win/loss record.
- Images are downsized before they're stored in localStorage.

### Limits

- Basic abuse and cost protection, enough for a group of friends.

## 3. What are we building this with (tech stack)?

HTML, CSS, and vanilla JS for the frontend. Vercel for hosting and serverless functions. Claude's API for the verdict. OpenAI's image API for the character art, localStorage for saving BattleDex.

## 4. What's the long-term vision, beyond just the MVP?

I would eventually like a real backend where BattleDex characters sync across devices instead of just living in localStorage. I'd also want a quick re-fight option using characters already saved in the BattleDex, instead of typing two new ones every time.

## 5. Proposed technical approach (not yet confirmed)

- **Endpoints:** `/api/verdict`, and `/api/art` called once per fighter. The verdict shows first and art fills in after.
- **Luck factor:** Claude returns each side's odds plus a short story for each possible outcome. The server picks the winner with a weighted random roll.
- **Card style:** the image model draws only the illustration, in an original creature-card style. The card frame, name and record are built in HTML/CSS.
- **Images:** resized in the browser to a small JPEG before saving. Handle a full localStorage.
- **Character matching:** by name, ignoring case and extra spaces. "10 cows" and "100 cows" are different fighters.
- **Records:** only saved characters keep a win/loss record.
- **Limits:** a shared access code checked on the server, an input length limit, and spend limits on both API accounts.
- **Failures:** retry button for errors and timeouts, placeholder art if an image is refused.

## 6. Constraints and prerequisites

- No deadline and no fixed budget ceiling for now.
- Still needed: an Anthropic API key and an OpenAI API key.
