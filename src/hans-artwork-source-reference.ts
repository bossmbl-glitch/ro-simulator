import type {Card,Equipment,ImageEvidence} from './types.ts';

/** Metadata only. This resolver does not make requests, authorize rendering,
 * or change the existing private no-external-request policy. All accepted
 * source paths must be present in the audited catalogue and match its ID. */
const root='https://ro.hans-webgametw.com/assets/';
type ArtworkKind='item'|'card';
const confirmedHeaders=new Set(['items/1101_art.png','items/18691_art.png','cards/4001.png','cards/4693.png']);
function candidate(kind:ArtworkKind,id:number,entry:ImageEvidence|null|undefined,role:'image'|'icon'){
 if(!entry||entry.assetId!==String(id)||entry.rights!=='not-cleared'||entry.renderAllowed!==false)return null;
 const path=entry.officialPath;
 const prefix=kind==='item'?'items/':'cards/';
 // Keep the original explicit v2 suffix; never generate a missing path.
 const required=kind==='item'
  ?new RegExp('^'+prefix+id+'(?:_v[1-9][0-9]*)?'+(role==='image'?'(?:_art)?':'')+'\\.png$')
  :new RegExp('^'+prefix+id+'\\.png$');
 if(typeof path!=='string'||!required.test(path))return null;
 return {path,sourceUrl:root+path,rights:'not-cleared' as const,renderAllowed:false as const,
  availability:confirmedHeaders.has(path)?'head-200-image-png' as const:'unverified' as const,
  checkedAt:confirmedHeaders.has(path)?'2026-12-30':null};
}
export function hansArtworkSourceReference(kind:'item',entity:Equipment):ReturnType<typeof resolve>;
export function hansArtworkSourceReference(kind:'card',entity:Card):ReturnType<typeof resolve>;
export function hansArtworkSourceReference(kind:ArtworkKind,entity:Equipment|Card){return resolve(kind,entity);}
function resolve(kind:ArtworkKind,entity:Equipment|Card){
 if(!Number.isSafeInteger(entity.id)||entity.id<=0)return null;
 const primary=candidate(kind,entity.id,entity.image,'image');
 const item=kind==='item'&&'icon' in entity?entity:null;
 const icon=item?candidate(kind,entity.id,item.icon,'icon'):null;
 if(!primary&&!icon)return null;
 const selected=primary??icon!;
 return {id:entity.id,kind,primary:selected,backup:icon&&icon.path!==selected.path?icon:null,
  renderAllowed:false as const,fallback:'lucide' as const,scope:'官方圖片來源對照，未取得渲染或再散布授權。'};
}
