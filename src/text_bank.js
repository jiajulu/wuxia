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
      prompt: '早年在家乡谋生，我落下了哪门子底子？',
      choices: [
        { id: 'trace_tracker', label: '拉纤苦力（筋骨 +1）', desc: '常年背纤顶着急流走，身板结实，气血上限更高。', delta: { jingu: 1 } },
        { id: 'trace_herb_sieve', label: '药铺学徒（灵觉 +1）', desc: '整天分拣草药辨气味，眼神和鼻子比常人更灵。', delta: { lingjue: 1 } },
        { id: 'trace_teahouse_eye', label: '茶馆跑堂（灵觉 +1）', desc: '见惯了三教九流的脸色，擅长听话音、看破绽。', delta: { lingjue: 1 } },
        { id: 'trace_shrine_copy', label: '破庙抄书（定力 +1）', desc: '冷夜里静坐抄书练出了定力，心神稳、能装更多技艺。', delta: { dingli: 1 } },
      ],
    },
    {
      step: 2,
      prompt: '离乡南下青溪渡前，我还经历过一桩变故：',
      choices: [
        { id: 'trace_night_granary', label: '雨夜守仓（定力 +1）', desc: '独自拎着木棍守了一夜粮仓，遇事不慌，心神更稳。', delta: { dingli: 1 } },
        { id: 'trace_bellows_boy', label: '铁铺拉风箱（筋骨 +1）', desc: '替老铁匠拉过半年风箱，两臂有力，扛打耐摔。', delta: { jingu: 1 } },
        { id: 'trace_watch_bell', label: '夜里听风放哨（灵觉 +1）', desc: '乱兵过境时躲在芦苇荡听脚步，耳目格外机警。', delta: { lingjue: 1 } },
        { id: 'trace_ferry_rope', label: '洪水夜死拽船绳（筋骨+1 定力+1 灵觉-1）', desc: '拼命拽住渡船练出一身蛮劲和狠心，只是行事略显糙直。', delta: { jingu: 1, dingli: 1, lingjue: -1 } },
      ],
    },
  ]);

  const OPENING_DILEMMAS = Object.freeze([
    {
      id: 'rain_ferry_sprain',
      title: '包袱落水 · 扭伤困渡',
      minWen: 42,
      maxWen: 50,
      hpLoss: 14,
      stamina: 6,
      packItems: [
        { id: 'blurred_letter', name: '泡糊的投亲信', category: 'keepsake', desc: '江水泡糊字迹的半封家信，留作念想' },
      ],
      pendantItems: [],
      openingProse: '昨晚渡船遇大风，我的包袱掉进江里，浑身上下只剩四十多文湿铜钱。偏偏右脚踝扭伤肿痛，上游又出了命案，衙门拉绳封渡 3 天，得先在青溪渡设法活下去。',
    },
    {
      id: 'friend_debt_note',
      title: '替友背债 · 旧尺护身',
      minWen: 44,
      maxWen: 50,
      hpLoss: 10,
      stamina: 6,
      packItems: [
        { id: 'debt_slip', name: '百文旧欠条', category: 'keepsake', desc: '同乡临终塞来的欠条，红手印还很刺眼' },
      ],
      pendantItems: [
        { id: 'chipped_ruler', name: '崩口旧铁尺', category: 'weapon', maxLoad: 16, edge_wear: 68, desc: '生锈的旧铁尺，承重 16，勉强能挡一棍（磨损偏高）' },
      ],
      openingProse: '同乡病逝前塞给我一把旧铁尺和一张欠条。我在河岸滑倒扭伤了右脚踝，抬头看见衙门因为命案封渡 3 天，茶馆屋檐下已有两个地痞盯上了我的钱袋。',
    },
    {
      id: 'damp_herb_basket',
      title: '草药受潮 · 缺钱治伤',
      minWen: 42,
      maxWen: 48,
      hpLoss: 8,
      stamina: 7,
      packItems: [
        { id: 'damp_chuanxiong', name: '受潮川芎半束', category: 'material', sellWen: 35, desc: '淋了雨的川芎药材，可在【行囊】里卖掉换 35 文救急' },
      ],
      pendantItems: [],
      openingProse: '我护着半束川芎药材蹚水上岸，不小心踩空扭伤了右脚踝。差役封锁了所有渡船 3 天，背篓里的药材快发霉了，手头只有四十多文钱，得赶紧治伤谋生。',
    },
    {
      id: 'broken_oar_refugee',
      title: '小船撞碎 · 干粮救急',
      minWen: 42,
      maxWen: 46,
      hpLoss: 12,
      stamina: 6,
      packItems: [
        { id: 'coarse_cake', name: '糙米干粮饼', category: 'pack_food', staminaGain: 3, desc: '油纸包好的干粮饼，在【行囊】里吃掉可恢复 3 点精力' },
      ],
      pendantItems: [],
      openingProse: '破小船撞碎在青溪浅滩，我一瘸一拐爬上石阶，右脚踝肿得生疼。渡口贴着封航 3 天的告示，怀里只剩四十多文铜钱和半块干粮饼，得先找条活路。',
    },
  ]);

  const LOCATIONS = Object.freeze({
    dock: {
      id: 'dock',
      name: '临江窄栈码头',
      shortName: '窄栈码头',
      sceneArea: 0, // village.png dock & bridge
      whatToDo: '武艺交手 · 渡口撑船 · 扛包赚钱',
      atmosphere: '封渡麻绳拦住江面，木栈板被雨水打得湿滑，差役、船家和扛包苦力挤在岸边。',
      nightOpen: true,
      primaryDomains: ['martial', 'ferry'],
    },
    herb_hut: {
      id: 'herb_hut',
      name: '后巷破药庐',
      shortName: '后巷药庐',
      sceneArea: 1, // places.png bamboo courtyard
      whatToDo: '看病救人 · 买药治伤 · 拜孙百草学医',
      atmosphere: '矮墙小院里飘着浓浓的草药苦味，竹匾上晒着药材，老郎中孙百草正在屋里坐诊。',
      nightOpen: true,
      primaryDomains: ['medicine'],
    },
    smithy: {
      id: 'smithy',
      name: '河滩铁匠棚',
      shortName: '河滩铁棚',
      sceneArea: 3, // places.png fiery stronghold
      whatToDo: '打铁修刀 · 锻造利器 · 拜铁胡子学艺',
      atmosphere: '炉火烧得通红，铁锤敲在铁砧上叮当乱响，断指铁匠铁胡子正在炉边忙活。',
      nightOpen: true,
      primaryDomains: ['smith'],
    },
    teahouse: {
      id: 'teahouse',
      name: '渡口茶寮',
      shortName: '渡口茶寮',
      sceneArea: 0, // village.png warm teahouse view
      whatToDo: '打听消息 · 多方调停 · 拜捕快赵四学盘道',
      atmosphere: '几张木桌坐满了被封渡困住的客商、差役和闲汉，到处都在议论上游命案和水路消息。',
      nightOpen: true,
      primaryDomains: ['intel'],
    },
    reed_market: {
      id: 'reed_market',
      name: '夜半芦苇暗市',
      shortName: '芦苇暗市',
      sceneArea: 2, // places.png misty waterside
      whatToDo: '夜探暗市 · 私货周旋 · 险滩暗斗',
      atmosphere: '半人高的芦苇丛里藏着几条黑篷小船，买卖私货和探听黑道消息的人都在这里碰头。',
      nightOpen: true,
      nightPreferred: true,
      primaryDomains: ['intel', 'martial', 'ferry'],
    },
  });

  // 80 core sensory leads (4 seasons × 4 timeBands × 5 nodes) + 8 dwell-warning leads + 6 urgent leads = 94 leads
  const BASE_SENSORY_LEADS = [
    // AUTUMN (20)
    { id: 'sl_aut_mor_dock', season: 'autumn', timeBand: 'morning', node: 'dock', cadence: 'scene', text: '清晨江雾漫过封渡麻绳，湿木板踩上去吱呀作响。' },
    { id: 'sl_aut_noo_dock', season: 'autumn', timeBand: 'noon', node: 'dock', cadence: 'action', text: '我站在码头木栈边拢了拢衣裳，看着浑黄的秋水打着旋儿往下流。' },
    { id: 'sl_aut_dus_dock', season: 'autumn', timeBand: 'dusk', node: 'dock', cadence: 'sound', text: '傍晚雨声淅沥，几艘空货船撞在木桩上发出闷响。' },
    { id: 'sl_aut_nig_dock', season: 'autumn', timeBand: 'night', node: 'dock', cadence: 'speech', text: '“封江期间闲人莫近船头！”巡夜差役喊了一嗓子，灯笼火光扫过黑水面。' },

    { id: 'sl_aut_mor_herb', season: 'autumn', timeBand: 'morning', node: 'herb_hut', cadence: 'sound', text: '药碾子碾碎草药的声响传出巷口，一股清苦药香钻进鼻子。' },
    { id: 'sl_aut_noo_herb', season: 'autumn', timeBand: 'noon', node: 'herb_hut', cadence: 'scene', text: '秋雨刚停，药庐屋檐下挂着的干艾草还在往下滴水。' },
    { id: 'sl_aut_dus_herb', season: 'autumn', timeBand: 'dusk', node: 'herb_hut', cadence: 'action', text: '我迈过药庐积水的青石门槛，鞋底沾了两片晒干的药叶。' },
    { id: 'sl_aut_nig_herb', season: 'autumn', timeBand: 'night', node: 'herb_hut', cadence: 'sound', text: '砂锅里的药汤在炭火上咕嘟轻响，盖过了墙角的秋虫叫声。' },

    { id: 'sl_aut_mor_smit', season: 'autumn', timeBand: 'morning', node: 'smithy', cadence: 'scene', text: '河滩碎石上挂着白霜，铁匠棚的炭炉刚升起一股黑烟。' },
    { id: 'sl_aut_noo_smit', season: 'autumn', timeBand: 'noon', node: 'smithy', cadence: 'sound', text: '叮当锤声震落棚顶雨水，通红的铁屑掉在湿地上冒起白烟。' },
    { id: 'sl_aut_dus_smit', season: 'autumn', timeBand: 'dusk', node: 'smithy', cadence: 'action', text: '我凑近炉火烤了烤发凉的双手，空气里满是木炭和生铁味。' },
    { id: 'sl_aut_nig_smit', season: 'autumn', timeBand: 'night', node: 'smithy', cadence: 'scene', text: '夜雨敲打芦席棚顶，冷水桶里映着炭炉暗红的火光。' },

    { id: 'sl_aut_mor_teah', season: 'autumn', timeBand: 'morning', node: 'teahouse', cadence: 'speech', text: '“早茶热面刚出锅嘞——”伙计招呼着客人，热气飘出茶馆竹帘。' },
    { id: 'sl_aut_noo_teah', season: 'autumn', timeBand: 'noon', node: 'teahouse', cadence: 'action', text: '我找了张靠边的木凳坐下，听邻桌客商抱怨封渡耽误了生意。' },
    { id: 'sl_aut_dus_teah', season: 'autumn', timeBand: 'dusk', node: 'teahouse', cadence: 'scene', text: '屋檐雨水顺着油纸伞往下淌，桌上粗瓷碗里的热茶冒着白气。' },
    { id: 'sl_aut_nig_teah', season: 'autumn', timeBand: 'night', node: 'teahouse', cadence: 'sound', text: '掌柜在柜台后拨着算盘，几盏油灯被江风吹得忽明忽暗。' },

    { id: 'sl_aut_mor_reed', season: 'autumn', timeBand: 'morning', node: 'reed_market', cadence: 'scene', text: '天刚蒙蒙亮，芦苇荡里白雾弥漫，昨夜私船留下的水痕已经散了。' },
    { id: 'sl_aut_noo_reed', season: 'autumn', timeBand: 'noon', node: 'reed_market', cadence: 'action', text: '我拨开半人高的芦苇，看见泥滩上一串脚印直通暗港。' },
    { id: 'sl_aut_dus_reed', season: 'autumn', timeBand: 'dusk', node: 'reed_market', cadence: 'sound', text: '水鸟扑棱着翅膀飞过苇梢，芦苇深处传来两声试探的竹梆响。' },
    { id: 'sl_aut_nig_reed', season: 'autumn', timeBand: 'night', node: 'reed_market', cadence: 'action', text: '我放轻脚步踩进浅滩，远处黑篷船尾亮着一盏小小的遮光风灯。' },

    // WINTER (20)
    { id: 'sl_win_mor_dock', season: 'winter', timeBand: 'morning', node: 'dock', cadence: 'scene', text: '北风刮过结霜的跳板，江边碎冰撞在木桩上泛着冷光。' },
    { id: 'sl_win_noo_dock', season: 'winter', timeBand: 'noon', node: 'dock', cadence: 'action', text: '我哈出一口白气揣紧袖口，看着渡船在寒江里慢慢掉头。' },
    { id: 'sl_win_dus_dock', season: 'winter', timeBand: 'dusk', node: 'dock', cadence: 'sound', text: '寒风呼呼吹过空荡荡的码头，缆绳冻得硬邦邦的。' },
    { id: 'sl_win_nig_dock', season: 'winter', timeBand: 'night', node: 'dock', cadence: 'scene', text: '薄雪盖住船篷，码头桅杆上的灯笼在寒夜里晃出一团微光。' },

    { id: 'sl_win_mor_herb', season: 'winter', timeBand: 'morning', node: 'herb_hut', cadence: 'action', text: '我掀开药庐厚棉帘，一股干姜热药汤的暖气迎面扑来。' },
    { id: 'sl_win_noo_herb', season: 'winter', timeBand: 'noon', node: 'herb_hut', cadence: 'sound', text: '药杵一下下砸在石臼里，冻硬的药块被捣得清脆作响。' },
    { id: 'sl_win_dus_herb', season: 'winter', timeBand: 'dusk', node: 'herb_hut', cadence: 'scene', text: '暮雪压弯了后巷竹枝，药柜抽屉上的白纸标签在灯下清清楚楚。' },
    { id: 'sl_win_nig_herb', season: 'winter', timeBand: 'night', node: 'herb_hut', cadence: 'speech', text: '“受了风寒千万别碰冷水！”药庐里传出一句叮嘱，很快又安静下来。' },

    { id: 'sl_win_mor_smit', season: 'winter', timeBand: 'morning', node: 'smithy', cadence: 'sound', text: '风箱拉得呼呼作响，大冷天里只有铁匠炉边暖和得像夏天。' },
    { id: 'sl_win_noo_smit', season: 'winter', timeBand: 'noon', node: 'smithy', cadence: 'scene', text: '雪花落上滚烫铁砧瞬间化成白气，铁锤起落一刻不停。' },
    { id: 'sl_win_dus_smit', season: 'winter', timeBand: 'dusk', node: 'smithy', cadence: 'action', text: '我站在炉火避风处取暖，看通红的刀坯映亮半片河滩。' },
    { id: 'sl_win_nig_smit', season: 'winter', timeBand: 'night', node: 'smithy', cadence: 'sound', text: '刺啦一声热铁浸入冷水，白雾腾起老高。' },

    { id: 'sl_win_mor_teah', season: 'winter', timeBand: 'morning', node: 'teahouse', cadence: 'scene', text: '茶寮四面挂上了挡风草帘，大铜壶嘴直冒滚烫白气。' },
    { id: 'sl_win_noo_teah', season: 'winter', timeBand: 'noon', node: 'teahouse', cadence: 'speech', text: '“北边粮价炭价又涨了……”角落里的皮袄客压低声音跟同伴交谈。' },
    { id: 'sl_win_dus_teah', season: 'winter', timeBand: 'dusk', node: 'teahouse', cadence: 'action', text: '我捧着热茶碗暖手，听门外北风吹得招牌哗啦响。' },
    { id: 'sl_win_nig_teah', season: 'winter', timeBand: 'night', node: 'teahouse', cadence: 'sound', text: '炭盆里的柴火噼啪一响，几个挑夫拍掉肩上雪花挤进屋里。' },

    { id: 'sl_win_mor_reed', season: 'winter', timeBand: 'morning', node: 'reed_market', cadence: 'scene', text: '枯芦苇冻在薄冰里，滩头只剩几串匆忙离开的脚印。' },
    { id: 'sl_win_noo_reed', season: 'winter', timeBand: 'noon', node: 'reed_market', cadence: 'sound', text: '干芦叶被寒风吹得沙沙直响，大白天四下不见人影。' },
    { id: 'sl_win_dus_reed', season: 'winter', timeBand: 'dusk', node: 'reed_market', cadence: 'action', text: '我猫腰穿过枯苇丛，看见远处暗湾已有黑篷船悄悄下锚。' },
    { id: 'sl_win_nig_reed', season: 'winter', timeBand: 'night', node: 'reed_market', cadence: 'speech', text: '“先验三成货，剩下的银子船上结。”芦苇深处飘来半句低语。' },

    // SPRING (20)
    { id: 'sl_spr_mor_dock', season: 'spring', timeBand: 'morning', node: 'dock', cadence: 'scene', text: '春水初涨，江面清亮了不少，木栈下漂着几根新绿柳枝。' },
    { id: 'sl_spr_noo_dock', season: 'spring', timeBand: 'noon', node: 'dock', cadence: 'sound', text: '船家竹篙点在石阶上笃笃作响，水鸟贴着船帆飞向对岸。' },
    { id: 'sl_spr_dus_dock', season: 'spring', timeBand: 'dusk', node: 'dock', cadence: 'action', text: '我踏着微湿的石阶走到江边，晚霞把整座码头染成金红色。' },
    { id: 'sl_spr_nig_dock', season: 'spring', timeBand: 'night', node: 'dock', cadence: 'scene', text: '春夜薄雾轻飘，江心渔火和岸边灯笼遥遥相对。' },

    { id: 'sl_spr_mor_herb', season: 'spring', timeBand: 'morning', node: 'herb_hut', cadence: 'action', text: '我推开药庐竹门，看见院里摊满了刚采回来的鲜草药。' },
    { id: 'sl_spr_noo_herb', season: 'spring', timeBand: 'noon', node: 'herb_hut', cadence: 'scene', text: '春光斜照进小院，竹筛里的白芍药片切得整整齐齐。' },
    { id: 'sl_spr_dus_herb', season: 'spring', timeBand: 'dusk', node: 'herb_hut', cadence: 'sound', text: '包药纸沙沙作响，巷口不时有来看病的街坊走过。' },
    { id: 'sl_spr_nig_herb', season: 'spring', timeBand: 'night', node: 'herb_hut', cadence: 'scene', text: '春雨润湿后巷石板，药庐窗纸透出温暖的黄灯影。' },

    { id: 'sl_spr_mor_smit', season: 'spring', timeBand: 'morning', node: 'smithy', cadence: 'sound', text: '清脆的打铁声传遍河滩，新打好的农具和腰刀并排摆在木架上。' },
    { id: 'sl_spr_noo_smit', season: 'spring', timeBand: 'noon', node: 'smithy', cadence: 'action', text: '我避开飞溅的火星站稳，看炉中青红火苗随风箱稳稳跳动。' },
    { id: 'sl_spr_dus_smit', season: 'spring', timeBand: 'dusk', node: 'smithy', cadence: 'scene', text: '河滩天色渐暗，磨得发亮的铁砧映出天边晚霞。' },
    { id: 'sl_spr_nig_smit', season: 'spring', timeBand: 'night', node: 'smithy', cadence: 'action', text: '我走近还带着余温的炭炉，闻到松木炭混着刀油的气味。' },

    { id: 'sl_spr_mor_teah', season: 'spring', timeBand: 'morning', node: 'teahouse', cadence: 'scene', text: '雨后初晴，茶馆木桌擦得干干净净，碗里泡着新采的春茶。' },
    { id: 'sl_spr_noo_teah', season: 'spring', timeBand: 'noon', node: 'teahouse', cadence: 'sound', text: '茶馆里热闹非凡，脚夫歇担声和铜钱落柜声混成一片。' },
    { id: 'sl_spr_dus_teah', season: 'spring', timeBand: 'dusk', node: 'teahouse', cadence: 'speech', text: '“开春水急，水底暗礁最容易撞坏船底……”老船工喝着茶叹气。' },
    { id: 'sl_spr_nig_teah', season: 'spring', timeBand: 'night', node: 'teahouse', cadence: 'action', text: '我靠在茶馆木柱边望向暗巷，几个劲装汉子正压低斗笠匆匆走过。' },

    { id: 'sl_spr_mor_reed', season: 'spring', timeBand: 'morning', node: 'reed_market', cadence: 'scene', text: '嫩绿的芦苇芽钻出河泥，浅湾水面上漂着两张包货油纸。' },
    { id: 'sl_spr_noo_reed', season: 'spring', timeBand: 'noon', node: 'reed_market', cadence: 'sound', text: '河滩蛙鸣一片，刚好掩住了芦苇深处竹篙划水的轻响。' },
    { id: 'sl_spr_dus_reed', season: 'spring', timeBand: 'dusk', node: 'reed_market', cadence: 'action', text: '我顺着被踩弯的青苇摸向河湾，潮气打湿了半截裤腿。' },
    { id: 'sl_spr_nig_reed', season: 'spring', timeBand: 'night', node: 'reed_market', cadence: 'sound', text: '三长一短的竹哨声贴着水面传开，芦苇丛里亮起一点微光。' },

    // SUMMER (20)
    { id: 'sl_sum_mor_dock', season: 'summer', timeBand: 'morning', node: 'dock', cadence: 'scene', text: '大清早暑气未起，涨高的江水已经漫上了码头底层石阶。' },
    { id: 'sl_sum_noo_dock', season: 'summer', timeBand: 'noon', node: 'dock', cadence: 'action', text: '我擦了把汗踏上发烫的木栈板，日头晒得船面桐油味直冲鼻子。' },
    { id: 'sl_sum_dus_dock', season: 'summer', timeBand: 'dusk', node: 'dock', cadence: 'sound', text: '江北黑云里闷雷滚滚，回港渡船都在抢着栓紧缆绳。' },
    { id: 'sl_sum_nig_dock', season: 'summer', timeBand: 'night', node: 'dock', cadence: 'scene', text: '夏夜闷热无风，江面飘着水汽，远近船灯轻轻摇晃。' },

    { id: 'sl_sum_mor_herb', season: 'summer', timeBand: 'morning', node: 'herb_hut', cadence: 'scene', text: '药庐门前摆出了消暑凉茶桶，讨药的扛包苦力排到了巷口。' },
    { id: 'sl_sum_noo_herb', season: 'summer', timeBand: 'noon', node: 'herb_hut', cadence: 'sound', text: '院外蝉鸣声一片，阴凉屋里药碾滚动的声音格外清楚。' },
    { id: 'sl_sum_dus_herb', season: 'summer', timeBand: 'dusk', node: 'herb_hut', cadence: 'action', text: '我挥开飞虫走进药庐，看见竹榻边放着刚换下来的止血布条。' },
    { id: 'sl_sum_nig_herb', season: 'summer', timeBand: 'night', node: 'herb_hut', cadence: 'speech', text: '“大热天受了暑湿，切忌乱吃猛药——”屋里传来孙百草的叮嘱声。' },

    { id: 'sl_sum_mor_smit', season: 'summer', timeBand: 'morning', node: 'smithy', cadence: 'action', text: '趁着早凉炉火已烧得通红，我刚走近三步就觉得热浪扑脸。' },
    { id: 'sl_sum_noo_smit', season: 'summer', timeBand: 'noon', node: 'smithy', cadence: 'scene', text: '大日头加上红炭炉，晒得河滩石子发烫，连野狗都躲在树荫下吐舌头。' },
    { id: 'sl_sum_dus_smit', season: 'summer', timeBand: 'dusk', node: 'smithy', cadence: 'sound', text: '阵雨砸在棚顶噼啪乱响，炉膛火光把雨幕映得通红。' },
    { id: 'sl_sum_nig_smit', season: 'summer', timeBand: 'night', node: 'smithy', cadence: 'scene', text: '闪电划过夜空，铁架上挂着的刀坯映出一道寒光。' },

    { id: 'sl_sum_mor_teah', season: 'summer', timeBand: 'morning', node: 'teahouse', cadence: 'sound', text: '竹帘拍打门框脆响，早起的客商正抢着坐临江吹风的好位置。' },
    { id: 'sl_sum_noo_teah', season: 'summer', timeBand: 'noon', node: 'teahouse', cadence: 'action', text: '我端起凉茶一口喝干，听四面桌客摇着蒲扇聊南北水路近况。' },
    { id: 'sl_sum_dus_teah', season: 'summer', timeBand: 'dusk', node: 'teahouse', cadence: 'scene', text: '乌云压低了茶馆旗幡，空气闷湿得快要下雨。' },
    { id: 'sl_sum_nig_teah', season: 'summer', timeBand: 'night', node: 'teahouse', cadence: 'speech', text: '“这种闷雷夜，水湾里指不定藏着多少私货船……”茶客低声笑道。' },

    { id: 'sl_sum_mor_reed', season: 'summer', timeBand: 'morning', node: 'reed_market', cadence: 'scene', text: '夏天青芦苇长得比人还高，水雾里隔着几步就看不清船影。' },
    { id: 'sl_sum_noo_reed', season: 'summer', timeBand: 'noon', node: 'reed_market', cadence: 'action', text: '我拨开茂密芦苇，看见水边暗桩上留着新拴船绳的勒痕。' },
    { id: 'sl_sum_dus_reed', season: 'summer', timeBand: 'dusk', node: 'reed_market', cadence: 'sound', text: '涨潮江水涌进芦苇荡哗哗作响，几个人影正忙着加固船绳。' },
    { id: 'sl_sum_nig_reed', season: 'summer', timeBand: 'night', node: 'reed_market', cadence: 'scene', text: '萤火虫在芦花间一闪一闪，黑篷船装满了重货，吃水极深。' },
  ];

  const DWELL_WARNING_LEADS = [
    { id: 'dw_warn_dusk_1', timeBand: 'dusk', cadence: 'scene', text: '日头偏西，茶馆伙计已经点起油灯，这个时辰快要过去了。' },
    { id: 'dw_warn_dusk_2', timeBand: 'dusk', cadence: 'sound', text: '远处县城传来换更鼓声，天色眼看就要暗下来。' },
    { id: 'dw_warn_night_1', timeBand: 'night', cadence: 'scene', text: '灯笼里的油烧下去一截，夜色越来越深，快要换更了。' },
    { id: 'dw_warn_night_2', timeBand: 'night', cadence: 'sound', text: '打更梆子声敲过巷口，这一时辰的空闲快用完了。' },
    { id: 'dw_warn_morn_1', timeBand: 'morning', cadence: 'scene', text: '江面晨雾渐渐散尽，日头越升越高，快到晌午了。' },
    { id: 'dw_warn_morn_2', timeBand: 'morning', cadence: 'action', text: '我抬头看了一眼桅杆影子，早市的热闹劲儿正往正午转去。' },
    { id: 'dw_warn_noon_1', timeBand: 'noon', cadence: 'scene', text: '日头偏过屋脊，地上的影子拉长了一截，快转入傍晚了。' },
    { id: 'dw_warn_noon_2', timeBand: 'noon', cadence: 'action', text: '我揉了揉走酸的小腿，再多逛两步就要进到下一个时辰了。' },
  ];

  const URGENT_MANEUVER_LEADS = [
    { id: 'urg_lead_1', cadence: 'action', text: '眼下事情紧急，我顾不上闲看街景，加快脚步直奔目标。' },
    { id: 'urg_lead_2', cadence: 'sound', text: '急促脚步踩过水洼，时间紧迫，半点耽误不得。' },
    { id: 'urg_lead_3', cadence: 'scene', text: '码头差役马上就要换岗，四周气氛绷得紧紧的。' },
    { id: 'urg_lead_4', cadence: 'action', text: '我深吸一口气定住心神，准备动手办正事。' },
    { id: 'urg_lead_5', cadence: 'sound', text: '江浪拍岸声越来越急，容不得半点犹豫。' },
    { id: 'urg_lead_6', cadence: 'scene', text: '乌云压低江面，四周目光交错，正是当机立断的时候。' },
  ];

  const SENSORY_LEADS = Object.freeze([
    ...BASE_SENSORY_LEADS,
    ...DWELL_WARNING_LEADS,
    ...URGENT_MANEUVER_LEADS,
  ]);

  /**
   * 54 Domain Lens Clauses (4 sample domains × 12 + 6 ferry) + 16 Disguise Illusion Clauses
   */
  const LENS_CLAUSES = Object.freeze({
    martial: [
      { id: 'lc_mar_01', tag: 'right_saber_callus', cadence: 'action', text: '【武艺看破】他右手虎口结着厚茧，一看就是常年用重刀猛劈的路数。' },
      { id: 'lc_mar_02', tag: 'sunken_stance', cadence: 'scene', text: '【武艺看破】这汉子看似懒散靠着木柱，脚跟却微微抬起，随时能扑上来动手。' },
      { id: 'lc_mar_03', tag: 'short_breath_flaw', cadence: 'sound', text: '【武艺看破】他换气时左肋发紧，显然有旧伤，往左转身防守必定慢半拍。' },
      { id: 'lc_mar_04', tag: 'hidden_wrist_dart', cadence: 'scene', text: '【武艺看破】他左袖口沉甸甸下垂，手腕里多半藏着短刺或暗器。' },
      { id: 'lc_mar_05', tag: 'narrow_footwork', cadence: 'action', text: '【武艺看破】他踩湿木板的步子极稳极窄，是个习惯在船头窄处搏命的水路好手。' },
      { id: 'lc_mar_06', tag: 'overextended_shoulder', cadence: 'scene', text: '【武艺看破】这人右肩高耸蓄着蛮力，一上来八成就是劈头猛攻。' },
      { id: 'lc_mar_07', tag: 'calm_veteran_gaze', cadence: 'scene', text: '【武艺看破】他眼睛不看我的刀尖，只盯着我肩膀动向，是个擅长格挡反击的老手。' },
      { id: 'lc_mar_08', tag: 'trembling_fingers', cadence: 'action', text: '【武艺看破】他握刀柄的手指发白微抖，外强中干，底气已经虚了。' },
      { id: 'lc_mar_09', tag: 'feint_habit', cadence: 'scene', text: '【武艺看破】他前脚掌不停点地试探，多半想用虚晃假招骗我先防御。' },
      { id: 'lc_mar_10', tag: 'heavy_cleaver_reach', cadence: 'scene', text: '【武艺看破】他那把厚背大刀分量极沉，贴身缠斗转不开身，拉开中距离最凶。' },
      { id: 'lc_mar_11', tag: 'collar_blood_rust', cadence: 'scene', text: '【武艺看破】他衣领内侧沾着没洗净的暗红血迹，昨晚肯定刚跟人动过刀子。' },
      { id: 'lc_mar_12', tag: 'retreat_awareness', cadence: 'action', text: '【武艺看破】他每走一步都留着跳水或掀桌挡路的后手，绝不肯死拼到底。' },
    ],
    medicine: [
      { id: 'lc_med_01', tag: 'lung_fire_trauma', cadence: 'sound', text: '【医术看破】他呼气末尾带着干涩杂音，肺里压着好几年的燥烈药伤。' },
      { id: 'lc_med_02', tag: 'puffer_cyanosis', cadence: 'scene', text: '【医术看破】病人虽然脸红发烧，指甲盖却泛着青紫，绝不是普通风寒，而是食物中毒。' },
      { id: 'lc_med_03', tag: 'aconite_stiff_tongue', cadence: 'sound', text: '【医术看破】他咽口水时舌根发麻发硬，显然是吃错了乌头一类的烈性麻药。' },
      { id: 'lc_med_04', tag: 'cold_damp_marrow', cadence: 'scene', text: '【医术看破】他膝盖青筋盘结，这是常年泡冷卤水落下的入骨寒毒。' },
      { id: 'lc_med_05', tag: 'fake_blood_resin', cadence: 'action', text: '【医术看破】我捻起一点药粉闻了闻，里面掺着红砖灰和松香臭味，是骗人的假药。' },
      { id: 'lc_med_06', tag: 'internal_shock_corpse', cadence: 'scene', text: '【医术看破】尸体口鼻没有呛水泥沙，心口肋下却有一块紫黑淤血，是死后才被推下水的。' },
      { id: 'lc_med_07', tag: 'gu_parasite_eyelid', cadence: 'scene', text: '【医术看破】这外乡脚夫眼白深处有两条紫黑细丝，看着像闹肚子，底下其实藏着南疆蛊毒！' },
      { id: 'lc_med_08', tag: 'knockout_wine_dregs', cadence: 'action', text: '【医术看破】酒碗底飘着一股甜腻怪味，烈酒里被人下了蒙汗迷药。' },
      { id: 'lc_med_09', tag: 'mineral_water_ulcer', cadence: 'scene', text: '【医术看破】脚夫小腿烂疮边缘泛着铜绿色，是蹚了铜矿毒水染上的疮毒。' },
      { id: 'lc_med_10', tag: 'qi_stagnation_pulse', cadence: 'action', text: '【医术看破】他脖子侧面青筋急跳，强行催力已经伤到了心脉。' },
      { id: 'lc_med_11', tag: 'starvation_edema', cadence: 'scene', text: '【医术看破】他脸皮看着浮肿，按下去却半天弹不起来，其实是长期挨饿伤了脾胃。' },
      { id: 'lc_med_12', tag: 'hidden_suture_herb', cadence: 'action', text: '【医术看破】他袖口飘出新鲜三七止血药味，衣服底下肯定包着没愈合的刀伤。' },
    ],
    smith: [
      { id: 'lc_smi_01', tag: 'scabbard_wear_tilt', cadence: 'scene', text: '【铁匠看破】他刀鞘口磨偏了一道亮痕，里面的刀刃多半崩了口还没修。' },
      { id: 'lc_smi_02', tag: 'cold_shut_crack', cadence: 'sound', text: '【铁匠看破】弹一下刀背声音发闷，刀身里面藏着没打实的暗裂纹，硬拼几下必断！' },
      { id: 'lc_smi_03', tag: 'overquenched_brittle', cadence: 'scene', text: '【铁匠看破】这刀口亮得发贼，淬火太猛变脆了，碰上重兵器三招就折。' },
      { id: 'lc_smi_04', tag: 'smuggled_pig_iron', cadence: 'action', text: '【铁匠看破】麻袋边角蹭出了暗红铁锈粉，里面根本不是山货，而是违禁私铁！' },
      { id: 'lc_smi_05', tag: 'brass_spring_fatigue', cadence: 'sound', text: '【铁匠看破】铜锁弹簧声干涩发软，锁芯已经老化了一半，很容易拨开。' },
      { id: 'lc_smi_06', tag: 'rivet_looseness', cadence: 'scene', text: '【铁匠看破】船头铁箍的第三颗铆钉已经松脱，再遇大浪船帮准得散架。' },
      { id: 'lc_smi_07', tag: 'charcoal_sulfur_taint', cadence: 'action', text: '【铁匠看破】这批木炭混了刺鼻硫磺煤渣，拿去打铁只会把好钢烧脆。' },
      { id: 'lc_smi_08', tag: 'blood_groove_rust', cadence: 'scene', text: '【铁匠看破】短刺血槽里留着洗不掉的紫黑血锈，是杀过人的凶器。' },
      { id: 'lc_smi_09', tag: 'balanced_spine_craft', cadence: 'action', text: '【铁匠看破】这把旧铁尺重心稳在护手前两寸，原本是名匠打的好底子。' },
      { id: 'lc_smi_10', tag: 'forged_seal_chisel', cadence: 'scene', text: '【铁匠看破】器物底下的铁匠铺字号边缘有新刻痕，是后人私自改刻的假货。' },
      { id: 'lc_smi_11', tag: 'armor_piercing_awl', cadence: 'scene', text: '【铁匠看破】这三棱铁锥专门用来刺穿官兵皮甲，绝不是普通猎户的家伙。' },
      { id: 'lc_smi_12', tag: 'white_heat_phase', cadence: 'scene', text: '【铁匠看破】炉中铁坯刚从通红转成亮白，正是最吃锤的好火候。' },
    ],
    intel: [
      { id: 'lc_int_01', tag: 'post_road_red_mud', cadence: 'scene', text: '【眼力看破】他靴底沾着城南官驿特有的红泥，大拇指磨得油亮，是个常接私活的老差役。' },
      { id: 'lc_int_02', tag: 'coal_dust_cuff', cadence: 'scene', text: '【眼力看破】这绸衫掌柜袖口缝里嵌着黑铁末，背地里肯定在做私铁买卖。' },
      { id: 'lc_int_03', tag: 'inverted_coins_code', cadence: 'scene', text: '【眼力看破】桌上三枚铜钱反扣成品字形，正是水路帮派求买路平安的暗号。' },
      { id: 'lc_int_04', tag: 'fresh_ink_ledger', cadence: 'action', text: '【眼力看破】账本前几页纸都黄了，最后两行墨迹却还没干，明显是刚改过的假账。' },
      { id: 'lc_int_05', tag: 'heavy_hull_draft', cadence: 'scene', text: '【眼力看破】那条船嘴上说是空船，船身却压过了水线一大截，底舱肯定藏着重货或活人。' },
      { id: 'lc_int_06', tag: 'yamen_shift_fatigue', cadence: 'action', text: '【眼力看破】巡街差役哈欠连天、腰牌歪斜，傍晚换岗前正是盘查最松的时候。' },
      { id: 'lc_int_07', tag: 'forged_travel_pass', cadence: 'scene', text: '【眼力看破】那张路引上的红印浮在纸面上，是用萝卜私刻出来的假印。' },
      { id: 'lc_int_08', tag: 'desperate_merchant_tell', cadence: 'action', text: '【眼力看破】他嘴上拼命压价，手却一个劲摸怀里的路引，分明急着今晚脱手跑路。' },
      { id: 'lc_int_09', tag: 'river_bandit_tattoo', cadence: 'scene', text: '【眼力看破】那挑夫擦汗时手腕露出一角水纹刺青，其实是水匪派在岸上的眼线。' },
      { id: 'lc_int_10', tag: 'bribed_clerk_ring', cadence: 'scene', text: '【眼力看破】衙门文书小指上新戴的银戒指，跟盐贩子账房戴的一模一样。' },
      { id: 'lc_int_11', tag: 'panicked_pack_knot', cadence: 'scene', text: '【眼力看破】他背上包袱系成了死疙瘩，一看就是匆忙卷款逃跑的下人。' },
      { id: 'lc_int_12', tag: 'double_dealer_smirk', cadence: 'action', text: '【眼力看破】中间人转身时嘴角偷笑了一下，八成已经暗中收了对家的定金。' },
    ],
    ferry: [
      { id: 'lc_fer_01', tag: 'hidden_reef_eddy', cadence: 'scene', text: '【行船看破】江心看似平静的水面翻着三圈白沫，水底下肯定藏着撞船的尖暗礁。' },
      { id: 'lc_fer_02', tag: 'crosswind_surge', cadence: 'sound', text: '【行船看破】芦苇倒向跟水流相反，用不了一会儿就有横江大风吹过来。' },
      { id: 'lc_fer_03', tag: 'rudder_grain_strain', cadence: 'action', text: '【行船看破】手扶木舵能感觉到水底暗流正往南岸深沟猛拽。' },
      { id: 'lc_fer_04', tag: 'false_bilge_plank', cadence: 'scene', text: '【行船看破】船底中间两块木板油漆很新，下面藏着能躲两个人的隔水暗舱。' },
      { id: 'lc_fer_05', tag: 'slack_water_window', cadence: 'scene', text: '【行船看破】浪头比刚才矮了半寸，潮水换气的平缓窗口就在眼前。' },
      { id: 'lc_fer_06', tag: 'overloaded_bow', cadence: 'scene', text: '【行船看破】船头压得太沉、船尾翘起，迎浪硬冲准进水，必须斜着借水势走。' },
    ],
  });

  // 16 Disguise Illusion Clauses when target.disguise > observer.effectiveEye(domain)
  const ILLUSION_CLAUSES = Object.freeze({
    martial: [
      { id: 'il_mar_01', tag: 'illusion_ordinary_guard', cadence: 'scene', text: '这汉子穿着旧差服稳坐桌边，眼神冷厉，以我目前的武艺眼力还看不透他的深浅。' },
      { id: 'il_mar_02', tag: 'illusion_clumsy_drunk', cadence: 'scene', text: '那人满身酒气走路摇晃，瞧着只是个喝多了的普通路人。' },
      { id: 'il_mar_03', tag: 'illusion_frail_elder', cadence: 'scene', text: '老头弯着腰直咳嗽，瞧不出半点练家子的架势。' },
      { id: 'il_mar_04', tag: 'illusion_brash_brawler', cadence: 'scene', text: '这人敞着怀大呼小叫，看着像个只会使蛮力的粗人。' },
    ],
    medicine: [
      { id: 'il_med_01', tag: 'illusion_robust_vigor', cadence: 'scene', text: '我打量那差役，只觉得他嗓门洪亮、身体壮实，看不出有什么暗病。' },
      { id: 'il_med_02', tag: 'illusion_common_chill', cadence: 'scene', text: '病人额头发烫、流鼻涕，看着就像是淋雨得了普通感冒。' },
      { id: 'il_med_03', tag: 'illusion_summer_damp', cadence: 'scene', text: '那脚夫舌苔发黄、恶心想吐，看着跟寻常吃坏肚子没什么两样。' },
      { id: 'il_med_04', tag: 'illusion_pure_salve', cadence: 'scene', text: '纸包里的药粉红亮干净，肉眼瞧不出什么掺假毛病。' },
    ],
    smith: [
      { id: 'il_smi_01', tag: 'illusion_shiny_scabbard', cadence: 'scene', text: '他腰间佩刀鞘口锃亮、寒光逼人，外行瞧着像是一把毫无瑕疵的好刀。' },
      { id: 'il_smi_02', tag: 'illusion_heavy_iron', cadence: 'action', text: '刀身拿在手里沉甸甸的，除了刃口有点小卷边，瞧不出别的毛病。' },
      { id: 'il_smi_03', tag: 'illusion_solid_lock', cadence: 'scene', text: '船尾那把黄铜大锁严丝合缝，看着结实得很。' },
      { id: 'il_smi_04', tag: 'illusion_mirror_blade', cadence: 'scene', text: '刀面打磨得跟镜子一样亮，乍一看还以为是名匠精品。' },
    ],
    intel: [
      { id: 'il_int_01', tag: 'illusion_honest_trader', cadence: 'scene', text: '那掌柜满脸苦笑，账本摊在桌上大大方方，看着像个倒霉的老实生意人。' },
      { id: 'il_int_02', tag: 'illusion_empty_skiff', cadence: 'scene', text: '芦苇边拴着的黑篷船空空荡荡，船头只摆着破渔网，看不出异样。' },
      { id: 'il_int_03', tag: 'illusion_strict_patrol', cadence: 'scene', text: '渡口差役按刀站岗、眼神严厉，盘查看着毫无漏洞。' },
      { id: 'il_int_04', tag: 'illusion_casual_gossip', cadence: 'scene', text: '旁边几桌闲汉都在聊些家长里短，听不出什么有用的消息。' },
    ],
  });

  const INSPECT_TARGETS = Object.freeze({
    zhao_si_patrol: {
      id: 'zhao_si_patrol',
      name: '便衣捕快赵四',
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
      name: '北地绸衫崔掌柜',
      nodes: ['teahouse', 'reed_market'],
      npc_id: null,
      features: [
        { domain: 'intel', disguise: 5, true_clause_id: 'lc_int_02', illusion_clause_id: 'il_int_01' },
        { domain: 'smith', disguise: 6, true_clause_id: 'lc_smi_04', illusion_clause_id: 'il_smi_03' },
      ],
    },
    moored_black_barge: {
      id: 'moored_black_barge',
      name: '暗港黑篷货船',
      nodes: ['dock', 'reed_market'],
      npc_id: 'a_ruo',
      features: [
        { domain: 'ferry', disguise: 5, true_clause_id: 'lc_fer_04', illusion_clause_id: 'il_int_02' },
        { domain: 'intel', disguise: 6, true_clause_id: 'lc_int_05', illusion_clause_id: 'il_int_02' },
        { domain: 'smith', disguise: 6, true_clause_id: 'lc_smi_06', illusion_clause_id: 'il_smi_03' },
      ],
    },
  });

  const FATED_NPCS_DATA = Object.freeze({
    sun_baicao: {
      id: 'sun_baicao',
      name: '孙百草',
      title: '后巷老郎中',
      node: 'herb_hut',
      domain: 'medicine',
      intro: '头发花白的孙百草蹲在药臼旁挑拣草药，嘴硬心软，最看不起用假药害人的庸医。',
      imprint_tails: {
        high_positive: '孙百草把炉边温着的姜枣汤往我手边推了推：“能救下少东家说明眼力到了家，这双手好好留着救人。”',
        mixed_rival: '孙百草翻着旧医书瞥了我一眼，淡淡道：“医术既能救人也能害人，别把老夫教的本事走偏了。”',
        hostile: '孙百草重重锁上药柜抽屉，冷脸往门外一指：“我这小院容不下拿假药糊弄病人的庸医，请便吧！”',
        neutral: '孙百草凑在油灯下查看草药成色，头也没抬地忙着自己的活计。',
      },
    },
    tie_huzi: {
      id: 'tie_huzi',
      name: '铁胡子',
      title: '断指老铁匠',
      node: 'smithy',
      domain: 'smith',
      intro: '左手缺了半截小指的铁胡子光着膀子抡大锤，通红铁坯砸得火星四溅，为人大嗓门讲义气。',
      imprint_tails: {
        high_positive: '铁胡子拍了拍铁砧爽朗大笑：“好小子，听锤音就有几分火候了，炉底那块好铁留着给自家人试手！”',
        mixed_rival: '铁胡子扫了我腰间兵器一眼，提醒道：“打铁手艺是涨了，可刀太锋利也容易伤着自己。”',
        hostile: '铁胡子把大锤重重顿在铁砧上，冷冷背过身去：“坏了铁匠行规的人，别再踏进老子的棚子。”',
        neutral: '铁胡子拉着风箱呼呼作响，炉火映着他手上的旧伤疤。',
      },
    },
    zhao_si: {
      id: 'zhao_si',
      name: '赵四',
      title: '渡口老捕快',
      node: 'teahouse',
      domain: 'intel',
      intro: '穿着旧差服的捕快赵四坐在茶馆角落盘核桃，黑白两道的消息都门儿清。',
      imprint_tails: {
        high_positive: '赵四端起茶碗朝我挤了挤眼，低声道：“今晚傍晚换岗慢半刻钟，老弟办事记得把尾巴擦干净。”',
        mixed_rival: '赵四手指敲着刀鞘似笑非笑：“在青溪渡混饭吃可以，可别把衙门当傻子耍。”',
        hostile: '赵四一脚踢开脚边的破瓷碗，按住刀柄冷笑：“上次害老子挨板子的账，咱们早晚得算清楚。”',
        neutral: '赵四眯着眼喝了一口浓茶，眼神在过往行人身上扫来扫去。',
      },
    },
    a_ruo: {
      id: 'a_ruo',
      name: '阿箬',
      title: '渡口女船家',
      node: 'dock',
      domain: 'ferry',
      intro: '年轻船娘阿箬披着旧蓑衣蹲在船头补裂缝，水性极好，青溪渡的暗礁水路没有她不熟的。',
      imprint_tails: {
        high_positive: '阿箬掀开船舱木板，递给我半包干艾叶轻声说：“江边风冷，先下船舱避避风吧，有事尽管开口。”',
        mixed_rival: '阿箬握紧竹篙站在船头，望着急流认真道：“水路凶险不讲虚情，上了船就只认水性本事。”',
        hostile: '阿箬冷着脸解开船绳，一篙撑开渡船：“小船载不动不讲信义的人，另请高明吧。”',
        neutral: '阿箬抬头看了一眼阴沉天色，熟练地打了个防风船结。',
      },
    },
  });

  // Tier-0 Wild Skill Awakening Templates (0阶野路子初术：占 1 格心神槽，带 1 个小毛病)
  const WILD_SKILL_TEMPLATES = Object.freeze({
    martial: {
      template_id: 'wild_martial',
      domain: 'martial',
      default_name: '野路拼命刀',
      default_motto: '宁崩半寸刃，不退脚下一步',
      flaw_id: 'skewed_chip_edge',
      flaw_label: '发力伤刀',
      flaw_desc: '猛攻伤害 +4，但每次劈砍兵器磨损会更快一点',
      random_names: ['野路拼命刀', '窄栈拦江斩', '泥滩扑浪刀', '芦荡截风刺', '断绳狠柴刀'],
    },
    medicine: {
      template_id: 'wild_medicine',
      domain: 'medicine',
      default_name: '尝草辨毒手',
      default_motto: '百草尝遍苦辣，真假指下分明',
      flaw_id: 'parched_herb_stasis',
      flaw_label: '药性偏燥',
      flaw_desc: '试药排查准，但每次试药自己会受 2 点轻微药燥内伤',
      random_names: ['尝草辨毒手', '苦草试病方', '后巷摸骨法', '急火退烧散', '芦根救急方'],
    },
    smith: {
      template_id: 'wild_smith',
      domain: 'smith',
      default_name: '猛火乱锤功',
      default_motto: '生铁重锤猛打，烈火急烧见红',
      flaw_id: 'uneven_quench_shock',
      flaw_label: '火急震手',
      flaw_desc: '打铁进度涨得快，但每次催火风险额外 +3',
      random_names: ['猛火乱锤功', '河滩听铁锤', '红炭急淬手', '旧尺补刃法', '烈火开锋锤'],
    },
    ferry: {
      template_id: 'wild_ferry',
      domain: 'ferry',
      default_name: '顶浪抢滩篙',
      default_motto: '迎头硬顶三尺浪，擦礁抢渡过险滩',
      flaw_id: 'strained_oar_rib',
      flaw_label: '吃水偏猛',
      flaw_desc: '撑船推进快，但每次催船体承受风险额外 +3',
      random_names: ['顶浪抢滩篙', '芦湾斜橹手', '急流摸礁步', '夜雨顶风篙', '破浪一点竹'],
    },
    intel: {
      template_id: 'wild_intel',
      domain: 'intel',
      default_name: '茶馆听风耳',
      default_motto: '茶碗底下听真话，笑脸背后留心眼',
      flaw_id: 'loose_lip_ripple',
      flaw_label: '嘴快惹疑',
      flaw_desc: '探听把柄顺手，但二次倒卖消息更容易引人怀疑',
      random_names: ['茶馆听风耳', '芦荡探哨眼', '隔帘听步法', '酒桌套话术', '市井察言功'],
    },
  });

  /**
   * 8 Canonical Orthodox Skills + 1 Ferry Orthodox Skill
   */
  const ORTHODOX_SKILLS = Object.freeze({
    sk_fenshui_ci: {
      id: 'sk_fenshui_ci',
      name: '分水刺',
      domain: 'martial',
      sample_eight: true,
      teacher_npc: 'a_ruo',
      tuitionWen: 400,
      desc: '阿箬家传的水路贴身短兵技法。武艺眼力+2、交手威力提升，练到 2 阶领悟【顺势借力】。',
      unlock_op_at_tier2: 'OP-01',
    },
    sk_lanjiang_dao: {
      id: 'sk_lanjiang_dao',
      name: '拦江断浪刀',
      domain: 'martial',
      sample_eight: true,
      teacher_npc: 'tie_huzi',
      tuitionWen: 600,
      desc: '铁胡子传授的沉稳实战刀法。武艺眼力+2、攻守稳健，练到 2 阶领悟【孤注破釜】。',
      unlock_op_at_tier2: 'OP-04',
    },
    sk_qingnang_mai: {
      id: 'sk_qingnang_mai',
      name: '青囊脉案',
      domain: 'medicine',
      sample_eight: true,
      teacher_npc: 'sun_baicao',
      tuitionWen: 450,
      desc: '孙百草看家诊脉本领。医术眼力+2、能识破疑难伪症，练到 2 阶领悟【听微知著】。',
      unlock_op_at_tier2: 'OP-05',
    },
    sk_bencao_quyu: {
      id: 'sk_bencao_quyu',
      name: '本草祛瘀方',
      domain: 'medicine',
      sample_eight: true,
      teacher_npc: 'sun_baicao',
      tuitionWen: 550,
      desc: '正宗活血化瘀药方。医术眼力+2、擅长调理内伤，练到 2 阶领悟【顺势借力】。',
      unlock_op_at_tier2: 'OP-01',
    },
    sk_baiduan_xiuren: {
      id: 'sk_baiduan_xiuren',
      name: '百锻修刃术',
      domain: 'smith',
      sample_eight: true,
      teacher_npc: 'tie_huzi',
      tuitionWen: 500,
      desc: '正宗锻打修刀手艺。打铁眼力+2、能修好兵器暗伤，练到 2 阶领悟【孤注破釜】。',
      unlock_op_at_tier2: 'OP-04',
    },
    sk_tingfeng_bianhuo: {
      id: 'sk_tingfeng_bianhuo',
      name: '听风辨火诀',
      domain: 'smith',
      sample_eight: true,
      teacher_npc: 'tie_huzi',
      tuitionWen: 550,
      desc: '听风箱火色拿捏炉温的绝活。打铁眼力+2、控温更稳，练到 2 阶领悟【听微知著】。',
      unlock_op_at_tier2: 'OP-05',
    },
    sk_shijing_pandao: {
      id: 'sk_shijing_pandao',
      name: '市井盘道术',
      domain: 'intel',
      sample_eight: true,
      teacher_npc: 'zhao_si',
      tuitionWen: 450,
      desc: '赵四压箱底的茶桌调停手腕。周旋眼力+2、善于做局说和，练到 2 阶领悟【藏锋示弱】。',
      unlock_op_at_tier2: 'OP-02',
    },
    sk_ludang_tinggeng: {
      id: 'sk_ludang_tinggeng',
      name: '芦荡听更术',
      domain: 'intel',
      sample_eight: true,
      teacher_npc: 'zhao_si',
      tuitionWen: 500,
      desc: '夜探暗市察言观色的本事。周旋眼力+2、看穿假账私货，练到 2 阶领悟【听微知著】。',
      unlock_op_at_tier2: 'OP-05',
    },
    sk_qingxi_nongchao: {
      id: 'sk_qingxi_nongchao',
      name: '青溪弄潮术',
      domain: 'ferry',
      sample_eight: false,
      teacher_npc: 'a_ruo',
      tuitionWen: 350,
      desc: '青溪船家祖传的识流稳舵本领。行船眼力+2、顺水卸浪，练到 2 阶领悟【顺势借力】（可装到刀法上借力反震强敌！）。',
      unlock_op_at_tier2: 'OP-01',
    },
  });

  // First 4 Cross-Domain Meta-Operators (跨行当心得算子：任意技艺练到 2 阶解锁，可装到别的技艺上！)
  const OPERATORS_CATALOG = Object.freeze({
    'OP-01': {
      id: 'OP-01',
      name: '顺势借力',
      origin_hint: '行船卸浪 · 借力反震',
      desc: '【装在武艺】格挡猛攻时把对手 35%~50% 力道反震回去伤敌损刀；【装在医术】试药保底留 1 次机会；【装在打铁/行船】免精力稳涨大截进度；【装在周旋】干净调停多赚 80 文。',
    },
    'OP-02': {
      id: 'OP-02',
      name: '藏锋示弱',
      origin_hint: '茶馆装弱 · 诱敌深入',
      desc: '【装在武艺】虚晃骗过格挡时额外破防重创对手；【装在周旋】多方调停可两头哭穷暴赚 2000 文（但 18 旬后对账会爆雷）。',
    },
    'OP-04': {
      id: 'OP-04',
      name: '孤注破釜',
      origin_hint: '烈火重锤 · 孤注一掷',
      desc: '【装在武艺】攒够 5 点气势可用，自减 1 步退路打出双倍猛攻（没打倒敌人会自露 2 层破绽）；【装在打铁/行船】一锤猛冲极品成色；【装在医术】正治赏钱 +35%。',
    },
    'OP-05': {
      id: 'OP-05',
      name: '听微知著',
      origin_hint: '听音辨裂 · 提前看穿',
      desc: '本门眼力额外 +2！【装在武艺】提前排除对手不会出的招式；【装在医术】排查一次排除 2 个假病因；【装在打铁/行船】直接看清还能不能猛锤！',
    },
  });

  // Manual Fast-Track (熟手快办) single-line first-person vignettes (ZERO spoiler when odd case slips in!)
  const FAST_TRACK_TEXTS = Object.freeze({
    medicine: {
      normal: [
        '我搭脉一看就是寻常暑湿，随手抓两包藿香打发，诊钱痛快入袋。',
        '我扫了一眼挑夫舌苔，提笔开出两副平胃散，收钱送客一气呵成。',
        '街坊抱来发烧小孩，我化开两丸退热药喂下，眨眼工夫便办利索了。',
        '雨后苦力排队买风湿膏，我熟门熟路摊开膏药，收下一串铜钱。',
        '我闻出客人只是醉酒伤胃，抓把醒酒陈皮煮水收钱，半点不费工夫。',
      ],
      silent_miss: [
        '午后犯困，那外乡脚夫说喝生水闹肚子，我照常抓两副平胃散收钱送客，压根没多想。',
        '傍晚来了个蒙头咳嗽的外路客，我只当是普通秋燥伤风，随手包了止咳药打发出门。',
      ],
    },
    smith: {
      normal: [
        '我夹起卷口菜刀在红炭里一烧，三锤敲直浸水冒烟，工钱稳稳到手。',
        '船工送来松动铁箍，我烧红两颗铆钉砸紧，喝口茶的工夫就结清了工钱。',
        '猎户送来缺口铁叉，我借炉膛余火顺手补平，毫不费力。',
        '趁炉火正旺，我一口气替码头苦力磨快几把割绳小刀，赚了笔零花钱。',
        '我敲了敲送修的锄头，把裂口点焊敲平，手稳心闲地收下铜钱。',
      ],
      silent_miss: [
        '炉火昏暗，过路刀客催得急，我照常三锤敲平表面卷刃收钱交货，没去细听刀身回音。',
      ],
    },
    intel: {
      normal: [
        '我在茶桌间转了一圈，顺嘴撮合两拨货郎拼船过江，轻松赚到一笔中介茶钱。',
        '熟客塞来铜钱打听早潮水势，我随口报出昨日水情，顺手收下赏钱。',
        '我瞧了眼码头卸货排班，替相熟工头指了条省力路子，白赚一壶酒钱。',
        '茶馆午后清闲，我把听来的粮价消息转手卖给粮行伙计，稳赚一笔。',
        '我替不识字的船工念完家信，顺便换到半句上游消息，铜钱稳稳入账。',
      ],
      silent_miss: [
        '茶客吵闹，我随口替那面生账房介绍了条空船收下中介钱，没留意他袖子里藏着的官差腰牌。',
      ],
    },
    ferry: {
      normal: [
        '江平风顺，我摇着木橹稳稳把一船挑夫送到对岸，船钱轻松入袋。',
        '借着早潮回流一篙点开船头，不费力气便靠稳了南岸码头。',
        '秋水平稳，我一边掌舵一边帮货客摆平担子，来回两趟赚得钵满盆满。',
        '我熟门熟路绕开浅滩泥沙，半个时辰连送几拨赶集乡亲过江。',
        '细雨里我稳扶木舵，轻轻松松靠岸收钱，衣角都没湿半点。',
      ],
      silent_miss: [
        '暮雨蒙蒙，我照常收下双倍船钱把那口沉木箱渡过南岸，懒得去闻箱缝飘出的火药味。',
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
