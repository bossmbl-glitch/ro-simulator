export async function dummyCompare(dummy){
 await dummy.getByRole('combobox',{name:'木樁規則版本',exact:true}).selectOption('compare');
}
export async function openDummyDetails(summary){
 if(!await summary.evaluate(e=>e.parentElement.open))await summary.click();
}
export async function chooseTrialPlacement(dummy,{slotId,mode='insert'}={}){
 const trial=dummy.getByRole('tabpanel',{name:'試用卡片',exact:true});
 const choices=[['insert','空孔插入'],['replace','替換已有卡片']];
 if(mode==='replace')choices.reverse();
 for(const [kind,label] of choices){
  const button=trial.getByRole('button',{name:label,exact:true});
  if(!await button.count()||!await button.isEnabled())continue;
  await button.click();
  const part=trial.getByRole('combobox',{name:'試用裝備部位',exact:true});
  const hole=trial.getByRole('combobox',{name:'試用孔位',exact:true});
  if(slotId){
   const partKey=slotId.replace(/:\d+$/,'');
   if(!await part.locator('option').evaluateAll((nodes,key)=>nodes.some(node=>node.value===key),partKey))continue;
   await part.selectOption(partKey);
   if(!await hole.locator('option').evaluateAll((nodes,id)=>nodes.some(node=>node.value===id),slotId))continue;
   await hole.selectOption(slotId);return kind;
  }
  if(await hole.locator('option').count()>1){await hole.selectOption({index:1});return kind;}
 }
 throw new Error('No compatible existing trial socket: '+(slotId??'any'));
}
export async function chooseDummyTrial(dummy,value,placement){
 await dummy.getByRole('tab',{name:'試用卡片',exact:true}).click();
 const card=dummy.getByRole('combobox',{name:'試用卡片',exact:true});
 await card.selectOption(value);
 if(value===''){await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();return;}
 await chooseTrialPlacement(dummy,placement);
}
export async function openV2Fields(preview){
 await openDummyDetails(preview.getByText('進階：戰鬥情境與資料來源',{exact:true}));
}
