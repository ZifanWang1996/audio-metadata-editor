'use client';

import { useEffect, useState } from 'react';
import type { Operations, Track } from '../../lib/mp3-editor';
import type { UiStrings } from '../../lib/ui-strings';

const fields = ['album', 'title', 'artist'] as const;
const storageKey = 'audio-metadata-editor:local-rules:v1';
type Preset = { name: string; operations: Operations };
type Row = { id: number; file: File; track: Track };
type Props = { t: UiStrings; confirmed: Operations; tracks: Row[]; apply: (ops: Operations) => void; locked: boolean };

function reusable(ops: Operations): Operations {
  const result: Operations = {};
  for (const field of fields) {
    const op = ops?.[field];
    if (op?.kind === 'remove' || (op?.kind === 'set' && typeof op.value === 'string' && op.value.trim() && op.value.length <= 1024)) result[field] = op;
  }
  return result;
}

function readPresets(): Preset[] {
  const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (!Array.isArray(stored)) return [];
  return stored.flatMap(preset => {
    if (typeof preset?.name !== 'string' || !preset.name.trim() || preset.name.length > 80) return [];
    const operations = reusable(preset.operations);
    return Object.keys(operations).length ? [{ name: preset.name, operations }] : [];
  });
}

export function OrganizerTools({ t, confirmed, tracks, locked, apply }: Props) {
  const [name, setName] = useState('');
  const [presets, setPresets] = useState<Preset[]>([]);
  const [chosen, setChosen] = useState('');
  const [required, setRequired] = useState<'artist' | 'title'>('artist');
  const [check, setCheck] = useState<{ required: typeof required; tracks: Row[] }>();
  const [preview, setPreview] = useState<{ tracks: Row[]; name: string; operations: Operations }>();
  const [message, setMessage] = useState('');
  const rules = reusable(confirmed);
  const hasRules = Object.keys(rules).length > 0;
  const selected = presets.find(preset => preset.name === chosen);
  const stillCurrent = (snapshot: Row[]) => snapshot.length === tracks.length && snapshot.every((row, i) => row.id === tracks[i].id && row.track === tracks[i].track);
  const previewVisible = preview && preview.name === chosen && stillCurrent(preview.tracks);
  const reportVisible = check && check.required === required && stillCurrent(check.tracks);

  useEffect(() => {
    try { setPresets(readPresets()); }
    catch { setMessage('Saved rules could not be loaded from this browser.'); }
  }, []);

  function persist(next: Preset[], selection: string, success: string) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setPresets(next);
      setChosen(selection);
      setPreview(undefined);
      setMessage(success);
    } catch { setMessage('Changes to saved rules could not be stored in this browser.'); }
  }

  function saveRule() {
    const label = name.trim();
    if (!hasRules || !label || locked) return;
    if (presets.some(preset => preset.name === label)) {
      setMessage('That name is already in use. Choose a different name.');
      return;
    }
    persist([...presets, { name: label, operations: rules }], label, 'Rule saved on this device.');
  }

  function applyRule() {
    if (!selected || !tracks.length || locked) return;
    apply(selected.operations);
    setPreview({ tracks, ...selected });
    setMessage('Rule loaded into the editor. Review the changes, then save tagged copies.');
  }

  return <div className="organizer-tools stage">
    <details data-tool="reuse" data-tool-id="reuse" data-capability="reuse" data-operation="reuse">
      <summary>{t.savedOperations}</summary>
      <p>{t.ruleHint} Rules are saved in this browser.</p>
      {hasRules && <div className="field-group">
        <p>{fields.flatMap(field => {
          const op = rules[field];
          return op ? [`${t[field]}: ${op.kind === 'remove' ? t.removed : op.value}`] : [];
        }).join('; ')}</p>
        <label htmlFor="preset-name">{t.ruleName}</label>
        <input id="preset-name" className="field" data-tool-input="name" value={name} onChange={event => setName(event.target.value)} maxLength={80} />
        <button type="button" className="control secondary" data-primary-action disabled={locked || !name.trim()} onClick={saveRule}>{t.saveRule}</button>
      </div>}
      {presets.length > 0 && <div className="field-group">
        <label htmlFor="saved-presets">{t.chooseRule}</label>
        <select id="saved-presets" className="field" data-saved-presets value={chosen} onChange={event => { setChosen(event.target.value); setPreview(undefined); setMessage(''); }}>
          <option value="">{t.chooseRule}</option>
          {presets.map(preset => <option key={preset.name} value={preset.name}>{preset.name}</option>)}
        </select>
        <button type="button" className="control secondary" disabled={locked || !selected || !tracks.length} onClick={applyRule}>{t.applyRule}</button>
        <button type="button" className="quiet" disabled={locked || !selected} onClick={() => persist(presets.filter(preset => preset.name !== chosen), '', t.ruleDeleted)}>{t.deleteRule}</button>
        {!tracks.length && <p>Choose MP3 files to apply a saved rule.</p>}
      </div>}
      <div data-preset-preview data-tool-output role="status">{message}{previewVisible && <ul>{tracks.map(row => <li key={row.id}><bdi>{row.file.name}</bdi> — {fields.flatMap(field => {
        const op = preview.operations[field];
        return op ? [`${t[field]}: ${row.track.values[field].join('; ') || t.missing} → ${op.kind === 'remove' ? t.removed : op.value}`] : [];
      }).join('; ')}</li>)}</ul>}</div>
    </details>
    <details data-tool="missing" data-tool-id="missing" data-capability="missing" data-operation="missing" data-state={reportVisible ? 'success' : 'idle'}>
      <summary>{t.requiredFields}</summary>
      <div className="field-group">
        <label htmlFor="required-field">{t.requiredField}</label>
        <select id="required-field" className="field" data-tool-input="required-field" value={required} onChange={event => { setRequired(event.target.value === 'title' ? 'title' : 'artist'); setCheck(undefined); }}>
          <option value="artist">{t.artist}</option><option value="title">{t.title}</option>
        </select>
        <button type="button" className="control secondary" data-primary-action data-jtbd-action disabled={locked || !tracks.length} onClick={() => setCheck({ tracks, required })}>{t.checkBatch}</button>
      </div>
      {!tracks.length && <p>Choose MP3 files and select the tracks to check.</p>}
      <div role="status" data-tool-output data-state={reportVisible ? 'success' : 'idle'}>{reportVisible && <>{t.missingReport}<ul>{tracks.map(row => <li key={row.id}><bdi>{row.file.name}</bdi> — {row.track.values[required].some(value => value.trim()) ? `${t[required]}: ${t.fieldPresent}` : `${t.missing}: ${t[required]}`}</li>)}</ul></>}</div>
    </details>
  </div>;
}
