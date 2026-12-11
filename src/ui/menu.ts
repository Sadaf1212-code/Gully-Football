import { ASSET_PATHS } from '../config/animation';
import { setSelectedField, type FieldId } from '../config/fields';

const FIELD_CARDS: ReadonlyArray<{ id: FieldId; title: string; desc: string; color: string }> = [
  { id: 'street', title: 'Street', desc: 'Concrete alley, wall rebounds', color: '#f59e0b' },
  { id: 'beach', title: 'Beach', desc: 'Sand, sunset, slower ball & higher stamina drain', color: '#38bdf8' },
  { id: 'grass', title: 'Grass', desc: 'Neighbourhood turf, corners & goal kicks', color: '#35f2a0' },
];

const MENU_STYLES = `
  .gf-menu-wrap{position:relative;min-height:100vh;display:grid;place-items:center;padding:18px;overflow:hidden;background:radial-gradient(ellipse at 50% 18%,#164e87 0%,#0a1e42 48%,#050b18 100%)}
  .gf-beam-l,.gf-beam-r{position:absolute;top:-10%;width:48vw;height:95vh;pointer-events:none;opacity:0.22}
  .gf-beam-l{left:-8%;background:linear-gradient(155deg,rgba(186,230,253,0.65) 0%,transparent 68%);transform:skewX(-18deg)}
  .gf-beam-r{right:-8%;background:linear-gradient(205deg,rgba(186,230,253,0.65) 0%,transparent 68%);transform:skewX(18deg)}
  .gf-pitch-bg{position:absolute;left:0;right:0;bottom:0;height:38vh;background:linear-gradient(180deg,rgba(10,30,66,0) 0%,rgba(16,85,46,0.55) 45%,#0c3d22 100%);border-top:2px solid rgba(255,255,255,0.12);pointer-events:none}
  .gf-menu-panel{position:relative;z-index:2;width:min(480px,94vw);text-align:center;display:grid;gap:14px;padding:22px 20px;border-radius:18px;background:rgba(6,15,34,0.82);border:1.5px solid rgba(56,189,248,0.45);box-shadow:0 20px 50px rgba(0,0,0,0.6);backdrop-filter:blur(6px)}
  .gf-title-banner{display:inline-block;margin:0 auto;padding:6px 22px;background:linear-gradient(90deg,#0284c7,#2563eb);transform:skewX(-8deg);border-radius:8px;box-shadow:0 6px 18px rgba(2,132,199,0.45)}
  .gf-title-text{margin:0;transform:skewX(8deg);font-size:clamp(24px,5vw,34px);font-weight:900;font-style:italic;letter-spacing:0.06em;color:#ffffff;text-shadow:0 2px 6px rgba(0,0,0,0.5)}
  .gf-mbtn{width:100%;border:0;border-radius:12px;cursor:pointer;text-align:left;padding:13px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;transition:transform .12s ease,filter .12s ease,box-shadow .12s ease}
  .gf-mbtn:hover{transform:translateY(-2px);filter:brightness(1.08)}
  .gf-mbtn:active{transform:scale(0.98)}
  .gf-mbtn:focus-visible{outline:3px solid #facc15;outline-offset:2px}
  .gf-play{background:linear-gradient(135deg,#35f2a0 0%,#0ea5e9 100%);color:#061224;box-shadow:0 8px 24px rgba(53,242,160,0.35)}
  .gf-online{background:linear-gradient(135deg,#1d4ed8 0%,#0284c7 100%);color:#f8fafc;border:1px solid rgba(125,211,252,0.45)}
  .gf-how{background:rgba(15,23,42,0.9);color:#e2e8f0;border:1px solid rgba(148,163,184,0.35)}
  .gf-sub{font-size:12px;opacity:0.86;font-weight:600;margin-top:2px}
`;

/** Title screen with stadium atmosphere, Play -> Field Selection, Online 1v1, and How to Play. */
export function showMenu(
  root: HTMLElement,
  onPlay?: () => void,
  onOnline?: () => void,
): void {
  document.body.style.cssText =
    'margin:0;background:#050b18;color:#e8f6ff;font-family:system-ui,sans-serif;overflow-x:hidden';
  root.innerHTML = `
    <style>${MENU_STYLES}</style>
    <main class="gf-menu-wrap">
      <div class="gf-beam-l"></div>
      <div class="gf-beam-r"></div>
      <div class="gf-pitch-bg"></div>
      <section class="gf-menu-panel" aria-label="Main Menu">
        <img src="${ASSET_PATHS.logoPng}" alt="Gully Football Logo" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='/models/logo/Emblem.png';}else{this.style.display='none';}" style="width:86px;height:86px;object-fit:contain;margin:0 auto;filter:drop-shadow(0 4px 12px rgba(0,0,0,0.6))" />
        <div class="gf-title-banner"><h1 class="gf-title-text">GULLY FOOTBALL</h1></div>
        <div style="display:grid;gap:10px;margin-top:4px">
          <button id="play-btn" type="button" class="gf-mbtn gf-play">
            <div>
              <div style="font-size:19px;font-weight:900;letter-spacing:0.03em">Play</div>
              <div class="gf-sub">Quick 5v5 Match · Street, Beach &amp; Grass</div>
            </div>
            <span style="font-size:24px" aria-hidden="true">⚽</span>
          </button>
          <button id="online-btn" type="button" class="gf-mbtn gf-online">
            <div>
              <div style="font-size:16px;font-weight:800">Online 1v1</div>
              <div class="gf-sub">Create a room or join a friend by code</div>
            </div>
            <span style="font-size:20px" aria-hidden="true">🌐</span>
          </button>
          <button id="how-btn" type="button" class="gf-mbtn gf-how">
            <div>
              <div style="font-size:15px;font-weight:800">How to Play</div>
              <div class="gf-sub">Controls, skill moves &amp; field rules</div>
            </div>
            <span style="font-size:18px" aria-hidden="true">📖</span>
          </button>
        </div>
      </section>
    </main>`;

  root.querySelector<HTMLButtonElement>('#play-btn')?.addEventListener('click', () => {
    if (!onPlay) return;
    showFieldSelect(root, (field) => {
      setSelectedField(field);
      onPlay();
    }, () => showMenu(root, onPlay, onOnline));
  });

  if (onOnline) {
    root.querySelector<HTMLButtonElement>('#online-btn')?.addEventListener('click', onOnline);
  }

  root.querySelector<HTMLButtonElement>('#how-btn')?.addEventListener('click', () => {
    showHowToPlay(root, () => showMenu(root, onPlay, onOnline));
  });
}

function showFieldSelect(
  root: HTMLElement,
  onSelect: (field: FieldId) => void,
  onBack: () => void,
): void {
  const cardsHtml = FIELD_CARDS.map(
    (f) => `
      <button data-field="${f.id}" type="button" class="gf-mbtn" style="flex:1 1 200px;min-height:112px;padding:18px;border:2px solid ${f.color};background:rgba(15,23,42,0.92);color:#f8fafc;display:grid;align-content:start;gap:6px">
        <div style="font-size:21px;font-weight:900;letter-spacing:0.02em;color:${f.color}">${f.title}</div>
        <div style="font-size:14px;line-height:1.4;color:#e2e8f0;font-weight:600">${f.desc}</div>
      </button>`,
  ).join('');

  root.innerHTML = `
    <style>${MENU_STYLES}</style>
    <main class="gf-menu-wrap">
      <div class="gf-beam-l"></div>
      <div class="gf-beam-r"></div>
      <div class="gf-pitch-bg"></div>
      <section class="gf-menu-panel" style="width:min(680px,94vw);gap:18px;padding:24px 20px" aria-label="Choose Field">
        <div class="gf-title-banner"><h2 class="gf-title-text" style="font-size:clamp(22px,4.5vw,30px)">CHOOSE FIELD</h2></div>
        <div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap">${cardsHtml}</div>
        <div>
          <button id="field-back-btn" type="button" class="gf-mbtn gf-how" style="width:auto;margin:0 auto;padding:11px 28px;font-size:15px;font-weight:800;justify-content:center">Back</button>
        </div>
      </section>
    </main>`;

  root.querySelectorAll<HTMLButtonElement>('[data-field]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.field as FieldId | undefined;
      if (id) onSelect(id);
    });
  });
  root.querySelector<HTMLButtonElement>('#field-back-btn')?.addEventListener('click', onBack);
}

function showHowToPlay(root: HTMLElement, onBack: () => void): void {
  root.innerHTML = `
    <main style="min-height:100vh;display:grid;place-content:center;gap:14px;padding:18px;max-width:520px;margin:0 auto;text-align:left">
      <h2 style="margin:0;color:#35f2a0;text-align:center">How to Play</h2>
      <div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:14px;font-size:13px;line-height:1.55;color:#cbd5e1">
        <div><strong style="color:#f8fafc">Desktop:</strong> WASD / Arrows Move · Shift Sprint · J Pass / Switch · K Shoot / Tackle · Space + Dir Skill · P / Esc Pause</div>
        <div style="margin-top:8px"><strong style="color:#f8fafc">Phone:</strong> Rotate to landscape. Use left thumbstick to move and right buttons for Pass, Shoot, Sprint, and Skill.</div>
        <div style="margin-top:8px"><strong style="color:#f8fafc">Fields:</strong> Street has wall rebounds. Beach &amp; Grass use touchline rebounds, corners, and goal kicks; Beach sand slows ball &amp; players and drains stamina faster.</div>
      </div>
      <div style="text-align:center">
        <button id="how-back-btn" type="button" style="padding:8px 20px;border:1px solid #475569;border-radius:8px;background:transparent;color:#cbd5e1;cursor:pointer">Back</button>
      </div>
    </main>`;

  root.querySelector<HTMLButtonElement>('#how-back-btn')?.addEventListener('click', onBack);
}
