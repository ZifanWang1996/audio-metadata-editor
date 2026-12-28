import { readCover, readTrack, writeCheckedCopy, Mp3Error, type CoverOperation, type Operations } from './mp3-editor';

export type Job = { kind: 'read' | 'cover'; file: Blob } | { kind: 'write'; file: Blob; operations: Operations; cover?: CoverOperation };
export type RequestMessage = { id: number; job: Job };
const port = self;
port.addEventListener('message', async ({ data }: MessageEvent<RequestMessage>) => {
  const { id, job } = data;
  try {
    const result = job.kind === 'write'
      ? await writeCheckedCopy(job.file, job.operations, job.cover, () => port.postMessage({ id, verifying: true }))
      : job.kind === 'read' ? await readTrack(job.file) : await readCover(job.file);
    port.postMessage({ id, result });
  } catch (e) {
    port.postMessage({ id, error: e instanceof Mp3Error ? e.code : job.kind === 'write' ? 'verifyFailed' : job.kind === 'cover' ? 'coverInvalid' : 'damaged' });
  }
});
