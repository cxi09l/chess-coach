import json
L=[l.replace('|',' ').replace("sacrifices THE ROOK!","sacrifices THE ROOOOK!") for l in json.load(open('lines.json'))]
for a,b in [("takes e four","takes e4"),("pawn a three","pawn a3"),("g four","g4"),("f five","f5"),("h five","h5"),("h three","h3"),("g six","g6"),("h seven","h7"),("h file","h-file")]:L=[l.replace(a,b) for l in L]
H=r'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>smsinx vs SAEYRON</title>
<meta name="claude:search" content="Chess game replay of smsinx against SAEYRON with spoken hype commentary, move sounds, a rating for every move, an evaluation graph and playable what-if lines. Press Play the game to watch it like a chess recap video.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{color-scheme:light dark;--bg:light-dark(#f3f1ec,#1b1a18);--ink:light-dark(#1d1b18,#f2efe9);--mut:light-dark(#5f5a52,#b3ada3);--line:light-dark(#cfc9be,#45413a);--hot:light-dark(#b3261e,#ff8a7a);--btn:light-dark(#ffffff,#2a2825)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif;overflow-x:clip}
main{max-width:1000px;margin:auto;padding:16px;display:grid;gap:20px}
@media(min-width:820px){main{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}h1,.full{grid-column:1/-1}}
h1{font-size:28px;line-height:1.1;margin:0}h2{font-size:17px;margin:20px 0 8px}
p{margin:0}.m{color:var(--mut);font-size:14px}.row{display:flex;justify-content:space-between;align-items:center;gap:8px}
button{font:inherit;font-size:15px;min-height:46px;border:1px solid var(--line);border-radius:8px;background:var(--btn);color:var(--ink);padding:6px 10px;cursor:pointer}
button[aria-pressed=true]{border-color:var(--ink);border-width:2px}:focus-visible{outline:3px solid #378add;outline-offset:2px}
.n{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px}#pl{grid-column:1/-1;background:var(--ink);color:var(--bg);font-weight:600;min-height:52px}
.k{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#say{font-size:19px;line-height:1.35;min-height:106px;margin-top:12px}#mv{font-weight:600;font-size:16px;display:block;margin-bottom:4px}
.b{display:inline-block;min-width:28px;text-align:center;border-radius:6px;padding:1px 5px;font-size:14px;font-weight:600;margin-right:8px}
.o{display:grid;grid-template-columns:1fr auto;width:100%;text-align:left;margin-top:8px;gap:0 8px}.o small{grid-column:1/-1;color:var(--mut);font-size:14px}
#er{color:var(--hot);font-size:14px}input{width:100%;height:32px;margin:0}svg{display:block;width:100%}
table{width:100%;border-collapse:collapse}td,th{text-align:left;font-weight:400;padding:6px 0;border-bottom:1px solid var(--line)}.r{text-align:right;width:86px}
</style></head><body><main>
<h1>smsinx beats SAEYRON in 22 wild moves</h1>
<section><div class="row m"><span>Black: SAEYRON (864)</span><b id="ev"></b></div>
<svg id="bd" viewBox="0 0 360 360" role="img" aria-label="Chess board"></svg><p class="m">White: smsinx (868)</p>
<div id="say" aria-live="polite" aria-atomic="true"></div><p id="er" aria-live="polite"></p>
<div class="n"><button id="pl">Play the game</button><button id="pv">Back</button><button id="st">Restart</button><button id="nx">Next</button></div>
<div class="k" style="margin-top:8px"><button id="vo">Voice on</button><button id="sn">Sound on</button></div><div id="alt"></div></section>
<section><svg id="gr" viewBox="0 0 360 90" role="img" aria-label="Evaluation graph: Black slightly better until move 13, White winning from move 15, level for one moment at move 21, then White wins"></svg>
<label for="sl" class="m">Up means White is better, down means Black. Drag to any move.</label><input type="range" id="sl" min="0" max="43" value="0">
<h2>Key moments</h2><div class="k" id="km"></div><h2>What should have happened</h2><div class="k" id="wi"></div>
<h2>Move ratings</h2><table><thead><tr><th>Rating</th><th class="r">smsinx</th><th class="r">SAEYRON</th></tr></thead><tbody id="ct"></tbody></table>
<p class="m" style="margin-top:10px">Evaluations: Stockfish 19 lite. Ratings are based on lost winning chances and can differ from chess.com. Commentary is an AI-generated voice.</p></section>
</main><script>{
const P=s=>{const a=s.split(" "),o=[];for(let i=0;i<a.length;i+=2)o.push([a[i],a[i+1]]);return o};
const G=P("d4 d2d4 e5 e7e5 e3 e2e3 e4 e5e4 Nc3 b1c3 d5 d7d5 Bb5+ f1b5 c6 c7c6 Be2 b5e2 Nf6 g8f6 Bd2 c1d2 Bb4 f8b4 a3 a2a3 Bxc3 b4c3 Bxc3 d2c3 O-O e8g8 Qd2 d1d2 Be6 c8e6 O-O-O e1c1 Nbd7 b8d7 Nh3 g1h3 Ng4 f6g4 Bxg4 e2g4 Bxg4 e6g4 Rde1 d1e1 f5 f7f5 Nf4 h3f4 Rf6 f8f6 h3 h2h3 h5 h7h5 hxg4 h3g4 hxg4 h5g4 Rh5 h1h5 g6 g7g6 Rg5 h5g5 Nf8 d7f8 Rh1 e1h1 Nh7 f8h7 Nxg6 f4g6 Kg7 g8g7 Nf4+ g6f4 Kf7 g7f7 Rxh7+ h1h7");
const E=[.42,.18,1.2,.14,.5,-.23,-.27,-1.51,-1.5,-1.47,-1.29,-1.54,.75,-1.36,-.29,-.21,-.24,-.45,.07,-.66,-.66,-1.26,-.05,-1.53,-1.56,-1.75,.34,.38,2.66,2.71,5.87,5.87,5.95,5.3,5.43,4.37,4.43,3.22,6.4,3.56,6.53,0,36.8,99];
const T="book book inaccuracy good inaccuracy best mistake best excellent excellent good blunder miss inaccuracy best excellent excellent good inaccuracy best inaccuracy mistake miss best excellent mistake best mistake great mistake best best good excellent good best inaccuracy mistake miss miss blunder miss best".split(" ");
const R={brilliant:["Brilliant","!!","#5DCAA5","#04342C"],great:["Great","!","#85B7EB","#042C53"],best:["Best","★","#97C459","#173404"],excellent:["Excellent","✓✓","#C0DD97","#173404"],good:["Good","✓","#EAF3DE","#173404"],book:["Book","B","#D1D1D1","#2C2C2C"],inaccuracy:["Inaccuracy","?!","#FAC775","#412402"],mistake:["Mistake","?","#F0997B","#4A1B0C"],miss:["Miss","✕","#ED93B1","#4B1528"],blunder:["Blunder","??","#C9302F","#FFFFFF"]};
const W=__L__;
const V=[["7. Nxe4 wins a pawn",12,"Nxe4 c3e4 Nxe4 f6e4 Bxb4 d2b4"],["20...Nxg5 best defence",39,"Nxg5 h7g5 Rh8+ h1h8 Kg7 g8g7 Rxd8 h8d8 Rxd8 a8d8"],["21...Nxg5 saves the draw",41,"Nxg5 h7g5 Nh5+ f4h5 Kg6 g7g6 Nf4+ h5f4"],["The finish after 22. Rxh7+",43,"Ke8 f7e8 Bb4 c3b4 Rf7 f6f7 Rg8+ g5g8 Kd7 e8d7 Rxf7+ h7f7 Kc8 d7c8 Rxd8+ g8d8 Kxd8 c8d8"]].map((a,n)=>({t:a[0],b:a[1],m:P(a[2]),n:44+n}));
const K=[["6...Bb4 blunder",12],["14...Rf6 mistake",28],["15. h3 great move",29],["20. Nxg6 the rook!",39],["21. Nf4+ blunder",41],["21...Kf7 miss",42]];
const O=__O__;let A=null;fetch("audio.json").then(r=>r.json()).then(d=>{A=d;$("er").textContent=""}).catch(()=>$("er").textContent="The voice could not load. Reload the page to try again.");let i=0,v=null,j=0,vc=true,on=true,run=false,tm=0;const $=q=>document.getElementById(q),au=new Audio();
const sq=s=>(8-+s[1])*8+s.charCodeAt(0)-97,num=(p,n)=>Math.ceil(p/2)+(p%2?". ":"...")+n,cur=()=>v?G.slice(0,v.b).concat(v.m.slice(0,j)):G.slice(0,i);
function pos(ms){const b=[..."rnbqkbnrpppppppp"+".".repeat(32)+"PPPPPPPPRNBQKBNR"];for(const [n,u] of ms){const f=sq(u.slice(0,2)),t=sq(u.slice(2));b[t]=b[f];b[f]=".";if(n=="O-O"){b[t-1]=b[t+1];b[t+1]="."}if(n=="O-O-O"){b[t+1]=b[t-2];b[t-2]="."}}return b}
const g={k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"};
const tag=o=>o[3]?"what was played":o[1]<.05?"best":o[1]<2?"just as good":o[1]<5?"fine":o[1]<10?"playable":o[1]<20?"weak":"avoid";
function alts(){const d=$("alt");d.innerHTML="";if(!i||(v&&v.n))return;const h=document.createElement("h2");h.textContent="If not "+num(i,G[i-1][0])+", what else?";d.append(h);
O[i-1].forEach((o,n)=>{const m=P(o[2]),b=document.createElement("button");b.className="o";b.innerHTML=`<b>${num(i,m[0][0])}</b><span>${o[0]}</span><small>${tag(o)}: ${m.map(a=>a[0]).join(" ")}</small>`;b.setAttribute("aria-pressed",!!v&&v.k==n);
b.onclick=()=>{stop();v={b:i-1,m,n:0,k:n,x:"End of the line. Evaluation "+o[0]+"."};j=1;draw();snd();$("bd").scrollIntoView({block:"nearest"})};d.append(b)});
if(v){const b=document.createElement("button");b.textContent="Back to the game";b.style.cssText="width:100%;margin-top:8px";b.onclick=()=>{v=null;au.pause();draw()};d.append(b)}}
function stop(){run=false;clearTimeout(tm);$("pl").textContent="Play the game"}
function after(){if(!run)return;clearTimeout(tm);tm=setTimeout(()=>{if(!run)return;if(i>=43)return stop();i++;draw();snd()},350)}
function snd(){const L=cur().pop();au.pause();if(!L)return;
const talk=vc&&(v?v.n&&j==v.m.length:true);if(!talk&&!on)return run&&(tm=setTimeout(after,900));
const s=L[0],x=s.includes("x"),c=s.includes("+");if(!A){$("er").textContent="The voice is still loading. Try again in a moment.";stop();return}au.src="data:audio/mpeg;base64,"+A[talk?(v?v.n:i):s[0]=="O"?"o":x&&c?"y":x?"x":c?"c":"m"];
au.play().then(()=>$("er").textContent="").catch(e=>{if(e.name=="AbortError")return;$("er").textContent="Sound could not play ("+e.name+"). Try opening this page in your phone's browser.";if(run)tm=setTimeout(after,1500)})}
au.onended=()=>{if(run)vc?after():tm=setTimeout(after,600)};
const bg=c=>`<span class="b" style="background:${R[c][2]};color:${R[c][3]}">${R[c][1]}</span>`;
function draw(){const ms=cur(),b=pos(ms),L=ms[ms.length-1],c=!v&&i?T[i-1]:null,hl=L?[sq(L[1].slice(0,2)),sq(L[1].slice(2))]:[],p=ms.length,e=E[i];let h="";
for(let s=0;s<64;s++){const x=s%8*45,y=(s>>3)*45,d=(s%8+(s>>3))%2;h+=`<rect x="${x}" y="${y}" width="45" height="45" fill="${hl.includes(s)?(d?"#EF9F27":"#FAC775"):(d?"#7FA3C7":"#E9EFF5")}"/>`;
if(s%8==0)h+=`<text x="${x+2}" y="${y+11}" font-size="10" fill="#042C53">${8-(s>>3)}</text>`;if(s>55)h+=`<text x="${x+37}" y="${y+42}" font-size="10" fill="#042C53">${"abcdefgh"[s%8]}</text>`;
const q=b[s];if(q!=".")h+=`<text x="${x+22.5}" y="${y+36}" text-anchor="middle" font-size="38" style="font-family:'Segoe UI Symbol','Noto Sans Symbols 2','Apple Symbols','DejaVu Sans',sans-serif" fill="${q<"a"?"#fff":"#2C2C2C"}" stroke="${q<"a"?"#2C2C2C":"#fff"}" stroke-width="${q<"a"?1.3:.5}">${g[q.toLowerCase()]}\uFE0E</text>`}
if(c){const s=hl[1],x=Math.min(349,s%8*45+42),y=Math.max(11,(s>>3)*45+5);h+=`<circle cx="${x}" cy="${y}" r="10.5" fill="${R[c][2]}" stroke="#2C2C2C" stroke-width=".7"/><text x="${x}" y="${y+4}" text-anchor="middle" font-size="11" font-weight="600" fill="${R[c][3]}">${R[c][1]}</text>`}
$("bd").innerHTML=h;$("bd").setAttribute("aria-label","Chess board after "+(L?num(p,L[0]):"the start"));
$("ev").textContent=v?"What-if line":e==99?"Mate in 8":(e>0?"+":"")+e.toFixed(1);
$("say").innerHTML=v?`<span id="mv">${j?num(p,L[0]):"Before the move"}</span>${j==v.m.length?(v.n?W[v.n-1]:v.x):"Press Next to play the line."}`:i?`<span id="mv">${bg(c)}${num(p,L[0])} ${R[c][0].toLowerCase()}</span>${W[i-1]}`:"Press Play the game and turn your volume up.";
alts();$("sl").value=i;$("sl").setAttribute("aria-valuetext",i?num(i,G[i-1][0])+" "+T[i-1]:"Start");
const Y=a=>45-Math.max(-8,Math.min(8,a))*5,X=a=>8+a*8;$("gr").innerHTML=`<line x1="0" x2="360" y1="45" y2="45" stroke="var(--line)"/><polyline fill="none" stroke="#378ADD" stroke-width="2" points="${E.map((a,n)=>X(n)+","+Y(a)).join(" ")}"/>`+T.map((t,n)=>/great|mistake|miss|blunder/.test(t)?`<circle cx="${X(n+1)}" cy="${Y(E[n+1])}" r="3.5" fill="${R[t][2]}" stroke="#2C2C2C" stroke-width=".5"/>`:"").join("")+`<line x1="${X(i)}" x2="${X(i)}" y1="0" y2="90" stroke="var(--mut)"/><circle cx="${X(i)}" cy="${Y(e)}" r="5" fill="#378ADD"/>`;
document.querySelectorAll("#wi button").forEach((b,n)=>b.setAttribute("aria-pressed",V[n]===v));document.querySelectorAll("#km button").forEach((b,n)=>b.setAttribute("aria-pressed",!v&&K[n][1]===i))}
$("pl").onclick=()=>{if(run){stop();au.pause();return}v=null;if(i>=43)i=0;run=true;$("pl").textContent="Pause";i++;draw();snd()};
$("nx").onclick=()=>{stop();const o=cur().length;if(v)j=Math.min(v.m.length,j+1);else i=Math.min(43,i+1);draw();if(cur().length>o)snd()};
$("pv").onclick=()=>{stop();if(v){if(j)j--;else v=null}else i=Math.max(0,i-1);draw();snd()};
$("st").onclick=()=>{stop();au.pause();v=null;i=0;draw()};
$("vo").onclick=()=>{vc=!vc;$("vo").textContent=vc?"Voice on":"Voice off"};$("sn").onclick=()=>{on=!on;au.muted=!on;$("sn").textContent=on?"Sound on":"Muted"};
$("sl").oninput=e=>{stop();v=null;i=+e.target.value;draw()};$("sl").onchange=snd;
$("ct").innerHTML=Object.keys(R).map(c=>`<tr><td>${bg(c)}${R[c][0]}</td>${[0,1].map(s=>`<td class="r">${T.filter((t,n)=>t==c&&n%2==s).length}</td>`).join("")}</tr>`).join("");
const mk=(id,t,f)=>{const b=document.createElement("button");b.textContent=t;b.onclick=()=>{stop();f();draw();if(!v)snd();else au.pause();$("bd").scrollIntoView({block:"nearest"})};$(id).append(b)};
K.forEach(k=>mk("km",k[0],()=>{v=null;i=k[1]}));V.forEach(a=>mk("wi",a.t,()=>{v=a;i=a.b;j=0}));
window.claude?.hot?.snapshot?.(()=>({i}));i=window.claude?.hot?.data?.i||0;draw();
}</script></body></html>'''
open('../index.html','w').write(H.replace('__L__',json.dumps(L)).replace('__O__',open('alt.json').read()))
