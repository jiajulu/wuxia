const {test}=require('node:test');
const assert=require('node:assert/strict');
const J=require('../game');
const reload=g=>J.restore(JSON.parse(JSON.stringify(g)));
const fixture=(id,roll=75)=>({...J.create(),event:{id,books:[],roll}});
function veteran(){
  return {...J.create(),cleared:2,seals:[true,true,false,false],lv:6,progress:[2,3,0,0],attr:[12,8,8,6],inventory:[3,3,1,1],learned:{0:3,18:2},slots:[0],passive:18,offers:[]};
}
test('旧版存档可续打、续选秘籍、继续终章，保留原姓名与招式',()=>{
  for(const state of ['fight','event','ending']){
    const g=J.create();g.name='谢雨';delete g.secrets;delete g.offers;
    if(state==='fight')J.battle(g,false);
    else g.event=state==='event'?{id:0,books:[0,1,2]}:{id:-1,books:[]};
    const next=reload(g);
    assert.deepEqual(next,{...g,secrets:{},offers:[]});
    if(state==='fight'){J.turn(next,'basic');assert.equal(next.fight.turn,2)}
    else if(state==='event'){J.choose(next,1);assert.deepEqual(next.slots,[1])}
    else {J.finish(next,1);assert.ok(next.ending)}
  }
});
test('无灯渡：旧档回村、跨地区线索、夜渡撤退再战、胜利与潮生蓄势',()=>{
  let g=veteran();delete g.seals;delete g.secrets;delete g.offers;g=reload(g);
  J.explore(g);assert.equal(g.event.id,12);
  g.coin=0;J.choose(g,1);assert.ok(g.event);J.choose(g,0);assert.ok(g.secrets.token);
  J.travel(g,1);J.explore(g);assert.equal(g.event.id,13);
  J.choose(g,0);assert.ok(g.event);J.choose(g,1);assert.ok(g.secrets.song);
  g=reload(g);J.travel(g,0);J.rest(g);
  assert.ok(!J.night(g));J.waitNight(g);assert.ok(J.night(g));
  J.explore(g);assert.equal(g.event.id,14);J.choose(g,1);
  J.explore(g);J.choose(g,0);assert.equal(g.fight.kind,'ferry');
  J.turn(g,'run');J.explore(g);J.choose(g,0);J.turn(g,0);
  g=reload(g);assert.ok(J.heavy(g.fight));
  for(let i=0;i<60&&g.fight;i++)J.turn(g,J.heavy(g.fight)?'guard':0);
  assert.equal(g.learned[J.hidden],undefined);
  assert.match(J.rumor(g),/传承/);
  g=reload(g);
  assert.deepEqual(J.candidates(g,g.offers[0]),[24]);
  J.study(g,0,23);assert.equal(g.offers.length,1);
  J.study(g,0,24);assert.equal(g.passive,18);assert.equal(g.offers.length,0);
  assert.equal(g.learned[J.hidden],1);assert.equal(g.cleared,2);
  J.equip(g,J.hidden);J.train(g,J.hidden);assert.equal(g.learned[J.hidden],2);
  J.travel(g,2);J.battle(g,false);J.turn(g,'guard');
  assert.equal(g.fight.charged,true);
  g=reload(g);J.turn(g,'basic');assert.equal(g.fight.charged,false);
  assert.ok(g.fight.max-g.fight.hp>=Math.round(J.power(g).atk*1.8)-g.fight.def);
});
test('隐藏心法不会出现在商店、普通书册或普通掉落',()=>{
  const g=veteran();g.coin=999;
  J.buyBook(g,J.hidden);assert.ok(!g.learned[J.hidden]);
  for(const k of J.skills.slice(0,J.hidden))g.learned[k.id]=1;
  g.area=2;J.explore(g);assert.deepEqual(g.event.books,[]);
  J.choose(g,0);J.battle(g,false);g.fight.hp=1;J.turn(g,0);
  assert.ok(!g.learned[J.hidden]);
});
test('选择留果才有白猿后续，重载后一次性兑现，两种回礼均有效',()=>{
  for(const i of [0,1]){
    const old=fixture(3);J.choose(old,1);
    const g=reload(old);g.area=1;g.progress[1]=2;
    J.explore(g);assert.equal(g.event.id,15);J.choose(g,i);
    if(i===0)assert.equal(g.attr[1],7);
    else {
      assert.deepEqual(g.learned,{});
      assert.equal(g.offers[0].source,'白猿赠书');
      const saved=reload(g);J.study(saved,0,9,true);assert.deepEqual(saved.slots,[9]);
      assert.equal(saved.secrets.ape,'done');
    }
    assert.equal(g.secrets.ape,'done');J.explore(g);assert.notEqual(g.event?.id,15);
  }
  const other=fixture(3);J.choose(other,0);assert.equal(other.secrets.ape,undefined);
});
test('猜盅保留点数，穷时可旁观，夜袭可战可避，精英双倍赏银',()=>{
  const g=reload(fixture(16,33));J.choose(g,1);assert.equal(g.coin,80);
  const h=fixture(16,33);J.choose(h,0);assert.equal(h.coin,35);
  const p=fixture(16);p.coin=0;J.choose(p,0);assert.ok(p.event);J.choose(p,2);assert.ok(p.qi>30);
  const a=fixture(17);a.attr[2]=7;J.choose(a,1);assert.equal(a.coin,90);
  const b=fixture(17);J.choose(b,1);assert.ok(b.fight&&!b.fight.kind);
  const c=fixture(17);J.choose(c,0);assert.equal(c.fight.max,84);c.fight.hp=1;J.turn(c,'basic');assert.equal(c.coin,90);
});
test('试药、密库、冰莲受属性与随机点数影响，负面奇遇不会致死',()=>{
  for(const [id,k] of [[18,1],[19,2],[20,0]]){
    const a=fixture(id,75);a.hp=2;J.choose(a,0);assert.equal(a.hp,1);
    const b=fixture(id,75);b.attr[k]=8;J.choose(b,0);assert.equal(b.hp,100);
    const c=fixture(id,10);J.choose(c,1);assert.equal(c.hp,100);assert.ok(!c.event);
    if(id!==20){const d=fixture(id,10);J.choose(d,0);assert.equal(d.hp,100)}
  }
});
test('随机探索触发池涵盖各地区、时段，夜袭只在夜间，密库和冰莲限制地区',()=>{
  let seed=49;
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const seen=new Set();
  for(let i=0;i<1200;i++){
    const g=veteran();g.area=i%4;g.step=i%12;g.progress[g.area]=5;g.secrets={token:true,song:true};g.learned[J.hidden]=1;
    const dark=J.night(g);J.explore(g);const id=g.event?.id;seen.add(id);
    if(id===17)assert.ok(dark);
    if(id===19)assert.equal(g.area,2);
    if(id===20)assert.equal(g.area,3);
  }
  for(const id of [16,17,18,19,20])assert.ok(seen.has(id));
});
