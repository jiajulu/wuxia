const {test}=require('node:test');
const assert=require('node:assert/strict');
const J=require('../game');
const reload=g=>J.restore(JSON.parse(JSON.stringify(g)));

test('零探索、零铜印、无武学即可在四地任意往返',()=>{
  for(const from of J.areas.keys()){
    for(const to of J.areas.keys()){
      const g=J.create();
      J.travel(g,from);
      J.travel(g,to);
      assert.equal(g.area,to);
      J.travel(g,from);
      assert.equal(g.area,from);
      assert.deepEqual(g.progress,[0,0,0,0]);
      assert.equal(g.cleared,0);
      assert.deepEqual(g.offers,[]);
      assert.deepEqual(g.learned,{});
    }
  }
});

test('地图预估与实战一致，1 级上雪峰会败退，能回村再战',t=>{
  t.mock.method(Math,'random',()=>.7);
  const hits=[];
  for(const i of J.areas.keys()){
    const g=J.create();
    J.travel(g,i);
    const preview=J.danger(g,i);
    if(i===3)J.explore(g);else J.battle(g,false);
    assert.equal(g.fight.level,preview.high.level);
    J.turn(g,'basic');
    hits.push(100-g.hp);
    assert.equal(100-g.hp,preview.max);
    if(i!==3)continue;
    assert.equal(preview.label,'极险');
    const saved=reload(g);
    J.turn(saved,'run');J.travel(saved,0);assert.equal(saved.area,0);
    J.turn(g,'basic');J.turn(g,'basic');
    assert.equal(g.fight,null);assert.equal(g.hp,50);assert.equal(g.wins,0);
    J.travel(g,0);J.rest(g);assert.equal(g.hp,100);
    J.battle(g,false);
    for(let turn=0;g.fight&&turn<15;turn++)J.turn(g,J.heavy(g.fight)?'guard':'basic');
    assert.equal(g.wins,1);assert.deepEqual(g.learned,{});
  }
  assert.deepEqual(hits,[10,17,27,37]);
});

test('四地探索有各自的选择、补给、敌人和传承',()=>{
  const g=J.create();
  J.explore(g);assert.equal(g.event.id,25);J.choose(g,2);
  J.explore(g);J.turn(g,'run');
  J.explore(g);assert.equal(g.event.id,21);J.choose(g,0);assert.equal(g.inventory[0],5);
  J.travel(g,1);J.explore(g);assert.equal(g.event.id,22);
  const bamboo=reload(g);J.choose(bamboo,0);assert.equal(bamboo.attr[2],6);
  J.choose(g,1);assert.equal(g.offers[0].source,'竹阵步谱');
  J.travel(g,2);J.explore(g);assert.equal(g.event.id,23);
  const road=reload(g);J.choose(road,1);assert.equal(road.inventory[0],6);
  J.choose(g,0);assert.equal(g.fight.kind,'elite');assert.equal(g.fight.level,7);
  J.turn(g,'run');J.travel(g,3);J.explore(g);assert.ok(g.fight.level>=7);
  J.turn(g,'run');J.explore(g);assert.equal(g.event.id,24);
  J.choose(g,1);assert.equal(g.offers[1].source,'冰瀑剑痕');
  assert.deepEqual(g.learned,{});
  J.study(g,1,16,true);assert.deepEqual(g.slots,[]);
  J.study(g,1,6,true);assert.deepEqual(g.slots,[6]);
  assert.deepEqual(g.progress,[3,1,1,2]);
});

test('四地常规巡游各自的遇敌频率与专属事件',()=>{
  let seed=42;
  const original=Math.random;
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  try{
    const counts=[];
    for(const i of J.areas.keys()){
      let fights=0,local=0;
      for(let j=0;j<1000;j++){
        const g=J.create();
        g.area=i;g.progress[i]=8;g.secrets.song=true;
        J.explore(g);
        if(g.fight)fights++;
        if(g.event?.id>=21){
          assert.equal(g.event.id,21+i);
          local++;
        }
      }
      assert.ok(local>0);counts.push(fights);
    }
    assert.ok(counts.every((count,i)=>!i||count>counts[i-1]));
    console.log('各地常规探索 1000 次，直接遇敌次数',counts);
  }finally{Math.random=original}
});

test('旧档 0 至 4 枚逐一迁移，旧战斗、待选心法和历史进度可续接',()=>{
  for(let n=0;n<=4;n++){
    const old=J.create();delete old.seals;
    old.cleared=n;old.area=Math.min(n,3);
    old.progress=J.areas.map((a,i)=>i<n?a.need:0);
    old.offers=[{source:'师门心法',kind:'inner'}];
    old.learned={2:4};old.slots=[2];
    if(n===4)old.ending='天下传武者';
    J.battle(old,false);
    delete old.fight.level;delete old.fight.def;
    const saved=JSON.stringify(old),next=reload(old);
    assert.equal(JSON.stringify(old),saved);
    assert.deepEqual(next.seals,J.areas.map((a,i)=>i<n));
    assert.deepEqual(next.progress,old.progress);
    assert.equal(next.ending,old.ending);
    assert.equal(next.fight.atk,old.fight.atk);
    assert.equal(next.fight.def,3*old.area);
    J.turn(next,2);assert.ok(Number.isFinite(next.fight.hp));
    J.turn(next,'run');J.study(next,0,21,true);
    assert.equal(next.passive,21);assert.equal(next.learned[2],4);
    assert.deepEqual(reload(next),next);
  }
});

test('从空手新档开始，普攻历练后自主学武，逆序取四印，每战后读档，两种结局都可达成',t=>{
  t.mock.method(Math,'random',()=>.6);
  let g=J.create();
  function fight(){
    for(let round=0;g.fight&&round<60;round++){
      const action=J.heavy(g.fight)?'guard':J.usable(g,6)?6:'basic';
      J.turn(g,action);
    }
    assert.ok(!g.fight);
    while(g.pts)J.add(g,g.pts%2);
    J.rest(g);
  }
  // These fights start at the village without triggering the tea-house or spending a seal.
  for(let i=0;g.lv<9&&i<50;i++){
    J.battle(g,false);fight();
  }
  assert.equal(g.lv,9);assert.deepEqual(g.learned,{});
  J.travel(g,1);J.explore(g);J.choose(g,1);J.study(g,0,14,true);
  J.travel(g,3);J.buyBook(g,6,true);assert.ok(g.learned[6]);
  J.buy(g,2);J.buy(g,3);
  for(let i=0;i<4;i++)J.train(g,6);
  for(const area of [3,2,1,0]){
    J.travel(g,area);
    for(let n=0;!J.ready(g)&&n<6;n++){
      J.explore(g);
      if(g.event)J.choose(g,g.event.id===25?2:1);
      if(g.fight)fight();
    }
    assert.ok(J.ready(g));J.rest(g);J.battle(g,true);fight();
    g=reload(g);
    assert.deepEqual(g.seals,J.areas.map((_,i)=>i>=area));
    assert.equal(g.cleared,4-area);
    assert.equal(J.ready(g),false);
    if(area){
      assert.equal(g.event,null);
      assert.match(J.rumor(g),/独眼刀客/);
      J.battle(g,true);assert.equal(g.fight,null);
    }
  }
  assert.equal(g.event.id,-1);
  for(const i of [0,1]){
    const saved=reload(g);J.finish(saved,i);assert.ok(saved.ending);
    J.travel(saved,3);assert.equal(saved.area,3);
    J.battle(saved,false);J.turn(saved,'run');
    assert.equal(saved.event,null);
  }
});
