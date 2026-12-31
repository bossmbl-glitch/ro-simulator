// Wood-dummy configuration is compact; full role/backup actions are reached
// through the visible management button, then return to the same workspace.
export async function openDummyManagement(page){
 const area=page.getByRole('region',{name:'木樁角色與配裝方案',exact:true});
 const visibleManager=page.locator('.simulation-profiles:visible');
 await area.or(visibleManager).first().waitFor();
 if(await area.isVisible())await area.getByRole('button',{name:'角色與歷史管理'}).click();
 await visibleManager.waitFor();
}
export async function returnToDummy(page){
 await page.getByRole('group',{name:'配裝分頁',exact:true}).getByRole('button',{name:'傷害木樁',exact:true}).click();
 await page.getByRole('region',{name:'木樁角色與配裝方案',exact:true}).waitFor();
}
// Role changes are explicitly in management, while dummy buttons follow the four active schemes.
export const managementRoleSelector=page=>page.locator('.simulation-profiles select[aria-label="模擬角色"]');
export const compactRoleSelector=page=>({inputValue:()=>managementRoleSelector(page).inputValue(),selectOption:async option=>{await openDummyManagement(page);await managementRoleSelector(page).selectOption(option);await returnToDummy(page);}});
