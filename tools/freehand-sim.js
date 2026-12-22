// フリーハンド都道府県の採点の甘さを確かめる: node tools/freehand-sim.js
// 本物の輪郭をわざとゆがめた絵を47県ぶん採点し、点数の分布を出す（採点の数字は mini/freehand/logic.js の BASE・EASY・CURVE・FULL）
const P=require('../mini/freehand/prefs.js'),L=require('../mini/freehand/logic.js');
let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,g=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(6.283*rnd());
// 記憶で描いた絵のまね: 輪郭をなめらかにゆがめる(amp=面積の平方根に対する割合)、点を間引く
function draw(p,amp,step){const s=L.prefShape(p),S=1/s.n.s;const W=[0,1,2,3].map(()=>[g(),g(),g()*2.2,g()*2.2,rnd()*6.28]);
 return s.polys.map(r=>{const q=[];for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/S/.03));for(let j=0;j<n;j++)q.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}
 return q.filter((_,i)=>i%step==0).map(([x,y])=>{let dx=0,dy=0;for(const w of W){const t=Math.sin((x*w[2]+y*w[3])/S*1.5+w[4]);dx+=w[0]*t;dy+=w[1]*t}return[(x+dx*amp*S/1.4)*.1+40,(y+dy*amp*S/1.4)*.1+90]})})}
const t0=Date.now();
console.log('base',P.map(p=>p.name+(L.prefShape(p).base).toFixed(2)).join(' '));
for(const[n,a,st]of[['trace',0,1],['good',.06,3],['ok',.12,5],['rough',.2,7],['bad',.32,9]]){const r=P.flatMap(p=>[1,2].map(()=>{const j=L.judge(draw(p,a,st),p,P);return[j.score,j.near===p]}));const s=r.map(x=>x[0]).sort((x,y)=>x-y);console.log(n,'min/25/50/75/max',[0,.25,.5,.75,.999].map(q=>s[s.length*q|0]).join(' '),'>=90:',s.filter(x=>x>=90).length+'/94','self-nearest',r.filter(x=>x[1]).length+'/94')}
console.log((Date.now()-t0)/470,'ms/judge');
const G=P[9];const C=[...Array(60)].map((_,i)=>[100+50*Math.cos(i/9.55),100+50*Math.sin(i/9.55)]);
console.log('circle',L.judge([C],G,P).score,'half strokes',L.judge([C.slice(0,28),C.slice(31,58).reverse()],G,P).score,'line',L.judge([[[0,0],[100,3]]],G,P)?.score,'dot',L.judge([[[5,5],[5,5]]],G,P));

// 重ね合わせの検算: 傾けて描いた本物が、置き直した本物とずれないか
{const p=P[9],q=L.prefShape(p).polys.map(r=>r.map(([x,y])=>{const t=.12;return[(x*Math.cos(t)-y*Math.sin(t))*.001+.5,(x*Math.sin(t)+y*Math.cos(t))*.001+.4]}));const j=L.judge(q,p,P),l=j.place;let m=0;L.prefShape(p).polys[0].forEach((v,i)=>{const x=v[0]-l.ox,y=v[1]-l.oy,c=Math.cos(l.a)*l.s,s=Math.sin(l.a)*l.s;m=Math.max(m,Math.hypot(x*c-y*s+l.x-q[0][i][0],x*s+y*c+l.y-q[0][i][1]))});console.log('tilt7deg score',j.score,'max offset (paper width)',m.toFixed(4))}