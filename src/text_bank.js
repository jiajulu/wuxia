(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Jianghu = root.Jianghu || {};
    Object.assign(root.Jianghu, factory());
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PRELUDE_TRACES = Object.freeze([
    {
      step: 1,
      prompt: '秋雨未落之前，我曾在旧乡谋过几年苦营生，筋骨与耳目留着昔日底子：',
      choices: [
        { id: 'trace_tracker', label: '纤夫拉滩·肩磨血茧', desc: '逆水背纤死扛暗流，脚下桩步比寻常人沉实一分。', delta: { jingu: 1 } },
        { id: 'trace_herb_sieve', label: '药肆筛草·鼻辨陈腥', desc: '整日蹲在阴湿后院拣选霉草，指腹与鼻息格外敏锐。', delta: { lingjue: 1 } },
        { id: 'trace_teahouse_eye', label: '茶肆跑堂·惯察冷暖', desc: '看尽南来北往豪客的眉眼高低，听音辨色成了本能。', delta: { lingjue: 1 } },
        { id: 'trace_shrine_copy', label: '寒祠抄经·枯坐耐冷', desc: '冬夜冻指握笔不颤，遇上塌天祸事也能稳住半口气。', delta: { dingli: 1 } },
      ],
    },
    {
      step: 2,
      prompt: '离乡南下青溪渡的那一夜，我独自咽下过一桩难言的变故：',
      choices: [
        { id: 'trace_night_granary', label: '雨夜守谷·孤身熬更', desc: '握着半截木棍在漏风谷仓守到鸡鸣，心神沉凝不乱。', delta: { dingli: 1 } },
        { id: 'trace_bellows_boy', label: '炉下拉风·臂耐燥火', desc: '替村口老铁匠拉过半年风箱，双臂筋膜结实耐震。', delta: { jingu: 1 } },
        { id: 'trace_watch_bell', label: '夜半听更·隔墙辨步', desc: '乱兵过境时伏在苇塘屏息听靴音，一草一木皆入耳廓。', delta: { lingjue: 1 } },
        { id: 'trace_ferry_rope', label: '断缆挽舟·虎口撕裂', desc: '洪水夜死拽麻缆不松手，既添一把蛮劲，亦磨出几分狠定。', delta: { jingu: 1, dingli: 1, lingjue: -1 } },
      ],
    },
  ]);

  const OPENING_DILEMMAS = Object.freeze([
    {
      id: 'rain_ferry_sprain',
      title: '落水伤踝 · 封渡涨价',
      minWen: 42,
      maxWen: 50,
      hpLoss: 14,
      stamina: 6,
      packItems: [
        { id: 'blurred_letter', name: '晕墨投亲信', category: 'keepsake', desc: '江水泡糊字迹的半封书信，聊作前尘念想' },
      ],
      pendantItems: [],
      openingProse: '昨夜渡船遇横风，我的包袱翻入浑水，摸遍全身只剩湿冷铜钱与半封晕墨的投亲信。右脚踝撞上船帮肿痛难忍，偏逢上游出了命案，县衙拉起麻绳封渡三日，岸上客栈掌柜正冷着脸坐地起价。',
    },
    {
      id: 'friend_debt_note',
      title: '替友背契 · 窄巷盯梢',
      minWen: 44,
      maxWen: 50,
      hpLoss: 10,
      stamina: 6,
      packItems: [
        { id: 'debt_slip', name: '百文欠契残纸', category: 'keepsake', desc: '同乡临终塞来的旧欠条，朱砂指印尚刺眼' },
      ],
      pendantItems: [
        { id: 'chipped_ruler', name: '崩口旧铁尺', category: 'weapon', maxLoad: 16, edge_wear: 68, desc: '锈迹斑斑的旧铁尺，勉强能架一记钝击' },
      ],
      openingProse: '同乡病故前死死攥住我的手腕，塞来一截崩口旧铁尺与催命欠条。我在泥泞河岸滑了一跤扭伤右踝，抬头便见封渡麻绳横绝江面，茶寮檐下已有两个泼皮斜眼打量我的腰囊。',
    },
    {
      id: 'damp_herb_basket',
      title: '湿药将霉 · 封江困守',
      minWen: 42,
      maxWen: 48,
      hpLoss: 8,
      stamina: 7,
      packItems: [
        { id: 'damp_chuanxiong', name: '受潮川芎半束', category: 'material', sellWen: 35, desc: '淋了秋雨的川芎药根，再不晾晒出手便要发霉烂透' },
      ],
      pendantItems: [],
      openingProse: '我护着半束川芎蹚水登岸，右踝踩空石缝肿起老高。官渡口皂隶按刀封锁了全部渡船，背篓里的药根泛起微酸潮气，摸摸贴身钱袋只剩几十枚湿铜钱，连住店的底气都悬在半空。',
    },
    {
      id: 'broken_oar_refugee',
      title: '断橹漂流 · 寒雨求存',
      minWen: 42,
      maxWen: 46,
      hpLoss: 12,
      stamina: 6,
      packItems: [
        { id: 'coarse_cake', name: '糙米干粮饼', category: 'pack_food', staminaGain: 3, desc: '油纸裹紧的半块冷硬米饼，尚能顶一顿饥肠' },
      ],
      pendantItems: [],
      openingProse: '顺流漂来的破舢板撞碎在青溪浅滩，我拄着半截断木爬上石阶，右踝钻心地疼。秋雨顺着破笠往领口里灌，渡口牌坊贴着上游凶案封渡三日的告示，满街灯火竟无一处热炕肯白留外乡客。',
    },
  ]);

  const LOCATIONS = Object.freeze({
    dock: {
      id: 'dock',
      name: '临江窄栈码头',
      shortName: '窄栈码头',
      atmosphere: '封渡麻绳横拦浊浪，湿滑跳板下江水暗涌，皂隶与脚夫各怀心思。',
      nightOpen: true,
      primaryDomains: ['martial', 'ferry'],
    },
    herb_hut: {
      id: 'herb_hut',
      name: '后巷破药庐',
      shortName: '后巷药庐',
      atmosphere: '青苔矮墙内飘着苦涩苍术味，竹匾下压着半干草叶与虫蛀旧脉案。',
      nightOpen: true,
      primaryDomains: ['medicine'],
    },
    smithy: {
      id: 'smithy',
      name: '河滩铁匠棚',
      shortName: '河滩铁棚',
      atmosphere: '苇席半敞的炉膛映红河滩鹅卵石，淬水木桶里浮着一层青黑铁衣。',
      nightOpen: true,
      primaryDomains: ['smith'],
    },
    teahouse: {
      id: 'teahouse',
      name: '渡口茶寮',
      shortName: '渡口茶寮',
      atmosphere: '竹幡在江风里猎猎作响，几张粗木桌聚满了困守渡口的行商、差役与闲汉。',
      nightOpen: true,
      primaryDomains: ['intel'],
    },
    reed_market: {
      id: 'reed_market',
      name: '夜半芦苇暗市',
      shortName: '芦苇暗市',
      atmosphere: '齐腰白苇深处乌篷船首尾暗连，唯有低哑切口与铜钱磕碰声在雾里流转。',
      nightOpen: true,
      nightPreferred: true,
      primaryDomains: ['intel', 'martial', 'ferry'],
    },
  });

  // Generate 80 core sensory leads (4 seasons × 4 timeBands × 5 nodes) + 8 dwell-warning leads + 6 urgent leads = 94 leads!
  // Cadence tags: 'scene' | 'action' | 'sound' | 'speech'
  const BASE_SENSORY_LEADS = [
    // AUTUMN (20)
    { id: 'sl_aut_mor_dock', season: 'autumn', timeBand: 'morning', node: 'dock', cadence: 'scene', text: '晨雾裹着水腥漫过封渡麻绳，湿栈板踩上去吱呀作响。' },
    { id: 'sl_aut_noo_dock', season: 'autumn', timeBand: 'noon', node: 'dock', cadence: 'action', text: '我拢了拢微潮的衣襟立在栈桥边，看浑黄秋水卷着枯苇打旋。' },
    { id: 'sl_aut_dus_dock', season: 'autumn', timeBand: 'dusk', node: 'dock', cadence: 'sound', text: '断续号子声消在暮雨里，几艘空货船撞着木桩发出闷响。' },
    { id: 'sl_aut_nig_dock', season: 'autumn', timeBand: 'night', node: 'dock', cadence: 'speech', text: '“封江莫近船头！”巡夜皂隶沙哑吆喝一声，灯笼红光掠过漆黑水面。' },

    { id: 'sl_aut_mor_herb', season: 'autumn', timeBand: 'morning', node: 'herb_hut', cadence: 'sound', text: '铁药碾轧碎苍术的脆响穿透薄雾，苦香顺着巷风钻入鼻端。' },
    { id: 'sl_aut_noo_herb', season: 'autumn', timeBand: 'noon', node: 'herb_hut', cadence: 'scene', text: '秋雨歇了半晌，药庐檐下悬着的干艾草仍在往下滴着褐黄水珠。' },
    { id: 'sl_aut_dus_herb', season: 'autumn', timeBand: 'dusk', node: 'herb_hut', cadence: 'action', text: '我跨过药庐积水的青石门槛，鞋底沾上两片碾碎的苦参渣。' },
    { id: 'sl_aut_nig_herb', season: 'autumn', timeBand: 'night', node: 'herb_hut', cadence: 'sound', text: '砂铫药汁在暗夜炭盆上咕嘟轻响，盖过了墙根秋虫的哀鸣。' },

    { id: 'sl_aut_mor_smit', season: 'autumn', timeBand: 'morning', node: 'smithy', cadence: 'scene', text: '河滩碎石上凝着白霜，铁棚炉膛刚升起一缕青黑煤烟。' },
    { id: 'sl_aut_noo_smit', season: 'autumn', timeBand: 'noon', node: 'smithy', cadence: 'sound', text: '叮当锤音震落苇棚雨水，赤红铁屑在湿泥地上烫出白烟。' },
    { id: 'sl_aut_dus_smit', season: 'autumn', timeBand: 'dusk', node: 'smithy', cadence: 'action', text: '我迎着炉膛余温烘了烘发僵的指节，鼻尖全是焦炭与铁锈味。' },
    { id: 'sl_aut_nig_smit', season: 'autumn', timeBand: 'night', node: 'smithy', cadence: 'scene', text: '夜雨敲打铁棚芦席，半桶淬火冷水映着将熄未熄的暗红炭星。' },

    { id: 'sl_aut_mor_teah', season: 'autumn', timeBand: 'morning', node: 'teahouse', cadence: 'speech', text: '“早茶滚水刚开——”跑堂伙计拖长了嗓音，热汽模糊了茶寮竹帘。' },
    { id: 'sl_aut_noo_teah', season: 'autumn', timeBand: 'noon', node: 'teahouse', cadence: 'action', text: '我拣了张靠边的粗木矮凳坐下，听邻桌行商低声咒骂封渡误期。' },
    { id: 'sl_aut_dus_teah', season: 'autumn', timeBand: 'dusk', node: 'teahouse', cadence: 'scene', text: '檐角秋雨顺着破油纸伞往下淌，茶碗里的粗梗浮沉不定。' },
    { id: 'sl_aut_nig_teah', season: 'autumn', timeBand: 'night', node: 'teahouse', cadence: 'sound', text: '算盘珠子在柜台后噼啪轻响，几盏桐油灯被江风吹得忽明忽暗。' },

    { id: 'sl_aut_mor_reed', season: 'autumn', timeBand: 'morning', node: 'reed_market', cadence: 'scene', text: '残月隐入白茫茫的芦花荡，昨夜私船留下的水痕已被潮水抹平。' },
    { id: 'sl_aut_noo_reed', season: 'autumn', timeBand: 'noon', node: 'reed_market', cadence: 'action', text: '我拨开半枯的齐腰芦苇，泥滩上杂乱深浅的靴印直通暗渠。' },
    { id: 'sl_aut_dus_reed', season: 'autumn', timeBand: 'dusk', node: 'reed_market', cadence: 'sound', text: '寒鸦惊起扑棱棱掠过苇梢，暗渠深处传来两记短促的敲梆声。' },
    { id: 'sl_aut_nig_reed', season: 'autumn', timeBand: 'night', node: 'reed_market', cadence: 'action', text: '我屏住呼吸踩进腥湿苇泥，乌篷船尾的遮光风灯只漏出一线微黄。' },

    // WINTER (20)
    { id: 'sl_win_mor_dock', season: 'winter', timeBand: 'morning', node: 'dock', cadence: 'scene', text: '朔风刮过结霜的跳板，江面碎冰撞在缆桩上泛着冷光。' },
    { id: 'sl_win_noo_dock', season: 'winter', timeBand: 'noon', node: 'dock', cadence: 'action', text: '我呵出一团白雾揣紧袖口，看渡船在铅灰江水里艰难掉头。' },
    { id: 'sl_win_dus_dock', season: 'winter', timeBand: 'dusk', node: 'dock', cadence: 'sound', text: '寒风呼哨着卷过空荡栈桥，麻绳冻得硬如生铁。' },
    { id: 'sl_win_nig_dock', season: 'winter', timeBand: 'night', node: 'dock', cadence: 'scene', text: '残雪覆满船篷，江埠桅灯在碎冰间晃出一点孤冷暖黄。' },

    { id: 'sl_win_mor_herb', season: 'winter', timeBand: 'morning', node: 'herb_hut', cadence: 'action', text: '我掀开药庐厚重的旧棉帘，一股附子与干姜的辛热扑面而来。' },
    { id: 'sl_win_noo_herb', season: 'winter', timeBand: 'noon', node: 'herb_hut', cadence: 'sound', text: '铜捣杵一下下砸在石臼里，冻硬的药块裂开清脆声响。' },
    { id: 'sl_win_dus_herb', season: 'winter', timeBand: 'dusk', node: 'herb_hut', cadence: 'scene', text: '暮雪压弯了后巷枯竹，药柜抽屉上的白纸签在昏光里泛黄。' },
    { id: 'sl_win_nig_herb', season: 'winter', timeBand: 'night', node: 'herb_hut', cadence: 'speech', text: '“风寒入骨莫贪凉水！”药庐里飘出一句沙哑叮嘱，随即归于沉寂。' },

    { id: 'sl_win_mor_smit', season: 'winter', timeBand: 'morning', node: 'smithy', cadence: 'sound', text: '风箱拉动如老牛粗喘，寒冬河滩唯有铁棚丈许之内暖若盛夏。' },
    { id: 'sl_win_noo_smit', season: 'winter', timeBand: 'noon', node: 'smithy', cadence: 'scene', text: '雪粒子落上滚烫铁砧瞬间化作白汽，锤影起落毫不停滞。' },
    { id: 'sl_win_dus_smit', season: 'winter', timeBand: 'dusk', node: 'smithy', cadence: 'action', text: '我站在炉火侧风处避寒，看炽白铁坯在暮色里映亮半片河滩。' },
    { id: 'sl_win_nig_smit', season: 'winter', timeBand: 'night', node: 'smithy', cadence: 'sound', text: '哧啦一声淬水闷响，白雾腾起丈高，寒夜里满是生铁腥气。' },

    { id: 'sl_win_mor_teah', season: 'winter', timeBand: 'morning', node: 'teahouse', cadence: 'scene', text: '茶寮四面挂起了挡风苇席，大铜壶嘴喷出的白汽凝在房梁上。' },
    { id: 'sl_win_noo_teah', season: 'winter', timeBand: 'noon', node: 'teahouse', cadence: 'speech', text: '“北边粮炭又涨了三分……”角落皮袄客压低嗓门，手指蘸茶在桌面画道。' },
    { id: 'sl_win_dus_teah', season: 'winter', timeBand: 'dusk', node: 'teahouse', cadence: 'action', text: '我捧住粗瓷热碗暖着冻僵的虎口，听门外北风拍打酒旗。' },
    { id: 'sl_win_nig_teah', season: 'winter', timeBand: 'night', node: 'teahouse', cadence: 'sound', text: '炭盆里松球爆开一记轻响，夜归脚夫抖落满肩碎雪挤进棚内。' },

    { id: 'sl_win_mor_reed', season: 'winter', timeBand: 'morning', node: 'reed_market', cadence: 'scene', text: '枯黄苇秆折断在薄冰里，滩涂上只剩几串仓促消逝的脚印。' },
    { id: 'sl_win_noo_reed', season: 'winter', timeBand: 'noon', node: 'reed_market', cadence: 'sound', text: '干枯苇叶在寒风里刮出刀刃摩擦般的细响，四下不见人影。' },
    { id: 'sl_win_dus_reed', season: 'winter', timeBand: 'dusk', node: 'reed_market', cadence: 'action', text: '我伏低身子穿过霜白苇丛，远处暗港已有乌篷船悄然下锚。' },
    { id: 'sl_win_nig_reed', season: 'winter', timeBand: 'night', node: 'reed_market', cadence: 'speech', text: '“货验三成，余银压舱。”苇荡深处飘来半句冷硬耳语，旋即被风吹散。' },

    // SPRING (20)
    { id: 'sl_spr_mor_dock', season: 'spring', timeBand: 'morning', node: 'dock', cadence: 'scene', text: '桃花汛初涨，青溪水色转碧，跳板下浮沫裹着新折的柳枝。' },
    { id: 'sl_spr_noo_dock', season: 'spring', timeBand: 'noon', node: 'dock', cadence: 'sound', text: '船家竹篙点石发出笃笃实响，江鸥贴着桅杆掠向对岸。' },
    { id: 'sl_spr_dus_dock', season: 'spring', timeBand: 'dusk', node: 'dock', cadence: 'action', text: '我踩着微潮的石阶走下江埠，晚霞将整条窄栈染作暗金。' },
    { id: 'sl_spr_nig_dock', season: 'spring', timeBand: 'night', node: 'dock', cadence: 'scene', text: '春夜湿雾迷蒙，江心渔火与岸边巡灯隔水相望。' },

    { id: 'sl_spr_mor_herb', season: 'spring', timeBand: 'morning', node: 'herb_hut', cadence: 'action', text: '我推开药庐竹扉，见院角石臼旁摊满了新采的鲜芦根与茵陈。' },
    { id: 'sl_spr_noo_herb', season: 'spring', timeBand: 'noon', node: 'herb_hut', cadence: 'scene', text: '春阳斜照进矮檐，竹筛里的切片白芍泛着温润微光。' },
    { id: 'sl_spr_dus_herb', season: 'spring', timeBand: 'dusk', node: 'herb_hut', cadence: 'sound', text: '纸包折叠捆扎的沙沙声不绝于耳，巷口偶有病家轻咳走过。' },
    { id: 'sl_spr_nig_herb', season: 'spring', timeBand: 'night', node: 'herb_hut', cadence: 'scene', text: '细雨润湿青苔巷壁，药庐窗纸透出豆大一点昏黄灯影。' },

    { id: 'sl_spr_mor_smit', season: 'spring', timeBand: 'morning', node: 'smithy', cadence: 'sound', text: '清越锤声惊起滩头白鹭，新开刃的农锄与腰刀并排斜靠木架。' },
    { id: 'sl_spr_noo_smit', season: 'spring', timeBand: 'noon', node: 'smithy', cadence: 'action', text: '我避开飞溅的火星站定，见炉膛青焰随风箱节拍稳稳吞吐。' },
    { id: 'sl_spr_dus_smit', season: 'spring', timeBand: 'dusk', node: 'smithy', cadence: 'scene', text: '河滩暮气渐浓，铁砧表面磨得发亮的凹痕映着天边残红。' },
    { id: 'sl_spr_nig_smit', season: 'spring', timeBand: 'night', node: 'smithy', cadence: 'action', text: '我走近尚带余热的泥炉，嗅到松炭混着桐油的微辛气息。' },

    { id: 'sl_spr_mor_teah', season: 'spring', timeBand: 'morning', node: 'teahouse', cadence: 'scene', text: '新雨初晴，茶寮木桌上擦得发亮，粗瓷碗底盛着翠绿新茶梗。' },
    { id: 'sl_spr_noo_teah', season: 'spring', timeBand: 'noon', node: 'teahouse', cadence: 'sound', text: '堂内人声鼎沸，挑夫歇担的闷响与铜钱落柜声混作一处。' },
    { id: 'sl_spr_dus_teah', season: 'spring', timeBand: 'dusk', node: 'teahouse', cadence: 'speech', text: '“开春水路活泛，暗礁却比冬月更吃船……”老船客呷了口茶慢悠悠叹道。' },
    { id: 'sl_spr_nig_teah', season: 'spring', timeBand: 'night', node: 'teahouse', cadence: 'action', text: '我倚着茶寮竹柱望向暗巷，几个短打汉子正压低斗笠匆匆擦肩。' },

    { id: 'sl_spr_mor_reed', season: 'spring', timeBand: 'morning', node: 'reed_market', cadence: 'scene', text: '新抽的青芦芽钻出黑泥，浅水湾里浮着两片不知来历的油纸。' },
    { id: 'sl_spr_noo_reed', season: 'spring', timeBand: 'noon', node: 'reed_market', cadence: 'sound', text: '蛙鸣声此起彼伏，掩住了芦苇深处竹篙拨水的轻响。' },
    { id: 'sl_spr_dus_reed', season: 'spring', timeBand: 'dusk', node: 'reed_market', cadence: 'action', text: '我循着折断的青苇痕迹摸向河湾，潮气打湿了半截裤管。' },
    { id: 'sl_spr_nig_reed', season: 'spring', timeBand: 'night', node: 'reed_market', cadence: 'sound', text: '三长一短的竹哨声贴着水面滑过，芦苇丛里亮起一点绿豆微光。' },

    // SUMMER (20)
    { id: 'sl_sum_mor_dock', season: 'summer', timeBand: 'morning', node: 'dock', cadence: 'scene', text: '暑气未升，暴涨的江水已漫过码头下层石阶，浊浪翻滚如沸。' },
    { id: 'sl_sum_noo_dock', season: 'summer', timeBand: 'noon', node: 'dock', cadence: 'action', text: '我抹去额角汗珠踏上滚烫栈板，桐油晒化的浓味直冲脑门。' },
    { id: 'sl_sum_dus_dock', season: 'summer', timeBand: 'dusk', node: 'dock', cadence: 'sound', text: '闷雷在江北云层里滚过，归港渡船争相抢栓缆绳。' },
    { id: 'sl_sum_nig_dock', season: 'summer', timeBand: 'night', node: 'dock', cadence: 'scene', text: '夏夜闷热无风，水面浮着湿冷水汽，远近船灯摇晃不定。' },

    { id: 'sl_sum_mor_herb', season: 'summer', timeBand: 'morning', node: 'herb_hut', cadence: 'scene', text: '药庐门前摆开了藿香与佩兰凉茶桶，求药纤夫排到了巷口。' },
    { id: 'sl_sum_noo_herb', season: 'summer', timeBand: 'noon', node: 'herb_hut', cadence: 'sound', text: '苦夏蝉鸣聒噪欲裂，药碾滚动的闷响在阴凉堂屋内格外清晰。' },
    { id: 'sl_sum_dus_herb', season: 'summer', timeBand: 'dusk', node: 'herb_hut', cadence: 'action', text: '我拂开扑火的飞蛾跨入药庐，见竹榻边搁着刚放过毒血的瓷碗。' },
    { id: 'sl_sum_nig_herb', season: 'summer', timeBand: 'night', node: 'herb_hut', cadence: 'speech', text: '“暑湿夹瘀最忌猛补——”堂内传来一声冷哼，药秤铜星微微颤动。' },

    { id: 'sl_sum_mor_smit', season: 'summer', timeBand: 'morning', node: 'smithy', cadence: 'action', text: '趁早凉炉火已催至炽白，我刚近铁棚三步便觉热浪逼面。' },
    { id: 'sl_sum_noo_smit', season: 'summer', timeBand: 'noon', node: 'smithy', cadence: 'scene', text: '烈日与炉火上下夹烤，河滩鹅卵石烫得连野狗都绕着铁棚走。' },
    { id: 'sl_sum_dus_smit', season: 'summer', timeBand: 'dusk', node: 'smithy', cadence: 'sound', text: '骤雨砸落苇棚噼啪乱响，炉膛火光在雨幕里映出一片赤红。' },
    { id: 'sl_sum_nig_smit', season: 'summer', timeBand: 'night', node: 'smithy', cadence: 'scene', text: '雷电掠过江天，铁架上悬挂的半成刀坯映出一瞬森然青芒。' },

    { id: 'sl_sum_mor_teah', season: 'summer', timeBand: 'morning', node: 'teahouse', cadence: 'sound', text: '竹帘拍打门框清脆作响，早起客商正争着抢占临江通风座头。' },
    { id: 'sl_sum_noo_teah', season: 'summer', timeBand: 'noon', node: 'teahouse', cadence: 'action', text: '我端起凉透的粗茶一饮而尽，蒲扇摇晃间尽是南北水路消息。' },
    { id: 'sl_sum_dus_teah', season: 'summer', timeBand: 'dusk', node: 'teahouse', cadence: 'scene', text: '乌云压低了茶寮酒旗，空气闷湿得仿佛能拧出水来。' },
    { id: 'sl_sum_nig_teah', season: 'summer', timeBand: 'night', node: 'teahouse', cadence: 'speech', text: '“这鬼天气，水底下指不定藏着多少私货……”茶客拍着大腿低声嗤笑。' },

    { id: 'sl_sum_mor_reed', season: 'summer', timeBand: 'morning', node: 'reed_market', cadence: 'scene', text: '浓密青苇高过人顶，水汽蒸腾中连三步外的船影都瞧不真切。' },
    { id: 'sl_sum_noo_reed', season: 'summer', timeBand: 'noon', node: 'reed_market', cadence: 'action', text: '我拨开纠缠的水草与芦叶，蚊蚋嗡鸣间隐见暗桩系船痕迹。' },
    { id: 'sl_sum_dus_reed', season: 'summer', timeBand: 'dusk', node: 'reed_market', cadence: 'sound', text: '暴涨江水倒灌芦荡哗哗作响，几条黑影正忙着加固暗舱麻缆。' },
    { id: 'sl_sum_nig_reed', season: 'summer', timeBand: 'night', node: 'reed_market', cadence: 'scene', text: '流萤在腥湿芦花间明灭，乌篷船底吃水极深，压得船舷几与水齐。' },
  ];

  // Dwell step 5~6 warning leads (DWELL_WARN_COUNT = 5) — subtle time-shift sensory cues without numbers!
  const DWELL_WARNING_LEADS = [
    { id: 'dw_warn_dusk_1', timeBand: 'dusk', cadence: 'scene', text: '日影不知不觉斜过栈桥木桩，茶寮伙计已挑起竹竿准备添灯。' },
    { id: 'dw_warn_dusk_2', timeBand: 'dusk', cadence: 'sound', text: '远处县衙谯楼隐隐传来换更鼓声，暮色正一层层漫上河滩。' },
    { id: 'dw_warn_night_1', timeBand: 'night', cadence: 'scene', text: '灯笼里的桐油熬下去小半寸，灯花噼啪一爆，夜色愈发深沉。' },
    { id: 'dw_warn_night_2', timeBand: 'night', cadence: 'sound', text: '巡街梆子声由远及近敲过巷口，这一更的光景眼看就要见底。' },
    { id: 'dw_warn_morn_1', timeBand: 'morning', cadence: 'scene', text: '江面晨雾渐渐被日头晒散，码头石阶上的露水已干了大半。' },
    { id: 'dw_warn_morn_2', timeBand: 'morning', cadence: 'action', text: '我抬头瞥见桅杆日影移过半尺，早市的喧嚣正往正午转去。' },
    { id: 'dw_warn_noon_1', timeBand: 'noon', cadence: 'scene', text: '日头偏过茶棚正脊，檐下阴影悄悄拉长了一截。' },
    { id: 'dw_warn_noon_2', timeBand: 'noon', cadence: 'action', text: '我揉了揉微酸的小腿肚，觉出这一时辰的脚程已逛得差不多了。' },
  ];

  const URGENT_MANEUVER_LEADS = [
    { id: 'urg_lead_1', cadence: 'action', text: '我无暇多顾街景，咬牙迈开步子赶在变天前抢占先机。' },
    { id: 'urg_lead_2', cadence: 'sound', text: '急促脚步踏碎水洼，时辰紧迫，半刻耽搁不得。' },
    { id: 'urg_lead_3', cadence: 'scene', text: '风声骤紧，渡口戒严皂隶换防在即，空气里绷着一股暗劲。' },
    { id: 'urg_lead_4', cadence: 'action', text: '我按住腰畔深吸一口冷气，将杂念尽数压入腹底。' },
    { id: 'urg_lead_5', cadence: 'sound', text: '江涛拍岸声愈发急骤，每一息都在催人落子决断。' },
    { id: 'urg_lead_6', cadence: 'scene', text: '阴云低垂压住苇梢，周遭目光冷热交错，容不得半点迟疑。' },
  ];

  const SENSORY_LEADS = Object.freeze([
    ...BASE_SENSORY_LEADS,
    ...DWELL_WARNING_LEADS,
    ...URGENT_MANEUVER_LEADS,
  ]);

  /**
   * 48+ Domain Lens Clauses (4 sample domains × 12 features = 48, plus 6 ferry = 54)
   * + 16 Disguise Illusion Clauses = 70 total lens clauses!
   */
  const LENS_CLAUSES = Object.freeze({
    martial: [
      { id: 'lc_mar_01', tag: 'right_saber_callus', cadence: 'action', text: '我一眼瞥见他右手虎口与无名指根结着厚茧，分明是常年使厚背刀抢劈的路数。' },
      { id: 'lc_mar_02', tag: 'sunken_stance', cadence: 'scene', text: '那汉子看似随意斜靠木柱，双脚脚跟却虚浮半寸，随时能暴起扑击。' },
      { id: 'lc_mar_03', tag: 'short_breath_flaw', cadence: 'sound', text: '他换气时胸口微滞，左肋旧伤令他转身回防必慢上半拍。' },
      { id: 'lc_mar_04', tag: 'hidden_wrist_dart', cadence: 'scene', text: '他左袖口垂得比右袖略沉，腕骨内侧多半扣着分水刺或袖箭。' },
      { id: 'lc_mar_05', tag: 'narrow_footwork', cadence: 'action', text: '我留意他踩过湿栈板的步幅极窄，显是惯在船舷窄巷搏命的水路好手。' },
      { id: 'lc_mar_06', tag: 'overextended_shoulder', cadence: 'scene', text: '此人右肩微耸蓄满蛮劲，头一招必是劈头盖脸的莽扑重击。' },
      { id: 'lc_mar_07', tag: 'calm_veteran_gaze', cadence: 'scene', text: '他目光并不盯我的刀尖，只锁住我双肩起伏，是个极善封架后发的老手。' },
      { id: 'lc_mar_08', tag: 'trembling_fingers', cadence: 'action', text: '我瞧见他按住刀柄的四指微微发白，外强中干，气机早已浮散。' },
      { id: 'lc_mar_09', tag: 'feint_habit', cadence: 'scene', text: '他前脚掌频频点地虚晃，十成里倒有七成想骗我先出硬架。' },
      { id: 'lc_mar_10', tag: 'heavy_cleaver_reach', cadence: 'scene', text: '那柄阔口腰刀分量极沉，贴身缠斗转折不灵，拉开两步最凶。' },
      { id: 'lc_mar_11', tag: 'collar_blood_rust', cadence: 'scene', text: '他内衬领口染着洗不净的暗褐血渍，昨夜定与人贴身见红过。' },
      { id: 'lc_mar_12', tag: 'retreat_awareness', cadence: 'action', text: '我顺着他余光扫去，他每落一步都留着跳水逃生或掀桌阻路的后手。' },
    ],
    medicine: [
      { id: 'lc_med_01', tag: 'lung_fire_trauma', cadence: 'sound', text: '我细听他呼气末带着一丝焦腥浊音，肺叶里分明压着三年以上的烈药燥火暗伤。' },
      { id: 'lc_med_02', tag: 'puffer_cyanosis', cadence: 'scene', text: '病家虽面赤如醉，指甲床却泛出幽幽青紫，绝非寻常秋雨受寒。' },
      { id: 'lc_med_03', tag: 'aconite_stiff_tongue', cadence: 'sound', text: '他吞咽唾沫时喉结发硬、齿间微麻，显是误服或被人暗下了乌头燥药。' },
      { id: 'lc_med_04', tag: 'cold_damp_marrow', cadence: 'scene', text: '他膝弯青筋盘结如蚯蚓，阴水寒湿早已透入骨缝，遇阴雨便如针扎。' },
      { id: 'lc_med_05', tag: 'fake_blood_resin', cadence: 'action', text: '我捻起一撮药末凑鼻轻嗅，血竭腥气里混着红砖土涩味，分明是掺假劣药。' },
      { id: 'lc_med_06', tag: 'internal_shock_corpse', cadence: 'scene', text: '尸身口鼻并无泥沙呛沫，心口肋下却透出指甲大一点紫黑内震淤斑。' },
      { id: 'lc_med_07', tag: 'gu_parasite_eyelid', cadence: 'scene', text: '那外乡脚夫眼白深处爬着两缕极细紫丝，呕逆之下藏着南疆慢惊蛊毒。' },
      { id: 'lc_med_08', tag: 'knockout_wine_dregs', cadence: 'action', text: '我嗅了嗅残盏酒气，烈烧刀子里压着曼陀罗花的甜腻余腥。' },
      { id: 'lc_med_09', tag: 'mineral_water_ulcer', cadence: 'scene', text: '脚夫腿肚子溃烂处泛着铜绿霜色，这是蹚过私矿毒砂水才有的烂疮。' },
      { id: 'lc_med_10', tag: 'qi_stagnation_pulse', cadence: 'action', text: '我隔桌观其颈侧脉动如急弦欲断，强催内息已伤及心包经络。' },
      { id: 'lc_med_11', tag: 'starvation_edema', cadence: 'scene', text: '他面皮看似浮肿丰润，按之却凹陷不起，实乃久饥伤脾之虚象。' },
      { id: 'lc_med_12', tag: 'hidden_suture_herb', cadence: 'action', text: '我闻出他衣袖间散着三七与乳香的新鲜药气，肋下必裹着未拆线的刀创。' },
    ],
    smith: [
      { id: 'lc_smi_01', tag: 'scabbard_wear_tilt', cadence: 'scene', text: '我一眼瞧出他腰刀鞘口铜箍磨出了偏斜亮痕，刀刃怕是崩了两处细口未曾回炉。' },
      { id: 'lc_smi_02', tag: 'cold_shut_crack', cadence: 'sound', text: '手指轻弹刀脊，回音发闷带沙，铁胎腹内藏着折叠不匀的冷隔横裂！' },
      { id: 'lc_smi_03', tag: 'overquenched_brittle', cadence: 'scene', text: '这刃口泛着刺眼贼光，淬水过猛失了柔韧，硬磕重兵三合必折。' },
      { id: 'lc_smi_04', tag: 'smuggled_pig_iron', cadence: 'action', text: '我瞥见麻袋棱角压出的暗红锈粉，里头装的绝非山货，而是官局严禁的生铁锭。' },
      { id: 'lc_smi_05', tag: 'brass_spring_fatigue', cadence: 'sound', text: '铜锁簧片吃力时发出一丝干涩轻颤，机括簧力已疲了一半。' },
      { id: 'lc_smi_06', tag: 'rivet_looseness', cadence: 'scene', text: '船头包铁箍的第三颗铆钉已生退痕，再遇险滩横浪必致船帮散架。' },
      { id: 'lc_smi_07', tag: 'charcoal_sulfur_taint', cadence: 'action', text: '我嗅出这批木炭混了劣质石炭硫气，入炉锻打定教精铁发脆。' },
      { id: 'lc_smi_08', tag: 'blood_groove_rust', cadence: 'scene', text: '短刺血槽深处凝着洗不净的紫黑油锈，曾饮过内家高手的滚烫心血。' },
      { id: 'lc_smi_09', tag: 'balanced_spine_craft', cadence: 'action', text: '我掂量那柄旧铁尺重心恰在护手前二寸，原是名匠胚子只惜失于养护。' },
      { id: 'lc_smi_10', tag: 'forged_seal_chisel', cadence: 'scene', text: '器底匠人印记边缘翻起新茬，乃是后人用冷錾私自改刻的假字号。' },
      { id: 'lc_smi_11', tag: 'armor_piercing_awl', cadence: 'scene', text: '那铁锥三棱收尖不留刃口，专为破开官军皮甲铁札而铸。' },
      { id: 'lc_smi_12', tag: 'white_heat_phase', cadence: 'scene', text: '炉中铁坯由赤红转入凝脂白炽，正卡在千钧一发的咬合火候。' },
    ],
    intel: [
      { id: 'lc_int_01', tag: 'post_road_red_mud', cadence: 'scene', text: '我瞄见他靴底沾着城南官驿特有的红胶泥，拇指内侧留着盘核桃的油光，是个办私差的老油子。' },
      { id: 'lc_int_02', tag: 'coal_dust_cuff', cadence: 'scene', text: '那富态客商虽穿绸衫，袖口暗褶里却嵌着乌黑煤铁末，多半与私铁船帮有染。' },
      { id: 'lc_int_03', tag: 'inverted_coins_code', cadence: 'scene', text: '桌上三枚铜钱字面朝下成品字摆开，正是黑水帮问路讨保的切口。' },
      { id: 'lc_int_04', tag: 'fresh_ink_ledger', cadence: 'action', text: '我斜睨柜上账册，前页纸毛发黄而末两行墨迹尚湿，显是临时添改的阴阳假账。' },
      { id: 'lc_int_05', tag: 'heavy_hull_draft', cadence: 'scene', text: '那艘号称空载的乌篷船吃水压过了第三道白灰线，底舱定压着重货或活人。' },
      { id: 'lc_int_06', tag: 'yamen_shift_fatigue', cadence: 'action', text: '我见巡街皂隶哈欠连天、腰牌斜挂，酉末换防前正是盘查最松的空当。' },
      { id: 'lc_int_07', tag: 'forged_travel_pass', cadence: 'scene', text: '那张通关路引朱印色泽浮于纸表，用的是萝卜私刻的假关防。' },
      { id: 'lc_int_08', tag: 'desperate_merchant_tell', cadence: 'action', text: '他嘴上硬压买价，左手却频频摸向怀里路引时限，急着今夜脱手逃命。' },
      { id: 'lc_int_09', tag: 'river_bandit_tattoo', cadence: 'scene', text: '那挑夫挽袖擦汗时露出一角青靛水纹刺青，实为芦苇荡放风的眼线。' },
      { id: 'lc_int_10', tag: 'bribed_clerk_ring', cadence: 'scene', text: '书办小指新套了一枚足银方戒，与盐枭账房戴的款式一般无二。' },
      { id: 'lc_int_11', tag: 'panicked_pack_knot', cadence: 'scene', text: '他背上包袱打的是死结而非活扣，分明是仓皇卷款夜逃的家生子。' },
      { id: 'lc_int_12', tag: 'double_dealer_smirk', cadence: 'action', text: '我捕捉到牙人转身时眼角一抹冷笑，此人必已暗中收了对家的定银。' },
    ],
    ferry: [
      { id: 'lc_fer_01', tag: 'hidden_reef_eddy', cadence: 'scene', text: '江心看似平缓处泛起三圈反旋白沫，水下三尺必伏着吃船的狗牙暗礁。' },
      { id: 'lc_fer_02', tag: 'crosswind_surge', cadence: 'sound', text: '芦苇倒伏方向与水势相逆，不出半刻便有横江暴风拍船。' },
      { id: 'lc_fer_03', tag: 'rudder_grain_strain', cadence: 'action', text: '我手掌贴住铁木舵杆，觉出水底潜流正往南岸深槽猛拽。' },
      { id: 'lc_fer_04', tag: 'false_bilge_plank', cadence: 'scene', text: '舱底中间两块樟木板桐油色新，底下藏着能容两人蜷身的隔水暗舱。' },
      { id: 'lc_fer_05', tag: 'slack_water_window', cadence: 'scene', text: '浑浪拍桩的高度较适才退了半寸，早晚潮平流换气的窗口就在眼前。' },
      { id: 'lc_fer_06', tag: 'overloaded_bow', cadence: 'scene', text: '船头压水过沉而船尾微翘，迎浪硬劈必灌满前舱，须借斜流卸力。' },
    ],
  });

  // 16 Disguise Illusion Clauses when target.disguise > observer.effectiveEye(domain)
  const ILLUSION_CLAUSES = Object.freeze({
    martial: [
      { id: 'il_mar_01', tag: 'illusion_ordinary_guard', cadence: 'scene', text: '我瞧这汉子裹着半旧皂衣，坐姿沉稳如钟，眼神像把刮骨刀，一时摸不透深浅。' },
      { id: 'il_mar_02', tag: 'illusion_clumsy_drunk', cadence: 'scene', text: '那人脚步踉跄满身酒气，看着不过是个贪杯失态的寻常过客。' },
      { id: 'il_mar_03', tag: 'illusion_frail_elder', cadence: 'scene', text: '老者弯腰拢袖咳嗽不止，手背青筋干瘪，全无半点习武之人的气势。' },
      { id: 'il_mar_04', tag: 'illusion_brash_brawler', cadence: 'scene', text: '此人袒胸露臂大呼小叫，瞧着似是一身蛮力毫无章法的莽汉。' },
    ],
    medicine: [
      { id: 'il_med_01', tag: 'illusion_robust_vigor', cadence: 'scene', text: '我偷觑那皂衣客，只觉他嗓门洪亮、气粗体壮，半点不似有病在身。' },
      { id: 'il_med_02', tag: 'illusion_common_chill', cadence: 'scene', text: '病家额头发烫、鼻塞流涕，瞧来只是秋雨淋透染了寻常风寒。' },
      { id: 'il_med_03', tag: 'illusion_summer_damp', cadence: 'scene', text: '那脚夫舌苔微黄、胸闷呕逆，与街面上常见的苦夏暑湿并无二致。' },
      { id: 'il_med_04', tag: 'illusion_pure_salve', cadence: 'scene', text: '油纸包里的药末色泽殷红鲜亮，瞧不出什么异样破绽。' },
    ],
    smith: [
      { id: 'il_smi_01', tag: 'illusion_shiny_scabbard', cadence: 'scene', text: '我扫过他腰间佩刀，只见鞘箍锃亮厚实、寒气森然，似是一口无瑕好刀。' },
      { id: 'il_smi_02', tag: 'illusion_heavy_iron', cadence: 'action', text: '我摩挲刀脊只觉分量沉甸甸颇为趁手，除了刃口微卷瞧不出别处毛病。' },
      { id: 'il_smi_03', tag: 'illusion_solid_lock', cadence: 'scene', text: '舱尾那把黄铜大锁严丝合缝，看着坚固异常，似难寻隙下手。' },
      { id: 'il_smi_04', tag: 'illusion_mirror_blade', cadence: 'scene', text: '刀面打磨得光可鉴人，外行一眼望去只道是千金难求的百炼利器。' },
    ],
    intel: [
      { id: 'il_int_01', tag: 'illusion_honest_trader', cadence: 'scene', text: '那客商满脸憨厚苦笑，账本摊在桌上坦荡无疑，瞧着只是个倒霉老实人。' },
      { id: 'il_int_02', tag: 'illusion_empty_skiff', cadence: 'scene', text: '芦苇边拴着的乌篷船破旧空荡，舱面只摆着两张破渔网，并无奇处。' },
      { id: 'il_int_03', tag: 'illusion_strict_patrol', cadence: 'scene', text: '渡口皂隶按刀肃立、目光如炬，铁桶般的盘查似乎毫无空隙可钻。' },
      { id: 'il_int_04', tag: 'illusion_casual_gossip', cadence: 'scene', text: '邻桌几名闲汉东拉西扯尽说些家长里短，听不出半句有用的实话。' },
    ],
  });

  // Inspectable world targets at Qingxidu nodes (used by LensProjector & dwell inspect action)
  const INSPECT_TARGETS = Object.freeze({
    zhao_si_patrol: {
      id: 'zhao_si_patrol',
      name: '便衣皂隶赵四',
      nodes: ['dock', 'teahouse', 'herb_hut'],
      npc_id: 'zhao_si',
      features: [
        { domain: 'medicine', disguise: 8, true_clause_id: 'lc_med_01', illusion_clause_id: 'il_med_01' },
        { domain: 'smith', disguise: 8, true_clause_id: 'lc_smi_02', illusion_clause_id: 'il_smi_01' },
        { domain: 'intel', disguise: 7, true_clause_id: 'lc_int_01', illusion_clause_id: 'il_int_03' },
        { domain: 'martial', disguise: 7, true_clause_id: 'lc_mar_07', illusion_clause_id: 'il_mar_01' },
      ],
    },
    cloaked_saber_guest: {
      id: 'cloaked_saber_guest',
      name: '独坐蓑衣刀客',
      nodes: ['teahouse', 'smithy'],
      npc_id: null,
      features: [
        { domain: 'smith', disguise: 5, true_clause_id: 'lc_smi_01', illusion_clause_id: 'il_smi_02' },
        { domain: 'martial', disguise: 6, true_clause_id: 'lc_mar_01', illusion_clause_id: 'il_mar_04' },
        { domain: 'medicine', disguise: 6, true_clause_id: 'lc_med_12', illusion_clause_id: 'il_med_01' },
      ],
    },
    northern_iron_merchant: {
      id: 'northern_iron_merchant',
      name: '北地绸衫崔客商',
      nodes: ['teahouse', 'reed_market'],
      npc_id: null,
      features: [
        { domain: 'intel', disguise: 5, true_clause_id: 'lc_int_02', illusion_clause_id: 'il_int_01' },
        { domain: 'smith', disguise: 6, true_clause_id: 'lc_smi_04', illusion_clause_id: 'il_smi_03' },
      ],
    },
    moored_black_barge: {
      id: 'moored_black_barge',
      name: '暗港乌篷货船',
      nodes: ['dock', 'reed_market'],
      npc_id: 'a_ruo',
      features: [
        { domain: 'ferry', disguise: 5, true_clause_id: 'lc_fer_04', illusion_clause_id: 'il_int_02' },
        { domain: 'intel', disguise: 6, true_clause_id: 'lc_int_05', illusion_clause_id: 'il_int_02' },
        { domain: 'smith', disguise: 6, true_clause_id: 'lc_smi_06', illusion_clause_id: 'il_smi_03' },
      ],
    },
  });

  // 4 Fated NPCs with dual-axis imprint tail clauses (Strictly first-person "我", ZERO "你"!)
  const FATED_NPCS_DATA = Object.freeze({
    sun_baicao: {
      id: 'sun_baicao',
      name: '孙百草',
      title: '暴躁老郎中',
      node: 'herb_hut',
      domain: 'medicine',
      intro: '头发花白的孙百草蹲在石臼旁拣选苍术，眼皮也不抬地冷哼一声，指缝里全是洗不掉的苦药渍。',
      imprint_tails: {
        high_positive: '孙百草敲了敲铜药钵，瞥见我衣角湿泥，顺手将温在炉边的姜枣汤推近半寸：“当年能辨出河豚微毒救下少东家，这双手莫去外头乱沾血腥。”',
        mixed_rival: '孙百草摩挲着那半册虫蛀脉书，目光在我手背停留片刻，冷声道：“医道一念救人一念杀人，莫把老夫教的本事用进歪门邪道。”',
        hostile: '孙百草猛地合上药柜抽屉，铜锁咔哒落栓，冷眼向门外一指：“后巷庙小，容不下草菅人命的庸手，请便罢！”',
        neutral: '孙百草捏起一撮苦参凑在油灯下端详，鼻子里哼出一团白气，并不多看外客一眼。',
      },
    },
    tie_huzi: {
      id: 'tie_huzi',
      name: '铁胡子',
      title: '断指铁匠',
      node: 'smithy',
      domain: 'smith',
      intro: '左掌缺了半截小指的铁胡子赤着精壮上身，铁钳夹住通红刀坯往砧上一按，火星溅满牛皮围裙。',
      imprint_tails: {
        high_positive: '铁胡子用断指左手拍了拍新砥的铁砧，瓮声笑道：“好小子，听锤音已有了三分火候，炉底那块好生铁留给自家兄弟试手！”',
        mixed_rival: '铁胡子瞥了我腰间兵刃一眼，往地上啐了口烟沫：“手艺倒是精进了，只是锋芒太露的铁器，往往先伤执刀人。”',
        hostile: '铁胡子把大锤重重顿在铁砧上，冷冷背过身去：“坏了炉坊规矩的人，莫怪老子的淬水桶不认旧情。”',
        neutral: '铁胡子拉动风箱呼呼作响，断指旧疤在赤红火光映照下忽明忽暗。',
      },
    },
    zhao_si: {
      id: 'zhao_si',
      name: '赵四',
      title: '油滑捕快',
      node: 'teahouse',
      domain: 'intel',
      intro: '身裹半旧皂衣的赵四翘脚坐在茶寮角落，大拇指慢条斯理盘着两颗油亮核桃，眼珠却把进出渡口的人刮了一遍。',
      imprint_tails: {
        high_positive: '赵四拈起茶盖撇去浮沫，朝我挤了挤眼低声道：“前几日那瓶润肺药倒管用，今夜酉末换防慢半刻，后生仔走路可要把脚印擦干净。”',
        mixed_rival: '赵四手指轻叩腰刀铜箍，似笑非笑地扫过我的钱袋：“在这青溪渡混饭吃，水太清则无鱼，只是莫把差爷当傻子耍。”',
        hostile: '赵四踢翻脚边缺口粗瓷碗，滚汤溅上他挨杖留下的跛腿，按刀阴冷低笑：“那一夜苇荡冷风和二十记杀威棒，哥哥可在心里记了整整半年。”',
        neutral: '赵四眯眼呷了一口酽茶，腰间铁尺磕在长条凳上发出清脆轻响。',
      },
    },
    a_ruo: {
      id: 'a_ruo',
      name: '阿箬',
      title: '落魄船娘',
      node: 'dock',
      domain: 'ferry',
      intro: '年轻船娘阿箬披着打补丁的旧蓑衣蹲在乌篷船头，正用桐油灰泥细细填补船帮裂缝，鬓角湿发贴在苍白脸颊旁。',
      imprint_tails: {
        high_positive: '阿箬瞥见我衣摆裂口，忙掀开那块熟悉的暗舱樟木板，递来半包干爽艾叶轻声道：“先下舱避避江风——旧年落难分粮敷药的情分，这舱板便永远留着半尺。”',
        mixed_rival: '阿箬握紧竹篙立在摇晃船头，清亮眸子望着翻涌江心：“水路险恶不比岸上虚言，上了这叶扁舟，便只认水性不认交情。”',
        hostile: '阿箬冷着脸解开系岸麻缆，竹篙一点栈桩拉开丈许水距：“船小载不动背信弃义之客，另请高明罢。”',
        neutral: '阿箬默然抬头望了眼阴沉江天，手腕熟练地挽了个防风双套船结。',
      },
    },
  });

  // Tier-0 Wild Skill Awakening Templates (0阶野路子初术，带1项躁进瑕疵，占1槽，M_d=0)
  const WILD_SKILL_TEMPLATES = Object.freeze({
    martial: {
      template_id: 'wild_martial',
      domain: 'martial',
      default_name: '跛足拦江刀',
      default_motto: '宁崩半寸刃，不退栈板一步',
      flaw_id: 'skewed_chip_edge',
      flaw_label: '偏斜崩刃',
      flaw_desc: '发力躁进偏斜：抢攻破防微增，但每次主动劈砍兵刃磨损额外加剧',
      random_names: ['跛足拦江刀', '窄栈拼命刺', '泥鳅扑浪式', '乱苇截风斩', '断缆狠柴刀'],
    },
    medicine: {
      template_id: 'wild_medicine',
      domain: 'medicine',
      default_name: '辨腥草诀',
      default_motto: '百草尝遍腥苦，生熟指下自明',
      flaw_id: 'parched_herb_stasis',
      flaw_label: '药性微燥',
      flaw_desc: '野路子下药猛烈：试探剪枝利落，但每次试药自身微添一缕药石燥瘀',
      random_names: ['辨腥草诀', '苦参试毒手', '泥巷摸骨法', '急火催汗方', '芦根救急散'],
    },
    smith: {
      template_id: 'wild_smith',
      domain: 'smith',
      default_name: '猛火乱锤法',
      default_motto: '生铁不打不熟，烈炭急催见红',
      flaw_id: 'uneven_quench_shock',
      flaw_label: '火燥震腕',
      flaw_desc: '锤路急躁少章法：催火升温迅猛，但极值波动略宽且震伤虎口精力',
      random_names: ['猛火乱锤法', '河滩听铁眼', '赤炭急淬手', '断尺补刃诀', '浊水试锋锤'],
    },
    ferry: {
      template_id: 'wild_ferry',
      domain: 'ferry',
      default_name: '野渡抢滩篙',
      default_motto: '横流硬顶三尺浪，擦礁夺路过孤舟',
      flaw_id: 'strained_oar_rib',
      flaw_label: '吃水偏沉',
      flaw_desc: '撑篙全凭蛮劲：抢滩提速快，但船体张力攀升略急',
      random_names: ['野渡抢滩篙', '芦湾斜橹手', '浊浪摸礁步', '夜雨顶风棹', '破浪一点竹'],
    },
    intel: {
      template_id: 'wild_intel',
      domain: 'intel',
      default_name: '茶寮斜眼功',
      default_motto: '碗底听尽风声恶，笑脸藏住半句真',
      flaw_id: 'loose_lip_ripple',
      flaw_label: '嘴快漏风',
      flaw_desc: '市井套话急切：套取秘辛快，但二卖把柄时更易惹人起疑',
      random_names: ['茶寮斜眼功', '苇荡听风耳', '隔帘辨靴术', '酒肆套话诀', '半枚铜钱眼'],
    },
  });

  /**
   * 8 Canonical Orthodox Skills (4 sample paths × 2 skills = 8) + 1 Ferry Orthodox Skill 《青溪弄潮术》
   */
  const ORTHODOX_SKILLS = Object.freeze({
    // Martial (2)
    sk_fenshui_ci: {
      id: 'sk_fenshui_ci',
      name: '分水刺',
      domain: 'martial',
      sample_eight: true,
      teacher_npc: 'a_ruo',
      tuitionWen: 400,
      desc: '水路贴身短兵正统法门，专走寸险窄位，灵动卸力而不伤刃口。',
      unlock_op_at_tier2: 'OP-01',
    },
    sk_lanjiang_dao: {
      id: 'sk_lanjiang_dao',
      name: '拦江断浪刀',
      domain: 'martial',
      sample_eight: true,
      teacher_npc: 'tie_huzi',
      tuitionWen: 600,
      desc: '沉腰立马的渡口实战刀法，封架稳若礁石，刀势连绵雄浑。',
      unlock_op_at_tier2: 'OP-04',
    },
    // Medicine (2)
    sk_qingnang_mai: {
      id: 'sk_qingnang_mai',
      name: '青囊脉案',
      domain: 'medicine',
      sample_eight: true,
      teacher_npc: 'sun_baicao',
      tuitionWen: 450,
      desc: '孙百草半生坐堂脉诀，寸关尺三部细辨伪症，切中病机毫厘不爽。',
      unlock_op_at_tier2: 'OP-05',
    },
    sk_bencao_quyu: {
      id: 'sk_bencao_quyu',
      name: '本草祛瘀方',
      domain: 'medicine',
      sample_eight: true,
      teacher_npc: 'sun_baicao',
      tuitionWen: 550,
      desc: '正统汤液配伍之道，既能温养经脉化去武道暗疾，亦知药性相激之理。',
      unlock_op_at_tier2: 'OP-01',
    },
    // Smith (2)
    sk_baiduan_xiuren: {
      id: 'sk_baiduan_xiuren',
      name: '百锻修刃术',
      domain: 'smith',
      sample_eight: true,
      teacher_npc: 'tie_huzi',
      tuitionWen: 500,
      desc: '折叠锻打与淬水校直的正宗炉冶术，修旧如新，尽除冷隔暗伤。',
      unlock_op_at_tier2: 'OP-04',
    },
    sk_tingfeng_bianhuo: {
      id: 'sk_tingfeng_bianhuo',
      name: '听风辨火诀',
      domain: 'smith',
      sample_eight: true,
      teacher_npc: 'tie_huzi',
      tuitionWen: 550,
      desc: '凭风箱声响与青白焰色拿捏相变火候，锤落之处分毫不差。',
      unlock_op_at_tier2: 'OP-05',
    },
    // Intel (2)
    sk_shijing_pandao: {
      id: 'sk_shijing_pandao',
      name: '市井盘道术',
      domain: 'intel',
      sample_eight: true,
      teacher_npc: 'zhao_si',
      tuitionWen: 450,
      desc: '黑白两道通用的茶桌盘道规矩，藏真露假，居中折冲游刃有余。',
      unlock_op_at_tier2: 'OP-02',
    },
    sk_ludang_tinggeng: {
      id: 'sk_ludang_tinggeng',
      name: '芦荡听更术',
      domain: 'intel',
      sample_eight: true,
      teacher_npc: 'zhao_si',
      tuitionWen: 500,
      desc: '夜行暗市察微知著之术，从靴泥灯影与账墨新旧里揪出死穴。',
      unlock_op_at_tier2: 'OP-05',
    },
    // Ferry Orthodox Skill (supports Gate 1 Route 1 seamless water-to-blade OP-01!)
    sk_qingxi_nongchao: {
      id: 'sk_qingxi_nongchao',
      name: '青溪弄潮术',
      domain: 'ferry',
      sample_eight: false,
      teacher_npc: 'a_ruo',
      tuitionWen: 350,
      desc: '青溪船家世代相传的识流稳舵正法，顺暗流之势卸去千钧横浪。',
      unlock_op_at_tier2: 'OP-01',
    },
  });

  // First 4 Cross-Domain Meta-Operators
  const OPERATORS_CATALOG = Object.freeze({
    'OP-01': {
      id: 'OP-01',
      name: '顺势借力',
      origin_hint: '撑船识流 · 卸浪回锋',
      desc: '拆招封架成功将敌抢攻劲力反震其兵刃（野路子三成半、正统五成）；问诊借热减耗；铸渡借流零精力推高品质；盘道借势套利。',
    },
    'OP-02': {
      id: 'OP-02',
      name: '藏锋示弱',
      origin_hint: '茶寮装傻 · 敛光诱敌',
      desc: '拆招卖假破绽诱敌抢攻（须过敌眼力对抗）；问诊降病家戒备；铸器敛去贼光；盘道哭穷两头溢价套利（埋十八旬长尾隐患）。',
    },
    'OP-04': {
      id: 'OP-04',
      name: '孤注破釜',
      origin_hint: '烈火淬锋 · 背水一掷',
      desc: '拆招须气机充盈方可发动，自封退路令破防倍增，若未一击决胜则反噬自身两重破绽；铸渡锁死退路强催绝品；问诊猛药攻邪。',
    },
    'OP-05': {
      id: 'OP-05',
      name: '听微知著',
      origin_hint: '锤音辨裂 · 察微剥茧',
      desc: '拆招预判排除一式暗选（残局仅余两动时只现倾向词）；问诊初探多剥一层伪症；铸渡收窄极值模糊带七成；盘道洞穿底牌。',
    },
  });

  // Manual Fast-Track (快意行活) single-line first-person vignettes (ZERO spoiler when odd case slips in!)
  const FAST_TRACK_TEXTS = Object.freeze({
    medicine: {
      normal: [
        '苦夏蝉鸣聒噪，我指尖一搭寸口便知是寻常暑湿，三钱藿香随手打发，铜钱落进竹筒响得清脆。',
        '我扫过那挑夫微黄舌苔，提笔刷刷开出两帖平胃散，药童麻利包纸收钱送客。',
        '巷口妇人抱孩啼哭，我摸了摸小儿滚烫额角，捏两丸保和丹化水灌下，片刻便止啼安睡。',
        '雨后脚夫排长队讨风湿膏，我按熟方一气摊开十张狗皮膏药，连眼皮都未多抬一下。',
        '我闻着来客身上酸馊酒气，随手抓把葛花陈皮丢进砂铫，收下诊钱继续翻看旧书。',
      ],
      silent_miss: [
        '午后日毒犯困，那外乡脚夫苔黄呕逆，我照例抓两帖平胃散收钱送客，连眼皮都未多抬一下。',
        '暮色里来了个裹头巾的咳喘客，我只当是秋燥伤风，随手包了三钱杏仁桔梗打发出门。',
      ],
    },
    smith: {
      normal: [
        '我夹起卷口菜刀在红炭里一滚，三锤校直蘸水青烟直冒，铜钱叮当落入铁罐。',
        '船家送来松动铁箍，我随手烧红两颗铆钉砸实，半盏茶工夫便结清工钱。',
        '我掂了掂猎户送修的旧叉头，借炉膛余火顺手补平豁口，毫不费力。',
        '趁学徒拉风箱的空当，我一气替脚行磨快五把割绳短刀，铁屑纷飞如雨。',
        '我听音敲过三把农锄，挑出微裂处随手点焊平整，掌心稳得半滴汗未出。',
      ],
      silent_miss: [
        '炉火昏暗，那过路刀客催得紧，我照常三锤拍平表面卷口收钱交货，未再去细听刀腹回音。',
      ],
    },
    intel: {
      normal: [
        '我提着铜壶在茶桌间转了一圈，顺嘴替两拨货郎搭成拼船买卖，袖底滑入几枚抽成铜钱。',
        '熟客塞来十文茶钱问早潮水势，我随口报出昨日滩头水尺，转身去招呼新客。',
        '我瞄了眼码头卸货竹签，顺手替相熟脚头指了条近道，白落一壶好酒钱。',
        '茶寮午后清闲，我半闭着眼听完两桌米价闲话，转手卖与粮行跑街小厮。',
        '我替不识字的船工念完家书，顺带换得半句上游水情，账面铜钱稳步添增。',
      ],
      silent_miss: [
        '茶客嘈杂，我随口替那面生账房引荐了暗港空船收下牙钱，并未多问他袖底藏着的官封腰牌。',
      ],
    },
    ferry: {
      normal: [
        '平水顺风，我斜倚木橹轻推三下便将满船挑夫稳稳送抵对岸，船资入袋轻快自如。',
        '我借着早潮回流一篙点开船头，不用费半点蛮力便贴稳了南岸石埠。',
        '秋水澄平，我一面哼着船歌一面替过江货担压平吃水，来回两趟铜钱满把。',
        '我熟门熟路绕开浅滩泥沙，半个时辰连渡三拨赶集乡民，衣角未沾半滴水花。',
        '微雨里我稳扶铁木舵杆，任凭细浪轻拍樟木船帮，收拢跳板时神清气闲。',
      ],
      silent_miss: [
        '暮雨迷蒙，我照常收下双倍船资将那口沉重木箱渡过南岸，懒得低头去嗅箱缝渗出的硝磺味。',
      ],
    },
  });

  return {
    PRELUDE_TRACES,
    OPENING_DILEMMAS,
    LOCATIONS,
    SENSORY_LEADS,
    DWELL_WARNING_LEADS,
    URGENT_MANEUVER_LEADS,
    LENS_CLAUSES,
    ILLUSION_CLAUSES,
    INSPECT_TARGETS,
    FATED_NPCS_DATA,
    WILD_SKILL_TEMPLATES,
    ORTHODOX_SKILLS,
    OPERATORS_CATALOG,
    FAST_TRACK_TEXTS,
  };
});
