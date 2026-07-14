# 🚇 Subways of Budapest

A browser-based metro network building game inspired by *Next Station: London*, set on a stylized map of Budapest. Built entirely with **vanilla JavaScript, HTML, and CSS** — no frameworks or libraries.

**▶️ [Play it here](https://ilkericoz.github.io/subways-of-budapest/)**

## 🎮 How to Play

Enter your name and start the game. You play 4 rounds, one for each metro line (M1–M4):

1. Each round you draw up to 8 **station cards** (A, B, C, D, or Joker).
2. Build a segment by clicking a valid destination station (highlighted in green). Segments can only extend from the current line's endpoints and must match the drawn card's station type.
3. Segments are straight lines at 90° or 45° angles, and must follow the building rules:
   - Segments cannot cross each other (except at stations)
   - No parallel segments between the same two stations
   - A line cannot revisit a station (no loops)
   - Segments cannot pass through intermediate stations
4. **Deák tér** acts as a Joker station and accepts any card.

## 🏆 Scoring

- **Round score:** (districts covered × max stations in a single district) + Danube crossings
- **Train stations:** progressive bonus track (0, 1, 2, 4, 6, 8, 11, 14, 17, 21, 25)
- **Junctions:** stations served by 2 lines = 2 pts, 3 lines = 5 pts, 4 lines = 9 pts

Final score = sum of round scores + train station points + junction points.

## ✨ Features

- Full rule validation: segment intersection detection, parallel-segment and loop prevention, pass-through checks — including for 45° diagonal segments
- Two card decks (side-platform and central-platform stations) with correct Joker behavior
- Live scoring panel with district, Danube-crossing, and train-station tracking
- Pre-generated round order display, per-second game timer
- Menu with rules screen and high scores

## 🚀 Running Locally

No build step needed — it's a static site. Because the game loads JSON data via `fetch`, serve it over HTTP:

```bash
# from the project root
python -m http.server 8000
# or: npx serve
```

Then open `http://localhost:8000` in your browser.

## 🗂️ Project Structure

```
index.html        # Menu, rules, game screen, end-game modal
script.js         # All game logic (state, rules, rendering, scoring)
style.css         # Styling
stations.json     # Station data: grid position, type, district, Buda/Pest side
lines.json        # Metro line definitions (colors, names)
assets/           # Board background image
```

## 🛠️ Tech

Plain JavaScript (ES6+), DOM-based rendering, CSS — zero dependencies.

---

*Originally built as a university web programming assignment (ELTE, 2025).*
