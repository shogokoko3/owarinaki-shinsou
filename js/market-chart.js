'use strict';
// 相場画面では公開の集計だけを取得。売買やセーブの同期は行わない。
const MarketChart=(()=>{
  const num=n=>n.toLocaleString('ja-JP');
  const money=n=>num(n)+' G';
  const stamp=t=>new Date(t+9*3600000).toISOString();
  const date=t=>stamp(t).slice(5,10).replace('-','/');
  const time=t=>stamp(t).slice(11,16);
  const tone=n=>n>0?'up':n<0?'down':'flat';
  const change=(value,base)=>{
    const diff=value-base,rate=100*diff/base;
    const percent=Math.abs(rate).toLocaleString('ja-JP',{maximumFractionDigits:1});
    return '<span class="q-'+tone(diff)+'">'+(diff>0?'▲ +':diff<0?'▼ −':'±')+
      (diff&&percent==='0'?'0.1%未満':percent+'%')+'</span>';
  };
  const valid=(kind,key)=>kind==='box'?Treasure.validKey(key):Relics.marketId(key)!==null;
  function name(key){
    const id=Relics.marketId(key);
    if(id!==null)return Relics.number(id)+' '+Relics.marketName(id);
    const [floor,tier]=key.split(':');
    return 'W'+floor+' '+Treasure.labels[tier]+'の宝箱';
  }
  function options(q,kind){
    const active=new Set(q.assets.filter(a=>valid(kind,a.key)).map(a=>a.key));
    const all=kind==='box'?Array.from({length:60},(_,i)=>5*(1+Math.floor(i/3))+':'+i%3):
      Array.from({length:Relics.total},(_,i)=>'r:'+i);
    if(kind==='box')for(const [key] of Treasure.entries())if(!all.includes(key))all.push(key);
    if(!all.includes(q.key))all.push(q.key);
    const group=(label,items)=>items.length?'<optgroup label="'+label+'">'+items.map(key=>{
      const id=Relics.marketId(key);
      const text=id!==null&&!active.has(key)&&!SAVE.relics[id]?Relics.number(id)+' '+Relics.rarity(id):name(key);
      return '<option value="'+key+'"'+(q.key===key?' selected':'')+'>'+text+'</option>';
    }).join('')+'</optgroup>':'';
    return group('出品中・過去30日に成約あり',[...active])+group('その他',all.filter(k=>!active.has(k)));
  }
  const price=n=>Number.isSafeInteger(n)&&n>0&&n<=999999999;
  function check(q,kind,key){
    if(!q||!valid(kind,q.key)||(key&&q.key!==key)||!Number.isSafeInteger(q.now)||!Number.isSafeInteger(q.start)||
      q.now<=q.start||![3600000,21600000,86400000].includes(q.step)||!Array.isArray(q.assets))return false;
    const recent=p=>p&&Number.isSafeInteger(p.time)&&p.time>=q.start&&p.time<=q.now;
    return q.asks.every(a=>price(a.price)&&Number.isSafeInteger(a.qty)&&a.qty>0)&&
      q.tape.every(p=>recent(p)&&price(p.price))&&q.bars.every(b=>recent(b)&&
        [b.open,b.high,b.low,b.close].every(price)&&Number.isSafeInteger(b.volume)&&b.volume>0&&
        Number.isInteger(b.slot)&&b.slot>=0&&b.slot<30);
  }

  // 折れ線は取引順。ローソク足は等間隔の時間軸で、成約のない区間は空白にする。
  function plot(el,q,candles){
    const total=q.bars.reduce((s,b)=>s+b.volume,0),slots=(q.now-q.start)/q.step;
    const bars=candles?q.bars:q.tape.slice().reverse().map((p,i)=>({slot:i,close:p.price,high:p.price,low:p.price,time:p.time}));
    if(!bars.length){
      el.innerHTML='<div class="q-no-trades"><b>この期間の成約はありません</b><span>同じ商品の売買が成立すると、<br>ここに価格が記録されます。</span></div>';
      return;
    }
    const max=Math.max(...bars.map(b=>b.high)),min=Math.min(...bars.map(b=>b.low));
    const pad=Math.max(1,Math.ceil((max-min)*.12)),top=max+pad,bottom=Math.max(0,min-pad);
    const w=el.clientWidth||320,h=candles?199:176,edge=w-Math.max(48,num(top).length*7.5+10);
    const n=candles?slots:bars.length,dx=(edge-12)/Math.max(1,n-(candles?0:1));
    const x=b=>candles?6+(b.slot+.5)*dx:n===1?edge/2:6+b.slot*dx;
    const y=v=>10+132*(top-v)/(top-bottom);
    const line=(x1,y1,x2,y2,c,extra='')=>'<line x1="'+x1+'" x2="'+x2+'" y1="'+y1+'" y2="'+y2+'" stroke="'+c+'" '+extra+'/>';
    const text=(s,a,b,anchor='start')=>'<text x="'+a+'" y="'+b+'" fill="#a8c1cc" font-size="12" text-anchor="'+anchor+'">'+s+'</text>';
    const last=bars[bars.length-1],ink=last.close>=(bars[0].open||bars[0].close)?'#6aead0':'#ff978d';
    let content='';
    const ticks=Math.min(4,top-bottom);
    for(let i=0;i<=ticks;i++){
      const v=Math.round(top-(top-bottom)*i/ticks);
      content+=line(2,y(v),edge,y(v),'#294351')+text(num(v),w-2,y(v)+4,'end');
    }
    for(let i=0;i<=4;i++)content+=line(3+(edge-5)*i/4,10,3+(edge-5)*i/4,142,'#223a48');
    const axis=q.step===3600000||(!candles&&date(bars[0].time)===date(last.time))?time:date;
    if(candles){
      const volume=Math.max(...bars.map(b=>b.volume)),bw=Math.max(3,dx*.63);
      for(const b of bars){
        const color=b.close>b.open?'#6aead0':b.close<b.open?'#ff9286':'#f1cd88';
        const a=x(b),v=24*b.volume/volume;
        content+=line(a,y(b.high),a,y(b.low),color,'stroke-width="1.5"')+
          '<rect x="'+(a-bw/2)+'" y="'+Math.min(y(b.open),y(b.close))+'" width="'+bw+'" height="'+Math.max(2,Math.abs(y(b.close)-y(b.open)))+'" fill="'+color+'"/>'+
          '<rect x="'+(a-bw/2)+'" y="'+(175-v)+'" width="'+bw+'" height="'+v+'" fill="'+color+'" opacity=".55"/>';
      }
      content+=text('件数',w-2,172,'end');
    }else{
      const path=bars.map((b,i)=>(i?'L':'M')+x(b)+' '+y(b.close)).join(' ');
      content+='<defs><linearGradient id="fillTrend" x2="0" y2="1"><stop stop-color="'+ink+'" stop-opacity=".34"/><stop offset="1" stop-color="'+ink+'" stop-opacity=".01"/></linearGradient></defs>'+
        '<path d="'+path+' L'+x(last)+' 143 L'+x(bars[0])+' 143 Z" fill="url(#fillTrend)"/>'+
        '<path d="'+path+'" stroke="'+ink+'" fill="none" stroke-width="2.2" stroke-linejoin="round"/>';
      for(const b of bars)if(bars.length<=30||b===last)content+='<circle cx="'+x(b)+'" cy="'+y(b.close)+'" r="'+(b===last?4:2.5)+'" fill="'+ink+'" stroke="#0b1922"/>';
    }
    if(candles||bars.length>1){
      const stamps=candles?[q.start,(q.start+q.now)/2,q.now]:[bars[0].time,bars[Math.floor(bars.length/2)].time,last.time];
      if(axis(stamps[0])===axis(stamps[2])&&!candles)content+=text(axis(stamps[0]),edge/2,h-6,'middle');
      else content+=text(axis(stamps[0]),2,h-6)+text(axis(stamps[2]),edge,h-6,'end');
      if((candles||bars.length>2)&&(candles||axis(stamps[0])!==axis(stamps[2]))&&axis(stamps[1])!==axis(stamps[0])&&axis(stamps[1])!==axis(stamps[2]))
        content+=text(axis(stamps[1]),edge/2,h-6,'middle');
    }else content+=text('1件の成約',edge/2,h-6,'middle');
    el.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="成約価格の推移。下の一覧でも金額を確認できます">'+
      content+'<g class="q-mark" pointer-events="none"></g></svg>'+
      '<div class="q-readout" role="status"></div>';
    const svg=el.querySelector('svg'),readout=el.querySelector('.q-readout');
    svg.setAttribute('tabindex','0');
    let selected;
    function inspect(i){
      if(i===selected)return;
      selected=i;
      const b=bars[i],a=x(b),v=y(b.close);
      el.querySelector('.q-mark').innerHTML=line(0,v,edge,v,ink,'stroke-dasharray="3 4" opacity=".8"')+
        line(a,6,a,h-23,'#ffe8b3','opacity=".64" stroke-dasharray="3 4"')+
        '<circle cx="'+a+'" cy="'+v+'" r="4" fill="#ffe8b3" stroke="#101e2c"/>';
      const stamp=t=>date(t)+' '+time(t);
      readout.innerHTML=candles?'<span>'+stamp(q.start+b.slot*q.step)+' から '+q.step/3600000+'時間　'+num(b.volume)+'件</span>'+
        '<span>始 '+num(b.open)+'　高 '+num(b.high)+'　安 '+num(b.low)+'　終 '+num(b.close)+'</span>':
        '<span>'+stamp(b.time)+'　<b>'+money(b.close)+'</b></span><span>成約順 '+(i+1)+' / '+bars.length+(total>bars.length?'（直近）':'')+'</span>';
    }
    const inspectAt=e=>{
      const rect=svg.getBoundingClientRect(),pos=(e.clientX-rect.left)*w/rect.width;
      inspect(bars.reduce((best,b,i)=>Math.abs(x(b)-pos)<Math.abs(x(bars[best])-pos)?i:best,0));
    };
    svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);inspectAt(e);};
    svg.onpointermove=e=>{if(e.buttons||e.pointerType==='mouse')inspectAt(e);};
    svg.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();inspect(Math.max(0,Math.min(bars.length-1,selected+(e.key==='ArrowRight'?1:-1))));
    };
    inspect(bars.length-1);
  }

  const api='https://abyss-exchange-shogokoko3.shogokoko3.chatgpt.site/exchange';
  const group=(label,items,current)=>'<div class="q-group" role="group" aria-label="'+label+'">'+
    items.map(([k,v])=>'<button type="button" data-q="'+k+'" aria-pressed="'+(k===current)+'">'+v+'</button>').join('')+'</div>';
  function details(q,days,candles){
    const count=q.bars.reduce((s,b)=>s+b.volume,0),last=q.tape[0],low=q.asks[0];
    const val=n=>count?money(n):'—';
    const gap=low&&last?low.price-last.price:null;
    const comp=gap===null?'':gap===0?'成約と同額':'成約より <span class="q-'+tone(gap)+'">'+money(Math.abs(gap))+(gap<0?'安い':'高い')+'</span>';
    const book=q.asks.map(a=>'<div class="q-row"><b>'+money(a.price)+'</b><i style="width:'+
      100*a.qty/Math.max(...q.asks.map(p=>p.qty))+'%"></i><span>'+num(a.qty)+'個</span></div>').join('');
    const recent=q.tape.slice(0,8).map((p,i)=>{
      const prior=q.tape[i+1],d=prior?p.price-prior.price:0;
      return '<div class="q-row"><span>'+date(p.time)+'　'+time(p.time)+'</span><b class="q-'+tone(d)+'">'+
        (d>0?'▲ ':d<0?'▼ ':'')+money(p.price)+'</b></div>';
    }).join('');
    return '<div class="q-prices"><div>最終成約<strong>'+val(last?.price)+'</strong>'+
      (count>=2?'初値比 '+change(last.price,q.bars[0].open):count?'比較待ち':'期間内の成約なし')+'</div>'+
      '<div>最安出品<strong>'+(low?money(low.price):'—')+'</strong>'+
      (comp||(low?'現在の売値':'出品なし'))+'</div></div>'+
      '<div class="q-tools">'+group('期間',[[1,'24時間'],[7,'7日'],[30,'30日']],days)+
      group('表示形式',[['line','折れ線'],['candles','ローソク足']],candles?'candles':'line')+'</div>'+
      '<div class="q-plot"></div>'+
      '<div class="q-stats"><span>高値<b>'+val(Math.max(...q.bars.map(b=>b.high)))+'</b></span>'+
      '<span>安値<b>'+val(Math.min(...q.bars.map(b=>b.low)))+'</b></span><span>成約数<b>'+num(count)+'件</b></span></div>'+
      (low&&!GoldWallet.unlimited?'<button type="button" class="btn primary wide" data-market="offers" data-key="'+q.key+'">出品を安い順に見る</button>':'')+
      '<div class="q-info"><span>'+(candles?'1本 '+q.step/3600000+'時間 ・ 下段は成約数':'成約順 ・ 直近120件まで')+'</span><span>'+time(q.now)+' 更新（日本時間）</span></div>'+
      (book?'<h3>出品価格 <span>安い順に5価格まで</span></h3>'+book+'<p class="friend-hint">自分の出品も含みます。</p>':'')+
      (recent?'<h3>最近の成約 <span>期間内の最新8件</span></h3>'+recent:'')+
      '<p class="friend-hint">成約価格は買い手が支払った額です。売り手には販売手数料10％を引いた額が入ります。</p>'+
      (GoldWallet.unlimited?'<p class="friend-hint">売買するにはホームから「通常版へ」を選んでください。</p>':'');
  }

  function mount(el,kind,key,icon,remember){
    let days=7,candles=false,q,pending;
    const controls=()=>group('商品の種類',[['box','宝箱'],['relic','秘宝']],kind);
    el.innerHTML='<div class="q-header">'+controls()+'<button type="button" class="btn ghost" data-q="refresh">更新</button></div>'+
      '<div class="q-content"></div>';
    const result=el.querySelector('.q-content');
    function draw(){
      result.innerHTML='<div class="q-asset">'+icon(q.key)+'<select aria-label="相場を見る商品">'+options(q,kind)+'</select></div>'+
        details(q,days,candles);
      plot(result.querySelector('.q-plot'),q,candles);
    }
    async function request(){
      pending?.abort();
      const controller=pending=new AbortController();
      const timer=setTimeout(()=>controller.abort(),12000);
      el.querySelector('.q-group').outerHTML=controls();
      result.innerHTML='<p class="q-notice" role="status">相場を読み込んでいます…</p>';
      try{
        const res=await fetch(api,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
          headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({op:'quotes',kind,days,key}),signal:controller.signal});
        if(!res.ok)throw Error('response');
        const data=await res.json();
        if(controller!==pending||!el.isConnected)return;
        if(!check(data.quotes,kind,key))throw Error('quotes');
        q=data.quotes;key=q.key;remember(kind,key);
        draw();
      }catch{
        if(controller!==pending||!el.isConnected)return;
        result.innerHTML='<p class="q-notice" role="status">相場を取得できませんでした。<br>通信を確認して「更新」を押してください。</p>';
      }finally{clearTimeout(timer);}
    }
    el.onchange=e=>{if(e.target.matches('select')){key=e.target.value;request();}};
    el.onclick=e=>{
      const action=e.target.closest('[data-q]')?.dataset.q;
      if(!action)return;
      if(action==='box'||action==='relic'){
        if(action===kind)return;
        kind=action;key=null;
      }else if(action==='candles'||action==='line'){
        candles=action==='candles';draw();return;
      }else if(action!=='refresh')days=Number(action);
      request();
    };
    request();
  }
  return {mount,name};
})();
