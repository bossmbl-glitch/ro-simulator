/** Classify only known chunk/import error text. Never include role payloads or
 * attachment content in user-facing diagnostics. Other failures are not
 * assumed to be stale assets. */
export type DummyPanelFailure='asset'|'render';
export function dummyPanelFailure(error:unknown):DummyPanelFailure{
 const message=error instanceof Error?error.message:'';
 return /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|loading chunk [\w-]+ failed|chunkloaderror|failed to load module script/i.test(message)||
  error instanceof Error&&error.name==='ChunkLoadError'?'asset':'render';
}
