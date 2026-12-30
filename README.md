# Eclipse Clepsydra

Eclipse Clepsydra is a browser-based 2D timing game set in an observatory. Tune the gates on glass clepsydra vessels as the tide reverses, then lock each vessel when its water reaches the target. Complete both chambers to bring the eclipse into balance.

## Goal and chamber objectives

Bring each vessel's water level to the gold target line, then lock it. The target is 44%; a lock succeeds within 5.5 percentage points of that target (38.5% to 49.5%). Each successful lock freezes the water in gold and awards 100 points.

| Chamber | Vessels | Chamber clock | Challenge |
| --- | ---: | ---: | --- |
| The Quiet Balcony | 3 | 1:45 | Learn to manage the reversing tide and the moving eclipse shadow. |
| The Eclipse Dome | 4 | 1:32 | Synchronize an additional vessel while the tide flows faster. |

Water rises during FLOOD and falls during EBB. A vessel's gate opening controls its flow rate; the on-canvas minus/plus buttons or the keyboard adjust the selected gate. After a 19-second delay, the eclipse shadow sweeps across the chamber every 24 seconds. Gates in its umbra flow at 0.34x speed.

A mistimed lock costs 12 sync stability. The watch ends when stability reaches 0%; restart to try again. Lock all vessels in the first chamber to continue to the second, then synchronize the second chamber to win. The HUD displays the current chamber, score, tide, chamber clock, and sync stability.

## Controls

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Select an unlocked vessel | Click its vessel | Left/Right Arrow or A/D; Tab and Shift+Tab also move through vessels |
| Adjust the selected gate | Click its minus/plus control | W/S or Up/Down Arrow (10 percentage points per press) |
| Lock the selected vessel | — | Space or Enter |
| Restart from the first chamber | Click **Restart** | R |

Tab and Shift+Tab move focus out of the canvas when the last or first unlocked vessel is selected, respectively. Arrow keys and A/D continue to cycle through unlocked vessels. The game supports the system's reduced-motion preference.

## Run locally

No install, build, or dependencies are required. Open `index.html` in a modern browser.

Alternatively, serve the project folder locally with Python:

```powershell
python -m http.server 8000
```

Then visit <http://localhost:8000>.

## Project files

- `index.html` — semantic page structure, game canvas, HUD, and accessible overlays
- `style.css` — responsive layout, observatory palette, and focus styling
- `game.js` — game state, simulation, rendering, controls, and progression
