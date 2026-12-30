// Presentation only: never assign a direction to an unknown numeric difference.
export function numericDirection(delta:number|null|undefined):'up'|'down'|'equal'|'unknown'{
 return delta==null||!Number.isFinite(delta)?'unknown':delta>0?'up':delta<0?'down':'equal';
}
export function comparisonDirection(before:number|null|undefined,after:number|null|undefined){
 return numericDirection(before==null||after==null?null:after-before);
}
