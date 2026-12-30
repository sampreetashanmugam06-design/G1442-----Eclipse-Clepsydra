# Eclipse Clepsydra

A 2D game project initialized with a lightweight HTML, CSS, and JavaScript
structure.

## Getting started

Open `index.html` in a modern web browser to view the game canvas.

## Controls

- Select an unlocked vessel by clicking it or using Left/Right, A/D, or Tab. Tab and Shift+Tab can leave the canvas at the ends of the vessel sequence.
- Adjust its gate with W/S or Up/Down.
- Press R to restart the watch from Level 1 at any time.
- Press Space or Enter to lock the vessel when its fill is within 5.5 percentage points of the target. A successful lock freezes the liquid in gold and awards 100 points.
- A mistimed lock costs 12 stability points and creates coral pulses. The watch ends at 0% stability; restart to begin again.
- After the Quiet Balcony's 19-second shadow delay, the eclipse sweeps back and forth every 24 seconds. Gates inside the umbra flow at 0.34x speed.
- Gate adjustments, successful locks, and tide reversals emit droplets with gravity and drag, plus expanding lock or tide pulse rings.
- Level 1 displays a bottom tutorial banner with the selection, gate, and lock controls.
- The live HUD shows chamber, zero-padded score, color-coded tide, a level countdown in MM:SS, and sync stability.
- Start, level-complete, win, and game-over overlays share accessible titles and descriptions; Enter or Space activates the primary action.
- The game respects the system reduced-motion preference by disabling decorative movement and particle effects while preserving tide and fill gameplay.

## Project structure

- `index.html` — page structure and game canvas
- `style.css` — page and canvas presentation
- `game.js` — canvas initialization and rendering
