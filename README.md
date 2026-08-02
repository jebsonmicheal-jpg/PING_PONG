# Dynamic Ping Pong

Dynamic Ping Pong is a React + Vite arcade game where you play against an AI opponent in a fast-paced ping pong match. The game includes a countdown start, score tracking, difficulty selection, particle and trail effects, and sound feedback for key events.

## Features

- Player vs AI gameplay
- Easy, normal, and hard difficulty modes
- Mouse, touch, and keyboard controls
- Responsive layout that scales down to mobile screens
- Countdown start and game-over modal
- Ball trail, glow, and particle effects
- Sound effects for countdown, hits, win, and lose states

## Controls

- Move paddle with the mouse, or drag/tap on the game area on touch devices
- Or use `Arrow Up` / `Arrow Down` / `W` / `S`
- Pause, reset, or start a new game from the control panel

## Getting Started

### Install dependencies

```bash
npm install
```

### Run the development server

```bash
npm run dev
```

### Build for production

```bash
npm run build
```

### Preview the production build

```bash
npm run preview
```

## Project Structure

- `src/App.jsx` - main game state and UI shell
- `src/components/PingPongGame.jsx` - canvas gameplay loop and rendering
- `src/components/GameInfo.jsx` - score, controls, and difficulty selector
- `src/utils/` - physics, AI, effects, and sound helpers

## Notes

- First to 10 points wins.
- Difficulty cannot be changed after a round starts.
