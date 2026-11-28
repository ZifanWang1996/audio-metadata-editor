import { parseBlob } from 'music-metadata';

export const fields = ['title', 'artist', 'album', 'track'] as const;
export type Field = typeof fields[number];
const ids = { title: 'TIT2', artist: 'TPE1', album: 'TALB', track: 'TRCK' } as const;
export type Operation = { kind: 'set'; value: string } | { kind: 'remove' };
export type Operations = Partial<Record<Field, Operation>>;
export type CoverOperation = { kind: 'set'; art: Artwork } | { kind: 'remove' };
export type Artwork = { mime: string; data: Uint8Array<ArrayBuffer> };
export type TagValues = Record<Field, string[]>;
export type Track = { values: TagValues; versions: string[]; artwork: Artwork | null; viewOnly: 'specialTag' | 'legacyTag' | 'unusualAudio' | null };
export type CheckedCopy = { blob: Blob; tag: Track; changes: (Field | 'cover')[] };
export class Mp3Error extends Error {
  constructor(public readonly code: 'notMp3' | 'damaged' | 'coverInvalid' | 'coverTooLarge' | 'readOnly' | 'invalidChange' | 'verifyFailed') {
    super(code);
  }
}

const MAX_TAG = 32 * 1024 * 1024;
const MAX_COVER = 16 * 1024 * 1024;
// https://id3.org/ID3v1 — a standard trailer can coexist with a leading ID3v2 tag.
const legacyText = { title: 3, artist: 33, album: 63 } as const;
function legacyTrack(trailer: Uint8Array) {
  return trailer[125] === 0 ? trailer[126] : 0;
}
function updateLegacy(trailer: Uint8Array<ArrayBuffer>, edited: Field[]) {
  const next = trailer.slice();
  // ID3v2 holds the full replacement; clear the old duplicate so it cannot
  // reappear in players that fall back to ID3v1 (including after a removal).
  for (const field of edited) {
    if (field === 'track') {
      if (legacyTrack(trailer)) next[126] = 0;
    } else {
      const start = legacyText[field];
      next.fill(0, start, start + 30);
    }
  }
  return next;
}
const utf8 = new TextEncoder();
const ascii = (data: Uint8Array) => String.fromCharCode(...data);
const bytes = async (file: Blob, start: number, end: number) => new Uint8Array(await file.slice(start, end).arrayBuffer());
const has = (data: Uint8Array, at: number, s: string) => [...s].every((c, i) => data[at + i] === c.charCodeAt(0));
const equal = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

// https://mutagen-specs.readthedocs.io/en/latest/id3/id3v2.3.0.html
// https://mutagen-specs.readthedocs.io/en/latest/id3/id3v2.4.0-structure.html
function readSize(data: Uint8Array, at: number, shift: 7 | 8) {
  let n = 0;
  for (let i = at; i < at + 4; i++) {
    if (data[i] === undefined || (shift === 7 && data[i] >= 128)) throw new Mp3Error('damaged');
    n = n * (1 << shift) + data[i];
  }
  return n;
}
function putSize(data: Uint8Array, at: number, n: number, shift: 7 | 8) {
  for (let i = at + 3; i >= at; i--) {
    data[i] = n % (1 << shift);
    n = Math.floor(n / (1 << shift));
  }
}
function mpegFrame(data: Uint8Array, at: number) {
  if (at + 4 > data.length) return null;
  const [a, b, c] = [data[at], data[at + 1], data[at + 2]];
  if (a !== 255 || (b & 0xe6) !== 0xe2) return null;
  const version = (b >> 3) & 3;
  const rate = (c >> 2) & 3;
  const index = c >> 4;
  if (version === 1 || rate === 3 || index === 15) return null;
  const kbps = (version === 3 ? [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320] : [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160])[index];
  const hz = [44100,48000,32000][rate] / (version === 3 ? 1 : version === 2 ? 2 : 4);
  return { hz, version, length: index ? Math.floor((version === 3 ? 144000 : 72000) * kbps / hz) + ((c >> 1) & 1) : 0 };
}
function tagFrames(data: Uint8Array<ArrayBuffer>, version: number) {
  const frames: { id: string; raw: Uint8Array<ArrayBuffer>; body: Uint8Array<ArrayBuffer> }[] = [];
  let special = false;
  for (let at = 0; at < data.length;) {
    if (data[at] === 0 && !data.subarray(at).some(Boolean)) break;
    if (at + 10 > data.length) throw new Mp3Error('damaged');
    const id = ascii(data.subarray(at, at + 4));
    const size = readSize(data, at + 4, version === 4 ? 7 : 8);
    if (!/^[A-Z0-9]{4}$/.test(id) || !size || at + 10 + size > data.length) throw new Mp3Error('damaged');
    special ||= Boolean(data[at + 8] || data[at + 9]);
    const raw = data.subarray(at, at + 10 + size);
    frames.push({ id, raw, body: raw.subarray(10) });
    at += raw.length;
  }
  return { frames, special };
}
function imageMime(p: Uint8Array) {
  if (p[0] === 0x89 && has(p, 1, 'PNG\r\n\u001a\n')) return 'image/png';
  if (p[0] === 0xff && p[1] === 0xd8 && p[2] === 0xff) return 'image/jpeg';
  return null;
}
async function inspect(file: Blob) {
  const head = await bytes(file, 0, 10);
  const tagged = has(head, 0, 'ID3');
  const version = tagged ? head[3] : 3;
  const tagSize = tagged ? readSize(head, 6, 7) : 0;
  const offset = tagged ? 10 + tagSize + (version === 4 && (head[5] & 0x10) ? 10 : 0) : 0;
  if (offset > file.size || tagSize > MAX_TAG) throw new Mp3Error('damaged');
  const probe = await bytes(file, offset, offset + 65536);
  const first = mpegFrame(probe, 0);
  let found = false;
  for (let at = 0; at + 4 <= probe.length; at++) {
    const frame = mpegFrame(probe, at);
    const next = frame?.length ? mpegFrame(probe, at + frame.length) : null;
    if (frame && next && next.length && frame.hz === next.hz && frame.version === next.version && at + frame.length + next.length <= probe.length) {
      found = true;
      break;
    }
  }
  let parsed;
  try {
    parsed = await parseBlob(file, { duration: false, skipCovers: false });
  } catch {
    throw new Mp3Error(found || tagged || first ? 'damaged' : 'notMp3');
  }
  const { format, native, common } = parsed;
  if (!found && first?.length !== 0) throw new Mp3Error(first || tagged || format.codec?.includes('Layer 3') ? 'damaged' : 'notMp3');
  if (format.container !== 'MPEG' || !format.codec?.includes('Layer 3')) throw new Mp3Error(found ? 'damaged' : 'notMp3');
  const tail = await bytes(file, Math.max(offset, file.size - 355), file.size);
  const v1 = has(tail, tail.length - 128, 'TAG');
  const tailEnd = tail.length - (v1 ? 128 : 0);
  const alternate = (v1 && has(tail, tailEnd - 227, 'TAG+')) || has(tail, tailEnd - 32, 'APETAGEX') || has(tail, tailEnd - 10, '3DI') || has(tail, tailEnd - 9, 'LYRICS200') || has(tail, tailEnd - 9, 'LYRICSEND');
  const legacy = v1 ? tail.subarray(tailEnd) : null;
  const versions = [...new Set([...(tagged ? [`ID3v2.${version}`] : []), ...(format.tagTypes ?? []), ...(v1 ? ['ID3v1'] : [])])];
  let viewOnly: Track['viewOnly'] = ![3,4].includes(version) || (tagged && (head[4] !== 0 || head[5] !== 0)) ? 'specialTag' : null;
  if (alternate || versions.some(type => type !== `ID3v2.${version}` && !(type === 'ID3v1' && legacy))) viewOnly = 'legacyTag';
  if (!first?.length) viewOnly ??= 'unusualAudio';
  let frames: ReturnType<typeof tagFrames>['frames'] = [];
  if (tagged && !viewOnly) {
    const scan = tagFrames(await bytes(file, 10, 10 + tagSize), version);
    frames = scan.frames;
    if (scan.special) viewOnly = 'specialTag';
  }
  const modern = native[`ID3v2.${version}`] ?? [];
  const picture = common.picture?.find(p => p.type === 'Cover (front)') ?? common.picture?.[0];
  const values = Object.fromEntries(fields.map(field => {
    const raw = modern.filter(t => t.id === ids[field]).flatMap(t => typeof t.value === 'string' ? t.value.split('\0').filter(Boolean) : []);
    const fallback = field === 'artist' ? common.artists ?? (common.artist ? [common.artist] : []) : field === 'track' ? (common.track.no == null ? [] : [`${common.track.no}${common.track.of != null ? `/${common.track.of}` : ''}`]) : common[field] ? [common[field]] : [];
    // ID3v1.0 uses both of the would-be track bytes for its comment.
    const track = legacy && !viewOnly && field === 'track' ? legacyTrack(legacy) : null;
    return [field, raw.length ? raw : track === null ? fallback : track ? [String(track)] : []];
  })) as TagValues;
  const artwork = picture ? { mime: imageMime(picture.data) ?? (/^image\/(gif|bmp|webp)$/.test(picture.format) ? picture.format : 'application/octet-stream'), data: Uint8Array.from(picture.data) } : null;
  return { values, versions, artwork, viewOnly, frames, offset, version, legacy };
}
export async function readTrack(blob: Blob): Promise<Track> {
  const { values, versions, artwork, viewOnly } = await inspect(blob);
  return { values, versions, artwork, viewOnly };
}
export async function readCover(blob: Blob): Promise<Artwork> {
  if (blob.size > MAX_COVER) throw new Mp3Error('coverTooLarge');
  const data = await bytes(blob, 0, blob.size);
  const mime = imageMime(data);
  if (!mime) throw new Mp3Error('coverInvalid');
  if (typeof createImageBitmap !== 'undefined') {
    const bitmap = await createImageBitmap(new Blob([data], { type: mime })).catch(() => null);
    if (!bitmap) throw new Mp3Error('coverInvalid');
    bitmap.close();
  }
  return { data, mime };
}
function makeFrame(id: string, body: Uint8Array, version: number) {
  const out = new Uint8Array(10 + body.length);
  out.set(utf8.encode(id));
  putSize(out, 4, body.length, version === 4 ? 7 : 8);
  out.set(body, 10);
  return out;
}
function textBody(value: string, version: number) {
  if (version === 4) return Uint8Array.of(3, ...utf8.encode(value));
  const out = new Uint8Array(3 + 2 * value.length);
  out.set([1, 0xff, 0xfe]);
  const view = new DataView(out.buffer);
  for (let i = 0; i < value.length; i++) view.setUint16(3 + 2 * i, value.charCodeAt(i), true);
  return out;
}
function coverBody(art: Artwork) {
  const prefix = utf8.encode(`\0${art.mime}\0\x03\0`);
  const out = new Uint8Array(prefix.length + art.data.length);
  out.set(prefix);
  out.set(art.data, prefix.length);
  return out;
}
function isFront(frame: Awaited<ReturnType<typeof inspect>>['frames'][number]) {
  if (frame.id !== 'APIC') return false;
  const mimeEnd = frame.body.indexOf(0, 1);
  if (mimeEnd < 1 || mimeEnd + 1 >= frame.body.length) throw new Mp3Error('damaged');
  return frame.body[mimeEnd + 1] === 3;
}
export function validValue(field: Field, value: string) {
  return Boolean(value.trim()) && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value) && (field !== 'track' || /^\d+(\/\d+)?$/.test(value));
}
export async function writeCheckedCopy(file: Blob, operations: Operations, cover?: CoverOperation, onVerify?: () => void): Promise<CheckedCopy> {
  const source = await inspect(file);
  if (source.viewOnly) throw new Mp3Error('readOnly');
  const usedFields = fields.filter(f => operations[f]);
  const editedIds: Set<string> = new Set(usedFields.map(f => ids[f]));
  // Replace/remove the cover pictures without touching other tag frames.
  const preserved = source.frames.filter(frame => !editedIds.has(frame.id) && !(cover && frame.id === 'APIC'));
  const partList = preserved.map(frame => frame.raw);
  for (const field of usedFields) {
    const op = operations[field]!;
    if (op.kind === 'set') {
      if (!validValue(field, op.value)) throw new Mp3Error('invalidChange');
      partList.push(makeFrame(ids[field], textBody(op.value, source.version), source.version));
    }
  }
  if (cover?.kind === 'set') partList.push(makeFrame('APIC', coverBody(cover.art), source.version));
  const len = partList.reduce((total, part) => total + part.length, 0);
  if (len > MAX_TAG) throw new Mp3Error('coverTooLarge');
  const header = Uint8Array.of(0x49, 0x44, 0x33, source.version, 0, 0, 0, 0, 0, 0);
  putSize(header, 6, len, 7);
  const audio = file.slice(source.offset, file.size - (source.legacy?.length ?? 0));
  const legacy = source.legacy ? updateLegacy(source.legacy, usedFields) : null;
  const blob = new Blob([...(len ? [header, ...partList] : []), audio, ...(legacy ? [legacy] : [])], { type: 'audio/mpeg' });
  onVerify?.();
  try {
    const result = await inspect(blob);
    const untouched = result.frames.filter(f => !editedIds.has(f.id) && !(cover && f.id === 'APIC'));
    if (result.viewOnly || (len > 0 && source.version !== result.version) || preserved.length !== untouched.length || preserved.some((f, i) => !equal(f.raw, untouched[i].raw))) throw new Error();
    for (const field of fields) {
      const op = operations[field];
      const expected = op?.kind === 'set' ? [op.value] : op?.kind === 'remove' ? [] : source.values[field];
      if (JSON.stringify(expected) !== JSON.stringify(result.values[field])) throw new Error();
    }
    if (cover?.kind === 'set' && (result.frames.filter(f => f.id === 'APIC').length !== 1 || !result.frames.some(isFront) || !result.artwork || result.artwork.mime !== cover.art.mime || !equal(result.artwork.data, cover.art.data))) throw new Error();
    if (cover?.kind === 'remove' && result.frames.some(f => f.id === 'APIC')) throw new Error();
    if (legacy ? !result.legacy || !equal(legacy, result.legacy) : result.legacy) throw new Error();
    if (blob.size - result.offset - (result.legacy?.length ?? 0) !== audio.size) throw new Error();
    for (let at = 0; at < audio.size; at += 1024 * 1024) {
      const end = Math.min(audio.size, at + 1024 * 1024);
      const [original, copied] = await Promise.all([bytes(audio, at, end), bytes(blob, result.offset + at, result.offset + end)]);
      if (!equal(original, copied)) throw new Error();
    }
    const { values, versions, artwork, viewOnly } = result;
    return { blob, tag: { values, versions, artwork, viewOnly }, changes: [...usedFields, ...(cover ? ['cover' as const] : [])] };
  } catch {
    throw new Mp3Error('verifyFailed');
  }
}
