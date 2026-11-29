# Pati Rotası 🐾🗺️🧿

**GMT 458 Web GIS – Assignment 2 (GeoGame)**
Melis Nimet Kazan · Hacettepe University, Geomatics Engineering

🎮 **Play:** https://melis05.github.io/geogame/  ·  The game is in Turkish.

![Game screen](docs/screenshot-game.png)

---

## 1. The game

**Pamuk**, a fluffy white cat, travels across Turkey. In every round she must reach a **goal province** before the time runs out – but she can only jump to a **neighbouring province**.

Geography is the core of the game:
- **Neighbours:** only provinces that share a border with the current one can be clicked.
- **Shortest route:** the game calculates the route with the fewest jumps (BFS). The closer your route is, the more points.
- **Live weather:** the real current weather, temperature and height of all 81 provinces are loaded from Open-Meteo. Rain, cold (< 0 °C) and mountains (> 1500 m) cost time; snowy provinces are closed.
- **Regions:** visiting all 7 geographic regions of Turkey gives a bonus.

## 2. Layout

| Start | Game | End |
|---|---|---|
| ![](docs/screenshot-start.png) | ![](docs/screenshot-game.png) | ![](docs/screenshot-end.png) |

**First sketches** (made before the final Iznik design):

| Start | Game | End |
|---|---|---|
| ![](docs/sketch-1-start.png) | ![](docs/sketch-2-game.png) | ![](docs/sketch-3-end.png) |

**Design:** Turkish aesthetic – Iznik tile colours and pattern. Lives are **9 nazar beads 🧿**, the timer is a **Turkish tea glass ☕**, the goal is a **Safranbolu house**.

## 3. Game rules

**Rounds & progression (6 rounds):** the goal of one round is the start of the next. Goals are usually chosen in a region the cat has not visited yet, so the tour covers the whole country.

| Rounds | Goal | What gets harder |
|---|---|---|
| 1–2 | 3–4 jumps | Names and neighbours shown; from round 2 less time and road works 🚧 |
| 3–4 | 5–7 jumps | Names hidden, snowy provinces and road works closed, dogs walk |
| 5–6 | 7–10 jumps | No neighbour highlight, wrong click −4 s, dogs chase the cat, less time |

**Lives:** 9 nazar beads. A dog = −1, time out = −2, 0 lives = game over.

**Time:** each round has a countdown (seconds per jump: 6 in round 1, then 4.5 → 4 → 3.5, multiplied by 0.9 → 0.75). 🐟 fish +5 s · ✨ golden fish +15 s · 🌧️ rain −5 s · 🥶 cold −2 s · ⛰️ mountain −3 s · 💡 hint −8 s. Fish cannot fill the time above the start value.

**Score:**
```
route points = 100 × shortest jumps / your jumps
time points  = 2 × seconds left
```
Bonuses: golden fish +30, all 7 regions +100, perfect routes in a row ×1.2 / ×1.5 / ×2.
The **top 5 scores** and **7 badges** are saved in `localStorage`.

## 4. Libraries and data

| | Used for |
|---|---|
| **Leaflet** | province map, clicks, markers, route map |
| **Turf.js** | distances (`turf.distance`) |
| **Chart.js** | end screen: your jumps vs. shortest route |
| **Open-Meteo API** | live weather, temperature, elevation (no API key) |
| **tr-geojson** | province borders; neighbours built with `tools/build_adjacency.py` |

## 5. Implementation

### Event handlers
1. **Province click** (`map.js`) – `layer.on("click")` makes the cat jump if the province is a neighbour, otherwise the map shakes.
2. **Province hover** – `mouseover` / `mouseout` highlight reachable provinces.
3. **Keyboard** (`keydown`) – Enter starts, **H** gives a hint, Enter/Space closes the round pop-up.

### Closures
Each part is a factory function with private variables:

| Function | Private data |
|---|---|
| `createTimer()` | remaining seconds, interval id |
| `createGame()` | score, lives, round, cat position |
| `createGraph()` | neighbour list (BFS shortest path) |
| `createWeatherService()` | weather cache |
| `createHighScores()`, `createAchievements()` | saved scores and badges |

```js
function createTimer(totalSeconds, onTick, onEnd) {
    let remaining = totalSeconds;      // private
    function addTime(s) { remaining = Math.max(0, remaining + s); }
    // start(), stop(), getRemaining() ...
    return { start, stop, addTime, getRemaining };
}
```

### DOM
- `classList` switches screens and shows pop-ups.
- `textContent` updates score, jumps, timer and Pamuk's messages.
- The tea level is an SVG attribute changed every second.
- Nazar beads, high scores and badges are made with `createElement()` + `appendChild()`.

## 6. What I learned from AI

I used **Claude** to plan, code and debug the game, and **Google Gemini** to draw the cat.

**What I learned:**
- **Geography as a graph:** province borders (GeoJSON) can be turned into a neighbour list, and a **breadth-first search** finds the route with the fewest jumps. The same idea is used for the hints, the closed provinces and the chasing dogs.
- **Live open data:** one Open-Meteo request can return the weather, temperature and elevation of all 81 provinces, so the map changes every day.
- **JavaScript structure:** closures (factory functions with private variables), event delegation, and updating the DOM and SVG from code.
- **Game design:** a game is easy to make "too easy". Testing it many times and changing the time, the helps and the dogs step by step made it more interesting.
- **Working with AI:** AI is fast, but I had to check everything. Some ideas did not work (for example AI-generated clothes did not fit the characters, and the sound did not play), so I changed direction. I also learned that AI tools do not draw real, recognisable people, and that drawings made with AI should be credited honestly.

## 7. Run locally

Open the folder in VS Code and start **Live Server** (JSON files need a server).

---

*Pamuk was drawn with Google Gemini from a photo of a real cat. Other illustrations, code and README were made with help from Claude.*
