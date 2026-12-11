# Gully Football: Build Plan

## 1. Goal
A small web football game that feels like a modern mobile football game, in a gully style.

- 5 vs 5 (1 goalkeeper + 4 outfield)
- 3 fields: Street, Beach, Grass
- 2.5D angled camera, animated players
- Mobile (touch) and PC (keyboard)
- Online 1 vs 1: each friend controls one team, join by room code or link
- Practice mode vs computer

Use your own game name, logos, teams and player names. Do not use eFootball branding.

## 2. Tools (all free)
| Job | Tool |
|---|---|
| Language | TypeScript (strict mode) |
| Build | Vite |
| 3D | Three.js |
| Online | PeerJS (browser to browser) |
| Tests | Vitest |
| Editor / AI | VS Code, Antigravity |
| Code storage | GitHub |
| Hosting | Vercel (static site) |

## 3. Folder structure
```
src/
  main.ts          starts the app
  core/            game loop, events, math
  config/          all numbers: speeds, power, fields, players
  sim/             rules and physics (NO Three.js, NO DOM)
    ball.ts  player.ts  match.ts  rules.ts  skills.ts
    ai/            teammate.ts  goalkeeper.ts
  input/           keyboard.ts  touch.ts  commands.ts
  render/          scene.ts  camera.ts  playerView.ts  animator.ts
    fields/        street.ts  beach.ts  grass.ts
  net/             room.ts  host.ts  guest.ts  protocol.ts
  ui/              menu.ts  lobby.ts  hud.ts
tests/             mirrors sim/ and net/
```

Data flows one way: input -> commands -> sim -> render.

## 4. Key design rules
1. `sim/` runs at a fixed 60 steps per second, on any screen.
2. The host runs the real match. The guest sends only commands and draws what the host sends (20-30 times per second, smoothed).
3. Keyboard, touch, AI and the network all produce the same command type.
4. A field is only data (friction, bounce, walls) plus its visuals.
5. A player's features are only data in `config/`.
6. Animation is chosen from player state. It never delays a control.

## 5. Phases
Finish one, test it, commit it, then start the next.

| # | Build | Done when |
|---|---|---|
| 0 | Project setup, folders, GitHub, Vercel | Empty page is live online |
| 1 | Pitch, camera, one player, ball, keyboard | Moving and kicking feel good |
| 2 | Touch joystick and buttons | Works on your phone, multi-touch too |
| 3 | 5 vs 5, goals, timer, switch player | A full match can be played |
| 4 | AI teammates and goalkeeper | A match vs computer is fun |
| 5 | Room code, share link, online match | Two devices play one full match |
| 6 | Skills, one at a time | Each skill has a test |
| 7 | Street, Beach, Grass | Each field plays differently |
| 8 | Your animated players | Smooth, no foot sliding |
| 9 | Sound, menus, performance, bug fixing | Release checklist passes |

Online comes early (phase 5) because adding it late usually means rewriting code.

## 6. Controls (starting set)
| Action | PC | Mobile |
|---|---|---|
| Move / Sprint | WASD / Shift | Joystick / Dash |
| Pass / Shoot | J / K | Pass / Shoot |
| Through / Lofted | L / I | Through / swipe up on Pass |
| Switch | Q | Switch |
| Defence | J pressure, K tackle, I slide | Buttons change in defence |
| Skills | Space + direction | Skill button + swipe |

## 7. Bug control
No game can be promised bug-free. This keeps bugs few and easy to find:
- Strict TypeScript, no `any`
- Tests for goals, rules, ball physics and network messages
- Before every commit: `npm run test` and `npm run build`
- One feature per commit, so you can go back
- Every fixed bug gets a test

### Release checklist
- [ ] Full match on PC and on phone
- [ ] Online match between two different networks
- [ ] Wrong room code shows a message
- [ ] A player leaving mid-match does not freeze the game
- [ ] Rotating the phone or switching apps does not break the match

## 8. Saving Antigravity quota
- One small task per chat, then start a new chat
- Name the files to read and edit
- Run the app and tests yourself in the VS Code terminal
- Paste only the first error and the related lines
- Change numbers (speed, power) in `config/` yourself

Task template:
```
Read PLAN.md section [n]. Do phase [n], step: [one thing].
Edit only: [files]. Add tests if it is in sim/ or net/.
Do not run the browser. Reply with a short summary only.
```

## 9. Risks
- Some mobile networks block browser-to-browser connections. If that happens, add a TURN relay service.
- The free PeerJS server has no uptime guarantee.
- Vercel's free plan is for personal, non-commercial projects.
