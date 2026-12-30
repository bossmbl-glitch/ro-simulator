import {useState,type ReactNode} from 'react';
import type {ArtworkReferencePolicy,HansArtworkReference} from './hans-artwork-reference';
/** Only an already policy-gated reference is eligible. Use a local Lucide
 * fallback before opting in or when the original URL cannot load. No proxy,
 * download, alternate-host retry, persistence or rehosting. */
export function HansOfficialArtwork({reference,fallback,policy}:{reference:HansArtworkReference|null;fallback:ReactNode;policy?:ArtworkReferencePolicy}){
 if(!reference||policy?.audience!=='private-preview'||policy.externalArtworkEnabled!==true)return <>{fallback}</>;
 return <OriginalImage key={reference.src} reference={reference} fallback={fallback}/>;
}
function OriginalImage({reference,fallback}:{reference:HansArtworkReference;fallback:ReactNode}){
 const [failed,setFailed]=useState(false);
 // Runtime URL verification as a second boundary for a forged reference value.
 if(failed||!/^https:\/\/ro\.hans-webgametw\.com\/assets\/icons\/[A-Za-z0-9_-]+\.png$/.test(reference.src))return <>{fallback}</>;
 return <img src={reference.src} alt="" aria-hidden="true" decoding="async" loading="lazy" referrerPolicy="no-referrer"
  onError={()=>setFailed(true)} style={{width:'100%',height:'100%',objectFit:'contain'}}/>;
}
