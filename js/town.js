'use strict';
// 施設は職業共通。戦闘のレベルや所持装備と独立して保存する。
const Town = (() => {
  const buildings = [
    {id:'inn',name:'宿屋',price:300,stat:'hp',effect:'最大HP',step:5,unit:'',x:19,y:48,
      stories:['暖炉に火を入れて、旅人を迎えよう。','一階の食堂に、温かなスープの香りが戻った。','二階の客室に、洗いたてのシーツが並ぶ。','旅人のための浴場から白い湯気が立ちのぼる。','食堂に集う冒険者が、深淵の地図を持ち寄った。','満室の夜も、君のための一部屋は空けてある。']},
    {id:'smith',name:'鍛冶屋',price:500,stat:'atk',effect:'攻撃力',step:1,unit:'%',x:22,y:79,
      stories:['崩れた煙突を積み直せば、もう一度、炉に火を入れられる。','火床に赤い炎が舞い、街に槌の音が響いた。','大きなふいごが、硬い鉄を真紅に染めていく。','職人のもとに、初めての弟子がやって来た。','深淵の鉱石を鍛えられる炉が完成した。','師匠と弟子の二つの槌音が、街の朝を告げる。']},
    {id:'market',name:'交易所',price:800,effect:'かばんの容量',step:1,unit:'枠',x:78,y:79,
      stories:['破れた天幕を張り替えて、行商人たちを呼び戻そう。','橋を渡る荷馬車が、新しい革のかばんを届けた。','朝市に並ぶ品が増え、露店の列が広場まで延びた。','倉庫が完成し、遠い港からの荷も預かれるようになった。','革職人が、軽くて丈夫な旅袋を縫い上げた。','深淵の縁に、王都にも負けない市が立つ。']},
    {id:'stars',name:'天文台',price:1200,stat:'skill',effect:'スキル威力',step:2,unit:'%',x:81,y:45,
      stories:['割れたレンズを磨き直し、夜空に浮かぶ古い星図を読もう。','望遠鏡の先に、航路を示す星がまたたいた。','星図に青いインクで新しい星座が描き込まれた。','回転する天蓋が、流れる星の軌跡を追う。','学者たちが、光の軌道を術式に写し取った。','今宵、街の名を冠した星座がひとつ生まれた。']},
    {id:'clock',name:'時計塔',price:1800,stat:'cdr',effect:'スキル短縮',step:1,unit:'%',x:51,y:31,
      stories:['止まった大時計に、新しい歯車をはめ込もう。','長い沈黙を破り、大時計が時を刻み始めた。','金色の文字盤が、夜道をゆく旅人を照らす。','行方知れずだった鐘守が、古い鍵を手に戻って来た。','修復した鐘の音が、谷の向こうまで響く。','すべての針が重なると、塔の頂に星の光が宿る。']}
  ];
  const costs=[1,4,14,45,120], max=costs.length, limit=max*buildings.length;
  const gold=n=>n.toLocaleString('ja-JP')+' G';
  const level=b=>SAVE.town[b.id];
  const cost=b=>level(b)<max?b.price*costs[level(b)]:0;
  const total=()=>buildings.reduce((sum,b)=>sum+level(b),0);
  const opened=()=>buildings.filter(b=>level(b)>0).length;
  const saleBonus=()=>opened()<buildings.length?0:total()===limit?20:10;
  const capacity=()=>BAG_MAX+SAVE.town.market;
  function load(save) {
    const old=save.town;
    save.town=Object.fromEntries(buildings.map(({id})=>{
      const n=old?.[id];
      return [id,Number.isSafeInteger(n)?Math.min(max,Math.max(0,n)):0];
    }));
  }
  function apply(stats) {
    for(const b of buildings)if(b.stat && level(b))stats[b.stat]=(stats[b.stat]||0)+level(b)*b.step/(b.unit==='%'?100:1);
  }
  const value=(b,n)=>'+'+(b.step*n)+b.unit;
  function summary() {
    if(!total())return '';
    const active=buildings.filter(level).map(b=>b.effect+' '+value(b,level(b)));
    if(saleBonus())active.push('装備換金 +'+saleBonus()+'%');
    return '<h4>街の復興効果</h4><p class="train-effects">'+active.join(' ・ ')+'</p>';
  }
  function restore(id,expected) {
    const b=buildings.find(x=>x.id===id);
    if(!b || level(b)!==expected || expected>=max)return '施設の状態が変わりました。';
    const fee=cost(b);
    if(SAVE.gold<fee)return 'ゴールドが足りません。';
    // 引き落としと工事を一度に保存し、失敗時はどちらも適用しない。
    const next={...SAVE,gold:SAVE.gold-fee,town:{...SAVE.town,[id]:expected+1}};
    if(!writeSave(next,true))return '保存できません。ゴールドは消費していません。再読み込みしてください。';
    SAVE=next;
    return '';
  }

  let selected=buildings[0], quote=null;
  function progressText() {
    if(total()===limit)return '復興完了！　星灯祭が始まり、装備の換金額が20%増えました。';
    if(saleBonus())return '噴水が復活！　装備の換金額 +10%。全施設Lv.5で +20%に。';
    return '全5施設を開くと噴水が復活し、装備の換金額が10%増えます。';
  }
  function refresh() {
    if(!$('town')?.open)return;
    const b=selected,n=level(b),fee=cost(b),done=n===max;
    for(const place of buildings){
      const lv=level(place),btn=$('pin-'+place.id),layer=$('site-'+place.id);
      btn.setAttribute('aria-pressed',String(b===place));
      btn.setAttribute('aria-label',place.name+(lv?' レベル'+lv:' 未復興'));
      btn.querySelector('small').textContent=lv?'Lv.'+lv:'';
      layer.classList.toggle('lit',lv>0);
      layer.style.setProperty('--light',String(.84+lv*.04));
    }
    const complete=total()===limit;
    $('townMap').classList.toggle('celebrate',complete);
    if(complete && !$('townLights')){
      const lights=document.createElement('div');
      lights.id='townLights';
      lights.setAttribute('aria-hidden','true');
      for(let i=0;i<18;i++){
        const spark=document.createElement('i');
        spark.style.cssText='left:'+(6+i*37%88)+'%;top:'+(9+i*19%78)+'%;--rise:'+(6+i%5)+'s;--delay:-'+(i*.63)+'s';
        lights.append(spark);
      }
      $('townMap').append(lights);
    }
    $('site-fountain').classList.toggle('lit',saleBonus()>0);
    $('townCount').textContent=complete?'星灯祭 開催中':'復興度 '+total()+' / '+limit;
    $('townProgress').value=total();
    $('townName').innerHTML=b.name+' <small>'+(n?'Lv.'+n:'未復興')+'</small>';
    $('townStars').innerHTML='<b>'+'◆'.repeat(n)+'</b>'+'◇'.repeat(max-n);
    $('townStory').textContent=b.stories[n];
    $('townBonus').innerHTML='<span>全職業</span>'+b.effect+' <strong>'+value(b,n)+(done?'':' → '+value(b,n+1))+'</strong>';
    const buy=$('townBuild');
    buy.disabled=done||fee>SAVE.gold;
    buy.textContent=done?b.name+'　復興完了':(n?'改修する':'復興する')+'　'+gold(fee)+(fee>SAVE.gold?'（あと '+gold(fee-SAVE.gold)+'）':'');
  }
  function focusSite(b) {
    selected=b;
    $('townNews').textContent='';
    refresh();
  }
  function sheet(b) {
    quote=b?{id:b.id,lv:level(b)}:null;
    $('townSheetTitle').textContent=b?b.name+'　Lv.'+(level(b)+1)+' へ':'街の復興効果';
    $('townPay').hidden=!b;
    $('townCancel').textContent=b?'やめる':'閉じる';
    if(b){
      $('townSheetBody').innerHTML='<p>全職業に永続効果が付きます。工事は必ず成功します。</p>'+
        '<p><strong>'+b.effect+'　'+value(b,level(b))+' → '+value(b,level(b)+1)+'</strong></p>'+
        '<p>所持金　'+gold(SAVE.gold)+' → '+gold(SAVE.gold-cost(b))+'</p>';
      $('townPay').textContent=gold(cost(b))+' を使う';
    }else{
      $('townSheetBody').innerHTML='<p>次の冒険から全職業に適用されます。</p>'+
        buildings.map(site=>'<div><b>'+site.name+' Lv.'+level(site)+'</b><span>'+site.effect+' '+value(site,level(site))+'</span></div>').join('')+
        '<p><strong>広場の噴水　'+opened()+' / '+buildings.length+' 施設</strong></p><p>'+progressText()+'</p>';
    }
    $('townSheet').showModal();
  }
  function buy() {
    if(!quote || !$('townSheet').open || !$('town').open)return;
    const {id,lv}=quote,oldBonus=saleBonus();
    quote=null;
    $('townSheet').close();
    const error=restore(id,lv);
    Training.balance();
    if(error){$('townNews').textContent=error;return;}
    $('townNews').textContent=oldBonus!==saleBonus()?progressText():selected.name+' Lv.'+(lv+1)+'　復興度 +1';
    $('townNews').scrollIntoView({block:'nearest'});
    const flare=$('townFlare');
    flare.style.left=selected.x+'%';
    flare.style.top=(selected.y-10)+'%';
    flare.classList.remove('shine');
    void flare.offsetWidth;
    flare.classList.add('shine');
    sfx('lvl');
  }
  function init() {
    for(const b of buildings){
      const btn=document.createElement('button');
      btn.type='button';
      btn.id='pin-'+b.id;
      btn.style.left=b.x+'%';btn.style.top=b.y+'%';
      btn.innerHTML='<span>'+b.name+'<small></small></span>';
      btn.onclick=()=>focusSite(b);
      $('townPins').append(btn);
    }
    $('townLayers').innerHTML=[...buildings,{id:'fountain'}].map(b=>'<i id="site-'+b.id+'"></i>').join('');
    function view(plain) {
      $('townPins').hidden=plain;
      $('townView').setAttribute('aria-pressed',String(plain));
      $('townView').textContent=plain?'施設を表示':'街を見る';
    }
    $('townView').onclick=()=>view(!$('townPins').hidden);
    $('openTown').onclick=()=>{
      view(false);
      $('town').showModal();
      $('town').querySelector('.town-body').scrollTop=0;
      focusSite(buildings.find(b=>!level(b))||selected);
    };
    $('closeTown').onclick=()=>$('town').close();
    $('townEffects').onclick=()=>sheet(null);
    $('townCancel').onclick=()=>$('townSheet').close();
    $('townBuild').onclick=()=>{if(cost(selected)>0 && cost(selected)<=SAVE.gold)sheet(selected);};
    $('townPay').onclick=buy;
  }
  return {load,apply,summary,capacity,saleBonus,restore,refresh,init};
})();
