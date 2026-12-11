import { ROOM_CODE_LENGTH } from '../config/game';

// No 0/O or 1/I, so codes are easy to read to a friend.
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const PEER_ID_PREFIX = 'gullyfb-';

export function makeRoomCode(random: () => number = Math.random): string {
  return Array.from({ length: ROOM_CODE_LENGTH }, () =>
    CODE_CHARS.charAt(Math.floor(random() * CODE_CHARS.length)),
  ).join('');
}

export function normalizeRoomCode(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  const withoutPrefix = trimmed.startsWith(PEER_ID_PREFIX.toUpperCase())
    ? trimmed.slice(PEER_ID_PREFIX.length)
    : trimmed;
  return withoutPrefix.replace(/[^A-Z0-9]/g, '');
}

export function isValidRoomCode(raw: string): boolean {
  const code = normalizeRoomCode(raw);
  return (
    code.length === ROOM_CODE_LENGTH &&
    [...code].every((ch) => CODE_CHARS.includes(ch))
  );
}

export function roomCodeToPeerId(code: string): string {
  return `${PEER_ID_PREFIX}${normalizeRoomCode(code)}`;
}

export function makeShareLink(code: string, baseUrl: string = window.location.href): string {
  const url = new URL(baseUrl);
  url.searchParams.set('room', normalizeRoomCode(code));
  return url.toString();
}

export function readRoomCodeFromUrl(search: string = window.location.search): string | null {
  const param = new URLSearchParams(search).get('room');
  if (!param) return null;
  const code = normalizeRoomCode(param);
  return isValidRoomCode(code) ? code : null;
}
