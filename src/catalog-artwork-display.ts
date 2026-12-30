import type {Card,Equipment} from './types.ts';
import {hansArtworkSourceReference} from './hans-artwork-source-reference.ts';

export interface CatalogArtworkEnvironment {
 VITE_JERRY_PRIVATE_ARTWORK?:unknown;
 VITE_JERRY_PRIVATE_SITE?:unknown;
}
export function isPrivateCatalogArtworkEnabled(env:CatalogArtworkEnvironment){
 return env.VITE_JERRY_PRIVATE_ARTWORK==='1'&&env.VITE_JERRY_PRIVATE_SITE==='1';
}
const source='https://ro.hans-webgametw.com/assets/';
// The audited HEAD timed out; this is not a 404. Skip this known timeout and
// prefer its registered alternate icon until separately confirmed available.
const knownTimeoutPath='items/2193_v2_art.png';
export type CatalogArtworkCandidate={url:string;className:'art-image'|'art-icon-image'|'card-image'};
/** Only references explicitly supplied by the HANS catalog are returned. A
 * private display flag never grants copyright permission or redistributes art. */
export function catalogArtworkCandidates(kind:'item'|'card',entity:Equipment|Card|null|undefined,env:CatalogArtworkEnvironment):CatalogArtworkCandidate[]{
 if(!entity||!isPrivateCatalogArtworkEnabled(env))return [];
 const ref=kind==='item'&&'icon' in entity?hansArtworkSourceReference('item',entity):kind==='card'&&'effects' in entity?hansArtworkSourceReference('card',entity):null;
 if(!ref)return [];
 return [ref.primary,ref.backup].filter(v=>v!==null).flatMap(v=>{
  if(v.path===knownTimeoutPath||v.sourceUrl!==source+v.path)return [];
  const className=kind==='card'?'card-image':v.path.endsWith('_art.png')?'art-image':'art-icon-image';
  return [{url:v.sourceUrl,className}];
 });
}
/** Exact path source, not a licence. */
export const CATALOG_ARTWORK_ATTRIBUTION='圖片來源：HANS 官方遊戲（原站圖片參照，未取得再散布授權）';
