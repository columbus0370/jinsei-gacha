// Natural Earth（パブリックドメイン）の県境から prefs.js を作る: node tools/freehand-prefs.js <ne_10m_admin_1_states_provinces.geojson> <ne_10m_lakes.geojson> > mini/freehand/prefs.js
const fs=require('fs');const [,,a,b]=process.argv;
const F=JSON.parse(fs.readFileSync(a)).features.filter(x=>x.properties.adm0_a3==='JPN');
// 本土のほかに形へ含める島（面積順の番号）と、出題画面に出すひとこと
const ISL={15:[1,'佐渡島もふくむ'],28:[1,'淡路島もふくむ'],37:[1,'小豆島もふくむ'],43:[2,'天草もふくむ'],17:[1,'能登島もふくむ'],35:[1,'周防大島もふくむ'],34:[1,'大きな島だけふくむ'],42:[0,'五島・壱岐・対馬はなしでOK'],46:[0,'離島はなしでOK'],47:[0,'沖縄本島だけでOK'],13:[0,'伊豆・小笠原の島はなしでOK'],1:[0,'離島はなしでOK'],32:[0,'隠岐はなしでOK']};
const cross=(r,k)=>{let s=0;for(let i=0;i<r.length-1;i++)s+=r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1];return Math.abs(s/2)*k};
function dp(p,t,k){const keep=new Uint8Array(p.length);keep[0]=keep[p.length-1]=1;const st=[[0,p.length-1]];
 while(st.length){const[i,j]=st.pop();let m=0,q=-1;const ax=p[i][0]*k,ay=p[i][1],dx=p[j][0]*k-ax,dy=p[j][1]-ay,L=dx*dx+dy*dy;
  for(let n=i+1;n<j;n++){const x=p[n][0]*k-ax,y=p[n][1]-ay;const u=L?Math.max(0,Math.min(1,(x*dx+y*dy)/L)):0;const d=Math.hypot(x-u*dx,y-u*dy);if(d>m){m=d;q=n}}
  if(m>t){keep[q]=1;st.push([i,q],[q,j])}}return p.filter((_,n)=>keep[n])}
const enc=(r,c)=>r.slice(0,-1).map(v=>[Math.round((v[0]-c[0])*1000),Math.round((v[1]-c[1])*1000)]).flat();
const out=F.map(x=>{const id=+x.properties.iso_3166_2.slice(3);const P=(x.geometry.type==='Polygon'?[x.geometry.coordinates]:x.geometry.coordinates).map(q=>q[0]).sort((m,n)=>cross(n,1)-cross(m,1));
 let R=P.slice(0,1+(ISL[id]?.[0]||0));
 if(id===42){R.push(P.find(r=>Math.abs(r[0][0]-129.5)<.15&&Math.abs(r[0][1]-33.3)<.2))}
 const all=R.flat(),xs=all.map(v=>v[0]),ys=all.map(v=>v[1]);const c=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2];const k=Math.cos(c[1]*Math.PI/180);
 const t=Math.hypot((Math.max(...xs)-Math.min(...xs))*k,Math.max(...ys)-Math.min(...ys))*.004;
 const o={id,name:x.properties.name_ja,c:c.map(v=>+v.toFixed(3)),p:R.map(r=>enc(dp(r,t,k),c))};if(ISL[id])o.note=ISL[id][1];
 if(id===25){const L=JSON.parse(fs.readFileSync(b)).features.find(f=>f.properties.name==='Biwa Ko');const l=L.geometry.type==='Polygon'?L.geometry.coordinates[0]:L.geometry.coordinates[0][0];o.lake=enc(l,c);o.note='琵琶湖は描かなくてOK'}
 return o}).sort((m,n)=>m.id-n.id);
console.log('// 都道府県の形。Made with Natural Earth（パブリックドメイン・商用可）。tools/freehand-prefs.js で生成。\n// c=中心の経度緯度、p=輪郭（中心からの差・0.001度単位の x,y の並び）、lake=飾りの湖、note=出題画面のひとこと\nvar PREFS=[\n'+out.map(o=>JSON.stringify(o)).join(',\n')+'\n];\nif(typeof module!=="undefined")module.exports=PREFS;');
