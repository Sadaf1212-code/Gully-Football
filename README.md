# Gully Football

This is the phase 0 starter: folders, setup and a title screen. The game itself is built phase by phase (see PLAN.md).

## Run it
1. Install Node.js (LTS version).
2. Open this folder in VS Code.
3. In the terminal:
```
npm install
npm run dev
```
Open the link shown in the terminal.

## Check before every commit
```
npm run test
npm run build
```

## Put it online
1. Create an empty repository on GitHub, then:
```
git init
git add .
git commit -m "Phase 0: project setup"
git branch -M main
git remote add origin YOUR_REPOSITORY_URL
git push -u origin main
```
2. In Vercel, import the repository. It detects Vite automatically.

## Next step
Send this to Antigravity:
```
Read PLAN.md sections 3, 4 and 6. Do phase 1: pitch, angled camera, one player, ball, keyboard controls.
Add tests for ball and player in tests/sim. Do not open the browser. Reply briefly.
```

Player models (.glb) go in `public/models/`.
