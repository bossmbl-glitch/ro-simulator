// 自訂下拉選單（CatalogSelect）的測試操作：開啟、依值或文字選取、讀取目前值與選項。
// 先取得觸發鈕元素再開啟，開啟後的底部選單（role=dialog）不會讓外層定位器變得不唯一。
async function open(combobox){
 const trigger=await combobox.elementHandle();
 await trigger.click();
 const id=await trigger.getAttribute('aria-controls');
 return {trigger,list:combobox.page().locator(`[id="${id}"]`)};
}
export async function choose(combobox,value){
 const {trigger,list}=await open(combobox);
 const option=typeof value==='string'?list.locator(`[role=option][data-value="${value}"]`):list.getByRole('option',{name:value.label,exact:true});
 await option.click();
 await list.waitFor({state:'detached'});
 if(typeof value==='string')await combobox.page().waitForFunction(([el,v])=>el.getAttribute('data-value')===v,[trigger,value]);
}
export const menuValue=combobox=>combobox.getAttribute('data-value');
async function peek(combobox,read){
 const {list}=await open(combobox);
 const result=await read(list);
 await combobox.page().keyboard.press('Escape');
 await list.waitFor({state:'detached'});
 return result;
}
export const menuOptions=combobox=>peek(combobox,list=>list.locator('[role=option]').evaluateAll(xs=>xs.map(x=>x.dataset.value)));
/** 分組名稱（取代原生 optgroup，以 role=group 讀出）。 */
export const menuGroups=combobox=>peek(combobox,list=>list.getByRole('group').evaluateAll(gs=>gs.map(g=>document.getElementById(g.getAttribute('aria-labelledby'))?.textContent)));
