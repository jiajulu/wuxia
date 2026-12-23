'use strict';
// Original hand-drawn pixel sprites on a shared palette.
const icon=(()=>{
  const palette={x:'#0b101d',w:'#fff7d6',g:'#f4ce7c',y:'#f5a946',o:'#bf7337',b:'#754336',r:'#e65d4f',R:'#9f3540',p:'#ffb398',s:'#d7ecf3',l:'#90b9d7',u:'#547ca9',a:'#344864',t:'#64d4bb',m:'#2e8e86',h:'#cbb4ee',v:'#9174c5'};
  const sprites={
    heart:[
    '.xxx...xxx.','xprrx.xrrrx','xpwrrxrrrrx','xprrrrrrrRx','xrrrrrrrrRx','.xrrrrrrRx.','..xrrrrRx..','...xrRRx...','....xRx....','.....x.....'],
    drop:['.....x.....','....xlx....','....xsx....','...xsllx...','..xsslllx..','.xssllllux.','.xswllllux.','.xswlll u x.'.replaceAll(' ','u'),'.xlwlluuux.','..xlluuux..','...xxxxx...'],
    star:['.....g.....','.....w.....','....gwg....','....gwg....','..ggwwggg..','gwwwgwwgggg','..gyWWWyg..'.toLowerCase(),'....gyg....','....gyg....','.....g.....','.....g.....'],
    coin:['..xxxxxx....','.xwgggggx...','xwyyyyyygx..','xg yyxxyygx..'.replace(' ', 'y'),'xgyyxxoygx..','xgyyoooyox..','.xgyyyyox...','..xgggox....','...xxxx.....'],
    qi:['....t......','...twt..t..','...twt..t..','..tsst.tt..','.tststtwtm.','.tstmmtstm.','tstm..ttmmm','tst..t..ttm','mtm.twtt.tm','.mtmtttmmm.','..mmtttmm..'],
    book:['...............','...xxxxxxxxxxx.','..xwwwwwwwwwax.','.xllllllllllux.','.xusuuuuuuuaux.','.xwluuuuwwuaux.','.xusuuuuwwuaux.','.xwluuuuwwuaux.','.xusuuuuuuuaux.','.xwluuuuuuuaax.','.xaaaaaaaauuux.','.xswwwwwwwwsax.','.xllllllllllux.','..xxxxxxxxxxx..'],
    bag:['.....xxxx......','...xxgwwgxx....','...xoyggyyx....','....xoyoox.....','....xrrrrx.....','...xxygggxx....','..xwgggyyyox...','.xwgggyyyoyox..','.xggyggggyoox..','.xgyygxxgyoox..','.xyyyggggyoox..','.xoyyyyyyoobx..','..xooyoooobx...','...xxxxxxxx....'],
    house:['.......g.......','......ggg......','....gggyggg....','.gggwwgggggggg.','..oyyyyyyyyyo..','....gw...gg....','...ggwgggggg...','..ggwgggggygg..','ggwwggggggygggg','.oyyyyyyyyyyyo.','...gg.ggg.gg...','...gg.g.g.gg...','...gg.g.g.gg...','.ggggggggggggg.'],
    paper:['....xxxxxxxxx..','...xwwwggggggx.','...xwgggggyxox.','...xwgooogyxxx.','...xwgggggyx...','...xwgooogyx...','...xwgggggyx...','...xwgoogyxx...','...xwgggyrRx...','..xxxxxxxyyx...','.xwwwggggxox...','.xgggyyyyxox...','..xxxxxxxxx....'],
    map:['.................','......xx.......x.','....xxwgxx...xxgx','..xxwwggyyxxxwggx','.xwwwwgtyyygwgggx','.xwgtwgtmyygwgrgx','.xwtmtggyoygwrrgx','.xwmmwgyyyygwgrgx','.xwggwgyyyogygggx','.xwggwgyoyygwgox.','.xwrgwgyyyygwogx.','.xwwgxwwggygwggx.','.xwgx.xxwwyygggx.','.xgx....xxgwwgx..','..x.......xxxx...'],
    boot:['.......xxxxxxxxxx..','......xwggggggggox.','......xgyyyyyyyyo x.'.replace(' ',''),'.......xobbbbbbox..','.......xgluuauux...','......xglluuaaux...','......xgluuaaux....','......xygggggox....','.....xgluuuaaux....','....xgluuuaauux....','...xglluuuaaaax....','.xxglluuaaaagox....','xwlluuuaaaggoox....','xlluuuaaggbbbbx....','xaaaagggbbxxxx.....','xggggbbxxx.........','.xxxxxx............'],
    sword:['...................','.xxx...........xxx.','.xwsxx.......xxswx.','.xlswsx.....xswsux.','..xuswsx...xswslx..','...xuswsx.xswslx...','....xuswsxswslx....','.....xusswwslx.....','..gg..xswssux..gg..','..ygyxswsluswxygy..','...ygysllxxlsygy...','....yggux..xggy....','...xryggg.gggyrx...','..xrRx.yg.gy.xRrx..','.xgRx.........xRgx.','.ygx...........xgy.'],
    lotus:['.........w.........','........wtw........','.......wtttw.......','..w....wtttm....w..','..tww.wtttttm.wwt..','..tttwtttstttwttm..','..ttttwtssstmtttm..','...mtttwstsmtttm...','ww..mmttwtmttmm..ww','ttwwwwmtwtmtmwwwwmt','.mtttttmwtmmtttttm.','..mmttttmtmttttmm..','....mmtttmtttmm....','..yttmmmmmmmmmtgy..','....yyyyyyyyyyy....'],
    shop:['...xxxxxxxxxxxxx...','..xwwrrwwrrwwrrwx..','..xwwrrwwrrwwrrwx..','.xwwrrrwwrrrwwrrrx.','.xwwrrrwwrrrwwrrrx.','xwwwrrwwwrrwwwrrwwx','xgggRRgggRRgggRRggx','.xoxxxx.xxxxxx.xox.','..gx..........x.g..','..gx.ggg...tt..xg..','..gxyyyyo.tttm.xg..','.xwwgggggggggggggx.','.xyoyyoyyoyyoyyoyx.','..xooyooyooyooyox..','..xooooooooooooox..','..xxxxxxxxxxxxxxx..']
  };
  const paths={
    sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
    mute:'M3 9h4l5-5v16l-5-5H3z M16 10l6 6m0-6-6 6',
    save:'M4 3h13l4 4v14H3V3z M8 3v6h8V3 M7 21v-8h10v8',
    gear:'M10 2h4l.7 2.6 2 .9 2.5-1.2 2 3.5-2 2.1v4.2l2 2.1-2 3.5-2.5-1.2-2 .9L14 22h-4l-.7-2.6-2-.9-2.5 1.2-2-3.5 2-2.1V9.9l-2-2.1 2-3.5 2.5 1.2 2-.9z M15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0',
    edit:'M4 16L16 4l4 4L8 20l-5 1z M13 7l4 4',
    clock:'M3 12a9 9 0 1 0 2.6-6.4L3 8 M3 3v5h5 M12 7v5l4 2',
    pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0 M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
    moon:'M19 16A10 10 0 0 1 8 4a9 9 0 1 0 11 12z',
    close:'M5 5l14 14M5 19L19 5', arrow:'M9 5l7 7-7 7',
    feather:'M3 22L16 9M6 18l1-7 8-8q7-2 6 5l-5 6h-4l1 2-2 2z',
    cloud:'M0 16h27v-3h-7V5h4V1h8v4h4v4h8v4h-3 M10 13V9h6m8 0h6V6 M7 20h22v3h9 M31 16h17'
  };
  const cache={};
  return (id)=>{
    if(cache[id])return cache[id];
    const rows=sprites[id],w=rows?Math.max(...rows.map(a=>a.length)):0;
    const shape=rows?rows.map((row,y)=>[...row].map((ch,x)=>palette[ch]?'<path fill="'+palette[ch]+'" d="M'+x+' '+y+'h1v1h-1z"/>':'').join('')).join(''):'<path d="'+paths[id]+'" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round" stroke-linecap="round"/>';
    return cache[id]='<svg aria-hidden="true" class="ico '+id+'" viewBox="0 0 '+(rows?w+' '+rows.length:id==='cloud'?'48 24':'24 24')+'" '+(rows?'shape-rendering="crispEdges"':'')+'>'+shape+'</svg>';
  };
})();
