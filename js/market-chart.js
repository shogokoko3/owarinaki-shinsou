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

  // 同額・同時刻でも1件ずつ、古い成約から等間隔に並べる。
  function plot(el,tape){
    const trades=tape.slice().reverse(),n=trades.length;
    if(!n){
      el.innerHTML='<div class="q-no-trades"><b>この期間の成約はありません</b><span>同じ商品の売買が成立すると、<br>ここに価格が記録されます。</span></div>';
      return;
    }
    const prices=trades.map(p=>p.price),min=Math.min(...prices),max=Math.max(...prices);
    const w=el.clientWidth||320,edge=w-Math.max(52,num(max).length*7.5+12);
    const dx=(edge-16)/Math.max(1,n-1);
    const x=i=>n===1?edge/2:8+i*dx;
    const y=v=>min===max?76:136-120*(v-min)/(max-min);
    const label=(s,a,b,anchor)=>'<text x="'+a+'" y="'+b+'" fill="#b3c7d0" font-size="12" text-anchor="'+anchor+'">'+s+'</text>';
    const ticks=Math.min(4,max-min);
    let content='';
    for(let i=0;i<=ticks;i++){
      const v=min+Math.round((max-min)*i/(ticks||1));
      content+='<line x1="2" x2="'+edge+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#2a4350"/>'+label(num(v),w-2,y(v)+4,'end');
    }
    if(n>1){
      const points=prices.map((v,i)=>x(i)+','+y(v)).join(' ');
      content+='<polyline points="'+points+'" fill="none" stroke="#76e5cf" stroke-width="2.3" stroke-linejoin="round"/>';
      const axis=date(trades[0].time)===date(trades[n-1].time)?time:date;
      const first=axis(trades[0].time),last=axis(trades[n-1].time),mid=Math.floor(n/2);
      if(first===last)content+=label(first,edge/2,161,'middle');
      else{
        content+=label(first,2,161,'start')+label(last,edge,161,'end');
        const center=axis(trades[mid].time);
        if(n>=3&&center!==first&&center!==last)content+=label(center,x(mid),161,'middle');
      }
    }else content+=label('成約はまだ1件です',edge/2,161,'middle');
    const r=Math.min(3.8,Math.max(1,dx*.32));
    content+='<g class="q-dots" fill="#a1f5de" stroke="#0c202a" stroke-width="'+(dx>=7?1.3:0)+'">'+
      prices.map((p,i)=>'<circle cx="'+x(i)+'" cy="'+y(p)+'" r="'+r+'"/>').join('')+'</g>';
    const step=(dir,title)=>n>1?'<button type="button" aria-label="'+title+'" data-step="'+dir+'">'+(dir<0?'‹':'›')+'</button>':'';
    el.innerHTML='<svg viewBox="0 0 '+w+' 170" role="img" tabindex="0" aria-label="成約順の価格推移。金額の単位はゴールドです。">'+
      content+'<circle class="q-mark" r="5.5" fill="#ffda8e" stroke="#152531" stroke-width="2"/></svg>'+
      '<div class="q-readout">'+step(-1,'前の成約')+'<div role="status"></div>'+step(1,'次の成約')+'</div>';
    const svg=el.querySelector('svg'),mark=el.querySelector('.q-mark'),readout=el.querySelector('[role="status"]');
    const steps=el.querySelectorAll('[data-step]');
    let selected;
    function inspect(index){
      const i=Math.max(0,Math.min(n-1,index));
      if(i===selected)return;
      selected=i;
      const p=trades[i];
      mark.setAttribute('cx',x(i));mark.setAttribute('cy',y(p.price));
      readout.innerHTML='<span>'+date(p.time)+' '+time(p.time)+'　'+(i+1)+' / '+n+'件</span><b>'+money(p.price)+'</b>';
      for(const b of steps)b.disabled=Number(b.dataset.step)<0?i===0:i===n-1;
    }
    for(const b of steps)b.onclick=()=>inspect(selected+Number(b.dataset.step));
    const inspectAt=e=>{
      const rect=svg.getBoundingClientRect(),pos=(e.clientX-rect.left)*w/rect.width;
      inspect(Math.round((pos-8)/dx));
    };
    svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);inspectAt(e);};
    svg.onpointermove=e=>{if(e.buttons||e.pointerType==='mouse')inspectAt(e);};
    svg.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();inspect(selected+(e.key==='ArrowRight'?1:-1));
    };
    inspect(n-1);
  }

  const api='https://abyss-exchange-shogokoko3.shogokoko3.chatgpt.site/exchange';
  const group=(label,items,current)=>'<div class="q-group" role="group" aria-label="'+label+'">'+
    items.map(([k,v])=>'<button type="button" data-q="'+k+'" aria-pressed="'+(k===current)+'">'+v+'</button>').join('')+'</div>';
  function details(q,days){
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
      (count>=2?'期間の変化 '+change(last.price,q.bars[0].open):count?'比較待ち':'期間内の成約なし')+'</div>'+
      '<div>最安出品<strong>'+(low?money(low.price):'—')+'</strong>'+
      (comp||(low?'現在の売値':'出品なし'))+'</div></div>'+
      '<div class="q-tools">'+group('期間',[[1,'24時間'],[7,'7日'],[30,'30日']],days)+'</div>'+
      '<div class="q-plot"></div>'+
      '<div class="q-stats"><span>最高額<b>'+val(Math.max(...q.bars.map(b=>b.high)))+'</b></span>'+
      '<span>最低額<b>'+val(Math.min(...q.bars.map(b=>b.low)))+'</b></span><span>成約数<b>'+num(count)+'件</b></span></div>'+
      (low&&!GoldWallet.unlimited?'<button type="button" class="btn primary wide" data-market="offers" data-key="'+q.key+'">出品を安い順に見る</button>':'')+
      '<div class="q-info"><span>成約順 ・ 直近120件まで</span><span>'+time(q.now)+' 更新（日本時間）</span></div>'+
      (book?'<h3>出品価格 <span>安い順に5価格まで</span></h3>'+book+'<p class="friend-hint">自分の出品も含みます。</p>':'')+
      (recent?'<h3>最近の成約 <span>期間内の最新8件</span></h3>'+recent:'')+
      '<p class="friend-hint">成約価格は買い手が支払った額です。売り手には販売手数料10％を引いた額が入ります。</p>'+
      (GoldWallet.unlimited?'<p class="friend-hint">売買するにはホームから「通常版へ」を選んでください。</p>':'');
  }

  function mount(el,kind,key,icon,remember){
    let days=7,q,pending;
    const controls=()=>group('商品の種類',[['box','宝箱'],['relic','秘宝']],kind);
    el.innerHTML='<div class="q-header">'+controls()+'<button type="button" class="btn ghost" data-q="refresh">更新</button></div>'+
      '<div class="q-content"></div>';
    const result=el.querySelector('.q-content');
    function draw(){
      result.innerHTML='<div class="q-asset">'+icon(q.key)+'<select aria-label="相場を見る商品">'+options(q,kind)+'</select></div>'+
        details(q,days);
      plot(result.querySelector('.q-plot'),q.tape);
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
      }else if(action!=='refresh')days=Number(action);
      request();
    };
    request();
  }
  return {mount,name};
})();
