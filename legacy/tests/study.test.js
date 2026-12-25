const {test}=require('node:test');
const assert=require('node:assert/strict');
const J=require('../game');
const reload=g=>J.restore(JSON.parse(JSON.stringify(g)));
function initiate(){
  const g=J.create();
  J.explore(g);J.choose(g,1);J.choose(g,0);J.study(g,0,21,true);
  J.visit(g);J.choose(g,0);J.choose(g,0);J.study(g,0,1,true);
  return g;
}
test('空手开局，探访郎中与镖师，拒绝后可回访，读档后自主学习',()=>{
  for(const id of [18,21]){
    let g=J.create();
    J.study(g,0,id,true);J.visit(g);
    assert.deepEqual(g.learned,{});assert.equal(g.passive,null);
    assert.deepEqual(g.offers,[]);assert.deepEqual(g.slots,[]);assert.equal(g.event,null);
    J.explore(g);assert.equal(g.event.id,25);J.choose(g,1);
    assert.equal(g.event.id,27);assert.deepEqual(g.offers,[]);
    J.choose(g,1);assert.equal(g.event,null);assert.deepEqual(g.offers,[]);
    J.visit(g);J.choose(g,1);g=reload(g);J.choose(g,0);
    assert.deepEqual(J.candidates(g,g.offers[0]),[18,21]);
    J.study(g,0,3,true);assert.equal(g.offers.length,1);
    J.study(g,0,id,true);assert.equal(g.passive,id);
    J.visit(g);J.choose(g,1);assert.equal(g.event.id,25);
    J.choose(g,0);J.choose(g,0);g=reload(g);
    assert.deepEqual(J.candidates(g,g.offers[0]),[0,1,2]);
    J.study(g,0,7,true);assert.deepEqual(g.slots,[]);
    J.study(g,0,2,true);assert.deepEqual(g.slots,[2]);assert.deepEqual(g.learned,{[id]:1,2:1});
    assert.equal(g.progress[0],1);assert.equal(g.offers.length,0);
  }
});
test('旧存档的候选顺序、心法、已修炼等级和招式栏保持不变',()=>{
  const old=initiate();delete old.offers;
  old.learned[1]=4;old.event={id:5,books:[13,22,7],roll:35};
  const before=JSON.stringify(old),g=reload(old);
  assert.equal(JSON.stringify(old),before);
  assert.deepEqual(g.offers,[]);assert.deepEqual(g.event.books,[13,22,7]);
  J.choose(g,1);assert.equal(g.learned[22],1);assert.equal(g.passive,21);
  assert.equal(g.learned[1],4);assert.deepEqual(g.slots,[1]);
});
test('听竹林三类书册各有专属候选，回村读档后仍有效',t=>{
  for(const roll of [0,.5,.99]){
    const g=initiate();J.travel(g,1);g.progress[1]=2;
    const rolls=[.99,.1,roll];
    t.mock.method(Math,'random',()=>rolls.shift());
    J.explore(g);
    const index=Math.floor(roll*3);
    assert.equal(g.offers[0].source,'听竹林 · '+J.events[5+index][0]);
    J.travel(g,0);
    assert.deepEqual(g.learned,{1:1,21:1});assert.equal(g.event,null);
    const loaded=reload(g);
    const expected=[[3,20],[14,15],[3,14]][index];
    assert.deepEqual(J.candidates(loaded,loaded.offers[0]),expected);
    for(const id of [7,24,1,18,25,-1,999])J.study(loaded,0,id,true);
    assert.deepEqual(loaded,g);
    assert.ok(J.study(loaded,0,expected[1],false));assert.deepEqual(loaded.slots,[1]);
    assert.equal(loaded.offers.length,0);assert.equal(loaded.learned[expected[1]],1);
    t.mock.restoreAll();
  }
});
test('普通、精英、首领与终章奖励保留待选机会，未选无新增武学',t=>{
  t.mock.method(Math,'random',()=>.01);
  for(const route of ['normal','elite','boss','final']){
    const g=initiate(),final=route==='final';g.area=g.cleared=final?3:0;
    if(final)g.seals=[true,true,true,false];
    g.progress[g.area]=5;J.battle(g,route==='boss'||final,route==='elite'?'elite':'');
    g.fight.hp=1;J.turn(g,'basic');
    assert.deepEqual(g.learned,{1:1,21:1});assert.equal(g.offers.length,1);
    const next=reload(g);
    if(final){
      assert.equal(next.event.id,-1);J.study(next,0,7,true);
      assert.equal(next.offers.length,1);J.finish(next,1);assert.ok(next.ending);
    }
    const id=final?5:route==='boss'?4:13;
    J.study(next,0,7,true);assert.equal(next.offers.length,1);
    J.study(next,0,id,true);assert.deepEqual(next.slots,[1,id]);
    assert.equal(next.offers.length,0);
  }
});
test('书摊扣款一次，满栏不替换，已学或余额不足时不能重复购买',()=>{
  const g=initiate();g.coin=320;
  J.buyBook(g,0,true);J.travel(g,1);J.buyBook(g,2,true);
  J.travel(g,3);J.buyBook(g,3,true);
  assert.deepEqual(g.slots,[1,0,2]);assert.equal(g.learned[3],1);
  J.buyBook(g,3);assert.equal(g.coin,80);
  J.travel(g,1);J.buyBook(g,20,true);assert.equal(g.passive,20);assert.equal(g.learned[21],1);
  J.buyBook(g,5);assert.equal(g.coin,0);assert.equal(g.learned[5],undefined);
});
test('传承对应武学均已学会时，可手动兑换一次修为',()=>{
  const g=J.create();J.explore(g);J.choose(g,1);J.choose(g,0);
  const initial=g.qi;
  for(let i=18;i<24;i++)g.learned[i]=1;
  J.study(g,0,null);J.study(g,0,null);
  assert.equal(g.qi,initial+40);assert.equal(g.offers.length,0);
});
test('战斗出招严格使用所选招式，读档后按原顺序延续，不可用时不扣资源、不推进回合',t=>{
  t.mock.method(Math,'random',()=>.7);
  let g=initiate();g.coin=400;
  // A returning character can still use previously learned moves from other schools.
  Object.assign(g.learned,{2:1,7:1,4:1});
  J.equip(g,2);J.equip(g,7);g=reload(g);
  g.progress[0]=2;J.battle(g,true);g.mp=20;
  for(const id of [4,19,7,999]){const prev=reload(g);J.turn(g,id);assert.deepEqual(g,prev)}
  J.turn(g,2);assert.equal(g.fight.poison,2);assert.equal(g.fight.weak,0);assert.equal(g.mp,10);
  g=reload(g);assert.deepEqual(g.slots,[1,2,7]);assert.equal(g.fight.turn,2);
  assert.ok(J.usable(g,1));J.turn(g,1);assert.equal(g.mp,0);
  assert.equal(g.fight.weak,1);assert.equal(g.fight.poison,1);
  const prev=reload(g);J.turn(g,1);assert.deepEqual(g,prev);
  J.turn(g,'guard');J.turn(g,'guard');J.turn(g,7);
  assert.equal(g.mp,10);assert.match(g.log.flat().join(''),/青蜂针.*伏虎拳.*天河一剑/);
});
