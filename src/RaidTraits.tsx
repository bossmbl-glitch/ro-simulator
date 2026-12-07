import {money} from './RaidEntryFee';
type Kind='weak'|'immune'|'buff'|'cut'|'cycle'|'plain';
export function traitKind(text:string):Kind{
 if(/每\s*\d+\s*秒|⇄/.test(text))return 'cycle';
 if(text.startsWith('弱點'))return 'weak';
 if(/免疫|不死/.test(text))return 'immune';
 if(/×/.test(text)&&!/−/.test(text))return 'buff';
 if(/−/.test(text))return 'cut';
 return 'plain';
}
export function TraitChips({traits,className=''}:{traits:readonly string[];className?:string}){
 return <span className={'raid-traits '+className}>{traits.map(text=><span key={text} className={'raid-trait raid-trait-'+traitKind(text)}>{text}</span>)}</span>;
}
export function raidFeeText(announced:number){return money(announced);}