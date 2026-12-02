// Coarse referrer class for the anonymous visit counter. Only the class is ever sent, never the referrer URL.
const REFERRERS:[string,RegExp][]=[
 ['discord',/(^|\.)discord(app)?\.com$|(^|\.)discord\.gg$/],['google',/(^|\.)google\./],['bing',/(^|\.)bing\.com$/],
 ['facebook',/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$/],['line',/(^|\.)line\.me$|(^|\.)lin\.ee$/],
 ['youtube',/(^|\.)youtube\.com$|(^|\.)youtu\.be$/],['baha',/(^|\.)gamer\.com\.tw$/],['ptt',/(^|\.)ptt\.cc$/],
 ['telegram',/(^|\.)t\.me$|(^|\.)telegram\.org$/],['instagram',/(^|\.)instagram\.com$/],['x',/(^|\.)x\.com$|(^|\.)twitter\.com$|(^|\.)t\.co$/],
 ['reddit',/(^|\.)reddit\.com$/],['github',/(^|\.)github\.com$|(^|\.)github\.io$/],
];

export function referrerClass(referrer:string,host:string):string{
 if(!referrer)return 'direct';
 let h='';
 try{h=new URL(referrer).hostname.toLowerCase();}catch{return 'other';}
 if(!h)return 'direct';
 if(h===host.toLowerCase())return 'self';
 return REFERRERS.find(([,re])=>re.test(h))?.[0]||'other';
}
