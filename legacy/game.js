'use strict';
const Jianghu = (() => {
  const areas = [
    { name:'青溪村', foe:['野狼','拦路恶霸','山贼喽啰','独眼刀客'], move:'裂石斩', hp:60, atk:13, boss:150, need:2,
      level:1,seal:'青龙印',feature:'走访村民 · 渡口义诊',chance:.20,pool:[1,2,4,8,16,18,21,21],
      intro:'石桥旁支起了义诊的摊子，渡口飘来阵阵药香。',
      win:'我从刀客的刀柄上取回青龙印，渡口的渔船又能平安往来了。' },
    { name:'听竹林', foe:['竹叶青','黑衣探子','山魈','竹影双煞'], move:'追魂刺', hp:115, atk:20, boss:270, need:3,
      level:3,seal:'白虎印',feature:'竹阵步谱 · 轻身练功',chance:.32,pool:[1,3,3,9,11,22,22],
      intro:'笛声忽远忽近。竹梢上有一串足印，竟没有压弯一片叶子。',
      win:'双煞弃笛而去。我拾起白虎印，林间的迷阵终于散了。' },
    { name:'赤枫寨', foe:['巡山斧手','赤鬃山虎','铁甲寨兵','赤枫寨主'], move:'焚心掌', hp:185, atk:30, boss:400, need:4,
      level:5,seal:'朱雀印',feature:'寨中密库 · 劫镖夺银',chance:.46,pool:[8,10,16,19,19,23,23],
      intro:'索桥下埋着几口镖箱，桥上巡逻的斧手正往山寨押送银车。',
      win:'寨主交出朱雀印。众镖师解开锁链，将被劫的财货送下山去。' },
    { name:'凌霄峰', foe:['雪豹','执剑弟子','雪岭白猿','守印长老'], move:'万剑归宗', hp:270, atk:40, boss:630, need:5,
      level:7,seal:'玄武印',feature:'冰瀑剑痕 · 雪崖采莲',chance:.58,pool:[9,10,11,20,20,24,24],
      intro:'雪坡上尽是兽爪印。冰瀑背后有剑光闪动，山道上已传来低吼。',
      win:'长老收剑，交出玄武印。殿前铜碑上刻着「四印归一，藏书自现」。' }
  ];
  const finale='四方印在我掌中合为一体，雪峰藏书阁的门应声而开。万卷武学，我该如何处置？';
  // Name, school, energy, base power in percent, special effect.
  const skills = [
    ['清风剑法','剑法',8,145,'crit'], ['伏虎拳','拳掌',10,140,'weaken'], ['青蜂针','暗器',10,105,'poison'],
    ['流云剑法','剑法',13,155,'dodge'], ['断水剑','剑法',14,180,'break'], ['落霞剑诀','剑法',19,205,'finish'],
    ['寒星剑','剑法',16,165,'chill'], ['天河一剑','剑法',26,260,'crit'],
    ['回春掌','拳掌',14,120,'leech'], ['铁山靠','拳掌',12,145,'guard'], ['惊雷掌','拳掌',17,185,'chill'],
    ['碎岩拳','拳掌',15,175,'break'], ['烈阳神掌','拳掌',22,225,'rage'],
    ['飞蝗石','暗器',6,115,'gain'], ['柳叶镖','暗器',11,145,'crit'], ['锁魂钉','暗器',16,165,'weaken'],
    ['暴雨梨花','暗器',22,200,'poison'], ['月影飞刀','暗器',20,185,'finish'],
    ['吐纳诀','心法',0,0,'regen'], ['金钟罩','心法',0,0,'armor'], ['燕行功','心法',0,0,'wind'],
    ['归元功','心法',0,0,'heal'], ['明镜心诀','心法',0,0,'focus'], ['赤霄经','心法',0,0,'force'],
    ['潮生诀','心法',0,0,'tide'],
    ['千羽回澜','暗器',24,205,'burst'],['抱岳还山','拳掌',25,230,'rebound'],['照雪无痕','剑法',28,245,'snow']
  ].map(([name,type,cost,power,effect],id)=>({id,name,type,cost,power,effect}));
  const hidden=24;
  // Stable skill numbers keep earlier saves playable. Each sect lives in one region.
  const sects=[
    {name:'飞羽门',master:'叶听雨',area:1,type:'暗器',basic:[2,14,15],advanced:16,secret:25,
      saying:'先听竹叶落在哪儿，再让手里的针追上它。',hint:'先施毒，再引爆余毒。',move:'穿林雨',period:2,atk:28,hp:380},
    {name:'镇岳堂',master:'石长庚',area:2,type:'拳掌',basic:[1,9,11],advanced:12,secret:26,
      saying:'押镖的拳，先要护得住身后的人。',hint:'迎着重击出拳，借力护身疗伤。',move:'撼山劲',period:3,atk:38,hp:490},
    {name:'栖雪剑宗',master:'顾照寒',area:3,type:'剑法',basic:[0,4,6],advanced:7,secret:27,
      saying:'剑尖能停住一片雪，才算看清了对手的起势。',hint:'破甲截招，专克蓄力重击。',move:'寒天一线',period:4,atk:47,hp:620}
  ];
  const lessons={
    escort:[0,1,2],healer:[18,21],ape:[9,13,20],bamboo:[3,14,20],ice:[5,6,22],ferry:[hidden],
    // Only the original, unclaimed starter lesson has this repertoire.
    inner:[18,19,20,21,22,23]
  };
  // Rows are indexed by region, enemy lists follow each region's roster.
  const localBooks=[
    {shop:[0,1,13,18],wall:[1,9],scroll:[8,18],smith:[0,4],foes:[[1,13],[1,9],[2,13],[2,4,9]]},
    {shop:[2,13,14,20],wall:[3,20],scroll:[14,15],smith:[3,14],foes:[[2,15],[14,20],[9,13],[3,15,17]]},
    {shop:[9,11,19,23],wall:[10,11],scroll:[19,23],smith:[4,11],foes:[[9,11],[1,10],[9,19],[10,11,23]]},
    {shop:[3,6,21,22],wall:[5,6],scroll:[21,22],smith:[4,5],foes:[[3,20],[4,6],[9,21],[5,17,22]]}
  ];
  const bookEvents={5:'wall',6:'scroll',7:'smith'};
  const effects = {crit:'暴击率增加 25%',weaken:'敌人造成的伤害降低 35%，持续两回合',poison:'持续三回合追加毒伤',dodge:'本回合闪避率增加 60%',break:'无视防御',
    finish:'敌人半血以下伤害增加 65%',chill:'敌人蓄力重击时打断其出招',leech:'吸取伤害的 45% 为气血',guard:'本回合减伤 65%',
    rage:'自身半血以下伤害增加 70%',gain:'命中回复 12 内力',
    burst:'引爆全部余毒，未中毒时附毒三回合',rebound:'本回合减伤 70%，迎击重击时回复伤害的 40% 气血',
    snow:'无视防御，打断重击时额外增伤 50%'};
  function describe(id,l=1) {
    const s=skills[id];
    if(id===hidden)return '格挡蓄势，下次攻击伤害增加 '+(40+20*l)+'%';
    if(s.cost) return (s.power+25*(l-1))+'% 攻击，'+effects[s.effect];
    return ({regen:'每回合回复 '+(2+l)+' 内力',armor:'防御增加 '+(2+l*2),wind:'闪避率增加 '+(5+l*3)+'%',
      heal:'每回合回复 '+(2+l*2)+' 气血',focus:'暴击率增加 '+(6+l*4)+'%',force:'攻击增加 '+(2+l*3)})[s.effect];
  }
  const events = [
    ['桥头老叟','老人把三册旧书递到我面前。「只许挑一本，学成了，替我寻回四方印。」','book'],
    ['松下残棋','一盘残局，黑子只差一气。白发棋客笑问我，可敢落子？','悟性','弃子争先','静观棋局'],
    ['夜渡寒潭','岸边的纤绳突然绷断，一叶小舟卷入急流。我该如何救人？','臂力','拉住缆绳','借来竹筏'],
    ['林间小偷','一只白猿偷了我的干粮，回头冲我扮个鬼脸，蹿入林中。','身法','纵身追赶','用野果交换'],
    ['药庐试汤','药师煮了一炉苦得出奇的汤药，正愁没人肯试。','根骨','一饮而尽','帮忙煎药'],
    ['石壁留痕','风过石壁，苔藓剥落，露出几路精妙的行功图。我只能在天黑前抄下一种。','book'],
    ['无字竹简','落雨打湿了竹简，空白处竟浮现出细密的小字。','book'],
    ['旧剑换书','铁匠认出了我剑上的家纹，让我从他的藏书里挑一本带走。','book'],
    ['迷路的镖师','一队镖车陷在泥里。镖头摸出一只锦囊，请我搭把手。','臂力','抬车出泥','探路换赏'],
    ['听风辨位','蒙眼老剑客邀我切磋，手上却只拈着一片树叶。','身法','闭目接招','请教心诀'],
    ['古钟长鸣','一口破钟藏在乱石间，我听见钟腹里似有什么在响。','根骨','运气撞钟','取出铜钱'],
    ['山间琴声','琴声断在第七拍，弹琴人抬起头来，等着我的下半阙。','悟性','击节相和','赠他琴弦'],
    ['沉舟拾遗','青溪村的老船夫对着沉船发愁。「那只木匣里有我师父留下的渡资，能替我捞回来吗？」'],
    ['空竹回声','风穿过七根空竹，竟吹成一支渡曲。最后两声太轻，我得想个办法记下来。'],
    ['无灯渡','我叩响鱼纹钱，哼起渡曲。一叶孤舟从暗处划来，蓑衣客横桨拦江。「能接我几招，便传你潮生之法。」'],
    ['白猿报恩','那只贪嘴的白猿认出了我！它摊开掌心，左手一颗红果，右手一卷旧书，只许我挑一样。'],
    ['荒亭猜盅','一个走江湖的汉子摇着竹盅。「押十五两猜单双，猜中净赚三十两。少侠可有兴致？」'],
    ['夜半伏兵','路边草叶抖了两下。我按住剑柄，暗处的人也屏住了呼吸。'],
    ['游方药师','药师从炉里倒出一丸青丹。「火候没拿准，能不能化开药力，就看你的根骨了。」'],
    ['寨中密库','地窖里并排放着两只箱子。小箱盖着一层薄灰，大箱的锁孔里有根几乎看不见的细线。'],
    ['雪崖冰莲','绝壁上开着一朵冰莲。伸手去够的瞬间，脚下的冰面裂开了一道细缝。'],
    ['渡口义诊','我替村医把最后一笼药草搬上岸。他打开木匣，让我带些药上路。'],
    ['竹阵步谱','竹节上刻着密密麻麻的足印。顺着走一遍便能练习身法，连成线竟又是一篇武谱。'],
    ['夺镖险道','一辆镖车陷在枫树下，押车的精锐正弯腰撬轮。车后散落的药包无人看守。'],
    ['冰瀑剑痕','月光透过冰瀑，千百道剑痕映在雪地上。瀑下还有一块刻着运气口诀的寒玉。'],
    ['渡口茶棚','我向茶娘打听哪里能学武。她指了指桥下：「那位老镖师走过十年镖，旁边煎药的周郎中，年轻时也曾在山里修行。」'],
    ['老镖师的担子','老镖师揉着伤腿说：「劳你帮我把这担货挑过桥。我走镖靠的三样本事，任你挑一样学。」'],
    ['周郎中的药炉','周郎中递来一把蒲扇。「我去出诊，你替我看一会儿火。待我回来，教你一门调息的心法。」']
  ];
  const stats=['臂力','根骨','身法','悟性'];
  const items = [['金疮药','恢复 60% 气血',18],['回气散','恢复全部内力',14],['精铁剑','永久增加 6 攻击',90],['软猬甲','永久增加 5 防御',110]];
  const pick = list=>list[Math.floor(Math.random()*list.length)];
  function create() {
    return {version:1,name:'沈长风',face:0,lv:1,xp:0,hp:100,mp:60,coin:50,qi:30,attr:[5,5,5,5],pts:0,
      inventory:[3,2,0,0], learned:{}, slots:[], passive:null,
      offers:[],sect:null,
      step:0,area:0,cleared:0,seals:areas.map(()=>false),progress:[0,0,0,0],wins:0,ending:'',fight:null,event:null,secrets:{},
      log:[['我背上行囊，第一次独自出远门。',''],
        ['一路跋山涉水，终于在日暮时分来到了青溪村。',''],
        ['我还没学过武。去渡口的茶棚转转，兴许能打听到门路。','hint']]};
  }
  const needXP=g=>60+(g.lv-1)*20;
  const title=g=>['初入江湖','小有名气','名动一方','一代大侠','武林宗师'][g.cleared];
  function power(g) {
    const [a,b,c,d]=g.attr, p=i=>g.passive===i?g.learned[i]:0;
    return {hp:20+b*16+(g.lv-1)*12,mp:20+d*8+(g.lv-1)*4,
      atk:4+2*a+2*(g.lv-1)+6*g.inventory[2]+(p(23)?2+3*p(23):0),
      def:b+5*g.inventory[3]+(p(19)?2+2*p(19):0),
      crit:Math.min(70,2*c+(p(22)?6+4*p(22):0)), dodge:Math.min(45,c+(p(20)?5+3*p(20):0))};
  }
  function log(g,t,style='') {g.log.push([t,style]); if(g.log.length>120)g.log.shift()}
  function rest(g) {
    if(g.fight||g.event)return;
    g.step++;
    const s=power(g);g.hp=s.hp;g.mp=s.mp;
    log(g,'我盘膝调息，运气一周天。气血与内力尽数恢复。','good');
  }
  function reward(g,xp,qi,coin) {
    qi=Math.ceil(qi*g.attr[3]/5);
    g.xp+=xp;g.qi+=qi;g.coin+=coin;
    log(g,'阅历 +'+xp+'　修为 +'+qi+'　银两 +'+coin,'good');
    while(g.xp>=needXP(g)) {
      g.xp-=needXP(g);g.lv++;g.pts+=2;
      const s=power(g);g.hp=s.hp;g.mp=s.mp;
      log(g,'我升至 '+g.lv+' 级，气血内力全满，可分配 2 点属性。','hint');
    }
  }
  function learn(g,id,wear) {
    if(!skills[id]||g.learned[id])return;
    g.learned[id]=1;
    const equipped=wear&&(!skills[id].cost||g.slots.length<3);
    if(equipped){
      if(skills[id].cost)g.slots.push(id);
      else g.passive=id;
    }
    const message='学会《'+skills[id].name+'》'+(equipped?'，已装备。':'，可在武学中装备。');
    log(g,message,'hint');
    return message;
  }
  function equip(g,id){
    if(g.fight||g.event||!g.learned[id])return;
    if(!skills[id].cost) g.passive=id;
    else if(g.slots.includes(id))g.slots=g.slots.filter(x=>x!==id);
    else if(g.slots.length<3)g.slots.push(id);
    else return '招式已满，请先卸下一招';
  }
  function train(g,id){
    const l=g.learned[id];
    if(g.fight||g.event||!l||l>=5||g.qi<l*25)return;
    g.qi-=l*25;g.learned[id]++;
    log(g,'我将《'+skills[id].name+'》练到了第 '+(l+1)+' 重。','good');
  }
  function add(g,i) {
    if(!g.pts||g.event||g.fight||!stats[i])return;
    const before=power(g);g.pts--;g.attr[i]++;
    g.hp+=power(g).hp-before.hp;g.mp+=power(g).mp-before.mp;
  }
  // Keep the original save key and all existing skill and event IDs.
  function restore(g) {
    if(g?.version!==1)return null;
    g.secrets??={};
    // Keep pending lessons, including unclaimed legacy starter manuals.
    g.sect??=null;
    g.offers=(g.offers??[]).map(o=>migrateOffer(o,g.area));
    // A legacy count represented a cleared prefix. New saves may have gaps.
    g.seals??=areas.map((_,i)=>i<g.cleared);
    g.cleared=g.seals.filter(Boolean).length;
    if(g.fight){
      const f=g.fight;
      f.level??=f.kind==='ferry'?5:areas[g.area].level+(f.boss?2:f.kind==='elite'?1:0);
      f.def??=3*g.area+(f.boss?3:0);
    }
    return g;
  }
  const night=g=>g.step%12>=1&&g.step%12<=5;
  // Old common offers had a title but no location. Recover the enemy's home
  // region from its name, or use the saved region once for an undated scroll.
  function migrateOffer(o,area){
    if(o.kind==='inner'&&o.source==='周郎中传功')return {...o,kind:'healer'};
    if(o.kind!=='common')return o;
    const known={'白猿赠书':'ape','竹阵步谱':'bamboo','冰瀑剑痕':'ice','石壁留痕':'wall','无字竹简':'scroll','旧剑换书':'smith'};
    if(known[o.source])return {...o,kind:known[o.source],area:o.area??area};
    const name=o.source?.replace(/^精英·/,'').replace(/遗谱$/,'');
    const home=areas.findIndex(a=>a.foe.includes(name));
    if(home>=0)return {...o,kind:'foe',area:home,index:areas[home].foe.indexOf(name)};
    return {...o,kind:'scroll',area:o.area??area};
  }
  function repertoire(g,o){
    if(!o)return [];
    if(Object.hasOwn(lessons,o.kind))return lessons[o.kind];
    const local=localBooks[o.area];
    if(o.kind==='foe')return local?.foes[o.index]??[];
    if(['wall','scroll','smith'].includes(o.kind))return local?.[o.kind]??[];
    const sect=sects[g.sect?.id];
    if(!sect||o.sect!==g.sect.id)return [];
    if(o.kind==='initiation')return sect.basic;
    if(o.kind==='advanced'&&g.sect.promoted)return [sect.advanced];
    if(o.kind==='secret'&&g.sect.mastered)return [sect.secret];
    return [];
  }
  const candidates=(g,o)=>repertoire(g,o).filter(id=>!g.learned[id]);
  const stock=g=>localBooks[g.area].shop.filter(id=>!g.learned[id]);
  const names=ids=>ids.map(id=>skills[id].name).join('、');
  function offer(g,source,kind,details={}){
    const o={kind,source,...details};
    const choices=candidates(g,o);
    const same=g.offers.filter(other=>other.kind===kind&&other.area===o.area&&other.index===o.index);
    if(!choices.length||same.length>=choices.length){
      g.qi+=40;
      log(g,source+'的招数已学过或已收录，我重温要诀，修为 +40。','good');
      return;
    }
    g.offers.push(o);
    log(g,source+' · '+names(choices)+'。可到「武学」研习一门。','hint');
  }
  function lessonHint(g,kind){
    const ids=candidates(g,{kind});
    return ids.length?names(ids):'温习旧招，修为 +40';
  }
  function study(g,index,id,wear=false){
    if(g.event||g.fight||!Number.isInteger(index))return;
    const choices=candidates(g,g.offers[index]);
    if(!g.offers[index])return;
    if(id===null&&!choices.length){
      g.offers.splice(index,1);g.qi+=40;
      log(g,'此处武学我已尽数习得，温故知新，修为 +40。','good');
      return '修为 +40';
    }
    if(!choices.includes(id))return;
    g.offers.splice(index,1);
    return learn(g,id,wear);
  }
  function canJoin(g,id){
    const school=sects[id];
    return Number.isInteger(id)&&!!school&&!g.sect&&!g.event&&!g.fight&&
      school.area===g.area&&g.progress[g.area]>0;
  }
  function join(g,id){
    if(!canJoin(g,id))return;
    const school=sects[id];
    g.sect={id,wins:0,promoted:false,mastered:false};
    log(g,'我向'+school.master+'奉上拜师茶，从此是'+school.name+'弟子。','good');
    offer(g,school.name+'入门','initiation',{sect:id});
  }
  function instruction(g){
    if(!g.sect)return null;
    const {id,wins,promoted,mastered}=g.sect;
    const school=sects[id];
    const atHome=g.area===school.area&&!g.fight&&!g.event;
    const grade=Math.max(...school.basic.map(k=>g.learned[k]||0));
    const advancedGrade=g.learned[school.advanced]||0;
    const eligible=promoted?advancedGrade>=3&&g.seals[school.area]:grade>=2&&wins>=2;
    return {school,grade,advancedGrade,ready:atHome&&eligible&&!mastered};
  }
  function consult(g){
    if(!instruction(g)?.ready)return;
    const school=sects[g.sect.id];
    if(g.sect.promoted)return battle(g,false,'master');
    g.sect.promoted=true;
    log(g,school.master+'点头道：「今日起，你便是我的入室弟子。」','good');
    if(!g.learned[school.advanced])offer(g,school.master+'亲传','advanced',{sect:g.sect.id});
    else log(g,'我已通晓《'+skills[school.advanced].name+'》，师父准我修习下一阶段。','hint');
  }
  const ferryWon=g=>!!g.learned[hidden]||g.offers.some(o=>o.kind==='ferry');
  function rumor(g){
    const h=g.secrets;
    if(g.learned[hidden])return '无灯渡已破。我从蓑衣客处学会了《潮生诀》。';
    if(ferryWon(g))return '我已胜过蓑衣客。可在「武学」中接受无灯渡传承。';
    if(!g.seals[0])return '渡口有条不点灯的船。击败独眼刀客后，再去青溪村探索看看。';
    if(!h.token)return '老船夫正在青溪村等人帮忙。回村探索，打听渡资。';
    if(!h.song)return '鱼纹钱上刻着七根竹子。在听竹林探索四次，听听竹声。';
    return '渡资与渡曲俱全。戌时至寅时，在青溪村探索，叩钱唤舟。';
  }
  function waitNight(g){
    if(g.fight||g.event||night(g))return;
    g.step+=(13-g.step%12)%12;
    log(g,'我在檐下静坐，直到戌时，远处亮起几盏渔灯。');
  }
  function visit(g){
    if(g.area!==0||!g.progress[0]||g.event||g.fight)return;
    g.event={id:25,books:[]};
    log(g,events[25][1]);
  }
  function options(g){
    switch(g.event?.id){
      case 12:return [['潜水捞匣','损失至多 18 气血'],['雇人打捞','花费 20 两',g.coin<20]];
      case 13:return [['闭目听风','悟性需达 7',g.attr[3]<7],['削竹试音','花一个时辰']];
      case 14:return [['以武会友','挑战蓑衣客 · 建议 5 级'],['暂别渡口','保留信物，改夜再来']];
      case 15:return [['吃下红果','根骨 +2'],['翻阅旧书',lessonHint(g,'ape')]];
      case 16:return [['押单','下注 15 两',g.coin<15],['押双','下注 15 两',g.coin<15],['旁观手法','增长修为']];
      case 17:return [['抢先出手','挑战精英，双倍银两'],['隐入夜色','身法 7 可反取钱袋']];
      case 18:return [['服下青丹','根骨越高越稳妥'],['换取成药','回气散 +2']];
      case 19:return [['拆解机关','身法 8 可稳取大箱'],['打开小箱','银两 +35']];
      case 20:return [['纵身采莲','臂力不足 8 会受伤'],['静观莲开','悟性 +1']];
      case 21:return [['收下伤药','金疮药 +2'],['配制药散','回气散 +2']];
      case 22:return [['走一遍竹阵','身法 +1'],['临摹步谱',lessonHint(g,'bamboo')]];
      case 23:return [['正面夺镖','迎战精英，双倍银两'],['取药绕行','金疮药 +1，避开押镖人']];
      case 24:return [['迎瀑运气','损失至多 45 气血，潜修内功'],['拓下剑痕',lessonHint(g,'ice')]];
      case 25:return [
        ['请教老镖师',g.secrets.escort?'已指点过招式':'打听防身招式',g.secrets.escort],
        ['拜访周郎中',g.secrets.healer?'已传授过心法':'请教调息之法',g.secrets.healer],
        ['离开茶棚','可随时回访']
      ];
      case 26:return [['挑担过桥','一个时辰 · 清风剑法、伏虎拳或青蜂针'],['改日再来','回到村里']];
      case 27:return [['照看药炉','一个时辰 · 吐纳诀或归元功'],['改日再来','回到村里']];
      default:return [];
    }
  }
  function harm(g,n){
    const loss=Math.min(n,g.hp-1);g.hp-=loss;
    log(g,'我损失了 '+loss+' 点气血。','bad');
  }
  function resolve(g,i){
    const opt=options(g)[i];
    if(!opt||opt[2])return;
    const {id,roll}=g.event, h=g.secrets;
    g.event=null;
    switch(id){
      case 12:
        if(i)g.coin-=20;else harm(g,18);
        h.token=true;
        log(g,'老船夫把鱼纹钱塞进我手中。「听了竹林的曲子，再来找我。」','hint');break;
      case 13:
        if(i)g.step++;else g.qi+=25;
        h.song=true;
        log(g,'我记下了渡曲。'+(i?'':'修为 +25。')+'竹筒里刻着「青溪夜渡，凭鱼纹钱登舟」。','hint');break;
      case 14:
        if(!i)return battle(g,false,'ferry');
        log(g,'我收好鱼纹钱。天亮之前，仍能再来唤舟。');return;
      case 15:
        h.ape='done';
        if(!i){g.attr[1]+=2;log(g,'一股暖流直达四肢，根骨 +2。','good')}
        else offer(g,'白猿赠书','ape');
        break;
      case 16:
        if(i===2)return reward(g,15,25,0);
        if(i===roll%2){g.coin+=30;log(g,'猜中了！我赢了 30 两。','good')}
        else {g.coin-=15;log(g,'猜错了，我付出 15 两。','bad')}
        return;
      case 17:
        if(!i)return battle(g,false,'elite');
        if(g.attr[2]>=7){log(g,'我从伏兵腰间顺走了钱袋。');return reward(g,20,12,40)}
        log(g,'没能甩掉追兵，我只得拔剑。','bad');return battle(g,false);
      case 18:
        if(i){g.inventory[1]+=2;log(g,'我收下两份回气散。','good')}
        else if(roll<g.attr[1]*10){g.attr[0]++;log(g,'药力尽化为劲，臂力 +1。','good')}
        else {log(g,'丹火灼心，我连忙运功排毒。');harm(g,35)}
        break;
      case 19:
        if(i)return reward(g,20,10,35);
        if(g.attr[2]>=8||roll<35){log(g,'机关应声而解！','good');return reward(g,25,30,100)}
        log(g,'毒针破空而来，箱底的银子落入暗渠。');harm(g,30);break;
      case 20:
        if(i){g.attr[3]++;log(g,'我看清冰莲开合的规律，悟性 +1。','good')}
        else {
          if(g.attr[0]<8)harm(g,45);
          g.attr[1]++;g.inventory[0]+=2;log(g,'我服下冰莲，余下的花瓣制成两份金疮药。根骨 +1。','good');
        }break;
      case 21:
        g.inventory[i]+=2;log(g,'我向村医道谢，收下两份'+items[i][0]+'。','good');break;
      case 22:
        if(i)offer(g,'竹阵步谱','bamboo');
        else {g.attr[2]++;log(g,'我踩着竹梢跃出步阵，身法 +1。','good')}
        break;
      case 23:
        if(!i)return battle(g,false,'elite');
        g.inventory[0]++;log(g,'我拾起金疮药一份，从山道绕开了银车。','good');break;
      case 24:
        if(i)offer(g,'冰瀑剑痕','ice');
        else {harm(g,45);return reward(g,25,65,0)}
        break;
      case 25:
        if(i===2){log(g,'我记下茶棚的位置，继续赶路。');return}
        g.event={id:26+i,books:[]};
        log(g,events[g.event.id][1]);
        return;
      case 26:
      case 27:{
        if(i===1){log(g,'我与他约好改日再来。');return}
        const escort=id===26;
        const flag=escort?'escort':'healer';
        if(h[flag])return;
        h[flag]=true;
        g.step++;
        log(g,escort?'我挑着担子过了桥，老镖师拿树枝比划了几招。':'药香渐浓，周郎中归来，教我随炉火明灭调整呼吸。');
        if(escort)reward(g,20,15,5);
        offer(g,escort?'老镖师指点':'周郎中传功',escort?'escort':'healer');
        return;
      }
    }
    reward(g,20,15,0);
  }
  function encounter(g,n,dark){
    const h=g.secrets,a=areas[g.area];
    if(n===1)return [25,22,23,null][g.area];
    if(n===2)return g.area===3?24:null;
    if(!g.area&&g.seals[0]&&!h.token)return 12;
    if(g.area===1&&n>=4&&!h.song)return 13;
    if(!g.area&&dark&&h.song&&h.token&&!ferryWon(g))return 14;
    if((g.area===1||g.area===3)&&h.ape==='friend')return 15;
    if(!g.area&&n===3)return 21;
    if(Math.random()<a.chance)return null;
    if(Math.random()<.22)return pick([5,6,7]);
    const pool=[...a.pool];
    if(dark)pool.push(17,17,17);
    return pick(pool.filter(id=>id!==h.last));
  }
  function explore(g) {
    if(g.event||g.fight)return;
    const dark=night(g);
    g.step++;
    const n=++g.progress[g.area];
    const id=encounter(g,n,dark);
    g.secrets.last=id;
    if(id===null)return battle(g,false);
    if(id===25)return visit(g);
    log(g,events[id][1]);
    if(events[id][2]==='book'){
      reward(g,20,15,5);
      offer(g,areas[g.area].name+' · '+events[id][0],bookEvents[id],{area:g.area});return;
    }
    g.event={id,roll:Math.floor(Math.random()*100),books:[]};
  }
  function choose(g,i) {
    if(!g.event||g.event.id<0)return;
    const {id,books}=g.event, e=events[id];
    if(id>=12)return resolve(g,i);
    if(books.length) {
      // Keep the exact choice order shown by a pre-update save already at a book event.
      if(!Number.isInteger(i)||!Number.isInteger(books[i])||books[i]<0||books[i]>=hidden||g.learned[books[i]])return;
      g.event=null;
      reward(g,20,15,5);
      return learn(g,books[i],!!skills[books[i]].cost);
    } else if(i===0) {
      const k=stats.indexOf(e[2]);
      g.attr[k]++;log(g,'我选择'+e[3]+'，一番历练后，'+e[2]+' +1。','good');
      reward(g,20,10,5);
    } else {
      if(id===3&&!g.secrets.ape){
        g.secrets.ape='friend';
        log(g,'我分给白猿几枚野果。它留下金疮药，又指了指听竹林深处。','hint');
      }else log(g,'我选择'+e[4]+'，收下谢礼金疮药一份。','good');
      g.inventory[0]++;
      reward(g,20,25,35);
    }
    g.event=null;
  }
  function travel(g,i){
    if(g.fight||g.event||!Number.isInteger(i)||!areas[i]||i===g.area)return;
    g.area=i;g.step++;log(g,'我来到了'+areas[i].name+'。'+areas[i].intro,'hint');
  }
  function buy(g,i){
    if(g.fight||g.event||!items[i]||g.coin<items[i][2]||(i>=2&&g.inventory[i]))return;
    g.coin-=items[i][2];g.inventory[i]++;log(g,'我购得'+items[i][0]+(i>=2?'，已穿戴。':'。'),'good');
  }
  function buyBook(g,id,wear=false){
    if(g.fight||g.event||!stock(g).includes(id)||g.coin<80||!g.progress.some(Boolean))return;
    g.coin-=80;return learn(g,id,wear);
  }
  function use(g,i) {
    if(g.event||!g.inventory[i]||![0,1].includes(i))return false;
    const s=power(g);
    if(i===0?g.hp>=s.hp:g.mp>=s.mp)return false;
    if(i===0)g.hp=Math.min(s.hp,g.hp+Math.ceil(s.hp*.6));
    else g.mp=s.mp;
    g.inventory[i]--;log(g,'我服下了'+items[i][0]+'。','good');return true;
  }
  const ready=g=>!g.seals[g.area]&&g.progress[g.area]>=areas[g.area].need;
  // Build the preview and the actual encounter from the same fixed regional stats.
  function enemy(i,index,kind=''){
    const a=areas[i],boss=index===3,elite=kind==='elite';
    if(kind==='ferry')return {name:'蓑衣客',level:5,max:360,atk:33,def:0};
    const rank=boss||elite?2:index===2?1:0;
    return {
      name:(elite?'精英·':'')+a.foe[index],level:a.level+rank,
      max:boss?a.boss:Math.ceil(a.hp*(elite?1.4:1+.12*rank)),
      atk:a.atk+(boss?4+i*2:elite?5:2*rank),
      def:i*3+(boss?3:rank)
    };
  }
  const incoming=(foe,s,big=false)=>Math.max(2,foe.atk*(big?2:1)-s.def);
  function danger(g,i,boss=false){
    const low=enemy(i,boss?3:0),high=enemy(i,boss?3:2),s=power(g);
    const min=incoming(low,s),max=incoming(high,s);
    const gap=low.level-g.lv;
    const risk=gap>=5||max*3>=g.hp?3:gap>=3||max*5>=g.hp?2:gap>=1||max*8>=g.hp?1:0;
    return {low,high,min,max,risk,label:['从容','留神','凶险','极险'][risk]};
  }
  function battle(g,boss,kind='') {
    if(g.fight||g.event||(boss&&!ready(g)))return;
    if(kind==='master'){
      if(!g.sect?.promoted||!instruction(g).ready||boss)return;
      const s=sects[g.sect.id];
      g.fight={name:s.master,level:5+s.area,hp:s.hp,max:s.hp,atk:s.atk,def:4+s.area*2,
        kind,boss:false,period:s.period,move:s.move,turn:1,weak:0,poison:0,venom:0};
      log(g,s.master+'摆开架势，每 '+s.period+' 回合会使出「'+s.move+'」。','bad');
      return;
    }
    const foe=enemy(g.area,boss?3:pick([0,1,2]),kind);
    g.fight={...foe,hp:foe.max,boss,kind,turn:1,weak:0,poison:0,venom:0};
    if(kind==='ferry'){
      log(g,'蓑衣客踏浪挥桨，每逢偶数回合便是重击！','bad');return;
    }
    if(kind==='elite'){
      log(g,'我截住了'+foe.name+'，他的气血与攻击都更胜一筹。','bad');return;
    }
    log(g,(boss?'我循着铜印的线索，找到了':'迎面冲来一名劲敌，竟是')+foe.name+'！','bad');
  }
  const heavy=f=>f.turn%(f.period??(f.kind==='ferry'?2:3))===0;
  function victory(g) {
    const {boss,name,kind,usedStyle}=g.fight, a=g.area;
    g.fight=null;g.wins++;log(g,'我击败了'+name+'！','good');
    if(kind==='master'){
      g.sect.mastered=true;
      reward(g,90,75,0);
      offer(g,sects[g.sect.id].name+'绝学','secret',{sect:g.sect.id});
      return;
    }
    if(usedStyle&&g.sect&&!g.sect.promoted&&g.sect.wins<2){
      g.sect.wins++;
      log(g,sects[g.sect.id].name+'历练 '+g.sect.wins+'/2，回师门可查看传功条件。','hint');
    }
    if(kind==='ferry'){
      reward(g,90,75,60);
      if(!ferryWon(g))offer(g,'无灯渡','ferry');
      return;
    }
    if(boss){
      g.seals[a]=true;
      g.cleared=g.seals.filter(Boolean).length;
      log(g,areas[a].win,'hint');
    }
    reward(g,(boss?80:40)+a*15,(boss?50:20)+a*5,((boss?50:20)+a*10)*(kind==='elite'?2:1));
    if(g.progress.some(Boolean)&&(boss||Math.random()<.16)){
      const index=areas[a].foe.indexOf(name.replace(/^精英·/,''));
      if(index>=0)offer(g,name+'遗谱','foe',{area:a,index});
    }
    if(g.seals.every(Boolean)&&!g.ending){
      log(g,finale,'hint');g.event={id:-1,books:[]};
    }
  }
  function usable(g,id){
    return !!g.fight&&g.slots.includes(id)&&!!g.learned[id]&&skills[id]?.cost>0&&g.mp>=skills[id].cost;
  }
  function turn(g,action) {
    const f=g.fight;
    if(!f)return;
    if(action==='run'){g.fight=null;log(g,'我虚晃一招，抽身而退。');return}
    const s=power(g), big=heavy(f);
    let guard=1, skip=false, dodge=s.dodge;
    if(action==='guard'){
      guard=.22;g.mp=Math.min(s.mp,g.mp+18);log(g,'我凝神格挡，卸去大半劲力，回复内力。');
      if(g.passive===hidden)f.charged=true;
    } else if(action==='hp'||action==='mp'){
      if(!use(g,action==='hp'?0:1))return;
    } else {
      const basic=action==='basic';
      if(!basic&&!usable(g,action))return;
      const k=basic?{cost:0,power:100,effect:'',name:'普通攻击'}:skills[action], e=k.effect;
      if(g.sect&&k.type===sects[g.sect.id].type)f.usedStyle=true;
      g.mp=Math.min(s.mp,g.mp-k.cost+(basic?6:e==='gain'?12:0));
      const crit=Math.random()*100<s.crit+(e==='crit'?25:0);
      let mult=(k.power+(basic?0:(g.learned[action]-1)*25))/100;
      if(f.charged){mult*=1.4+.2*g.learned[hidden];f.charged=false;log(g,'潮生诀蓄势而发！','hint')}
      if(e==='finish'&&f.hp*2<=f.max)mult*=1.65;
      if(e==='rage'&&g.hp*2<=s.hp)mult*=1.7;
      if(e==='snow'&&big){mult*=1.5;skip=true}
      const pierce=e==='break'||e==='snow';
      const hit=Math.max(1,Math.round(s.atk*mult*(crit?1.65:1))-(pierce?0:f.def));
      f.hp-=hit;
      if(e==='burst'&&f.poison){
        const extra=f.poison*f.venom;
        f.hp-=extra;f.poison=0;
        log(g,'余毒尽发，追加 '+extra+' 点伤害。','good');
      }else if(e==='poison'||e==='burst'){f.poison=3;f.venom=Math.ceil(s.atk*.45)}
      if(e==='rebound'){
        guard=.3;
        if(big){
          const restored=Math.min(s.hp-g.hp,Math.ceil(hit*.4));
          g.hp+=restored;
          log(g,'我借力回气，恢复 '+restored+' 点气血。','good');
        }
      }
      if(e==='weaken')f.weak=2;
      if(e==='guard')guard=.35;
      if(e==='dodge')dodge+=60;
      if(e==='chill'&&big)skip=true;
      if(e==='leech')g.hp=Math.min(s.hp,g.hp+Math.ceil(hit*.45));
      log(g,'我使出「'+k.name+'」，'+(crit?'暴击！':'')+'造成 '+hit+' 点伤害。','good');
    }
    if(f.poison>0&&f.hp>0){f.poison--;f.hp-=f.venom;log(g,'毒性发作，追加 '+f.venom+' 点伤害。','good')}
    if(f.hp<=0)return victory(g);
    const move=f.move??(f.kind==='ferry'?'覆舟浪':areas[g.area].move);
    const enemy=f.name+(big?'使出「'+move+'」':'向我扑来');
    if(skip||Math.random()*100<dodge)log(g,enemy+(skip?'，被我打断！':'，我侧身避开！'));
    else {
      const hit=Math.max(1,Math.round(incoming(f,s,big)*guard*(f.weak?.65:1)));
      g.hp-=hit;log(g,enemy+'，我损失 '+hit+' 点气血。','bad');
    }
    if(g.hp<=0){
      g.fight=null;g.hp=Math.ceil(s.hp/2);g.mp=s.mp;
      log(g,'我败下阵来，被路人救醒，气血恢复一半。可打坐后再战。','bad');return;
    }
    if(g.passive===18)g.mp=Math.min(s.mp,g.mp+2+g.learned[18]);
    if(g.passive===21)g.hp=Math.min(s.hp,g.hp+2+g.learned[21]*2);
    if(f.weak)f.weak--;f.turn++;
  }
  function finish(g,i){
    if(g.event?.id!==-1)return;
    g.ending=i?'隐世守卷人':'天下传武者';
    g.event=null;
    log(g,i?'我掩上石门，隐居雪峰，只待有缘之人。':'我将典籍抄成百份，散入江湖。从此寒门亦有侠客。','hint');
    log(g,'终章 · '+g.ending+'。江湖未远，我仍可继续游历。','good');
  }
  return {areas,skills,events,items,stats,create,power,needXP,title,describe,rest,equip,train,add,explore,choose,travel,buy,buyBook,use,ready,battle,heavy,turn,finish,restore,hidden,options,night,waitNight,rumor,candidates,study,usable,enemy,danger,finale,visit,
    sects,canJoin,join,instruction,consult,stock,names};
})();
if(typeof module!=='undefined')module.exports=Jianghu;
