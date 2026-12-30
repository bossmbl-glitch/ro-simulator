import {formatCompactNumber,fullNumber,type CompactNumberOptions} from './compact-number';
export function CompactNumber({value,prefix='',suffix='',...options}: CompactNumberOptions&{value:number|undefined;prefix?:string;suffix?:string}){
 if(value===undefined||!Number.isFinite(value))return <>—</>;
 const sign=options.sign&&value>0?'+':'';
 return <span className="jerry-compact-number" title={'完整數值：'+sign+prefix+fullNumber(value)+suffix} data-exact-number={fullNumber(value)}>{prefix}{formatCompactNumber(value,options)}{suffix}</span>;
}
