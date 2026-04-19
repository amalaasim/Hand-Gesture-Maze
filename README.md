# Hand-Gesture Controlled Maze

Browser-based maze demo driven by MediaPipe hand tracking. The index fingertip controls a live target inside a randomly generated maze, and the player automatically follows the shortest A* path toward it in real time.

## Run

Use any local static server from the project root. One simple option is:

```bash
npm start
```

Then open `http://localhost:4173`.

## Controls

- `Start camera`: enable MediaPipe fingertip tracking through the webcam.
- `Stop camera`: disable the webcam and freeze the last valid target state.
- `Regenerate maze`: build a new solvable maze and reset the player to the start.
- `Smoothing` / `Dead zone`: tune jitter filtering.
- `Show camera overlay`: toggle the mirrored webcam layer under the maze.
- Mouse move on the canvas: fallback target control.
- Arrow keys: fallback target nudging.

## Notes

- MediaPipe Tasks Vision and the hand landmark model are loaded from CDN at runtime.
- In this sandbox, binding a local HTTP server was blocked by OS permissions, but the app files and tests were created successfully.
