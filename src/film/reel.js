// @ts-nocheck
// The newsreel film, taken from the design reference (docs/design-reference/newsreel-v37.html) as it is:
// the same scenes, words and timing. Only the wrapper is new: it takes gsap as an import, starts on mount and stops cleanly.
import gsap from "gsap"

/** Writes the two lines on the parade's banner. Only a number off the record may go here. */
export function setBanner(line, figure) {
  var a = document.getElementById('bannerLine'), b = document.getElementById('bannerFigure');
  if (!a || !b) return;
  a.textContent = line;
  b.textContent = figure;
  b.removeAttribute('textLength');
  try { var m = +b.getAttribute('data-max'); if (b.getComputedTextLength() > m) { b.setAttribute('textLength', m); b.setAttribute('lengthAdjust', 'spacingAndGlyphs') } } catch (e) {}
}

export function startReel() {
var START=0; // seconds into the reel to start from
var K='#0b0a09',D='#2b2926',M='#6e6a62',L='#b8b3a5',W='#ece7d8',R='#d3281c';
var $=function(s){return document.querySelector(s)}, $$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};
var rnd=function(a,b){return a+Math.random()*(b-a)};
var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- builders ---------- */
function rays(cx,cy,n,fill,op){var d='',R2=2100;for(var i=0;i<n;i++){var a0=i/n*6.2832,a1=(i+.5)/n*6.2832;d+='M'+cx+','+cy+'L'+(cx+Math.cos(a0)*R2).toFixed(0)+','+(cy+Math.sin(a0)*R2).toFixed(0)+'L'+(cx+Math.cos(a1)*R2).toFixed(0)+','+(cy+Math.sin(a1)*R2).toFixed(0)+'Z'}
  return '<path class="rays" data-o="'+cx+' '+cy+'" d="'+d+'" fill="'+fill+'" opacity="'+op+'"/>'}
function gear(cx,cy,r,teeth,fill){var d='',n=teeth*2;for(var i=0;i<n;i++){var a0=i/n*6.2832,a1=(i+1)/n*6.2832,rr=i%2?r:r*.8;d+=(i?'L':'M')+(cx+Math.cos(a0)*rr).toFixed(1)+','+(cy+Math.sin(a0)*rr).toFixed(1)+'L'+(cx+Math.cos(a1)*rr).toFixed(1)+','+(cy+Math.sin(a1)*rr).toFixed(1)}
  return '<g class="gear" data-o="'+cx+' '+cy+'"><path d="'+d+'Z" fill="'+fill+'" stroke="'+K+'" stroke-width="5" stroke-linejoin="round"/><circle cx="'+cx+'" cy="'+cy+'" r="'+(r*.5)+'" fill="none" stroke="'+K+'" stroke-width="5"/><path d="M'+(cx-r*.5)+','+cy+'H'+(cx+r*.5)+'M'+cx+','+(cy-r*.5)+'V'+(cy+r*.5)+'" stroke="'+K+'" stroke-width="5"/><circle cx="'+cx+'" cy="'+cy+'" r="'+(r*.14)+'" fill="'+K+'"/></g>'}
function rb(x,y,s,body,head,cap){ // rabbit seen from behind
  return '<g transform="translate('+x+','+y+') scale('+s+')"><g class="bob">'+
  '<path d="M-66,10 C-66,-72 -42,-94 0,-94 C42,-94 66,-72 66,10Z" fill="'+body+'" stroke="'+K+'" stroke-width="5"/>'+
  '<ellipse cx="0" cy="-120" rx="37" ry="34" fill="'+head+'" stroke="'+K+'" stroke-width="5"/>'+
  '<path d="M-41,-126 C-41,-168 41,-168 41,-126Z" fill="'+cap+'" stroke="'+K+'" stroke-width="5" stroke-linejoin="round"/>'+
  '<g class="ear" data-o="-15 -150" data-r="-1"><path d="M-23,-150 C-39,-200 -33,-250 -20,-264 C-7,-250 -5,-200 -9,-150Z" fill="'+head+'" stroke="'+K+'" stroke-width="5" stroke-linejoin="round"/></g>'+
  '<g class="ear" data-o="15 -150" data-r="1"><path d="M23,-150 C39,-200 33,-250 20,-264 C7,-250 5,-200 9,-150Z" fill="'+head+'" stroke="'+K+'" stroke-width="5" stroke-linejoin="round"/></g>'+
  '</g></g>'}
function cap(l1,l2){return '<g class="cap"><rect x="330" y="704" width="940" height="134" fill="'+K+'"/><rect x="340" y="714" width="920" height="114" fill="none" stroke="'+W+'" stroke-width="2.5"/>'+
  '<text x="800" y="763" text-anchor="middle" font-size="44" letter-spacing="1" fill="'+W+'" data-max="880">'+l1+'</text><text x="800" y="814" text-anchor="middle" font-size="44" letter-spacing="1" fill="'+W+'" data-max="880">'+l2+'</text></g>'}
function candle(x,h,dark){var fy=680-.1125*x,top=-(72+h),f=dark?D:W,e=dark?W:K,ay=top+h*.42;
  return '<g transform="translate('+x+','+fy.toFixed(1)+')"><g class="cbob">'+
  '<line x1="0" y1="'+(top-38)+'" x2="0" y2="'+top+'" stroke="'+K+'" stroke-width="7"/>'+
  '<g class="legL" data-o="-14 -74"><line x1="-14" y1="-76" x2="-14" y2="-8" stroke="'+K+'" stroke-width="10" stroke-linecap="round"/><path d="M-24,-13 L-6,-13 L12,0 L-24,0Z" fill="'+K+'"/></g>'+
  '<g class="legR" data-o="14 -74"><line x1="14" y1="-76" x2="14" y2="-8" stroke="'+K+'" stroke-width="10" stroke-linecap="round"/><path d="M4,-13 L22,-13 L40,0 L4,0Z" fill="'+K+'"/></g>'+
  '<g class="armB" data-o="-34 '+ay+'"><line x1="-34" y1="'+ay+'" x2="-34" y2="'+(ay+48)+'" stroke="'+K+'" stroke-width="9" stroke-linecap="round"/></g>'+
  '<rect x="-36" y="'+top+'" width="72" height="'+h+'" fill="'+f+'" stroke="'+K+'" stroke-width="5"/>'+
  '<circle cx="6" cy="'+(top+26)+'" r="5" fill="'+e+'"/><circle cx="24" cy="'+(top+26)+'" r="5" fill="'+e+'"/>'+
  '<path d="M2,'+(top+16)+' L12,'+(top+19)+' M30,'+(top+16)+' L20,'+(top+19)+'" stroke="'+e+'" stroke-width="3"/>'+
  '<path d="M6,'+(top+44)+' H26" stroke="'+e+'" stroke-width="4" stroke-linecap="round"/>'+
  '<g class="armF" data-o="34 '+ay+'"><line x1="34" y1="'+ay+'" x2="34" y2="'+(ay+48)+'" stroke="'+K+'" stroke-width="9" stroke-linecap="round"/><circle cx="34" cy="'+(ay+50)+'" r="7" fill="'+W+'" stroke="'+K+'" stroke-width="3"/></g>'+
  '</g></g>'}

/* captions */
$$('[data-cap]').forEach(function(g){var p=g.getAttribute('data-cap').split('|');g.innerHTML=cap(p[0],p[1])});

/* scene 1 */
$('#s1rays').innerHTML=rays(460,300,14,'#ece7d8',.22);
(function(){
  var h='';for(var y=170;y<470;y+=58)h+='<line x1="220" y1="'+y+'" x2="700" y2="'+y+'" stroke="'+W+'" stroke-width="1" opacity=".25"/>';
  $('#bgrid').innerHTML=h;
  var c=[[410,372,360,420],[372,392,362,404],[392,340,326,400],[340,306,292,350],[306,330,298,342],[330,276,262,338],[276,246,234,288],[246,268,238,278],[268,176,158,276]];
  h='';c.forEach(function(v,i){var x=252+i*52,up=v[1]<v[0],y0=Math.min(v[0],v[1]),hh=Math.abs(v[0]-v[1]);
    h+='<g class="bc" data-o="'+x+' '+v[3]+'"><line x1="'+x+'" y1="'+v[2]+'" x2="'+x+'" y2="'+v[3]+'" stroke="'+W+'" stroke-width="3"/><rect x="'+(x-15)+'" y="'+y0+'" width="30" height="'+hh+'" fill="'+(up?W:'#191816')+'" stroke="'+W+'" stroke-width="3"/></g>'});
  $('#bcandles').innerHTML=h;
  var a='',b='',cc='',i;
  for(i=0;i<19;i++)a+=rb(10+i*88+(i%2)*14,650+(i%3)*5,.5,'#77736a','#a29e92','#5b5750');
  for(i=0;i<14;i++)b+=rb(30+i*122,716+(i%2)*8,.72,'#4a4743','#8d897e','#2b2926');
  [70,250,430,610,790,1500].forEach(function(x,j){cc+=rb(x,812+(j%2)*10,1,D,M,K)});
  $('#crowdA').innerHTML=a;$('#crowdB').innerHTML=b;$('#crowdC').innerHTML=cc;
  var s='';for(i=0;i<5;i++)s+='<rect class="sp" x="'+(i%2?955:950)+'" y="468" width="'+(i%2?12:30)+'" height="12" fill="'+W+'" stroke="'+K+'" stroke-width="3" transform="rotate(-30 965 474)"/>';
  $('#sparks').innerHTML=s;
  var sm='';[[51,296],[122,346],[863,326]].forEach(function(p){for(var j=0;j<3;j++)sm+='<circle class="puff" data-d="'+j+'" cx="'+p[0]+'" cy="'+p[1]+'" r="16" fill="#c9c4b5"/>'});
  $('#s1smoke').innerHTML=sm;
})();

/* scene 2 */
$('#s2rays').innerHTML=rays(510,250,12,'#b8b3a5',.2);
(function(){
  $('#s2gears').innerHTML=gear(236,640,120,12,'#4a4743')+gear(700,318,54,8,'#4a4743');
  var h='',i;
  for(i=0;i<12;i++){h+='<circle cx="'+(270+i*40)+'" cy="384" r="4"/><circle cx="'+(270+i*40)+'" cy="690" r="4"/>'}
  for(i=1;i<7;i++){h+='<circle cx="264" cy="'+(384+i*44)+'" r="4"/>'}
  $('#rivets').innerHTML=h;
  h='';for(i=0;i<6;i++)h+='<rect class="mb" data-o="0 310" x="'+(462+i*17)+'" y="300" width="9" height="20"/>';
  $('#mouth').innerHTML=h;
  h='';var hs=[30,52,40,70,58,86,74];for(i=0;i<7;i++){var x=306+i*29;h+='<g class="mc" data-o="'+x+' 530"><line x1="'+(x+7)+'" y1="'+(522-hs[i]-12)+'" x2="'+(x+7)+'" y2="530" stroke="'+W+'" stroke-width="2"/><rect x="'+x+'" y="'+(524-hs[i])+'" width="14" height="'+(hs[i]*.6)+'" fill="'+(i%3==1?'#191816':W)+'" stroke="'+W+'" stroke-width="2"/></g>'}
  $('#mini').innerHTML=h;
  h='';for(i=0;i<9;i++){var a=(-120+i*30)*Math.PI/180;h+='<line x1="'+(625+Math.sin(a)*46).toFixed(1)+'" y1="'+(470-Math.cos(a)*46).toFixed(1)+'" x2="'+(625+Math.sin(a)*56).toFixed(1)+'" y2="'+(470-Math.cos(a)*56).toFixed(1)+'"/>'}
  $('#gticks').innerHTML=h;
  h='';for(i=0;i<7;i++)h+='<circle class="bulb" cx="'+(304+i*38)+'" cy="606" r="11" fill="'+K+'" stroke="'+K+'" stroke-width="4"/>';
  $('#bulbs').innerHTML=h;
  h='';[[751,170],[776,188]].forEach(function(p){for(var j=0;j<3;j++)h+='<circle class="puff" data-d="'+j+'" cx="'+p[0]+'" cy="'+p[1]+'" r="13" fill="#d8d3c4"/>'});
  $('#s2smoke').innerHTML=h;
  $('#s2op').innerHTML=rb(96,740,.8,D,L,K);
  $$('text.type').forEach(function(t){var s=t.textContent,o='';for(var j=0;j<s.length;j++)o+='<tspan class="ch">'+(s[j]===' '?' ':s[j])+'</tspan>';t.innerHTML=o});
})();

/* scene 3 */
$('#s3rays').innerHTML=rays(800,700,16,'#ece7d8',.3);
(function(){
  var h='',b=[[0,120,300],[130,90,420],[230,150,260],[400,110,360],[530,80,470],[640,160,300],[820,100,400],[930,130,330],[1080,90,480],[1180,150,350],[1350,110,430],[1470,140,300]];
  b.forEach(function(v,i){var y=700-v[2];h+='<rect x="'+v[0]+'" y="'+y+'" width="'+v[1]+'" height="'+v[2]+'" fill="#8d897e"/><rect x="'+v[0]+'" y="'+y+'" width="'+v[1]+'" height="'+v[2]+'" fill="url(#win)" opacity=".55"/>';
    if(i%3==1)h+='<rect x="'+(v[0]+v[1]/2-14)+'" y="'+(y-44)+'" width="28" height="46" fill="#8d897e"/><rect x="'+(v[0]+v[1]/2-2)+'" y="'+(y-90)+'" width="4" height="48" fill="#8d897e"/>'});
  $('#s3sky').innerHTML=h;
  var xs=[-620,-360,-100,160,420,680,940,1200],hs=[66,74,84,112,96,140,172,214];
  h='';xs.forEach(function(x,i){h+=candle(x,hs[i],i==4)});
  var t4=680-.1125*420-72-96-38, t6=680-.1125*940-72-172-38;
  h+='<g id="bannerWrap"><line x1="420" y1="'+t4.toFixed(0)+'" x2="420" y2="104" stroke="'+K+'" stroke-width="8"/><line x1="940" y1="'+t6.toFixed(0)+'" x2="940" y2="104" stroke="'+K+'" stroke-width="8"/>'+
    '<g id="banner"><rect x="420" y="110" width="520" height="134" fill="'+R+'" stroke="'+K+'" stroke-width="6"/><rect x="432" y="122" width="496" height="110" fill="none" stroke="#fff" stroke-width="2"/>'+
    '<text x="680" y="156" text-anchor="middle" font-size="24" letter-spacing="5" fill="#fff" id="bannerLine">THE GOAL</text><g id="pct"><text x="680" y="225" text-anchor="middle" font-size="76" fill="#fff" data-max="440" id="bannerFigure">$100,000</text></g></g></g>';
  $('#march').innerHTML=h;
  h='';for(var i=0;i<11;i++)h+=rb(60+i*150,822+(i%2)*10,.85,K,'#4a4743',K);
  $('#s3crowd').innerHTML=h;
  h='';var cols=[W,W,K,'#8d897e',W];
  for(i=0;i<54;i++){var x=rnd(0,1600),w=rnd(6,11),hh=rnd(14,34);h+='<rect class="cf" data-o="'+(x+w/2).toFixed(0)+' '+(hh/2).toFixed(0)+'" x="'+x.toFixed(0)+'" y="0" width="'+w.toFixed(0)+'" height="'+hh.toFixed(0)+'" fill="'+cols[i%5]+'" stroke="'+K+'" stroke-width="1.5"/>'}
  $('#conf').innerHTML=h;
})();

/* scene 4 */
$('#s4rays').innerHTML=rays(1010,330,14,'#ece7d8',.35);
(function(){var h='';for(var i=0;i<10;i++){var a=i/10*6.2832;h+='<line class="sk" x1="'+(Math.cos(a)*78).toFixed(1)+'" y1="'+(116+Math.sin(a)*78).toFixed(1)+'" x2="'+(Math.cos(a)*118).toFixed(1)+'" y2="'+(116+Math.sin(a)*118).toFixed(1)+'"/>'}
  $('#spark').innerHTML=h})();

/* scene 5 */
$('#s5rays').innerHTML=rays(690,140,16,'#ece7d8',.28);
(function(){
  var h='',b='';[230,470,710,950].forEach(function(x,i){
    h+='<defs><clipPath id="sw'+i+'"><rect x="'+(x+50)+'" y="350" width="100" height="350"/></clipPath></defs>'+
      '<rect x="'+(x+87)+'" y="252" width="26" height="40" fill="'+M+'" stroke="'+K+'" stroke-width="5"/>'+
      '<rect x="'+x+'" y="330" width="200" height="372" fill="'+L+'" stroke="'+K+'" stroke-width="6"/>'+
      '<rect x="'+x+'" y="330" width="200" height="372" fill="url(#hatch)" opacity=".25"/>'+
      '<path d="M'+x+',430 H'+(x+200)+' M'+x+',530 H'+(x+200)+' M'+x+',630 H'+(x+200)+'" stroke="'+K+'" stroke-width="4"/>'+
      '<path d="M'+(x+22)+',350 V700 M'+(x+34)+',350 V700" stroke="'+K+'" stroke-width="2.5"/>'+
      '<rect x="'+(x+50)+'" y="350" width="100" height="350" fill="#191816" stroke="'+K+'" stroke-width="5"/>'+
      '<g clip-path="url(#sw'+i+')"><rect class="fill" x="'+(x+50)+'" y="350" width="100" height="360" fill="url(#coins)"/>';
    for(var j=0;j<4;j++)h+='<ellipse class="drop" data-d="'+j+'" cx="'+(x+70+j*20)+'" cy="340" rx="10" ry="5" fill="'+W+'" stroke="'+K+'" stroke-width="2"/>';
    h+='</g><rect x="'+(x+50)+'" y="350" width="100" height="350" fill="none" stroke="'+K+'" stroke-width="5"/>'+
      '<g class="dome" data-o="'+x+' 332"><path d="M'+(x-6)+',332 C'+(x-6)+',258 '+(x+206)+',258 '+(x+206)+',332Z" fill="'+M+'" stroke="'+K+'" stroke-width="6" stroke-linejoin="round"/><text x="'+(x+100)+'" y="322" text-anchor="middle" font-size="26" fill="'+W+'">No. '+(i+1)+'</text></g>';
    for(j=0;j<4;j++)b+='<ellipse class="bc5" data-x="'+(x+100)+'" data-i="'+(i*4+j)+'" cx="'+(x+100)+'" cy="312" rx="13" ry="7" fill="'+W+'" stroke="'+K+'" stroke-width="3"/>';
  });
  $('#silos').innerHTML=h;$('#burst').innerHTML=b;
  $('#s5rb').innerHTML=rb(1290,742,.72,D,L,K)+rb(110,742,.8,D,L,K);
})();

/* fit text that could overflow its slot if a font falls back */
function fit(){$$('#reel [data-max]').forEach(function(t){var m=+t.getAttribute('data-max');t.removeAttribute('textLength');try{if(t.getComputedTextLength()>m){t.setAttribute('textLength',m);t.setAttribute('lengthAdjust','spacingAndGlyphs')}}catch(e){}})}
fit();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){if(!stopped&&$('#reel'))fit()});

/* ---------- film damage: grain, scratches, weave, flicker ---------- */
var weave=$('#weave');
var gc=$('#grain'),gx=gc.getContext('2d'),GW=640,GH=360;gc.width=GW;gc.height=GH;
var noise=[];for(var k=0;k<5;k++){var im=gx.createImageData(GW,GH),dd=im.data;for(var i=0;i<dd.length;i+=4){var v=Math.random()<.62?0:255;dd[i]=dd[i+1]=dd[i+2]=v;dd[i+3]=Math.random()*Math.random()*(v?44:70)}noise.push(im)}
var scratches=[],jump=0,flash=0,frame=0,bulbs=$$('.bulb');
function damage(){
  gx.putImageData(noise[(Math.random()*5)|0],0,0);
  if(Math.random()<.14)scratches.push({x:Math.random()*GW,life:3+Math.random()*16,w:Math.random()<.7?.8:1.6,c:Math.random()<.65?'236,231,216':'0,0,0'});
  scratches=scratches.filter(function(s){return s.life-->0});
  scratches.forEach(function(s){s.x+=(Math.random()-.5)*1.4;gx.strokeStyle='rgba('+s.c+','+(.25+Math.random()*.4)+')';gx.lineWidth=s.w;gx.beginPath();gx.moveTo(s.x,0);gx.lineTo(s.x+(Math.random()-.5)*3,GH);gx.stroke()});
  var n=(Math.random()*4)|0;
  for(var i=0;i<n;i++){var x=Math.random()*GW,y=Math.random()*GH,r=Math.random()*2.2+.4;gx.fillStyle=Math.random()<.7?'rgba(0,0,0,.8)':'rgba(236,231,216,.75)';gx.beginPath();gx.ellipse(x,y,r,r*(.4+Math.random()),Math.random()*3,0,6.3);gx.fill()}
  if(Math.random()<.05){var hx=Math.random()*GW,hy=Math.random()*GH;gx.strokeStyle='rgba(0,0,0,.7)';gx.lineWidth=.8;gx.beginPath();gx.moveTo(hx,hy);gx.bezierCurveTo(hx+16,hy-24,hx+40,hy+16,hx+rnd(24,64),hy+rnd(-24,24));gx.stroke()}
  var fl=Math.random()<.09?.08+Math.random()*.1:Math.random()*.05;
  gx.fillStyle='rgba(0,0,0,'+fl.toFixed(3)+')';gx.fillRect(0,0,GW,GH);
  if(flash>0){gx.fillStyle='rgba(255,255,255,'+flash.toFixed(3)+')';gx.fillRect(0,0,GW,GH)}
}
function filmTick(){
  if(!seen)return;
  frame++;
  damage();
  var wx=(Math.random()-.5)*2.4,wy=(Math.random()-.5)*2.8+(Math.random()<.035?(Math.random()-.5)*9:0)+jump;
  jump*=-.5;if(Math.abs(jump)<.6)jump=0;
  weave.style.transform='translate('+wx.toFixed(2)+'px,'+wy.toFixed(2)+'px)';
  flash*=.25;if(flash<.02)flash=0;
  if(frame%2===0){var on=(frame>>1)%7;for(var i=0;i<bulbs.length;i++)bulbs[i].setAttribute('fill',i===on||i===(on+3)%7?W:K)}
}
function splice(){jump=18;flash=.5}
function bump(n){jump=-(n||10)}

var scenes=$$('.scene');
var stopped=false,seen=true,io=null;
function stop(){stopped=true;if(io)io.disconnect();gsap.ticker.remove(filmTick);gsap.globalTimeline.clear();gsap.globalTimeline.paused(false)}

/* ---------- initial states ---------- */
var O=function(i,el){return el.getAttribute('data-o')};
gsap.set('#lead2',{opacity:0});
gsap.set('#tComr',{scale:2.6,opacity:0,svgOrigin:'800 390'});
gsap.set('#tEmb',{scale:0,rotation:-200,svgOrigin:'800 224'});
gsap.set('#tBar',{scaleX:0,svgOrigin:'420 586'});
gsap.set(['#tPre','#tName','#tAdm'],{opacity:0,y:26});
gsap.set('.cap',{y:240});
gsap.set('.bc',{scaleY:0,svgOrigin:O});
gsap.set('.sp',{opacity:0});
gsap.set('#h1arm',{rotation:6,svgOrigin:'-30 -176'});
gsap.set('#keyLever',{rotation:-5,svgOrigin:'1042 622'});
gsap.set('#hero1in',{svgOrigin:'0 0'});
gsap.set('#tgram',{x:1085,y:588,scale:.04,rotation:40,opacity:0,svgOrigin:'0 0'});
gsap.set('#tgIn',{x:-140,y:250,rotation:-25,svgOrigin:'0 0'});
gsap.set('#machIn',{svgOrigin:'510 700'});
gsap.set('#needle',{rotation:-70,svgOrigin:'625 470'});
gsap.set('.lid',{y:-64});
gsap.set('#card',{x:-620});
gsap.set('#reply .ch, text.type .ch',{opacity:0});
gsap.set('#stamp',{scale:3.4,opacity:0,svgOrigin:'0 0'});
gsap.set('#banner',{scaleY:0,svgOrigin:'680 110'});
gsap.set('#pct',{scale:0,svgOrigin:'680 200'});
gsap.set('#plac',{y:-640});
gsap.set('#placPct',{svgOrigin:'465 470'});
gsap.set('#claw',{x:820});
gsap.set('#medalPos',{x:820});
gsap.set('#medalSwing',{svgOrigin:'0 0'});
gsap.set('#frIn',{svgOrigin:'0 340'});
gsap.set('#frEarL',{svgOrigin:'-50 -364'});gsap.set('#frEarR',{svgOrigin:'50 -364'});
gsap.set('#eyesHappy',{opacity:0});
gsap.set('.sk',{opacity:0,scale:.2,svgOrigin:'0 116'});
gsap.set('.fill',{y:352});
gsap.set('.dome',{svgOrigin:O});
gsap.set('.bc5',{opacity:0});
gsap.set('#sign',{scale:0,svgOrigin:'1290 600'});
gsap.set('#potNumG',{svgOrigin:'690 160'});
gsap.set('#eMy',{opacity:0,scale:1.5,svgOrigin:'800 280'});
gsap.set('#eStrike',{scaleX:0,svgOrigin:'440 271'});
gsap.set('#eOur',{opacity:0,scale:2.8,svgOrigin:'800 440'});
gsap.set('#eTweet',{opacity:0,y:40});
gsap.set(['#eEnd','#cue'],{opacity:0});

/* ---------- the reel ---------- */
var T={lead:0,title:.7,s1:2.1,s2:4.3,s3:6.7,s4:8.5,s5:10.4,end:12.7,total:14.3};
var tl=gsap.timeline({repeat:-1,paused:true});
var amb={},live=null;
function wake(id){if(live===id)return;live=id;for(var k in amb){var on=k===id.slice(1);amb[k].forEach(function(w){on?w.play():w.pause()})}}
function show(id,t,dur){
  tl.set(scenes,{visibility:'hidden'},t).set(id,{visibility:'visible'},t);
  tl.call(function(){splice();wake(id)},null,t+.001);
  tl.fromTo(id+' .cam',{scale:1},{scale:1.025,duration:dur,ease:'none',svgOrigin:'800 450',immediateRender:false},t);
}
function capIn(id,t){tl.to(id+' .cap',{y:0,duration:.34,ease:'back.out(1.5)'},t)}

/* leader */
show('#sLead',0,.7);
tl.fromTo('#sweep',{strokeDashoffset:1037},{strokeDashoffset:0,duration:.34,ease:'none',immediateRender:false},0)
  .set('#lead3',{opacity:0},.35).set('#lead2',{opacity:1},.35)
  .fromTo('#sweep',{strokeDashoffset:1037},{strokeDashoffset:0,duration:.34,ease:'none',immediateRender:false},.35);

/* title card */
var t=T.title;show('#sTitle',t,1.4);
tl.to('#tComr',{scale:1,opacity:1,duration:.2,ease:'power4.in'},t+.04)
  .call(bump,[16],t+.24)
  .to('#tEmb',{scale:1,rotation:0,duration:.5,ease:'back.out(1.8)'},t+.12)
  .to('#tOpenClip',{attr:{width:1200},duration:.32,ease:'power2.out'},t+.34)
  .to('#tBar',{scaleX:1,duration:.26,ease:'power3.out'},t+.56)
  .to('#tPre',{opacity:1,y:0,duration:.2,ease:'power2.out'},t+.3)
  .to('#tName',{opacity:1,y:0,duration:.22,ease:'back.out(2)'},t+.66)
  .to('#tAdm',{opacity:1,y:0,duration:.22,ease:'back.out(2)'},t+.8);

/* scene 1: the wire */
t=T.s1;show('#s1',t,2.2);
tl.to('.bc',{scaleY:1,duration:.24,ease:'back.out(2.2)',stagger:.05},t+.04);
capIn('#s1',t+.12);
tl.to('#h1arm',{rotation:0,duration:.055,repeat:9,yoyo:true,ease:'power2.in'},t+.16)
  .to('#keyLever',{rotation:2,duration:.055,repeat:9,yoyo:true,ease:'power2.in'},t+.16);
$$('.sp').forEach(function(s,i){var a=t+.2+i*.11;tl.set(s,{opacity:1},a).to(s,{x:513,y:-298,duration:.34,ease:'power1.in'},a).set(s,{opacity:0},a+.34)});
tl.set('#tgram',{opacity:1},t+.6)
  .to('#tgram',{x:1036,y:182,scale:1,rotation:-4,duration:.42,ease:'back.out(1.5)'},t+.6)
  .to('#hero1in',{rotation:-4,duration:.14,ease:'power2.out'},t+.6)
  .to('#hero1in',{rotation:0,duration:.5,ease:'elastic.out(1,.4)'},t+.74)
  .to('#tgram',{x:994,y:200,rotation:-11,scaleX:.93,duration:.18,ease:'power2.out'},t+1.74)
  .to('#tgram',{x:1820,y:-30,scale:.18,rotation:16,duration:.24,ease:'power3.in'},t+1.93)
  .to('#hero1in',{rotation:7,duration:.12,ease:'power2.out'},t+1.95)
  .to('#hero1in',{rotation:0,duration:.25,ease:'back.out(3)'},t+2.07);

/* scene 2: the machine */
t=T.s2;show('#s2',t,2.4);
tl.to('#tgIn',{x:206,duration:.3,ease:'power1.in'},t+.02)
  .to('#tgIn',{y:455,rotation:8,duration:.3,ease:'power2.in'},t+.02)
  .to('#tgIn',{scale:0,x:240,duration:.07},t+.32)
  .to('#machIn',{scaleY:.94,scaleX:1.03,duration:.08,ease:'power2.out'},t+.34)
  .to('#machIn',{scaleY:1,scaleX:1,duration:.34,ease:'elastic.out(1.2,.3)'},t+.42)
  .fromTo('#machShake',{x:-4},{x:4,duration:.04,repeat:8,yoyo:true,ease:'none',immediateRender:false},t+.42)
  .set('#machShake',{x:0},t+.8)
  .to('#needle',{rotation:330,duration:.42,ease:'power2.inOut'},t+.38)
  .to('#needle',{rotation:65,duration:.4,ease:'elastic.out(1,.35)'},t+.8)
  .fromTo('#pupils',{x:-15},{x:15,duration:.075,repeat:5,yoyo:true,ease:'sine.inOut',immediateRender:false},t+.36)
  .to('.lid',{y:-84,duration:.08},t+.36)
  .to('#pupils',{x:13,y:2,duration:.1},t+.82)
  .to('.lid',{y:-40,duration:.12,ease:'power2.out'},t+.84);
capIn('#s2',t+.12);
tl.to('#card',{x:-400,duration:.07,ease:'power2.out'},t+.68)
  .to('#card',{x:-200,duration:.07,ease:'power2.out'},t+.78)
  .to('#card',{x:0,duration:.12,ease:'back.out(1.6)'},t+.88);
$$('text.type .ch').forEach(function(c,i){tl.set(c,{opacity:1},t+.98+i*.016)});
tl.set('#stamp',{opacity:1},t+1.62)
  .to('#stamp',{scale:1,duration:.14,ease:'power3.in'},t+1.62)
  .call(bump,[18],t+1.76)
  .to('#stamp',{scale:1.07,duration:.05,yoyo:true,repeat:1},t+1.76)
  .to('#machIn',{scaleY:.97,duration:.06,yoyo:true,repeat:1},t+1.76)
  .to('.lid',{y:-92,duration:.06},t+1.78)
  .to('.lid',{y:-58,duration:.3,ease:'power2.out'},t+2.0);

/* scene 3: the parade */
t=T.s3;show('#s3',t,1.8);
tl.fromTo('#march',{x:0,y:0},{x:250,y:-28.1,duration:1.8,ease:'none',immediateRender:false},t)
  .to('#banner',{scaleY:1,duration:.6,ease:'elastic.out(1,.45)'},t+.08)
  .to('#pct',{scale:1,duration:.3,ease:'back.out(2.4)'},t+.3)
  .call(bump,[8],t+.42);
capIn('#s3',t+.12);

/* scene 4: the medal */
t=T.s4;show('#s4',t,1.9);
tl.to('#plac',{y:0,duration:.55,ease:'bounce.out'},t+.02);
capIn('#s4',t+.12);
tl.to('#frIn',{rotation:-3,duration:.2,ease:'power1.out'},t+.14)
  .to(['#claw','#medalPos'],{x:0,duration:.32,ease:'back.out(2)'},t+.3)
  .to('#frIn',{rotation:0,scaleY:.95,scaleX:1.035,duration:.08,ease:'power2.out'},t+.47)
  .call(bump,[12],t+.48)
  .to('#frIn',{scaleY:1,scaleX:1,duration:.7,ease:'elastic.out(1.3,.28)'},t+.55)
  .to('#frEarL',{rotation:-18,duration:.08},t+.47).to('#frEarL',{rotation:0,duration:.9,ease:'elastic.out(1.4,.2)'},t+.55)
  .to('#frEarR',{rotation:18,duration:.08},t+.47).to('#frEarR',{rotation:0,duration:.9,ease:'elastic.out(1.4,.2)'},t+.58)
  .to('.sk',{opacity:1,scale:1,duration:.16,ease:'power2.out',stagger:.008},t+.5)
  .to('.sk',{opacity:0,scale:1.3,duration:.25,ease:'power1.in'},t+.72)
  .set('#eyesOpen',{opacity:0},t+.62).set('#eyesHappy',{opacity:1},t+.62)
  .to('#claw',{x:820,duration:.3,ease:'power2.in'},t+.72)
  .to('#medalSwing',{rotation:15,duration:.1,ease:'power2.out'},t+.72)
  .to('#medalSwing',{rotation:0,duration:1.05,ease:'elastic.out(1.4,.2)'},t+.82)
  .to('#placPct',{scale:1.16,duration:.09,yoyo:true,repeat:1,ease:'power2.out'},t+.66);

/* scene 5: the silos */
t=T.s5;show('#s5',t,2.3);
var potNum=$('#potNum'),cnt={p:0};
function setPot(){var v=100*Math.pow(1000,cnt.p);v=cnt.p>=1?100000:(v<1000?Math.round(v):Math.round(v/10)*10);potNum.textContent='$'+v.toLocaleString('en-US')}
tl.call(function(){cnt.p=0;setPot()},null,t+.001)
  .fromTo(cnt,{p:0},{p:1,duration:1.34,ease:'power1.in',onUpdate:setPot,immediateRender:false},t+.3);
capIn('#s5',t+.12);
$$('.fill').forEach(function(f,i){tl.to(f,{y:22,duration:.56,ease:'power1.inOut'},t+.3+i*.26)});
var hit=t+1.66;
tl.set(potNum,{fill:R},hit)
  .fromTo('#potNumG',{scale:1.28},{scale:1,duration:.5,ease:'elastic.out(1.2,.4)',immediateRender:false},hit)
  .call(bump,[16],hit)
  .to('.dome',{rotation:-24,duration:.22,ease:'back.out(3)',stagger:.04},hit)
  .to('#sign',{scale:1,duration:.5,ease:'elastic.out(1,.5)'},hit+.06);
$$('.bc5').forEach(function(c){var i=+c.getAttribute('data-i'),dx=((i%4)-1.5)*46+rnd(-12,12),a=hit+.04+(i%4)*.05;
  tl.set(c,{opacity:1},a).to(c,{x:dx,duration:.6,ease:'none'},a).to(c,{y:-64-rnd(0,18),duration:.2,ease:'power2.out'},a).to(c,{y:384,duration:.4,ease:'power2.in'},a+.2)});

/* end card */
t=T.end;show('#sEnd',t,1.6);
tl.to('#eMy',{opacity:1,scale:1,duration:.18,ease:'power3.in'},t+.04)
  .to('#eStrike',{scaleX:1,duration:.14,ease:'power2.in'},t+.36)
  .call(bump,[8],t+.5)
  .to('#eOur',{opacity:1,scale:1,duration:.17,ease:'power4.in'},t+.56)
  .call(bump,[20],t+.73)
  .to('#eTweet',{opacity:1,y:0,duration:.26,ease:'back.out(2)'},t+.86)
  .to('#eEnd',{opacity:1,duration:.1},t+1.02)
  .set('#cue',{opacity:1},t+1.3).set('#cue',{opacity:0},t+1.42)
  .set({}, {}, T.total);

if(reduce){
  tl.time(T.title+1.35);
  weave.style.transform='none';
  damage();
  return stop;
}

/* ---------- always-on motion ---------- */
gsap.ticker.fps(24);
gsap.ticker.lagSmoothing(0);
gsap.ticker.add(filmTick);
function reg(el,tw){if(typeof el==='string')el=$(el);var sc=el.closest('.scene');tw.pause();(amb[sc.id]=amb[sc.id]||[]).push(tw);return tw}
function aTo(el,v){return reg(el,gsap.to(el,v))}
function aFT(el,a,b){return reg(el,gsap.fromTo(el,a,b))}
$$('.rays').forEach(function(r,i){aTo(r,{rotation:i%2?-360:360,svgOrigin:r.getAttribute('data-o'),duration:50,ease:'none',repeat:-1})});
$$('.gear').forEach(function(g,i){aTo(g,{rotation:i%2?-360:360,svgOrigin:g.getAttribute('data-o'),duration:i%2?2.2:5,ease:'none',repeat:-1})});
$$('.bob').forEach(function(b){aFT(b,{y:0},{y:rnd(-9,-4),duration:rnd(.22,.42),ease:'sine.inOut',yoyo:true,repeat:-1,delay:rnd(0,.4)})});
$$('.ear').forEach(function(e){aTo(e,{rotation:(+e.getAttribute('data-r'))*rnd(8,16),svgOrigin:e.getAttribute('data-o'),duration:.11,yoyo:true,repeat:-1,repeatDelay:rnd(.5,2.2),delay:rnd(0,2),ease:'power1.inOut'})});
$$('.puff').forEach(function(p){var d=+p.getAttribute('data-d');aFT(p,{y:0,x:0,scale:.5,opacity:.95},{y:-120,x:36,scale:2.3,opacity:0,duration:1.5,ease:'none',repeat:-1,delay:d*.5,svgOrigin:p.getAttribute('cx')+' '+p.getAttribute('cy')})});
aTo('#h1earA',{rotation:-9,svgOrigin:'0 -330',duration:.12,yoyo:true,repeat:-1,repeatDelay:.5});
aTo('#h1earB',{rotation:8,svgOrigin:'34 -316',duration:.14,yoyo:true,repeat:-1,repeatDelay:.8,delay:.3});
aFT('#h1scarf',{rotation:-5},{rotation:6,svgOrigin:'50 -210',duration:.22,yoyo:true,repeat:-1,ease:'sine.inOut'});
var lastBc=$$('.bc').pop();aTo(lastBc.querySelector('rect'),{scaleY:.86,svgOrigin:'0 268',duration:.13,yoyo:true,repeat:-1,ease:'steps(2)'});
$$('.mb').forEach(function(m){aTo(m,{scaleY:function(){return rnd(.2,1.3)},svgOrigin:m.getAttribute('data-o'),duration:.08,repeat:-1,repeatRefresh:true,ease:'none'})});
$$('.mc').forEach(function(m){aTo(m,{scaleY:function(){return rnd(.6,1.25)},svgOrigin:m.getAttribute('data-o'),duration:.14,repeat:-1,repeatRefresh:true,ease:'steps(1)'})});
$$('.legL').forEach(function(l){aFT(l,{rotation:-30},{rotation:30,svgOrigin:l.getAttribute('data-o'),duration:.17,yoyo:true,repeat:-1,ease:'sine.inOut'})});
$$('.legR').forEach(function(l){aFT(l,{rotation:30},{rotation:-30,svgOrigin:l.getAttribute('data-o'),duration:.17,yoyo:true,repeat:-1,ease:'sine.inOut'})});
$$('.armF').forEach(function(l){aFT(l,{rotation:-42},{rotation:42,svgOrigin:l.getAttribute('data-o'),duration:.17,yoyo:true,repeat:-1,ease:'sine.inOut'})});
$$('.armB').forEach(function(l){aFT(l,{rotation:42},{rotation:-42,svgOrigin:l.getAttribute('data-o'),duration:.17,yoyo:true,repeat:-1,ease:'sine.inOut'})});
$$('.cbob').forEach(function(c,i){aFT(c,{y:0},{y:-9,duration:.085,yoyo:true,repeat:-1,ease:'sine.out',delay:(i%2)*.085})});
$$('.cf').forEach(function(c){aFT(c,{y:-60,x:0,rotation:0},{y:820,x:rnd(-90,90),rotation:rnd(-540,540),svgOrigin:c.getAttribute('data-o'),duration:rnd(1.5,3),ease:'none',repeat:-1}).progress(Math.random())});
aFT('#banner rect, #banner text',{skewY:-1.2},{skewY:1.2,transformOrigin:'50% 50%',duration:.3,yoyo:true,repeat:-1,ease:'sine.inOut'});
aFT('#placIn',{rotation:-1.6},{rotation:1.6,svgOrigin:'465 -20',duration:.9,yoyo:true,repeat:-1,ease:'sine.inOut'});
$$('.drop').forEach(function(d){aFT(d,{y:0},{y:370,duration:.42,ease:'power1.in',repeat:-1,delay:(+d.getAttribute('data-d'))*.11})});

tl.time(START);
(function(){var id='#sLead',m={lead:'#sLead',title:'#sTitle',s1:'#s1',s2:'#s2',s3:'#s3',s4:'#s4',s5:'#s5',end:'#sEnd'};for(var k in m)if(START>=T[k])id=m[k];wake(id)})();
tl.play();
/* off screen the film rests: nothing is drawn or moved until it is back in view */
if('IntersectionObserver' in window){
  io=new IntersectionObserver(function(es){seen=es[es.length-1].isIntersecting;gsap.globalTimeline.paused(!seen)},{threshold:0});
  io.observe($('#film'));
}
return stop;
}
