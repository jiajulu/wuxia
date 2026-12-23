'use strict';
const J=Jianghu, root=document.querySelector('#game'), modal=document.querySelector('#popup');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const key=i=>'jianghu.v1.'+i;
let failure=false, offerIndex=-1, previewId=null;
function read(i){
  try{const o=JSON.parse(localStorage.getItem(key(i)));return J.restore(o)}catch{return null}
}
let g=read(0)||J.create(), panel='',filter='',face=0,sound=true, timer, audio;
try{sound=localStorage.getItem(key('sound'))!=='off'}catch{}
function save(i=0){
  try{localStorage.setItem(key(i),JSON.stringify(g));failure=false;return true}
  catch{failure=true;return false}
}
function beep(up=false){
  if(!sound||!window.AudioContext)return;
  try{
    audio??=new AudioContext();
    const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
    osc.type='triangle';osc.frequency.value=up?660:440;
    osc.frequency.setValueAtTime(up?880:330,t+.045);
    gain.gain.value=.06;gain.gain.exponentialRampToValueAtTime(.0001,t+.16);
    osc.connect(gain).connect(audio.destination);osc.start();osc.stop(t+.17);
  }catch{}
}
function note(t){
  queueMicrotask(()=>{
  const n=modal.open?modal.querySelector('[role=status]'):document.querySelector('#toast');n.textContent=t;n.className='show';
  clearTimeout(timer);timer=setTimeout(()=>n.className='',1850);
  });
}
const btn=(a,t,c='',dis=false,tip='')=>`<button type="button" data-a="${a}" class="${c}" ${dis?'disabled':''} ${tip?'title="'+esc(tip)+'" aria-label="'+esc(tip)+'"':''}>${t}</button>`;
const corners='<i class="corner"></i>'.repeat(4);
const pic=i=>`<span class="portrait p${i}"></span>`;
const area=()=>J.areas[g.area];
const canVisit=()=>g.area===0&&g.progress[0]>0&&!(g.secrets.escort&&g.secrets.healer)&&!busy();
const busy=()=>g.fight||g.event;
const times=['酉','戌','亥','子','丑','寅','卯','辰','巳','午','未','申'];
const day=()=>Math.floor((g.step+9)/12)+1;
const hour=()=>times[g.step%12]+'时';
function header(){
  const tabs=[['home','house','江湖'],['skills','book','武学'],['schools','sword','门派'],['bag','bag','行囊'],['quest','paper','任务']];
  return `<header><img class="brand" src="assets/logo.png" alt="江湖行">
    <nav>${tabs.map(([a,i,t])=>btn(a,icon(i)+t+(a==='skills'&&g.offers.length?'<sup>'+g.offers.length+'</sup>':''),'tab '+((panel||'home')===a?'active':''))).join('')}</nav>
    <div class="tools">${btn('sound',icon(sound?'sound':'mute'),'tool',false,sound?'关闭音效':'开启音效')}
    ${btn('save',icon('save'),'tool',false,'存档与读档')}${btn('settings',icon('gear'),'tool',false,'设置与玩法')}</div></header>`;
}
function bar(i,label,n,total){
  return `<div class="meter ${i}bar"><div>${icon(i)}${label}<span>${n} <small>/ ${total}</small></span></div><div class="track"><i style="width:${n*100/total}%"></i></div></div>`;
}
function sidebar(){
  const s=J.power(g);
  return `<aside class="frame">${corners}
    <button class="identity" data-a="profile" title="人物详情与加点">
      <span class="portraitrow">${icon('cloud')}${pic(g.face)}${icon('cloud')}</span>
      <span class="name">${esc(g.name)}${icon('edit')}</span>
      <span class="rank"><b>Lv.${g.lv}</b><em></em>${g.sect?J.sects[g.sect.id].name:J.title(g)}</span>
    </button>
    <div class="meters">${bar('heart','气血',g.hp,s.hp)}${bar('drop','内力',g.mp,s.mp)}${bar('star','阅历',g.xp,J.needXP(g))}</div>
    <div class="rule"></div>
    <button class="attributes" data-a="profile" title="人物详情与加点">${J.stats.map((n,i)=>`<span>${n}<b>${g.attr[i]}</b></span>`).join('')}</button>
    <div class="rule"></div>
    <div class="wealth"><div>${icon('coin')}银两<b>${g.coin}</b></div><div>${icon('qi')}修为<b>${g.qi}</b></div></div>
    ${btn('profile',g.pts?'分配属性 · '+g.pts+' 点':'人物详情'+icon('arrow'),'profilebtn '+(g.pts?'lit':''))}
  </aside>`;
}
function objective(){
  const a=area();
  if(g.ending)return ['四印归一','已达成结局「'+g.ending+'」'];
  if(g.seals[g.area])return [a.seal+'已得','任选去处 · 已集 '+g.cleared+'/4'];
  if(J.ready(g))return ['寻回四方印','挑战'+a.foe[3]+' Lv.'+J.enemy(g.area,3).level];
  return [['初入江湖','竹林寻踪','勇闯山寨','雪峰寻印'][g.area],'在'+a.name+'探索（'+g.progress[g.area]+'/'+a.need+'）'];
}
function scene(){
  const f=g.fight,d=J.danger(g,g.area);
  const nearby=J.sects.find(s=>s.area===g.area);
  return `<section class="scene frame area${g.area} ${f?'fighting':''}">${corners}
    <span class="time">${icon(J.night(g)?'moon':'sun')}第 ${day()} 日 <em></em> ${hour()}</span>
    ${canVisit()?btn('visit','走访村民'+icon('arrow'),'visit'):''}
    ${nearby&&!busy()&&(!g.sect||nearby===J.sects[g.sect.id])?btn('schools',nearby.name+icon('arrow'),'visit'):''}
    <div class="location">${icon('pin')}${area().name}
      ${f?'':`<span class="threat risk${d.risk}">Lv.${d.low.level}–${d.high.level} · ${d.label}</span>`}</div>
    ${btn('map',icon('map')+'江湖地图','mapbtn')}
    ${f?`<div class="opponent"><div>第 ${f.turn} 回合　·　${J.heavy(f)?'<strong>即将重击，注意格挡</strong>':'对手准备进攻'}</div>
        ${bar('heart',f.name+' · Lv.'+f.level,f.hp,f.max)}
        <small>${f.charged?'潮生蓄势　':''}${f.poison?'中毒 × '+f.poison+'　':''}${f.weak?'虚弱 × '+f.weak:''}</small></div>`:''}
  </section>`;
}
function lines(entries){
  return entries.map(([t,c])=>`<p class="${c}">${esc(t).replaceAll(area().name,'<mark>'+area().name+'</mark>')}</p>`).join('');
}
function journal(){
  const f=g.fight,e=g.event, [title,desc]=objective();
  const task=btn('quest','<span class="tag">主线</span><b>'+title+'</b><em></em>'+desc+icon('arrow'),'task');
  const latest=g.offers.at(-1);
  const invite=!busy()&&latest?btn('offer:'+(g.offers.length-1),latest.kind==='secret'?'研习绝学':'研习武学','invitation'):'';
  const status=f?'战斗记录':e?'奇遇 · '+(e.id<0?'四印归一':J.events[e.id][0]):'江湖见闻';
  const entries=e?[[e.id<0?J.finale:J.events[e.id][1],'hint']]:g.log.slice(- (f?5:3));
  return `<section class="journal frame">${corners}<div class="heading"><h2>${icon(f?'sword':'feather')}${status}</h2>
    <div class="journaltools">${invite}${btn('history',icon('clock')+'历史记录','history')}</div></div>
    <div class="lines" aria-live="polite">${lines(entries)}</div>${!busy()?task:''}
  </section>`;
}
function actions(){
  const e=g.event, f=g.fight,s=J.power(g);
  if(e){
    if(e.id<0)return btn('finish:0','开门传武','action main')+btn('finish:1','隐居守卷','action');
    if(e.id>=12)return J.options(g).map(([name,detail,locked],i)=>
      btn('choose:'+i,`<b>${name}</b><small>${detail}</small>`,'action choice',locked)).join('');
    if(e.books.length)return e.books.map((id,i)=>{
      const k=J.skills[id];return btn('choose:'+i,`<b>${k.name} · ${k.type}</b><small>${k.cost?'内力 '+k.cost+' · ':''}${J.describe(id)}<br>${k.cost&&g.slots.length<3?'学习并装备':'学习，暂不装备'}</small>`,'action choice');
    }).join('');
    return J.events[e.id].slice(3).map((t,i)=>btn('choose:'+i,t+' · '+(i?'收下谢礼':J.events[e.id][2]+' +1'),'action')).join('');
  }
  if(f){
    return btn('turn:basic','普攻 +6 内力','action main')+
      g.slots.map(id=>{
        const k=J.skills[id],can=J.usable(g,id),detail=J.describe(id,g.learned[id]);
        return btn('turn:'+id,`<span>${k.name} · ${k.cost} 内力</span><small>${can?detail:'内力不足，还差 '+(k.cost-g.mp)+' 点'}</small>`,
          'action move',!can,k.name+' · 消耗 '+k.cost+' 内力 · '+detail);
      }).join('')+
      btn('turn:guard','格挡 +18 内力','action')+btn('turn:hp','金疮药 ×'+g.inventory[0],'action',!g.inventory[0]||s.hp===g.hp)+
      btn('turn:mp','回气散 ×'+g.inventory[1],'action',!g.inventory[1]||s.mp===g.mp)+btn('turn:run','撤退','action');
  }
  return [['explore','boot','四处探索'],['duel','sword',J.ready(g)?'挑战首领':'寻敌历练'],['rest','lotus','打坐调息'],['shop','shop','前往集市']].map(([a,i,t],j)=>btn(a,icon(i)+t,'action '+(!j?'main':''))).join('');
}
function render(){
  root.innerHTML=header()+`<main>${sidebar()}<article>${scene()}${journal()}<section class="actions ${g.fight?'combat':g.event?'event':''}">${actions()}</section></article></main>
    <footer><span>${failure?'浏览器未允许本地存档':'已自动存档'}</span><span>数字键 1–${g.fight?5+g.slots.length:g.event?g.event.books.length||J.options(g).length||2:4} 选择行动　·　Esc 返回</span></footer>`;
  if(panel)drawModal();
}
function row(label,desc='',actions=''){
  return `<div class="row"><div><b>${label}</b>${desc?'<small>'+desc+'</small>':''}</div>${actions}</div>`;
}
function profile(){
  const s=J.power(g);
  return `<div class="portraits">${[0,1,2,3].map(i=>btn('face:'+i,pic(i),face===i?'chosen':'',false,'选择形象 '+(i+1))).join('')}</div>
    <div class="editname"><input aria-label="姓名" id="name" maxlength="6" value="${esc(g.name)}">${btn('rename','保存形象与姓名','lit')}</div>
    <p>${J.title(g)} · ${g.sect?J.sects[g.sect.id].name+' · 师承'+J.sects[g.sect.id].master:'江湖散修'}</p>
    <h3>攻击 ${s.atk}　防御 ${s.def}　暴击 ${s.crit}%　闪避 ${s.dodge}%</h3>
    <p>可用属性点　${g.pts}　·　每次升级获得 2 点</p>
    ${J.stats.map((n,i)=>row(n+'　'+g.attr[i],['每点攻击 +2','每点气血 +16，防御 +1','每点暴击 +2%，闪避 +1%','每点内力 +8，增加修为收益'][i],btn('add:'+i,'＋','',!!busy()||!g.pts,'增加'+n))).join('')}`;
}
const filters=()=>`<div class="filters">${['','剑法','拳掌','暗器','心法'].map(t=>btn('filter:'+t,t||'全部',t===filter?'lit':'')).join('')}</div>`;
const skillInfo=(k,l=1)=>k.type+(k.cost?' · 内力 '+k.cost:' · 被动')+' · '+J.describe(k.id,l);
function skillList(){
  const known=J.skills.filter(k=>g.learned[k.id]);
  const list=known.filter(k=>!filter||filter===k.type);
  const pending=g.offers.map((o,i)=>btn('offer:'+i,esc(o.source)+icon('arrow'),'invitation',!!busy())).join('');
  const hint=!known.length&&!pending?'<p>可用普攻、格挡和药品应战。探索青溪村，向渡口的村民打听学武门路，或去听竹林寻找步谱。</p>':'';
  return `${hint}${canVisit()?btn('visit','走访村民 · 渡口茶棚','wide'):''}${pending?'<h3>待研习 · '+g.offers.length+'</h3><p>'+(busy()?'请结束当前战斗或奇遇后再研习。':'每份可选一门，未选的机会会保留。')+'</p><div class="offers">'+pending+'</div>':''}
    <p>已学 ${known.length} 门　·　招式 ${g.slots.length}/3　·　心法 ${g.passive==null?0:1}/1　·　修为 ${g.qi}</p>
    ${filters()}
    ${list.map(k=>{
      const id=k.id,l=g.learned[id], equipped=g.passive===id||g.slots.includes(id);
      const label=k.name+' · '+l+' 重'+(equipped?' <mark>已装备</mark>':'');
      const train=btn('train:'+id,l===5?'已圆满':'修炼 '+l*25,'',!!busy()||l===5||g.qi<l*25,l===5?'已圆满':'消耗 '+l*25+' 修为，下一重 '+J.describe(id,l+1));
      return row(label,skillInfo(k,l),'<div class="pair">'+train+btn('equip:'+id,equipped?k.cost?'卸下':'运转中':'装备','',!!busy()||(!k.cost&&equipped))+'</div>');
    }).join('')||'<p>尚未习得此类武学。</p>'}
    ${btn('library','前往集市选购秘籍','wide',!!busy()||!g.progress.some(Boolean))}`;
}
function catalog(){
  const shop=offerIndex===-1,o=g.offers[offerIndex];
  const ids=shop?J.stock(g):J.candidates(g,o);
  const intro=shop?area().name+'书摊 · 每册 80 两，现有 '+g.coin+' 两。':esc(o.source)+' · 选学一门，关闭后仍可在武学中挑选。';
  if(previewId!==null){
    const k=J.skills[previewId], full=k.cost&&g.slots.length>=3;
    const tip=full?'招式栏已满，学会后可在武学中换招。':!k.cost&&g.passive!=null?
      '装备后将替换《'+J.skills[g.passive].name+'》，原心法保留。':'可选择立即装备，也可以稍后在武学中装备。';
    return `<h3>《${k.name}》</h3><p>${intro}</p>
      ${row('第一重',skillInfo(k))}${row('第五重',J.describe(k.id,5))}
      <p>${tip}</p>
      ${full?'':btn('accept:1',shop?'花 80 两学习并装备':'学习并装备','wide lit')}
      ${btn('accept:0',shop?'花 80 两学习，暂不装备':'只学习，暂不装备',full?'wide lit':'wide')}
      ${btn('reselect','返回重选','wide')}`;
  }
  if(!ids.length)return shop?'<p>书摊里的秘籍已全部学会。</p>':
    '<p>这份传承中的武学已全部学会，可温习旧招。</p>'+btn('review','温故知新 · 修为 +40','wide lit');
  const list=ids.map(id=>J.skills[id]).filter(k=>!filter||k.type===filter);
  return `<p>${intro}${shop&&g.coin<80?'银两不足，暂时无法购买。':''}</p>
    ${shop?filters():''}
    ${list.map(k=>row(k.name,skillInfo(k),btn('preview:'+k.id,shop?'选购':'选学','',shop&&g.coin<80))).join('')||'<p>此类秘籍已全部学会。</p>'}
    ${shop?'':btn('skills','返回武学 · 稍后再选','wide')}`;
}
function inventory(shop){
  const s=J.power(g);
  return `<h3>${icon('coin')}银两　${g.coin}</h3>${J.items.map(([n,d,c],i)=>row(n+(i<2?' × '+g.inventory[i]:''),d,
    shop?btn('buy:'+i,i>=2&&g.inventory[i]?'已穿戴':c+' 两','',g.coin<c||!!(i>=2&&g.inventory[i])):
    i<2?btn('use:'+i,'使用','',!!busy()||!g.inventory[i]||(i?g.mp===s.mp:g.hp===s.hp)):g.inventory[i]?'已穿戴':'未拥有')).join('')}
    ${shop?btn('library',g.progress.some(Boolean)?'秘籍书摊 · 选购武学':'探索一次后开放秘籍书摊','wide lit',!g.progress.some(Boolean)):btn('shop','前往集市','wide',!!busy())}`;
}
function quest(map){
  const intro=map?`我 · Lv.${g.lv}　气血 ${g.hp}/${J.power(g).hp}　防御 ${J.power(g).def}`:
    '四方印已得 '+g.cleared+'/4 枚。各地均可前往，找齐当地线索即可挑战首领。';
  const cards=J.areas.map((a,i)=>{
    const here=g.area===i,done=g.seals[i],challenge=here&&!map&&J.ready(g);
    const d=J.danger(g,i,!map),boss=J.enemy(i,3);
    const route=here?(challenge?'duel':'explore'):'travel:'+i;
    const action=here?(challenge?'挑战':'探索'):'前往';
    const status=done?'已得'+a.seal:'线索 '+Math.min(g.progress[i],a.need)+'/'+a.need;
    const level=map?'Lv.'+d.low.level+'–'+d.high.level:boss.name+' Lv.'+boss.level;
    const detail=map?`${a.feature} · 普攻 ${d.min}–${d.max}`:
      `${a.seal} · ${done?'已收回':'首领普攻 '+d.max}`;
    const tail=map?status+'　'+(i===3&&!g.progress[i]?'初探必遇强敌':'首领 '+boss.name+' Lv.'+boss.level):'探索 '+g.progress[i]+' 次';
    return btn(route,`<span class="region-info">
      <span class="region-title"><b>${a.name}</b>${here?'<mark>当前</mark>':''}<span>${level}</span><span class="threat risk${d.risk}">${d.label}</span></span>
      <span>${detail}</span><small>${tail}</small>
      </span><span class="travel">${action}${icon('arrow')}</span>`,'region area'+i+(here?' current':''),!!busy());
  }).join('');
  return `<p class="mapintro">${intro}</p>${busy()?'<p>请先处理眼前的奇遇或战斗。</p>':''}
    ${cards}${map?'<p class="mapfoot">点击目的地即可动身。普攻为按当前防御估算的单次气血损失，重击和精英敌人更危险。</p>':
    `<h3>江湖传闻 · 无灯渡</h3><p>${J.rumor(g)}</p>
    ${g.secrets.ape==='friend'?'<p>白猿似乎想在听竹林或凌霄峰与我再会。</p>':''}
    ${btn('waitNight',J.night(g)?'已是夜间':'等到戌时','wide',!!busy()||J.night(g))}`}
    ${g.ending?'<h3>结局 · '+g.ending+'</h3>':''}`;
}
function saves(){
  return '<p>每次行动自动保存。手动留档可以保留不同的江湖经历。</p>'+[1,2,3].map(i=>{
    const o=read(i);
    return row('存档 '+i,o?esc(o.name)+' · Lv.'+o.lv+' · '+J.areas[o.area].name:'空白',`<div class="pair">${btn('store:'+i,'保存')}${btn('load:'+i,'读取','',!o)}</div>`);
  }).join('')+'<p>存档保存在当前浏览器。请保留文件位置，避免使用无痕窗口或清除浏览器数据。</p>';
}
function schools(){
  if(g.sect)return schoolProgress();
  const cards=J.sects.map((s,id)=>{
    const local=s.area===g.area;
    const action=local?'pledge:'+id:'travel:'+s.area;
    const label=local?'拜师':'前往'+J.areas[s.area].name;
    const visit=local&&!g.progress[s.area];
    return `<section class="school-card area${s.area}">
      <div class="teacher"><b>${s.name} · ${s.type}</b>${J.areas[s.area].name}　${s.master}</div>
      <p>「${s.saying}」</p>
      <small>入门 · ${J.names(s.basic)}<br>亲传 · ${J.skills[s.advanced].name}　绝学 · ${s.hint}</small>
      ${visit?btn('explore','探索此地，寻访师父','wide',!!busy()):btn(action,label,'wide'+(local?' lit':''),!!busy())}
    </section>`;
  }).join('');
  return '<p>探索当地一次即可拜师。每个角色只拜一位师父，也可保持散修身份，自由寻书习武。</p>'+cards;
}
function schoolProgress(){
  const {school:s,grade,advancedGrade,ready}=J.instruction(g);
  const {promoted,mastered,wins,id}=g.sect;
  const home=J.areas[s.area];
  const pending=g.offers.findIndex(o=>o.sect===id);
  const rank=mastered?'已出师':promoted?'入室弟子':'门下弟子';
  const title=`<div class="teacher area${s.area}"><b>${s.name} · ${rank}</b>师父 ${s.master}　${home.name}</div>`;
  const lesson=pending<0?'':btn('offer:'+pending,'研习 · '+esc(g.offers[pending].source),'wide lit',!!busy());
  if(mastered)return title+row('镇派绝学 · '+J.skills[s.secret].name,J.describe(s.secret,g.learned[s.secret]))+lesson+btn('skills','查看武学','wide');
  let steps;
  if(!promoted){
    steps=row('入门功课 · '+Math.min(grade,2)+'/2 重','将'+J.names(s.basic)+'中的一招修至二重。')+
      row('实战历练 · '+wins+'/2 胜','拜师后，使用'+s.type+'招式赢得两场战斗，每场记一次。')+
      row('师父亲传 · '+J.skills[s.advanced].name,skillInfo(J.skills[s.advanced]));
  }else{
    steps=row('亲传武学 · '+J.skills[s.advanced].name+'　'+Math.min(advancedGrade,3)+'/3 重','将亲传招式练至三重，取回'+home.name+'的'+home.seal+'。')+
      row(home.seal+(g.seals[s.area]?' · 已取回':' · 待取回'),'当地首领 · '+home.foe[3])+
      row('出师试炼 · '+s.master,'气血 '+s.hp+'，每 '+s.period+' 回合重击。胜出可获镇派绝学。');
  }
  const action=g.area!==s.area?btn('travel:'+s.area,'回到'+home.name,'wide',!!busy()):
    btn('consult',promoted?'挑战师父':'请师父传功','wide'+(ready?' lit':''),!ready);
  return title+steps+lesson+action+btn('skills','修炼与装备','wide');
}
const panels={
  schools:['门派与师承',schools],
  profile:['人物详情',profile], skills:['武学',skillList],bag:['行囊',()=>inventory(false)],
  quest:['江湖任务',()=>quest(false)],map:['江湖地图',()=>quest(true)],shop:['集市',()=>inventory(true)],
  library:['秘籍书摊',catalog],study:['挑选武学',catalog],history:['历史记录',()=>'<div class="lines">'+lines(g.log)+'</div>'],
  save:['存档与读档',saves],settings:['设置与玩法',()=>`
    ${row('游戏音效','本地合成的按键声',btn('sound',sound?'已开启':'已关闭'))}
    <h3>初入江湖</h3><p>新角色从普攻与格挡起步。探索青溪村，向村民打听招式和心法，也可以从各地奇遇、战斗和集市寻访武学。江湖地图可自由前往四地。每处都有自己的线索和首领，集齐四方印即可开启终章。若遇强敌，可先撤退再换地方。</p>
    <h3>拜师学艺</h3><p>村民、各地书摊和奇遇各有所长。点击门派查看师承，在当地探索后可拜师。完成门中功课，再回师门求教。</p>
    <h3>练功与战斗</h3><p>在武学中消耗修为升级，最多携带三门招式、一门心法。升级后在人物详情自由加点。每回合点选已装备的招式，内力不足时可以普攻或格挡。战后和奇遇所得传承可在武学中自行选学。通常每三回合敌人会重击，格挡可减伤并恢复内力。战后可免费打坐。</p>
    <p>回访旧地或夜间探索会触发不同奇遇，可在任务中查阅传闻和等到戌时。按数字键选择对应行动。按 Esc 关闭窗口。存档仅保存在本机浏览器。</p>
    ${btn('reset','重新开始','wide danger')}`]
};
function drawModal(){
  modal.classList.toggle("atlas",panel==="map"||panel==="quest");
  const [title,body]=panels[panel],pos=modal.querySelector('.content')?.scrollTop||0;
  modal.innerHTML=`<div class="heading"><h2>${title}</h2>${btn('close',icon('close'),'tool',false,'关闭')}</div><div class="content">${body()}</div><div class="notice" role="status"></div>`;
  if(!modal.open)modal.showModal();
  const box=modal.querySelector('.content');box.scrollTop=panel==='history'?box.scrollHeight:pos;
}
function closePanel(){panel='';modal.close();modal.innerHTML=''}
function act(raw){
  const [a,v]=raw.split(':'),id=Number(v),arg=Number.isInteger(id)?id:v;
  beep(['train','choose','buy','buyBook'].includes(a));
  if(a==='offer'||panels[a]){
    if(a==='offer'&&(!g.offers[id]||busy()))return;
    offerIndex=a==='offer'?id:-1;previewId=null;
    if(a==='profile')face=g.face;
    filter='';panel=a==='offer'?'study':a;modal.innerHTML='';render();return;
  }
  switch(a){
    case 'close':case 'home':closePanel();render();return;
    case 'sound':sound=!sound;try{localStorage.setItem(key('sound'),sound?'on':'off')}catch{}break;
    case 'face':face=id;modal.querySelectorAll('.portraits button').forEach((b,i)=>b.classList.toggle('chosen',i===id));return;
    case 'rename':g.name=modal.querySelector('input').value.trim()||g.name;g.face=face;note('人物已保存');break;
    case 'filter':filter=v;modal.querySelector('.content').scrollTop=0;drawModal();return;
    case 'preview':case 'reselect':
      previewId=a==='preview'?id:null;modal.querySelector('.content').scrollTop=0;drawModal();return;
    case 'review':case 'accept':{
      const msg=offerIndex===-1?J.buyBook(g,previewId,id===1):J.study(g,offerIndex,previewId,id===1);
      if(!msg){note('暂时无法研习，请重新选择');return}
      closePanel();note(msg);break;
    }
    case 'choose':{
      const msg=J.choose(g,id);if(msg)note(msg);break;
    }
    case 'store':if(!read(id)||confirm('要覆盖存档 '+id+' 吗？'))note(save(id)?'保存成功':'浏览器未允许存档');break;
    case 'load':if(confirm('要读取存档 '+id+' 吗？当前自动存档将被替换。')){g=read(id)||g;closePanel()}break;
    case 'reset':if(confirm('重新开始将替换当前进度，手动存档会保留。确定开始吗？')){g=J.create();closePanel()}break;
    case 'pledge':{
      if(!J.canJoin(g,id))return;
      const s=J.sects[id];
      if(!confirm('确定拜'+s.master+'为师，加入'+s.name+'？此角色只能加入一个门派，拜师后无法改投。'))return;
      J.join(g,id);
      modal.querySelector('.content').scrollTop=0;
      break;
    }
    case 'consult':
      J.consult(g);
      if(g.fight)closePanel();
      break;
    case 'duel':closePanel();g.step++;J.battle(g,J.ready(g));break;
    case 'equip':{const msg=J.equip(g,id);if(msg)note(msg);break}
    case 'train':case 'add':case 'use':case 'buy':J[a](g,id);break;
    case 'visit':case 'waitNight':case 'explore':case 'finish':case 'travel':case 'turn':case 'rest':
      closePanel();J[a](g,arg);break;
  }
  save();render();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-a]');
  if(b&&!b.disabled)act(b.dataset.a);
  else if(e.target===modal&&e.target.getBoundingClientRect){
    const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)act('close');
  }
});
modal.addEventListener('cancel',e=>{e.preventDefault();act('close')});
document.addEventListener('keydown',e=>{
  if(panel||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  if(/^[1-8]$/.test(e.key))root.querySelectorAll('.actions button')[Number(e.key)-1]?.click();
});
render();
