import Peer, { type DataConnection } from 'peerjs';
import { emptyCommand, type Command } from '../input/commands';
import type { MatchState } from '../sim/match';
import { commandsEqual, decodeMessage, encodeMessage } from './protocol';
import { roomCodeToPeerId } from './room';

const CONNECT_TIMEOUT_MS = 8000;
const SMOOTH_SPEED = 16;
const SNAP_DISTANCE = 4;

export interface GuestCallbacks {
  onStart: (state: MatchState) => void;
  onState: (state: MatchState) => void;
  onRematch: () => void;
  onDisconnect: (reason: string) => void;
  onError: (message: string) => void;
}

export interface GuestSession {
  sendInputIfChanged(command: Command): void;
  sendRematch(): void;
  dispose(): void;
}

/** Creates a PeerJS guest that sends input changes reliably and receives host state. */
export function createGuestSession(code: string, callbacks: GuestCallbacks): GuestSession {
  const peer = new Peer();
  let conn: DataConnection | null = null;
  let lastCommand: Command = emptyCommand();
  let inputSeq = 0;
  let lastStateSeq = -1;
  let opened = false;
  let disposed = false;
  let errorReported = false;

  const fail = (message: string): void => {
    if (errorReported || disposed) return;
    errorReported = true;
    callbacks.onError(message);
  };

  const timeout = setTimeout(() => {
    if (!opened && !disposed) {
      fail('Room not found or timed out. Check the code.');
      conn?.close();
      peer.destroy();
    }
  }, CONNECT_TIMEOUT_MS);

  peer.on('open', () => {
    if (disposed) return;
    conn = peer.connect(roomCodeToPeerId(code), { reliable: true });

    conn.on('open', () => {
      opened = true;
      clearTimeout(timeout);
    });

    conn.on('data', (raw) => {
      const msg = decodeMessage(raw);
      if (!msg) return;
      if (msg.type === 'full') {
        fail('Room is full.');
        conn?.close();
        return;
      }
      if (msg.type === 'start') {
        lastStateSeq = -1;
        callbacks.onStart(msg.state);
      } else if (msg.type === 'state' && msg.seq > lastStateSeq) {
        lastStateSeq = msg.seq;
        callbacks.onState(msg.state);
      } else if (msg.type === 'rematch') {
        callbacks.onRematch();
      }
    });

    conn.on('close', () => {
      clearTimeout(timeout);
      if (!disposed && !errorReported) {
        callbacks.onDisconnect(opened ? 'Host disconnected.' : 'Could not connect to room.');
      }
    });
  });

  peer.on('error', (err) => {
    clearTimeout(timeout);
    const type = (err as { type?: string }).type;
    if (type === 'peer-unavailable') {
      fail('Wrong room code or host is offline.');
    } else {
      fail('Unable to connect to room.');
    }
  });

  return {
    sendInputIfChanged(command: Command): void {
      if (!conn || !conn.open || commandsEqual(lastCommand, command)) return;
      lastCommand = {
        move: { ...command.move },
        sprint: command.sprint,
        actions: [...command.actions],
        ...(command.skillDir ? { skillDir: { ...command.skillDir } } : {}),
      };
      inputSeq++;
      conn.send(encodeMessage({ type: 'input', seq: inputSeq, command: lastCommand }));
    },
    sendRematch(): void {
      if (conn && conn.open) {
        conn.send(encodeMessage({ type: 'rematch' }));
      }
    },
    dispose(): void {
      disposed = true;
      clearTimeout(timeout);
      conn?.close();
      peer.destroy();
    },
  };
}

/** Smoothly interpolates rendered match state toward the latest host snapshot. */
export function smoothMatchState(
  current: MatchState,
  target: MatchState,
  dt: number,
): MatchState {
  const alpha = 1 - Math.exp(-SMOOTH_SPEED * Math.max(dt, 0));

  const ballDist = Math.hypot(
    target.ball.pos.x - current.ball.pos.x,
    target.ball.pos.y - current.ball.pos.y,
  );
  const ballPos =
    ballDist > SNAP_DISTANCE
      ? { ...target.ball.pos }
      : {
          x: current.ball.pos.x + (target.ball.pos.x - current.ball.pos.x) * alpha,
          y: current.ball.pos.y + (target.ball.pos.y - current.ball.pos.y) * alpha,
        };
  const ballZ =
    ballDist > SNAP_DISTANCE
      ? target.ball.z
      : current.ball.z + (target.ball.z - current.ball.z) * alpha;

  const byId = new Map(current.players.map((p) => [p.id, p]));
  const players = target.players.map((tp) => {
    const cp = byId.get(tp.id);
    if (!cp) return tp;
    const dist = Math.hypot(tp.pos.x - cp.pos.x, tp.pos.y - cp.pos.y);
    if (dist > SNAP_DISTANCE) return tp;

    const angleDiff = Math.atan2(
      Math.sin(tp.facing - cp.facing),
      Math.cos(tp.facing - cp.facing),
    );
    return {
      ...tp,
      pos: {
        x: cp.pos.x + (tp.pos.x - cp.pos.x) * alpha,
        y: cp.pos.y + (tp.pos.y - cp.pos.y) * alpha,
      },
      facing: cp.facing + angleDiff * alpha,
    };
  });

  return {
    ...target,
    ball: { ...target.ball, pos: ballPos, z: ballZ },
    players,
  };
}
