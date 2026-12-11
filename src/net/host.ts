import Peer, { type DataConnection } from 'peerjs';
import { emptyCommand, type Command } from '../input/commands';
import type { MatchState } from '../sim/match';
import { decodeMessage, encodeMessage, type NetMessage } from './protocol';
import { roomCodeToPeerId } from './room';

export const STATE_SEND_HZ = 25;
const STATE_SEND_INTERVAL = 1 / STATE_SEND_HZ;

export interface HostCallbacks {
  onReady: (code: string) => void;
  onGuestJoin: () => void;
  onGuestDisconnect: (reason: string) => void;
  onRematchRequest: () => void;
  onError: (message: string) => void;
}

export interface HostSession {
  getGuestCommand(): Command;
  sendStart(state: MatchState): void;
  maybeSendState(state: MatchState, dt: number): void;
  sendRematch(): void;
  dispose(): void;
}

/** Creates a PeerJS host that runs the match and streams state 25 times per second. */
export function createHostSession(code: string, callbacks: HostCallbacks): HostSession {
  const peer = new Peer(roomCodeToPeerId(code));
  let guestConn: DataConnection | null = null;
  let guestCommand: Command = emptyCommand();
  let lastInputSeq = -1;
  let stateSeq = 0;
  let sendAccum = 0;
  let disposed = false;

  const sendToGuest = (msg: NetMessage): void => {
    if (guestConn && guestConn.open) {
      guestConn.send(encodeMessage(msg));
    }
  };

  peer.on('open', () => {
    if (!disposed) callbacks.onReady(code);
  });

  peer.on('connection', (conn) => {
    if (guestConn && guestConn.open) {
      conn.on('open', () => {
        conn.send(encodeMessage({ type: 'full' }));
        setTimeout(() => conn.close(), 100);
      });
      return;
    }

    guestConn = conn;
    lastInputSeq = -1;
    guestCommand = emptyCommand();

    conn.on('open', () => {
      sendToGuest({ type: 'welcome', seq: stateSeq });
      callbacks.onGuestJoin();
    });

    conn.on('data', (raw) => {
      const msg = decodeMessage(raw);
      if (!msg) return;
      if (msg.type === 'input' && msg.seq > lastInputSeq) {
        lastInputSeq = msg.seq;
        guestCommand = msg.command;
      } else if (msg.type === 'rematch') {
        callbacks.onRematchRequest();
      }
    });

    conn.on('close', () => {
      if (guestConn === conn) {
        guestConn = null;
        guestCommand = emptyCommand();
        if (!disposed) callbacks.onGuestDisconnect('Opponent disconnected.');
      }
    });

    conn.on('error', () => {
      if (guestConn === conn) {
        guestConn = null;
        if (!disposed) callbacks.onGuestDisconnect('Connection lost.');
      }
    });
  });

  peer.on('error', (err) => {
    if (disposed) return;
    const type = (err as { type?: string }).type;
    if (type === 'unavailable-id') {
      callbacks.onError('Room code already in use. Try creating another room.');
    } else {
      callbacks.onError('Network error while hosting room.');
    }
  });

  return {
    getGuestCommand(): Command {
      return guestCommand;
    },
    sendStart(state: MatchState): void {
      sendAccum = 0;
      sendToGuest({ type: 'start', state });
    },
    maybeSendState(state: MatchState, dt: number): void {
      sendAccum += dt;
      if (sendAccum < STATE_SEND_INTERVAL) return;
      sendAccum -= STATE_SEND_INTERVAL;
      stateSeq++;
      sendToGuest({ type: 'state', seq: stateSeq, state });
    },
    sendRematch(): void {
      sendToGuest({ type: 'rematch' });
    },
    dispose(): void {
      disposed = true;
      guestConn?.close();
      peer.destroy();
    },
  };
}
