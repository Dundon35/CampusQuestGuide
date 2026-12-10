# Campus Quest promotional website

Static promotional site for Campus Quest, built with HTML, CSS, and vanilla JavaScript.

## Run locally

Open `index.html` directly or serve the folder with any static server:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Deploy

The project has no build step. Deploy the repository root to GitHub Pages, Vercel, or Netlify.

- GitHub Pages: set the source to the branch root.
- Vercel: use the Other framework preset and leave the build command empty.
- Netlify: leave the build command empty and set the publish directory to `.`.

Character choices are stored in browser `localStorage`. The playable demo is fully client-side and does not use the multiplayer game server.

## Files

- `index.html`: page structure and content
- `style.css`: responsive design and animation
- `script.js`: navigation, character creator, persistence, preview, and mini-game
- `assets/`: original Campus Quest artwork, sprites, UI, and audio
- `assets/fonts/`: Silkscreen and DM Sans (bundled locally, no external font requests)

## Design notes

The landing hero has no static artwork: random NPC students (built from the game's own head and uniform sprites) wander along the bottom of the hero, walking in and out of the frame. They are drawn by the `heroCrowd` block in `script.js` onto the `#heroCrowd` canvas, pause when the hero is off-screen or the tab is hidden, and stay still when the visitor prefers reduced motion.

The visual theme follows the game's own UI: night-navy backgrounds, royal-blue bordered panels, gold buttons with hard drop shadows, and the game's gold/blue frame art (`assets/ui/game-border.webp`) around the playable demo and the About image. Game Features is a horizontal, swipeable showcase (arrow buttons, mouse drag, touch swipe and keyboard arrows all work).

The full game remains available at <https://sticampusquest.vercel.app/>.
