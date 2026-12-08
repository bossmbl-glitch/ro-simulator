const points = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:1});
const wan = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:5});
const yi = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:9});

export function formatPrice(value:number):string {
 if (value >= 100_000_000) return yi.format(value/100_000_000)+' 億';
 if (value >= 10_000) return wan.format(value/10_000)+' 萬';
 return points.format(value);
}
