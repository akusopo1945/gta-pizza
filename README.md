# GTA VI: HAP PIZZA — Malang Raya & Madura Open World

Open-world browser game (vanilla JS + three.js r128, no build step, fully offline assets, all audio synthesized with WebAudio).

## Run locally

```bash
python -m http.server 8080 --bind 127.0.0.1
```

Then open http://127.0.0.1:8080/gta/

## Structure

- `gta/index.html` — entry point
- `gta/js/` — game modules (city, vehicles, player, missions, audio, post-processing, contact shadows, ...)
- `assets/` — favicon and HAP PIZZA branding logo

## Controls

- WASD / mouse to move and look, F to enter/exit vehicles, M to mute, Esc to pause
- Gamepad supported
