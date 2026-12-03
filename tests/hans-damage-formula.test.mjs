import test from 'node:test';
import assert from 'node:assert/strict';

test('V0.19.1 power curve: second job takes the larger of the cubic and 1.5x first job',async()=>{
 const {attackPower,basicAttackPower}=await import('../src/damage-formula.ts');
 const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<0.05,`${actual} != ${expected}`);
 assert.equal(attackPower(0,1),1);
 near(attackPower(100,1),2.88);
 near(attackPower(100,2),4.32);
 near(attackPower(300,2),55.8);
 near(basicAttackPower(100,1),Math.sqrt(2.88));
 near(basicAttackPower(100,2),2.88**0.65*1.5);
});
