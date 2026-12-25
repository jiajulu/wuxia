const {test}=require('node:test');
const assert=require('node:assert/strict');
const J=require('../game');
const restore=g=>J.restore(JSON.parse(JSON.stringify(g)));

test('四地书摊、书册、敌人遗谱各有范围，隐藏与亲传招式无法旁取',()=>{
  const g=J.create();
  const seen=new Set();
  const shops=[[0,1,13,18],[2,13,14,20],[9,11,19,23],[3,6,21,22]];
  function check(ids){
    assert.ok(ids.length>0&&ids.length<=4);
    for(const id of ids){
      assert.ok(id<24&&![7,12,16].includes(id));
      seen.add(id);
    }
  }
  for(const area of J.areas.keys()){
    J.travel(g,area);g.progress[area]=1;g.coin=1000;
    assert.deepEqual(J.stock(g),shops[area]);check(J.stock(g));
    for(const skill of J.skills){
      if(!shops[area].includes(skill.id))J.buyBook(g,skill.id,true);
    }
    assert.equal(g.coin,1000);assert.deepEqual(g.learned,{});
    for(const kind of ['wall','scroll','smith'])check(J.candidates(g,{kind,area}));
    for(let index=0;index<4;index++)check(J.candidates(g,{kind:'foe',area,index}));
  }
  for(const kind of ['healer','escort','bamboo','ice','ape'])check(J.candidates(g,{kind}));
  assert.equal(seen.size,21);
  assert.deepEqual(J.candidates(g,{kind:'common'}),[]);
  assert.deepEqual(J.candidates(g,{kind:'secret',sect:0}),[]);
});

test('旧档按传承出处还原范围，换地图后固定，保留既有等级和心法',()=>{
  const old=J.create();delete old.sect;
  old.area=2;old.learned={7:4,21:1};old.passive=21;old.slots=[7];
  old.offers=['竹阵步谱','白猿赠书','冰瀑剑痕','精英·铁甲寨兵遗谱','无字竹简','独眼刀客遗谱'].map(source=>({source,kind:'common'}));
  old.offers.push({source:'周郎中传功',kind:'inner'});
  const expected=[[3,14,20],[9,13,20],[5,6,22],[9,19],[19,23],[2,4,9],[18]];
  const g=restore(old);
  J.travel(g,1);
  const loaded=restore(g);
  assert.deepEqual(loaded.offers.map(o=>J.candidates(loaded,o)),expected);
  assert.equal(old.offers[0].kind,'common');
  assert.equal(loaded.sect,null);assert.equal(loaded.passive,21);assert.equal(loaded.learned[7],4);
  J.study(loaded,0,25,true);assert.equal(loaded.offers.length,7);
  J.study(loaded,0,14,true);assert.deepEqual(loaded.slots,[7,14]);
});

for(const [id,s] of J.sects.entries())test(s.name+' · 拜师、跨区实战、亲传、出师、重载、绝学',t=>{
  t.mock.method(Math,'random',()=>.6);
  let g=J.create();
  J.join(g,id);assert.equal(g.sect,null);
  J.travel(g,s.area);J.join(g,id);assert.equal(g.sect,null);
  J.explore(g);
  J.join(g,id);assert.equal(g.sect,null);
  if(g.fight)J.turn(g,'run');else J.choose(g,id===1?1:0);
  J.join(g,id);assert.equal(g.sect.id,id);assert.deepEqual(g.learned,{});
  J.join(g,id);assert.equal(g.offers.length,1);
  assert.deepEqual(J.candidates(g,g.offers[0]),s.basic);
  J.study(g,0,s.secret,true);assert.equal(g.offers.length,1);
  const base=s.basic[0];
  J.study(g,0,base,true);J.train(g,base);J.consult(g);
  assert.ok(!g.sect.promoted);
  const rival=J.sects[(id+1)%3];
  J.travel(g,rival.area);g.progress[g.area]=1;J.join(g,(id+1)%3);assert.equal(g.sect.id,id);
  J.travel(g,0);
  J.battle(g,false);J.turn(g,base);J.turn(g,'run');
  assert.equal(g.sect.wins,0);
  function win(move){
    for(let r=0;g.fight&&r<80;r++){
      const action=J.heavy(g.fight)?'guard':J.usable(g,move)?move:'basic';
      J.turn(g,action);
    }
    assert.equal(g.fight,null);
    while(g.pts)J.add(g,g.pts%2);
    J.rest(g);
  }
  J.rest(g);J.battle(g,false);win('basic');
  assert.equal(g.sect.wins,0);
  for(let k=1;k<=2;k++){
    J.battle(g,false);J.turn(g,base);g=restore(g);win(base);
    assert.equal(g.sect.wins,k);
  }
  J.consult(g);assert.ok(!g.sect.promoted);
  J.travel(g,s.area);J.consult(g);assert.ok(g.sect.promoted);
  assert.deepEqual(J.candidates(g,g.offers[0]),[s.advanced]);
  J.study(g,0,s.advanced,true);J.consult(g);assert.equal(g.fight,null);
  J.travel(g,0);
  for(let k=0;g.lv<11&&k<60;k++){
    J.battle(g,false);win(base);
  }
  assert.equal(g.lv,11);
  J.buy(g,2);J.buy(g,3);
  for(let level=1;level<5;level++)J.train(g,s.advanced);
  J.travel(g,s.area);J.consult(g);assert.equal(g.fight,null);
  while(!J.ready(g)){
    J.explore(g);
    if(g.event)J.choose(g,1);
    if(g.fight)win(s.advanced);
  }
  J.battle(g,true);win(s.advanced);
  assert.ok(g.seals[s.area]);assert.equal(g.cleared,1);
  J.consult(g);assert.equal(g.fight.kind,'master');
  J.turn(g,'run');assert.equal(g.sect.mastered,false);
  J.consult(g);J.turn(g,s.advanced);g=restore(g);
  assert.equal(g.fight.name,s.master);assert.equal(g.fight.period,s.period);
  win(s.advanced);
  assert.equal(g.sect.mastered,true);assert.equal(g.cleared,1);
  assert.equal(g.learned[s.secret],undefined);
  g=restore(g);
  const last=g.offers.length-1;
  assert.deepEqual(J.candidates(g,g.offers[last]),[s.secret]);
  J.study(g,last,rival.secret,true);assert.ok(!g.learned[rival.secret]);
  J.study(g,last,s.secret,true);assert.equal(g.learned[s.secret],1);
  assert.ok(g.slots.includes(s.secret));
  J.consult(g);assert.equal(g.fight,null);
  assert.ok(!g.offers.some(o=>o.kind==='secret'));
});

test('千羽回澜引爆、抱岳还山借力、照雪无痕破甲截招',t=>{
  t.mock.method(Math,'random',()=>.6);
  function setup(id){
    const g=J.create();
    g.slots=[id];g.learned[id]=1;
    J.travel(g,3);J.battle(g,false);
    return g;
  }
  const a=setup(25);
  J.turn(a,25);assert.equal(a.fight.poison,2);
  const before=a.fight.hp,venom=a.fight.venom;
  J.turn(a,25);
  assert.equal(a.fight.poison,0);
  assert.equal(before-a.fight.hp,Math.round(14*2.05)-a.fight.def+2*venom);
  const b=setup(26);b.hp=55;b.fight.turn=3;
  J.turn(b,26);assert.equal(b.hp,55+Math.ceil((Math.round(14*2.3)-9)*.4)-Math.round(75*.3));
  const c=setup(27);c.fight.turn=3;
  J.turn(c,27);assert.equal(c.hp,100);assert.equal(c.fight.max-c.fight.hp,Math.round(14*2.45*1.5));
});
