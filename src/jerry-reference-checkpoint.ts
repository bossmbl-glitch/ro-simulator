import {exactRelease,type GameReleaseIndex,type GameReleaseSnapshot,type ReleaseBundle} from './game-release-data.ts';
import {hansPreviewCatalogOverlay} from './hans-preview-catalog-overlay.ts';

/** Data checkpoint only. Not a new combat model or an assertion of
 * live-game parity. Subsequent HANS archives must not move this boundary. */
export const JERRY_REFERENCE_CHECKPOINT=Object.freeze({
 id:'jerry-reference-20261230',version:'0.38.0',date:'2026-12-30',
 sourceCommit:'19a55cb6c2401529d029b9e7bbc49d4fb918d463',
 terminologyCommit:'f404f5de8093f12de939ae952249e837e4527f98',
 catalogSha:'fe735811e96b45e43d56cb6f365b65d4af1a56c7769908098206e781a0a95458',
 professionSha:'030abaae58de06a58d301547036c40a8069412248d487f6dbc7b1a488d8c0017',
 mechanicsSha:'185a248c1d98198162b08bf7eec05a4e25d45c827f434cf2756b66022fdd2106',
 scope:'wiki-data-reference',runtimeVerified:false
});
export function isJerryReferenceCheckpoint(snapshot:GameReleaseSnapshot|null|undefined){
 const c=JERRY_REFERENCE_CHECKPOINT;
 return !!snapshot&&snapshot.version===c.version&&snapshot.commit===c.sourceCommit&&snapshot.coverage==='wiki-reference'&&
  snapshot.packs.catalog.sha256===c.catalogSha&&snapshot.packs.profession.sha256===c.professionSha&&snapshot.packs.mechanics.sha256===c.mechanicsSha;
}
export function frozenJerryReference(index:GameReleaseIndex){
 const snapshot=exactRelease(index,JERRY_REFERENCE_CHECKPOINT.version);
 return isJerryReferenceCheckpoint(snapshot)?snapshot:null;
}
/** Use the verified archived data + exact terminology-only correction in
 * this selected source snapshot, never mutate input bundles or role state. */
export function frozenJerryCatalogBundle(snapshot:GameReleaseSnapshot,catalog:ReleaseBundle,mechanics:ReleaseBundle):ReleaseBundle|null{
 if(!isJerryReferenceCheckpoint(snapshot))return null;
 const overlay=hansPreviewCatalogOverlay(snapshot,catalog,mechanics);
 if(!overlay||overlay.terminologyCommit!==JERRY_REFERENCE_CHECKPOINT.terminologyCommit)return null;
 return {...overlay.mechanics,'public/data/catalog.json':overlay.catalog};
}
