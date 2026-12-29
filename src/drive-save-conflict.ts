/** Appdata uses append-only snapshots. Compare the remote head last seen or
 * acknowledged by this session, and the exact local snapshot about to be sent.
 * This guard does not claim a cross-device atomic lock on the Drive service. */
export type DriveConflict=Readonly<{head:string|null;snapshot:string}>;
export function driveSaveDecision(knownHead:string|null,remoteHead:string|null,before:string,now:string,confirmed?:DriveConflict){
 if(before!==now||confirmed&&confirmed.snapshot!==now)return 'local-changed' as const;
 if(confirmed&&confirmed.head!==remoteHead||!confirmed&&knownHead!==remoteHead)return 'remote-changed' as const;
 return 'ready' as const;
}
