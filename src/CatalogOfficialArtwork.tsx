import {useState,type ReactNode} from 'react';
import {CATALOG_ARTWORK_ATTRIBUTION,type CatalogArtworkCandidate} from './catalog-artwork-display';
/** The parent supplies a gate-checked list of original URLs. No fetch, proxy,
 * cache, or alternate-host retry. Failed item art may use its known icon. */
export function CatalogOfficialArtwork({candidates,fallback}:{candidates:CatalogArtworkCandidate[];fallback:ReactNode}){
 if(!candidates.length)return <>{fallback}</>;
 return <OriginalCatalogImage key={candidates.map(v=>v.url).join('|')} candidates={candidates} fallback={fallback}/>;
}
function OriginalCatalogImage({candidates,fallback}:{candidates:CatalogArtworkCandidate[];fallback:ReactNode}){
 const [index,setIndex]=useState(0);
 const candidate=candidates[index];
 if(!candidate)return <>{fallback}</>;
 // Defensive check, even if a caller forges a candidate.
 if(!/^https:\/\/ro\.hans-webgametw\.com\/assets\/(?:items\/[1-9]\d*(?:_v[1-9]\d*)?(?:_art)?|cards\/[1-9]\d*)\.png$/.test(candidate.url))return <>{fallback}</>;
 return <img key={candidate.url} className={candidate.className} src={candidate.url} alt="" aria-hidden="true" decoding="async" loading="lazy" referrerPolicy="no-referrer"
  title={CATALOG_ARTWORK_ATTRIBUTION} onError={()=>setIndex(i=>i===index?i+1:i)}/>;
}
