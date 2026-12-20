// 自訂下拉選單（CatalogSelect）的測試操作：開啟、依值或文字選取、讀取目前值與選項。
const listOf=combobox=>combobox.getAttribute('aria-controls').then(id=>combobox.page().locator(`[id="${id}"]`));
export async function choose(combobox,value){
 await combobox.click();
 const list=await listOf(combobox);
 const option=typeof value==='string'?list.locator(`[role=option][data-value="${value}"]`):list.getByRole('option',{name:value.label,exact:true});
 await option.click();
 await list.waitFor({state:'detached'});
 if(typeof value==='string')await combobox.page().waitForFunction(([el,v])=>el.getAttribute('data-value')===v,[await combobox.elementHandle(),value]);
}
export const menuValue=combobox=>combobox.getAttribute('data-value');
async function peek(combobox,read){
 await combobox.click();
 const list=await listOf(combobox);
 const result=await read(list);
 await combobox.page().keyboard.press('Escape');
 await list.waitFor({state:'detached'});
 return result;
}
export const menuOptions=combobox=>peek(combobox,list=>list.locator('[role=option]').evaluateAll(xs=>xs.map(x=>x.dataset.value)));
/** 分組標題（取代原生 optgroup）。 */
export const menuGroups=combobox=>peek(combobox,list=>list.locator('.select-menu-group').allInnerTexts());
