# UGC NET CS · Previous Year Papers

A personal, static mock-test site for UGC NET Computer Science previous year papers: 30 questions a day, plus Paper 1, Paper 2 and full mocks. No backend and no build step: it runs on GitHub Pages.

## Folder structure

```
index.html              — test picker (reads assets/tests-manifest.js)
player.html             — the test player (?test=<slug>)
assets/
  quiz-style.css        — styles
  player-engine.js      — loads a test's Markdown file, runs timer, scoring, revise mode
  tests-manifest.js     — list of papers; builds the 8 tests of each paper from one line
  progress.js           — saving, history, export / import of progress.json, report import
  sync.js               — optional private sync through each person's own secret gist
  photos.js             — photos of your written working (stored in the browser, synced to your own gists)
  weak.js               — Weak topics by unit on the home page
  report-map.js         — only for the old combo tests' report import
progress/               — optional place to upload your progress.json
pyq-papers/
  <paper>-p1.md         — Paper 1 (50 questions)
  <paper>-p2.md         — Paper 2 (100 questions)
  img/<paper>/          — figures, redrawn
tools/
  restore_paper.py      — brings a paper back from this repo's Git history and checks it
  fixes/<paper>.json    — hand-checked corrections and notes for that paper
  fixes/<paper>-why.md  — our own explanations, one per question
```

## Papers and tests

Each question is stored once. The daily sets (10 Paper 1 + 20 Paper 2, 36 min, in the paper's own order), Paper 1, Paper 2 and the full mock are all read from the same two files.

To add a paper: run `python3 tools/restore_paper.py <paper>`, fix what it lists, then add one line to `PYQ_PAPERS` in `assets/tests-manifest.js`. Add `sets: false` to that line to show only Paper 1, Paper 2 and the full mock, without daily sets. Add `missing: [n, …]` (Paper 2 question numbers) for questions that are left out because our source could not be read; use the same list in the fixes file. The sets and the time adjust by themselves.

In `tools/fixes/<paper>.json`, each question can have `stem` (new question text), `sub` (small text swaps), `options` (all four), `note` (orange box), `answer` (only when our source's key can't be used: say why in the note) and `plain_dollar: true` (the `$` in the text is money, not maths).

Each paper file is Markdown: `## Qn` (question), `## Qn - Options`, then `## Qn - Hint` holding `**Answer:**` (or `A, C` when several are accepted), `**Topic:**`, `**Source:**` and our own explanation. Orange "⚠ Note" boxes mark questions where the key or the question itself looks wrong.

## During a test

- **Mark for review:** ☆ Mark & Next flags a question to come back to (press again to unmark). The palette shows five states with live counts: answered, not answered, marked (not answered), answered & marked (still scored), not visited.
- **Guessed / No idea:** mark how sure you were. Either one sends the question to Redo mistakes, even if you got it right. **No idea** turns the note box off.
- **Note:** a short note per question (voice typing works too). It shows in the review.
- **Photo of your working:** up to 3 per question. On a phone, **📷 Take photo** opens the camera; **🖼 Add picture** picks a saved one; on a laptop you can also paste a picture into the note. You can add them later from the review too. Pictures from an earlier attempt stay hidden while you retake a question, because they can show the answer.
- **Full mock reminders:** at 55 minutes (move to Paper 2) and 160 minutes (fill every blank).
- **Shortcuts (laptop):** 1–4 or A–D pick an option, ← → move between questions, M marks/unmarks, G guessed, N no idea.
- **Submit** asks for confirmation and tells you how many questions are unanswered or marked.
- After the test, the review has an **All / Wrong / Skipped / Marked** filter; marked questions are tagged ★.

## Mistakes

- **↻ Redo mistakes** (on each paper's card): every question of that paper whose latest result is wrong, skipped, guessed or no idea, up to 30 at a time. Get it right without guessing and it leaves the list.
- **📋 Copy for Claude:** copies those questions with options, your answer, the correct answer and your note, ready to paste into a Claude chat.

## Weak topics

On the home page, for the chosen name: the latest result of every question tried so far, grouped by unit and topic, weakest first. Lost = wrong, no idea, skipped or guessed.

## Names and sync

- Pick your name on the home page. Scores and notes are kept separately for each name, in this browser.
- **Sync (optional):** each person uses **their own** GitHub account and their own fine-grained token with only the account permission **Gists: Read and write**. Progress is merged with a secret gist in that account, never overwritten. The token is kept in the browser and is never saved in this repo. Nobody needs access to this repo.
- Photos go to separate secret gists in the same account, one per paper, and are downloaded only when a device doesn't have them.
- A secret gist is not listed anywhere, but anyone who has its link can read it.

## Time per question

Every question's visits are logged with start and end time (time away from the tab isn't counted). After a test you get average time for correct / wrong / skipped questions, the five slowest questions, a **Slowest first** review filter, and on each question: `⏱ 1m 20s · 2 visits: #1 10:02–10:03 (50s) · #2 10:41–10:41 (30s)`. Saved in progress.json under each attempt's `qtime`.

## Switching devices

- **📱 Hand off (mid-test):** press it in the timer bar to get a QR code and link. Scan it with the other device's camera (or send yourself the link) and press **Resume** there. The link itself carries the attempt — one character per question (answered / marked / visited), the current question, the time left, guessed / no idea marks and short notes — after a `#`, which browsers never send to the server. Press **Stop here** on the first device.
- **📋 Copy / 📥 Paste sync code (home page):** your whole progress (all attempts) as one compressed text you can paste on another device; it merges like Import.

## Progress (no server needed)

- **Autosave:** while a timed test is running, answers, position and remaining time are saved in the browser every few seconds. Close the tab and come back later to see **Resume** on the test's start screen. The timer pauses while you are away.
- **History:** every submitted attempt is kept (date, score, time taken, your answers, topic-wise stats). The start screen lists past attempts, and the home page shows last/best marks.
- **One file for everything:** **⬇ Export file** downloads `progress.json` with all tests' attempts and any unfinished test. **⬆ Import file** merges a file back in, on any device. Merging never duplicates or deletes attempts, so phone and laptop files can be combined.
- **Repo copy (optional):** this repo is public, so anyone can read a file uploaded here, notes and photos included. Prefer sync. To use it anyway, upload your exported `progress.json` into the `progress/` folder of this repo (GitHub website or app). On another device, press **↻ Load repo copy** to merge it. GitHub Pages can read files from the repo but can't write to them, so uploading the file is a manual step.

- **Coaching report import (hidden unless combo tests are in the manifest):** save a test's report page from the coaching site (Ctrl+S → "Webpage, HTML only"), pick the combo test number on the home page and press **⬆ Import report page**. It reads the answer key and your marked answers and adds the attempt to Paper 1, Paper 2 and the full mock of that test. Importing the same page twice adds nothing. Each saved attempt has a **Review** button on the test's start screen that shows your answers against the correct ones with explanations.

Everything is stored in the browser, one key per name (`combo_progress_v1:<name>`), and handled by `assets/progress.js`.

## Deploy on GitHub Pages

1. Create a new repository and upload everything in this folder (keep the folder structure).
2. Settings → Pages → Source: **Deploy from a branch** → branch `main`, folder `/ (root)` → Save.
3. After a minute the site is live at `https://<username>.github.io/<repo>/`.

## Run locally

Browsers block loading local files, so double-clicking `index.html` won't work. Instead:

```
python3 -m http.server
```

then open http://localhost:8000.
