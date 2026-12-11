import { getSelectedField, setSelectedField, type FieldId } from '../config/fields';
import { isValidRoomCode, makeRoomCode, makeShareLink, normalizeRoomCode } from '../net/room';

export interface LobbyCallbacks {
  initialCode?: string | null;
  onHost: (code: string, setStatus: (msg: string, isError?: boolean) => void) => void;
  onJoin: (code: string, setStatus: (msg: string, isError?: boolean) => void) => void;
  onBack: () => void;
}

/** Renders the 1 vs 1 online lobby: create room + share link, or join by code. */
export function showLobby(root: HTMLElement, callbacks: LobbyCallbacks): void {
  root.innerHTML = `
    <main style="min-height:100vh;display:grid;place-content:center;text-align:center;gap:14px;padding:16px;font-family:system-ui,sans-serif;color:#e8f6ff">
      <h2 style="margin:0;color:#35f2a0">Online 1 vs 1</h2>
      <div style="display:flex;gap:8px;justify-content:center;align-items:center">
        <span style="font-size:13px;color:#9fb4d6">Host Field:</span>
        <select id="host-field-select" style="padding:6px 10px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#f8fafc;font-weight:700">
          <option value="street">Street</option>
          <option value="beach">Beach</option>
          <option value="grass">Grass</option>
        </select>
      </div>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
        <button id="create-room-btn" type="button" style="padding:10px 20px;font-weight:700;border:0;border-radius:8px;background:#35f2a0;color:#071029;cursor:pointer">Create Room</button>
        <input id="join-code-input" type="text" maxlength="14" placeholder="Room code" value="${callbacks.initialCode ?? ''}" style="padding:10px 12px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#f8fafc;width:130px;text-transform:uppercase;text-align:center;font-weight:700" />
        <button id="join-room-btn" type="button" style="padding:10px 20px;font-weight:700;border:0;border-radius:8px;background:#38bdf8;color:#071029;cursor:pointer">Join</button>
      </div>
      <div id="room-share-box" style="display:none;background:#0f172a;padding:12px;border-radius:8px;border:1px solid #334155;max-width:420px;margin:0 auto">
        <div style="font-size:13px;color:#9fb4d6">Room Code: <strong id="room-code-text" style="color:#35f2a0;font-size:18px;letter-spacing:0.12em"></strong></div>
        <div style="margin-top:8px;display:flex;gap:8px;justify-content:center;align-items:center">
          <input id="share-link-input" type="text" readonly style="flex:1;min-width:200px;padding:6px 8px;border-radius:6px;border:1px solid #334155;background:#071029;color:#cbd5e1;font-size:12px" />
          <button id="copy-link-btn" type="button" style="padding:6px 12px;border:0;border-radius:6px;background:#35f2a0;color:#071029;font-weight:700;cursor:pointer">Copy</button>
        </div>
      </div>
      <p id="lobby-status" style="margin:0;min-height:20px;font-size:14px;color:#9fb4d6"></p>
      <div>
        <button id="lobby-back-btn" type="button" style="padding:8px 18px;border:1px solid #475569;border-radius:8px;background:transparent;color:#cbd5e1;cursor:pointer">Back</button>
      </div>
    </main>`;

  const statusEl = root.querySelector<HTMLParagraphElement>('#lobby-status')!;
  const shareBox = root.querySelector<HTMLDivElement>('#room-share-box')!;
  const codeText = root.querySelector<HTMLElement>('#room-code-text')!;
  const shareInput = root.querySelector<HTMLInputElement>('#share-link-input')!;
  const joinInput = root.querySelector<HTMLInputElement>('#join-code-input')!;
  const fieldSelect = root.querySelector<HTMLSelectElement>('#host-field-select')!;
  fieldSelect.value = getSelectedField() ?? 'street';
  fieldSelect.addEventListener('change', () => {
    setSelectedField(fieldSelect.value as FieldId);
  });

  const setStatus = (msg: string, isError = false): void => {
    statusEl.textContent = msg;
    statusEl.style.color = isError ? '#fb7185' : '#9fb4d6';
  };

  root.querySelector<HTMLButtonElement>('#create-room-btn')?.addEventListener('click', () => {
    setSelectedField(fieldSelect.value as FieldId);
    const code = makeRoomCode();
    codeText.textContent = code;
    shareInput.value = makeShareLink(code);
    shareBox.style.display = 'block';
    setStatus('Creating room...');
    callbacks.onHost(code, setStatus);
  });

  root.querySelector<HTMLButtonElement>('#copy-link-btn')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(shareInput.value);
    setStatus('Share link copied!');
  });

  root.querySelector<HTMLButtonElement>('#join-room-btn')?.addEventListener('click', () => {
    const code = normalizeRoomCode(joinInput.value);
    if (!isValidRoomCode(code)) {
      setStatus('Invalid room code. Enter 5 letters/numbers.', true);
      return;
    }
    setStatus(`Joining ${code}...`);
    callbacks.onJoin(code, setStatus);
  });

  root.querySelector<HTMLButtonElement>('#lobby-back-btn')?.addEventListener('click', callbacks.onBack);
}
