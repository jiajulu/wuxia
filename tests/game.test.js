const {test}=require('node:test');
const assert=require('node:assert/strict');
const J=require('../game');
const copy=g=>JSON.parse(JSON.stringify(g));
function roll(seed) {Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
function visitEscort(g,id){
  J.explore(g);
  J.choose(g,0);
  J.choose(g,0);
  J.study(g,0,id,true);
}
test('第一本秘籍、修为、存档往返、内力与格挡、逃走',()=>{
  roll(20);
  let g=J.create();J.explore(g);J.choose(g,0);g=copy(g);J.choose(g,0);J.study(g,0,2,true);assert.deepEqual(g.slots,[2]);
  J.train(g,2);assert.equal(g.learned[2],2);assert.equal(g.qi,20);
  J.explore(g);J.turn(g,2);assert.equal(g.fight.poison,2);
  g=copy(g);J.turn(g,'guard');assert.equal(g.mp,60);
  J.turn(g,'run');assert.equal(g.fight,null);J.rest(g);assert.equal(g.hp,100);
});
test('战败保留进度，首领线索与交易限制，药品和装备',()=>{
  roll(22);
  const g=J.create();J.travel(g,1);J.battle(g,true);assert.equal(g.area,1);J.travel(g,0);assert.ok(!g.fight);
  visitEscort(g,1);J.explore(g);
  while(g.fight)J.turn(g,'guard');
  assert.equal(g.hp,50);assert.equal(g.progress[0],2);assert.ok(J.use(g,0));assert.equal(g.hp,100);
  J.buy(g,2);assert.equal(g.inventory[2],0);g.coin=200;J.buy(g,2);J.buy(g,2);assert.equal(g.coin,110);
  assert.equal(J.power(g).atk,20);J.travel(g,2);J.buyBook(g,19);J.equip(g,19);assert.equal(J.power(g).def,9);
});
test('全部武学可装备、练至五重并在战斗中使用',()=>{
  roll(3);
  const g=J.create();visitEscort(g,0);g.qi=g.coin=50000;
  for(const s of J.skills){
    g.learned[s.id]=1;for(let j=0;j<6;j++)J.train(g,s.id);
    assert.equal(g.learned[s.id],5);assert.ok(J.describe(s.id,5));
    if(!g.slots.includes(s.id))J.equip(g,s.id);
    if(!s.cost)assert.equal(g.passive,s.id);
    else {
      J.rest(g);J.battle(g,false);J.turn(g,s.id);
      assert.ok(!g.fight||g.fight.hp<g.fight.max);J.turn(g,'run');J.equip(g,s.id);
    }
  }
});
for(let k=0;k<3;k++)test('通关路线 '+J.skills[k].name,()=>{
  for(let seed=1;seed<=20;seed++){
    roll(seed);
    let g=J.create(),attempt=0;
    visitEscort(g,k);
    J.visit(g);J.choose(g,1);J.choose(g,0);J.study(g,0,[18,21,18][k],true);assert.ok(g.passive);
    function prepare(){
      if(g.offers.length){
        const selected=J.candidates(g,g.offers[0]).find(id=>J.skills[id].type===J.skills[k].type);
        if(selected!=null)J.study(g,0,selected,g.slots.length<3);
      }
      while(g.pts)J.add(g, g.pts===2?k:0);
      for(const item of [2,3])J.buy(g,item);
      for(let j=0;j<4;j++)J.train(g,k);
      J.rest(g);
    }
    while(!g.ending&&attempt++<100){
      prepare();
      if(J.ready(g)&&attempt%4!==0)J.battle(g,true);else J.explore(g);
      if(g.event)J.choose(g,Math.max(0,J.options(g).findIndex(o=>!o[2])));
      for(let i=0;g.fight&&i<80;i++){
        g=copy(g);
        J.turn(g,g.hp<J.power(g).hp*.35&&g.inventory[0]?'hp':J.heavy(g.fight)?'guard':g.mp<J.skills[k].cost?'basic':k);
      }
      if(g.event?.id===-1)J.finish(g,seed%2);
      if(g.seals[g.area]&&!g.ending)J.travel(g,g.seals.indexOf(false));
    }
    assert.ok(g.ending,'seed '+seed);assert.equal(g.cleared,4);
    if(seed===1)console.log(J.skills[k].name,g.ending,g.lv+' 级，行动 '+attempt+' 次，胜场 '+g.wins);
  }
});
