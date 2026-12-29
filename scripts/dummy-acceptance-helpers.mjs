export async function dummyCompare(dummy){
 await dummy.getByRole('combobox',{name:'木樁規則版本',exact:true}).selectOption('compare');
}
export async function openDummyDetails(summary){
 if(!await summary.evaluate(e=>e.parentElement.open))await summary.click();
}
export async function chooseDummyTrial(dummy,value){
 await dummy.getByRole('tab',{name:'試用卡片',exact:true}).click();
 await dummy.getByRole('combobox',{name:'試用未裝備卡片',exact:true}).selectOption(value);
 if(value==='')await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
}
export async function openV2Fields(preview){
 await openDummyDetails(preview.getByText('進階觸發與場景條件（必須核對）',{exact:true}));
}
