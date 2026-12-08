const price = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:1});

export function formatPrice(value:number):string {
 if (value >= 100_000_000) return price.format(value/100_000_000)+' 億';
 if (value >= 10_000) return price.format(value/10_000)+' 萬';
 return price.format(value);
}
