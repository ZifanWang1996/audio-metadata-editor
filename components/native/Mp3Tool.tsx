'use client';

import { OrganizerTools } from './OrganizerTools';
import { recordEvent } from '../../lib/record-event';
import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import type { Artwork, CheckedCopy, CoverOperation, Field, Operations, Track } from '../../lib/mp3-editor';
import type { UiStrings } from '../../lib/ui-strings';
import { useMp3Jobs } from './useMp3Jobs';

const fields = ['title', 'artist', 'album', 'track'] as const;
const empty = { title: '', artist: '', album: '', track: '' };
type Row = { id: number; file: File; track?: Track; error?: string; selected: boolean; copy?: CheckedCopy; saveError?: string };
type Progress = { phase: 'reading' | 'writing' | 'verifying'; done: number; total: number };

function useBlobUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) { setUrl(undefined); return; }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

function Cover({ art, t }: { art?: Artwork | null; t: UiStrings }) {
  const [blob, setBlob] = useState<Blob>();
  useEffect(() => { setBlob(art ? new Blob([art.data], { type: art.mime }) : undefined); }, [art]);
  const src = useBlobUrl(blob);
  return src ? <img className="cover-preview" width="48" height="48" src={src} alt={t.artworkAlt} /> : null;
}

function Receipt({ file, copy, t }: { file: File; copy: CheckedCopy; t: UiStrings }) {
  const url = useBlobUrl(copy.blob);
  const filenameId = useId();
  return <section className="receipt" data-receipt data-tool-output data-state="verified">
    <div className="receipt-head" style={{ flexWrap: 'wrap' }}><h3>{t.verified}</h3>
      <div style={{ minWidth: 0, maxWidth: '100%' }}>
        <bdi id={filenameId} style={{ display: 'block', overflowWrap: 'anywhere' }}>{file.name}</bdi>
        {url && <a className="control secondary" aria-describedby={filenameId} href={url} onClick={() => recordEvent('export')} download={`${file.name.replace(/\.mp3$/i, '')} - tagged.mp3`}>{t.download}</a>}
      </div>
    </div>
    <p>{t.checked}</p>
    <ul>{copy.changes.map(field => <li key={field}><strong>{t[field]}:</strong> {field === 'cover' ? (copy.tag.artwork ? t.artworkPresent : t.removed) : (copy.tag.values[field].join('; ') || t.removed)}</li>)}</ul>
  </section>;
}

export function Mp3Tool({ t, title, hint }: { t: UiStrings; title: string; hint?: string }) {
  const jobs = useMp3Jobs();
  const [expanded, setExpanded] = useState(false);
  const chooser = useRef<HTMLInputElement>(null);
  const albumInput = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const batch = useRef(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [active, setActive] = useState<number>();
  const [progress, setProgress] = useState<Progress>();
  const [drag, setDrag] = useState(false);
  const [values, setValues] = useState(empty);
  const [removes, setRemoves] = useState<Partial<Record<Field, boolean>>>({});
  const [cover, setCover] = useState<CoverOperation>();
  const [coverError, setCoverError] = useState<string>();
  const [readingCover, setReadingCover] = useState(false);
  const [notice, setNotice] = useState('');
  const errorText = (key: string) => t[key as keyof UiStrings] || t.damaged;
  const patch = (id: number, update: Partial<Row>) => setRows(current => current.map(row => row.id === id ? { ...row, ...update } : row));
  const [loadingExample, setLoadingExample] = useState(false);
  const [usedExample, setUsedExample] = useState(false);
  const busy = !!progress || loadingExample;
  const [confirmed, setConfirmed] = useState<Operations>({});
  const operations: Operations = {};
  for (const field of fields) {
    if (removes[field]) operations[field] = { kind: 'remove' };
    else if (values[field].trim()) operations[field] = { kind: 'set', value: values[field].trim() };
  }
  const changeCount = Object.keys(operations).length + Number(!!cover);
  const targets = rows.filter(row => row.selected && row.track && !row.track.viewOnly);
  const focused = rows.find(row => row.id === active) ?? rows.find(row => row.track);
  const editable = rows.some(row => row.track && !row.track.viewOnly);
  const reading = progress?.phase === 'reading';
  const lockFields = busy && !reading;
  const ready = targets.length > 0 && changeCount > 0 && !busy && !readingCover;
  const undo = () => { setValues(empty); setRemoves({}); setCover(undefined); setCoverError(undefined); };
  const cancel = () => {
    batch.current++;
    jobs.stop();
    setRows(current => current.map(row => row.track || row.error ? row : { ...row, error: 'cancelled' }));
    setProgress(undefined);
    setNotice(t.cancelled);
  };

  async function open(files: File[], replaceId?: number) {
    if (!files.length || busy || readingCover) return;
    const token = ++batch.current;
    const next = files.map((file, i) => ({ id: i === 0 && replaceId !== undefined ? replaceId : ++sequence.current, file, selected: false }));
    setNotice('');
    if (replaceId === undefined) { setRows(next); setActive(undefined); if (rows.length) { undo(); setUsedExample(false); } }
    else setRows(current => current.map(row => row.id === replaceId ? next[0] : row));
    setProgress({ phase: 'reading', done: 0, total: next.length });
    for (const [i, row] of next.entries()) {
      try {
        const track = await jobs.run<Track>({ kind: 'read', file: row.file });
        if (token !== batch.current) return;
        patch(row.id, { track, selected: !track.viewOnly });
        setActive(current => current ?? row.id);
      } catch (e) {
        if (token !== batch.current) return;
        patch(row.id, { error: e instanceof Error ? e.message : 'damaged' });
      }
      setProgress({ phase: 'reading', done: i + 1, total: next.length });
    }
    setProgress(undefined);
  }

  async function example() {
    if (busy || readingCover || rows.length) return;
    setLoadingExample(true); setNotice(t.loadingExample);
    try {
      const get = async (filename: string, type: string) => {
        const response = await fetch(`/examples/${filename}`);
        if (!response.ok) throw new Error();
        return new File([await response.blob()], filename, { type });
      };
      const [song, photo] = await Promise.all([get('come-up-for-air.mp3', 'audio/mpeg'), get('water-lilies.jpg', 'image/jpeg')]);
      const art = await jobs.run<Artwork>({ kind: 'cover', file: photo });
      setCover({ kind: 'set', art }); setValues({ ...empty, album: t.exampleAlbum });
      setUsedExample(true); await open([song]);
    } catch { setNotice(t.exampleError); }
    finally { setLoadingExample(false); }
  }

  function choose(event: ChangeEvent<HTMLInputElement>, replaceId?: number) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    void open(files, replaceId);
  }

  async function loadCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setReadingCover(true); setCoverError(undefined); setCover(undefined);
    try { setCover({ kind: 'set', art: await jobs.run<Artwork>({ kind: 'cover', file }) }); }
    catch (e) { setCoverError(e instanceof Error ? e.message : 'coverInvalid'); }
    finally { setReadingCover(false); }
  }

  async function save() {
    if (!ready) { if (!rows.length || !editable) chooser.current?.focus(); else if (!busy) albumInput.current?.focus(); return; }
    const token = ++batch.current;
    recordEvent('task_start');
    let verified = false;
    setNotice('');
    setProgress({ phase: 'writing', done: 0, total: targets.length });
    for (const [i, row] of targets.entries()) {
      patch(row.id, { saveError: undefined });
      setProgress({ phase: 'writing', done: i, total: targets.length });
      try {
        const copy = await jobs.run<CheckedCopy>({ kind: 'write', file: row.file, operations, cover }, () => {
          if (token === batch.current) setProgress({ phase: 'verifying', done: i, total: targets.length });
        });
        if (token !== batch.current) return;
        patch(row.id, { copy });
        setConfirmed(operations);
        verified = true;
      } catch (e) {
        if (token !== batch.current) return;
        patch(row.id, { saveError: e instanceof Error ? e.message : 'verifyFailed' });
      }
    }
    if (verified) recordEvent('task_complete');
    setProgress(undefined);
  }

  function fieldInput(field: Field) {
    return <div className="field-group" key={field}>
      <label htmlFor={`edit-${field}`}>{t[field]}</label>
      <div className="field-row"><input ref={field === 'album' ? albumInput : undefined} className="field" id={`edit-${field}`} data-tool-input={field} name={field} value={values[field]} disabled={lockFields || !!removes[field]} onChange={e => setValues({ ...values, [field]: e.target.value })} maxLength={1024} />
      <label className="check"><input type="checkbox" checked={!!removes[field]} disabled={lockFields} onChange={e => setRemoves({ ...removes, [field]: e.target.checked })} aria-label={`${t.remove} ${t[field]}`} />{t.remove}</label></div>
    </div>;
  }

  const status = progress?.phase === 'reading' ? t.reading : progress?.phase === 'writing' ? t.writing : t.verifying;
  return <article className="editor-card" data-tool="edit" data-tool-id="edit" data-capability="edit" data-operation="edit" data-state={progress?.phase ?? (rows.some(r => r.copy) ? 'verified' : editable ? 'editing' : rows.length ? 'invalid' : 'empty')}>
    <h2>{editable ? t.tagsReady : title}</h2>
    <div className={`drop${drag ? ' drag-over' : ''}`} onDragOver={event => { event.preventDefault(); if (!busy) setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={event => { event.preventDefault(); setDrag(false); void open(Array.from(event.dataTransfer.files)); }}>
      <strong>{t.drop}</strong><label className="control secondary pick" aria-disabled={busy || readingCover || undefined}>{t.choose}<input ref={chooser} id="tracks" name="tracks" data-tool-input="tracks" type="file" multiple accept=".mp3,audio/mpeg" disabled={busy || readingCover} onChange={choose} aria-label={t.choose} /></label>
    </div>
    {!rows.length && hint && <p className="editor-hint">{hint}</p>}
    {progress && <div className="job-progress stage" role="status"><strong>{status}</strong><span>{progress.done} / {progress.total} {t.complete}</span><progress aria-label={status} max={progress.total} value={progress.done} /><button className="quiet" type="button" onClick={cancel}>{t.cancel}</button></div>}
    {notice && <p role="status">{notice}</p>}
    {rows.length > 0 && <ul className="file-list" aria-label={t.trackPreview}>
      {rows.map(row => <li key={row.id}><div className="file-line">
        {row.track && <label className="check select-track"><input type="checkbox" checked={row.selected} disabled={busy || !!row.track.viewOnly} onChange={e => patch(row.id, { selected: e.target.checked })} aria-label={row.file.name} /></label>}
        {row.track ? <button className="quiet file-name" type="button" onClick={() => setActive(row.id)} aria-expanded={focused?.id === row.id} aria-controls={focused?.id === row.id ? 'track-preview' : undefined}>{row.file.name}</button> : <strong>{row.file.name}</strong>}
        {row.track && <span className="supporting">{row.track.versions.join(', ') || t.untagged}</span>}
      </div>{row.error && <div className="file-error"><p><strong>{t.fileError}:</strong> {errorText(row.error)}</p><label className="control secondary pick" aria-disabled={busy || readingCover || undefined}>{t.replace}<input type="file" accept=".mp3,audio/mpeg" disabled={busy || readingCover} onChange={e => choose(e, row.id)} aria-label={`${t.replace}: ${row.file.name}`} /></label></div>}
      {row.track?.viewOnly && <p>{errorText(row.track.viewOnly)}</p>}
      {row.saveError && <p role="status" className="file-error">{errorText(row.saveError)}</p>}
      </li>)}
    </ul>}
    <div className="two stage">
      <section className="edit-controls">
        {fieldInput('album')}
        <details onToggle={e => setExpanded(e.currentTarget.open)}><summary>{t.moreFields}</summary>
          <div className="extra-fields">
          {expanded && fields.filter(field => field !== 'album').map(fieldInput)}
          <div className="field-group"><label htmlFor="edit-cover">{t.cover}</label><input className="field" data-tool-input="cover" id="edit-cover" name="cover" type="file" accept="image/jpeg,image/png" disabled={lockFields || readingCover} onChange={loadCover} />
          <label className="check">{expanded && <input type="checkbox" checked={cover?.kind === 'remove'} disabled={busy || readingCover} onChange={e => setCover(e.target.checked ? { kind: 'remove' } : undefined)} />}{t.removeCover}</label>
          {cover?.kind === 'set' && <p>{t.setCover}</p>}{coverError && <p role="alert">{errorText(coverError)}</p>}</div>
          </div>
        </details>
        {!!changeCount && <div className="pending"><span>{changeCount} {t.pending}</span><button className="quiet" type="button" onClick={undo} disabled={lockFields || readingCover}>{t.undo}</button></div>}
    <div className="save-row"><button className="control primary" type="button" data-tool-primary data-jtbd-action aria-disabled={!ready} onClick={save}>{busy ? status : ready ? t.save : !rows.length || !editable ? t.waiting : t.needsEdit}</button></div>
    {rows.map(row => row.copy && <Receipt key={row.id} file={row.file} copy={row.copy} t={t} />)}
      </section>
      {focused?.track && <section className="face" id="track-preview"><h3>{focused.file.name}</h3>
        <dl className="diff">{fields.map(field => {
          const op = focused.selected ? operations[field] : undefined;
          return <div key={field}><dt>{t[field]}</dt><dd>{focused.track?.values[field].join('; ') || t.missing}</dd><dd>{op ? (op.kind === 'remove' ? t.removed : op.value) : t.kept}</dd></div>;
        })}<div><dt>{t.cover}</dt><dd>{focused.track.artwork ? <Cover art={focused.track.artwork} t={t} /> : t.missing}</dd><dd>{focused.selected && cover ? (cover.kind === 'remove' ? t.removed : <Cover art={cover.art} t={t} />) : t.kept}</dd></div></dl>
        <p className="supporting">{t.otherKept}</p>
        {focused.selected && focused.track.versions.includes('ID3v1') && fields.some(field => operations[field]) && <p className="supporting">{t.legacyEdits}</p>}
      </section>}
    </div>

    {!rows.length && <button className="quiet" type="button" disabled={busy || readingCover} onClick={example} data-shipsite-example>{loadingExample ? t.loadingExample : t.tryExample}</button>}
    {(loadingExample || usedExample) && <aside className="example-credit" data-shipsite-example-credit aria-label={t.exampleCredits}><p><a href="https://ccmixter.org/files/SackJo22/30285">“{t.exampleSong}”</a> {t.exampleArtist} <a href="https://creativecommons.org/licenses/by/3.0/">{t.exampleLicence}</a>. {t.exampleEncoding}</p><p><a href="https://commons.wikimedia.org/wiki/File:Nymphaea_sp_(flowers)_01.jpg">“{t.examplePhoto}”</a> {t.examplePhotoCredit}</p></aside>}
    <OrganizerTools t={t} confirmed={confirmed} tracks={targets.flatMap(row => row.track ? [{ id: row.id, file: row.file, track: row.track }] : [])} locked={busy || readingCover} apply={ops => {
      const next = {...empty}; const removed: Partial<Record<Field,boolean>> = {};
      for(const f of fields){const op=ops[f];if(op?.kind === "set") next[f]=op.value; else if(op) removed[f]=true;}
      setValues(next); setRemoves(removed); setCover(undefined);
    }} />
  </article>;
}
