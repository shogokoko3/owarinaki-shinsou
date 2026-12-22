'use strict';
// 64 × 64 の原画を共有する。宝石は属性色、外枠と名前は品質色。
const equipmentIcon = (() => {
  const ink = '#140f25', pale = '#fff6cc', light = '#f3fcff';
  const gold = 'url(#eq-gold)', steel = 'url(#eq-steel)', hide = 'url(#eq-hide)';
  const blue = 'url(#eq-blue)', red = 'url(#eq-red)', violet = 'url(#eq-violet)';
  const green = 'url(#eq-green)', white = 'url(#eq-white)';
  const gradient = (id, colors) => '<linearGradient id="eq-' + id + '" x2="30%" y2="100%">' +
    colors.map((c, i) => '<stop offset="' + i / (colors.length - 1) + '" stop-color="' + c + '"/>').join('') +
    '</linearGradient>';
  const metals = [
    gradient('gold', ['#ffffcf','#ffce60','#bf641c','#ffe585','#9e4b20']),
    gradient('steel', ['#ffffff','#b2d8f6','#6f86b7','#cfeaff','#48547e']),
    gradient('white', ['#fffdf0','#f7efcc','#a49799','#efe6da']),
    gradient('hide', ['#ffb669','#b2582a','#632433','#bd6132']),
    gradient('blue', ['#7de7ff','#3671ce','#1d2878','#4059ac']),
    gradient('red', ['#ff935b','#e52c39','#791227','#cd3337']),
    gradient('green', ['#adffbe','#2bbd95','#0c5459','#328c7b']),
    gradient('violet', ['#f0b1ff','#9952db','#452170','#8c51bf'])
  ].join('');
  const shape = (d, fill, width = 0, edge = ink) => '<path d="' + d + '" fill="' + fill + '"' +
    (width ? ' stroke="' + edge + '" stroke-width="' + width + '"' : '') + '/>';
  const line = (d, color, width = 2) => shape(d, 'none', width, color);
  const group = (transform, body) => '<g transform="' + transform + '">' + body + '</g>';
  const gem = (x, y, size, color = 'currentColor') => group('translate(' + x + ' ' + y + ') scale(' + size/10 + ')',
    shape('M0-11 9-3 7 5 0 12-7 5-9-3Z', color, 2.5) +
    shape('M-8-3 0-10 7-3 0-5-3 0Z', '#ffffffad') +
    shape('M7-3 6 5 0 11-6 5 1 6Z', '#18053980') + line('M-4-3-2-5', '#fff', 2.5));
  const glint = (x, y) => group('translate(' + x + ' ' + y + ')', shape('M0-6 1.4-1.4 5 0 1.4 1.4 0 6-1.4 1.4-5 0-1.4-1.4Z', pale));
  const staff = shape('M4 54 35 22 41 28 10 60 4 61Z', gold, 2.5) +
    line('M10 54 34 30', '#431e43', 3.3) + line('M14 47 17 50 M21 40 24 43 M28 33 31 36', gold, 2.8) +
    shape('M23 27 36 22 42 28 37 41 34 32Z', gold, 2) + line('M5 56 9 60', pale);
  const knife = shape('M56 6 52 21 27 43 21 37 42 12Z', steel, 2.6) +
    shape('M55 7 25 40 21 37 43 13Z', light) + line('M47 17 28 36', '#48618a', 2.2) +
    shape('M8 49 18 39 25 46 13 58 5 57Z', red, 2.5) +
    line('M11 49 16 54 M15 45 20 50', '#ffb360') +
    shape('M9 30 25 36 32 54 23 49 14 40Z', gold, 2) + gem(21,42,4);
  const weapons = {
    大剣:
      shape('M17 32 39 9 60 3 56 23 32 47Z', steel, 2.7) +
      shape('M20 32 40 11 58 5 28 38Z', light) + shape('M28 38 58 5 51 19 32 40Z', '#6882b0') +
      line('M28 36 48 16', '#a1e3ff', 2.3) + line('M36 39 53 22', light, 1.6) +
      shape('M5 52 18 39 25 46 12 59 4 60Z', '#a2353a', 2.8) + line('M10 49 16 55M14 45 20 51', '#ffac65') +
      shape('M5 50 15 59 5 61 2 57Z M6 22 15 24 25 35 38 47 41 57 30 53 22 44 12 36Z', gold, 2.4) +
      line('M9 25 21 36M30 45 37 52', pale) + gem(23,41,6) + glint(44,10),
    霊杖: staff +
      shape('M53 4C30-1 21 18 30 32S62 41 61 15C53 30 41 28 38 19 36 12 43 6 53 4Z', gold, 2.5) +
      line('M31 25Q25 9 46 5M40 30Q51 34 58 23', pale, 2.3) +
      gem(49,16,8.7) + gem(32,32,5.4,'#72f3ff') + glint(19,18),
    魔杖: staff +
      shape('M26 11 40 21 55 26 60 39 47 32 36 38 26 28 30 20Z', gold, 2.5) +
      shape('M34 14 49 3 60 4 61 16 48 30 36 26Z', 'currentColor', 2.5) +
      shape('M35 14 49 5 58 5 43 15 37 24Z', '#ffffff99') +
      shape('M58 6 60 15 48 29 40 25Z', '#48083677') + line('M40 15 47 10', light, 3) +
      shape('M27 17Q36 33 54 30L41 39 25 27Z', gold, 2) + gem(34,32,5,'#ff6157') + glint(52,6),
    弓:
      line('M6 24 16 49 43 59', '#fff1bd', 1.8) +
      shape('M4 29Q5 8 27 8L32 5 36 13 49 18 52 30 60 33 56 39Q56 56 36 61L45 51 47 37 39 25 27 17 14 18Z', hide, 2.7) +
      line('M7 22Q12 10 28 11L45 20 53 36Q55 47 47 52', '#ffcd6b', 2.8) +
      shape('M24 5 37 9 34 19 24 14 14 17Z M48 29 57 27 59 42 49 50 51 39Z', gold, 1.8) +
      line('M10 54 55 9', ink, 6) + line('M10 54 55 9', light, 2.7) +
      shape('M42 9 61 3 55 22 51 13Z', steel, 2) + shape('M5 49 18 40 18 47 24 47 15 59 4 60Z', green, 2) + gem(41,23,5.4),
    戦槌:
      shape('M4 50 32 22 42 32 14 60 5 58Z', gold, 2.4) +
      line('M12 52 34 30', '#392743', 6) + line('M13 47 18 52M19 41 24 46M25 35 30 40', '#efb04e', 2.6) +
      shape('M13 20 30 3 39 5 59 25 61 34 44 51 35 49 15 29Z', steel, 2.7) +
      shape('M14 20 31 4 38 6 21 25Z M40 44 57 27 59 33 43 49Z', light) +
      shape('M18 31 36 12 52 28 33 46Z', blue, 2) +
      line('M22 35 41 16 M29 42 48 23', gold, 4) + gem(35,29,7) + glint(24,12),
    双短剣: group('translate(64 0) scale(-1 1)', knife) + knife,
    刀:
      shape('M19 38Q49 13 60 2 57 22 26 46Z', steel, 2.5) +
      shape('M25 42Q51 19 59 6 53 23 27 45Z', light) +
      line('M27 37 44 22', '#496796', 1.7) +
      shape('M4 51 19 37 27 45 11 60 4 60Z', red, 2.8) +
      line('M8 51 15 57M13 46 20 52M17 42 24 48', '#ffd085', 2.3) +
      shape('M12 29Q27 29 37 51L29 54 11 36Z', gold, 2.6) + gem(24,41,5) +
      shape('M13 54Q29 49 41 59L30 60 18 57Z','#ff4655',1.6) + glint(49,17),
    投擲瓶:
      shape('M23 4H41L38 16H26Z', hide, 2.4) +
      shape('M22 12H42V18H39V23Q55 31 53 45Q51 61 32 61T11 45Q9 31 25 23V18H22Z', steel, 2.6) +
      shape('M27 19H37V25Q56 37 48 50L16 48Q9 34 27 25Z', '#245075') +
      shape('M15 37Q24 30 32 35T50 35Q56 58 32 58T15 37Z', 'currentColor', 1.8) +
      shape('M17 45Q34 58 49 40 48 57 32 57 20 57 17 45Z','#82152c88') +
      shape('M20 11H44V18H20Z M20 22H44L41 28H23Z', gold, 2) +
      gem(32,25,4,'#8cf8ff') + line('M18 42Q17 36 23 33M26 14H32', light, 3.3) + glint(39,44)
  };

  // 左右対称の肩当てと、縁取りのある布地。
  const pair = body => body + group('translate(64 0) scale(-1 1)', body);
  const plate = (metal, trim, jewel) =>
    shape('M20 9 25 6Q32 14 39 6L44 9 54 24 47 38 49 52 32 60 15 52 17 38 10 24Z', metal, 2.6) +
    shape('M32 17 47 11 50 27 43 39 46 50 32 57Z', '#0a113752') +
    pair(shape('M9 13 23 6 25 18 17 31 3 28Z', metal, 2.5) +
      shape('M3 27 17 30 15 36 3 32Z', trim, 2) +
      line('M8 20 12 14 20 11', '#fff4ce', 2.4) +
      line('M16 33 29 39 M17 41 29 47', '#241c37', 2.6)) +
    shape('M21 7Q32 16 43 7L41 16 32 22 23 16Z M17 46 32 50 47 46 48 52 32 57 16 52Z', trim, 1.8) +
    shape('M16 20 32 26 48 20 42 30 32 38 22 30Z', trim, 1.6) +
    gem(32,30,6.4,jewel) + line('M32 39V48', pale, 1.6);
  const hood = (cloth, facing) =>
    shape('M17 22Q17 7 32 3 47 7 47 22L32 33Z', cloth, 2.4) +
    shape('M22 21Q32 2 42 21L32 29Z', '#150f32', 2, facing) +
    line('M21 14Q26 7 32 6', '#fff5d987', 2.3);
  const robe = (cloth, facing, jewel) =>
    shape('M18 18 9 24 3 43 13 48 21 38 13 55 23 59 32 56 41 59 51 55 43 38 51 48 61 43 55 24 46 18Z', cloth, 2.5) +
    pair(shape('M19 28 23 34 15 47 11 45Z M27 39 23 57 17 55Z', '#1611358c') +
      line('M6 39 15 43 M15 52 24 55 32 52', facing, 3)) +
    shape('M19 17 32 27 45 17 40 35 32 46 24 35Z', '#271742', 2, facing) +
    hood(cloth, facing) + line('M18 22 32 31 46 22 M22 36H42 M32 40V55', facing, 3.3) +
    gem(32,34,5.6,jewel) + glint(43,20);
  const cloak = (cloth, clasp) =>
    shape('M18 17 8 29 4 53 15 55 23 60 32 42 41 60 60 53 54 30 46 17Z', cloth, 2.8) +
    pair(shape('M20 27 13 54 19 55 25 34Z', '#0908366b') +
      line('M6 51 22 56 32 31', gold, 2.8)) +
    hood(cloth, gold) + line('M15 22 32 30 49 22', gold, 3) + gem(32,29,6,clasp);
  const armor = {
    竜鱗の鎧: plate(green, gold, '#ff6742') + pair(shape('M12 16 4 4 22 12 18 19Z', gold, 2)),
    聖別の鎧: plate(white, gold, '#49cdff') + glint(45,13),
    骨の鎧: plate('#928075', white, '#f34b5a') + pair(shape('M11 21 4 4 19 15Z', white, 2.2)),
    鎧: plate(hide, gold, '#e33243'),
    鎖帷子:
      shape('M22 6Q32 17 42 6L57 14 61 34 49 38 46 30 48 57H16L18 30 15 38 3 34 7 14Z', steel, 2.8) +
      [14,21,28,35,42,49].map((y,i) => group('translate(0 ' + y + ')',
        line((i<3?'M9 0q4 7 8 0M47 0q4 7 8 0':'')+'M18 0q3.5 7 7 0t7 0t7 0t7 0','#344564',2.8))).join('') +
      shape('M18 7Q32 24 46 7L42 19 32 28 22 19Z M16 37H48V44H16Z', hide, 2) + gem(32,40,5,'#ffc654'),
    胸当て: plate(steel,steel,'#44ddff'),
    魔導士のローブ: robe(blue,gold,'#ff536e'),
    ローブ: robe(violet,gold,'#50efff'),
    法衣: robe(white,red,'#ffd357'),
    旅人の外套: cloak(hide,'#9bef75'),
    外套: cloak('#6860a2','#ce85ff'),
    マント:
      shape('M22 7Q33 16 45 6L52 13 49 25Q49 40 61 49L46 47 40 58 24 54 8 58 15 42 6 45 16 22 12 12Z', green, 2.8) +
      shape('M23 23 20 48 30 37 25 53 12 56Z M39 24 55 47 46 44 39 53Z', '#0e4b4f') +
      shape('M13 11 24 13 32 19 42 12 51 11 46 24 32 30 18 24Z', hide, 2.5) +
      line('M14 53 24 50 39 54 46 44 55 46 M17 21 32 26 47 21', gold, 3) + gem(32,22,6,'#6eeaa7'),
    大盾:
      shape('M32 3 47 11 58 12Q59 46 32 61 5 46 6 12L17 11Z', gold, 2.8) +
      shape('M32 11 50 18Q49 41 32 52 15 41 14 18Z', blue, 2) +
      shape('M32 12V51Q16 39 15 19Z', '#5fc9ff59') +
      shape('M32 10 37 23 48 24 47 30 36 31 32 50 28 31 17 30 16 24 27 23Z', gold, 1.6) +
      gem(32,27,5.7,'#378cff') + glint(15,14),
    胴丸:
      pair(shape('M17 4H24L26 15 15 21 13 33H2L6 12 16 10Z', red, 2.5) +
        line('M6 17H17M5 23H15 M4 29H13', gold, 2.2)) +
      shape('M15 11 32 17 49 11 47 37 56 56 37 59 32 44 27 59 8 56 17 37Z', red, 2.7) +
      line('M18 18 32 22 46 18 M17 25 32 29 47 25 M13 46H30 M34 46H51 M11 52H28 M36 52H53', ink, 3) +
      shape('M14 32H50V40H14Z', gold, 1.8) + gem(32,36,6,'#ffa62b'),
    コート:
      shape('M19 7 25 4 32 19 39 4 45 7 56 13 61 40 51 42 44 25 50 56 37 59 32 43 27 59 14 56 20 25 13 42 3 40 8 14Z', white, 2.7) +
      shape('M18 7 32 17 46 7 37 35H27Z', hide, 2.3) + line('M32 20V35 M6 34 14 36 M50 36 58 34', gold, 3) +
      shape('M17 32H47V39H17Z M39 37H50V49H39Z', hide, 2) + gem(32,34,5,'#56f3ef')
  };

  const ring = color => group('rotate(20 32 32)',
    line('M32 17a19 20 0 1 0 .01 0', ink, 13) +
    line('M32 17a19 20 0 1 0 .01 0', gold, 8.5) +
    line('M15 27Q7 46 28 57', pale, 2.4) +
    shape('M11 12 23 17 32 11 41 17 53 12 44 26 32 31 20 26Z', gold, 2.4) +
    gem(32,15,10.6,color) + glint(25,10));
  const accessories = {
    契約の指輪: ring('#b87bff'),
    毒蛾の指輪: ring('#7bfa87'),
    指輪: ring('#ff416c'),
    首飾り:
      line('M6 8Q6 29 32 38 58 29 58 8 M15 6Q16 24 32 28 48 24 49 6', ink, 7.5) +
      line('M6 8Q6 29 32 38 58 29 58 8 M15 6Q16 24 32 28 48 24 49 6', gold, 4.5) +
      line('M7 10Q9 23 19 28 M45 28Q55 23 57 10', pale, 1.6) +
      pair(gem(14,25,4.6,'#7bfff8')) +
      shape('M15 30 25 32 32 24 39 32 49 30 45 47 32 61 19 47Z', gold, 2.3) +
      gem(32,43,11.8,'#35f7dd') + glint(24,37),
    耳飾り: pair(
      line('M20 16C8 16 9 4 18 4Q27 4 23 18L18 27', gold, 4) +
      gem(18,19,6.6,'#7cfbff') +
      shape('M18 23 30 45 18 59 6 45Z', gold, 2.6) + gem(18,43,8.4,'#579fff')),
    腕輪: group('rotate(-15 32 32)',
      shape('M5 22C5 4 59 4 59 22V41C59 61 5 61 5 41Z', gold, 2.8) +
      shape('M11 21C11 10 53 10 53 21S11 32 11 21Z', '#3b1830', 2) +
      shape('M6 28Q32 45 58 28V41Q32 58 6 41Z', red, 2) +
      line('M12 33V45M51 33V45', gold, 4) +
      shape('M14 32 32 37 50 32 44 45 32 54 20 45Z', gold, 1.6) + gem(32,42,8.6,'#ff4d3a') + glint(14,15)),
    護符: group('rotate(16 32 32)',
      shape('M16 6H48V58H16Z', white, 2.8) +
      shape('M21 11H43V52H21Z', '#f4cb85', 1.8, '#9c4b2a') +
      shape('M14 5H50V13H14Z M14 52H50V59H14Z', red, 2) +
      shape('M32 14 42 32 32 48 22 32Z', '#a72339') +
      line('M32 22V40M27 31H37', pale, 2.6)),
    お守り:
      line('M32 20Q14 20 19 9 25 0 32 17 40 0 46 9 50 20 32 20', gold, 4.5) +
      shape('M19 18H45L52 26V59H12V26Z', red, 2.8) +
      line('M23 23 18 29V54H46V29L41 23 M13 30H51', gold, 2.5) +
      gem(32,29,6,'#ffc24b') + shape('M33 34 24 45H31L28 54 41 41H33L38 34Z', pale),
    羽根:
      shape('M12 51 11 37 19 23 20 31 25 16 36 10 34 17 42 8 59 4 53 25 41 29 51 30 43 39 30 41 34 44 20 50Z', white, 2.5) +
      shape('M57 7 47 22 33 28 43 28 36 34 21 41 12 49Z', '#67cad4') +
      line('M5 60 31 31 51 12', '#754435', 4) + line('M6 59 31 30 51 12', pale, 2.3) + gem(14,50,5,'#37e0bd'),
    宝珠:
      shape('M10 27A22 22 0 1 1 54 27 22 22 0 1 1 10 27Z', violet, 2.5) +
      shape('M15 26Q20 5 38 11 22 13 15 26Z M26 42Q46 36 50 21 52 43 26 42Z', '#8cfcff') +
      shape('M8 31 25 43 32 37 39 43 56 31 50 46 41 50 51 58H13L23 50 14 46Z', gold, 2.6) +
      gem(32,47,5,'#fc4084') + glint(25,19) + glint(38,30),
    ポーチ:
      shape('M22 23 13 6 25 8 33 4 39 8 51 6 42 23Q62 35 56 52 53 60 32 60T8 52Q2 35 22 23Z', hide, 2.6) +
      line('M25 11 30 19M41 10 36 19 M14 44Q14 37 20 33', '#faae56', 3.2) +
      shape('M16 18H48L45 26H19Z M20 33H44V51H20Z', gold, 2.2) +
      shape('M20 34H44L40 41 32 45 24 41Z', hide, 2) + gem(32,42,4.6,'#70ffcc') +
      line('M44 23Q54 21 56 39', gold, 2.8) + gem(55,39,5,'#ff6753')
  };

  // 具体的な品名を「鎧」「指輪」などの種類より優先する。
  const drawings = { ...weapons, ...armor, ...accessories };
  const keys = Object.keys(drawings);
  const ids = Object.fromEntries(keys.map((key, i) => [key, 'gear-' + i]));
  const fallback = { weapon:'大剣', armor:'鎧', acc:'指輪' };
  const defs = keys.map(key => '<g id="' + ids[key] + '">' + drawings[key] + '</g>').join('');
  document.body.insertAdjacentHTML('beforeend',
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + metals + defs + '</defs></svg>');

  const kindOf = it => {
    const name=it.name.replace(/ \+\d+$/,'');
    return keys.find(kind => name.endsWith(kind)) || fallback[it.slot];
  };
  const gemColor = it => DT[it.dtype]?.c || '#ff4b5c';
  function icon(it) {
    return '<svg class="gear-art" viewBox="0 0 64 64" width="48" height="48" aria-hidden="true" focusable="false" ' +
      'stroke-linecap="round" stroke-linejoin="round" color="' + gemColor(it) + '"><use href="#' + ids[kindOf(it)] + '"/></svg>';
  }

  // ホームの鍛冶屋も装備と同じ金属・宝石で描く。未復興と改修5段階。
  icon.smith = lv => {
    const trim=lv===0?steel:lv===1?hide:gold, enamel=lv<2?'#405573':lv<4?blue:red;
    const fire=lv<3?'':shape('M35 40Q47 32 42 21Q51 23 50 30Q55 26 55 16Q66 28 57 40Z','#ff5420',1.5)+
      shape('M41 39Q49 36 47 28L51 34Q56 31 57 26Q60 34 54 39Z','#ffd948');
    const hammer=group('rotate(-20 23 20)',
      shape('M27 16H59L62 20 59 25H27Z',hide,2.6)+
      line('M36 17H58','#ffcc76',1.5)+line('M42 17 39 24M48 17 45 24M54 17 51 24','#371d29',2.5)+
      shape('M55 15H60L62 18V23L60 26H55Z M31 14H38V27H31Z',trim,2)+
      shape('M11 8 15 4H30L34 8V31L31 35H14L11 32Z',lv===5?gold:steel,2.7)+
      shape('M12 9 16 5H29L32 8Z M12 29H33L30 32H15Z',light)+
      shape('M11 12H34V28H11Z',enamel,1.7)+
      shape('M15 10H30L33 16V23L29 30H16L12 23V16Z',trim,1.6)+
      (lv>=2?gem(22.5,20,6.6,lv===2?'#44faff':'#ff3924'):line('M17 14H28M17 25H28','#fff2cb',1.7))+
      (lv>=4?glint(13,9):''));
    const anvil=shape('M3 37H60L58 45 48 47Q42 52 51 56L53 61H17L19 56Q31 51 23 46Q9 46 3 37Z',steel,2.6)+
      shape('M6 38H58L53 41H14Z',light)+
      shape('M21 41H58L54 44 45 46 43 53H28L29 49Z','#253357')+
      shape('M21 54H48L52 58V61H17V58Z',trim,1.7)+line('M22 56H47',pale,1.5)+
      (lv>=1?shape('M26 40H46L41 45V53H30V45Z',trim,1.4):'')+
      (lv>=4?gem(35.5,48,5.3,'#ff3618'):'');
    const sparks=lv<1?'':line('M12 32 7 28M41 32 45 29','#ffb332',2.5)+
      (lv>=2?glint(28,36):'')+(lv===5?glint(54,36)+glint(20,54)+glint(49,7):'');
    return '<svg viewBox="0 0 64 64" stroke-linejoin="round" stroke-linecap="round" focusable="false">'+
      fire+anvil+hammer+sparks+'</svg>';
  };
  // 戦闘用の画像には外部の <use> を含めず、同じ原画・宝石色ごとに一度だけ読み込む。
  const sprites = new Map();
  icon.sprite = it => {
    const key = kindOf(it), color = gemColor(it), id = key + color;
    if (!sprites.has(id)) {
      const img = new Image();
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64" ' +
        'stroke-linecap="round" stroke-linejoin="round" color="' + color + '"><defs>' + metals + '</defs>' + drawings[key] + '</svg>';
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      sprites.set(id, img);
    }
    return sprites.get(id);
  };
  return icon;
})();
