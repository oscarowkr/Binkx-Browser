/* the translate wave, taken from the app by docs/try/build.py */
window.binkxWave = () => {
(()=>{if(document.getElementById('bx-tr-fx'))return;const L=!!window.__bxLight,W=innerWidth,H=innerHeight,mob=W<700,UM=(W+H)/Math.SQRT2,T1=1500,T2=2100,EZ='cubic-bezier(.46,.04,.5,.97)';
const mk=(p,css,t)=>{const e=document.createElement(t||'div');e.style.cssText='position:absolute;margin:0;padding:0;border:0;max-width:none;max-height:none;'+css;p.appendChild(e);return e;};
const fx=mk(document.documentElement,'');fx.id='bx-tr-fx';fx.style.cssText='position:fixed;left:0;top:0;width:'+W+'px;height:'+H+'px;overflow:hidden;pointer-events:none;z-index:2147483647;contain:strict';
const R=mk(fx,'left:'+W/2+'px;top:'+(-W/2)+'px;width:0;height:0;transform-origin:0 0;transform:rotate(45deg)');
const A=mob?26:36,F=mob?26:36,M=A*1.6+F*2.4,D=UM+2*M,q=mob?.34:.25;
const C=L?[['rgba(210,227,252,.62)','rgba(225,232,255,.62)'],['rgba(174,203,250,.8)','rgba(190,205,255,.8)'],['rgba(150,188,250,.95)','rgba(196,188,255,.95)']]
:[['rgba(138,180,248,.42)','rgba(160,170,255,.42)'],['rgba(66,133,244,.72)','rgba(100,120,245,.72)'],['rgba(26,110,228,.96)','rgba(112,98,238,.96)']];
const lam=mob?[430,350,520]:[640,520,760],sec=[7,5.5,9],lag=[0,90,190];
const sheets=C.map((c,i)=>{const l=lam[i],w=UM+l+80,h=D,cv=document.createElement('canvas');cv.width=Math.ceil(w*q);cv.height=Math.ceil(h*q);
const x=cv.getContext('2d');x.scale(q,q);const y=(X,o)=>A*Math.sin(X/l*6.2832+i*2.1+o)+A*.45*Math.sin(X/l*12.5664-i*1.3+o);
const g=x.createLinearGradient(0,0,w,h*.35);g.addColorStop(0,c[0]);g.addColorStop(.5,c[1]);g.addColorStop(1,c[0]);x.fillStyle=g;try{x.filter='blur('+(F*q).toFixed(1)+'px)';}catch(e){}
x.beginPath();x.moveTo(-90,M*.62+y(-90,0));for(let X=-90;X<=w+90;X+=10)x.lineTo(X,M*.62+y(X,0));for(let X=w+90;X>=-90;X-=10)x.lineTo(X,h-M*.62+y(X,1.6));x.closePath();x.fill();
const roll=mk(R,'left:'+(-40-l)+'px;top:'+(-M)+'px;width:'+w+'px;height:'+h+'px;will-change:transform');
roll.animate([{transform:'translateX(0)'},{transform:'translateX('+l+'px)'}],{duration:sec[i]*1000,iterations:Infinity,direction:i===1?'reverse':'normal'});
cv.style.cssText='position:absolute;left:0;top:0;margin:0;max-width:none;max-height:none;width:'+w+'px;height:'+h+'px;will-change:transform;transform:translateY('+(-D)+'px)';roll.appendChild(cv);
return cv;});
const g=mob?40:Math.max(56,Math.sqrt(W*H/340)),k=Math.min(2,(devicePixelRatio||1)*1.25),base=mob?17:20*g/56,IP=new Path2D('M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z');
const rows=[],lo=.14,hi=L?.74:.82,PD=900,SN='cubic-bezier(.37,0,.63,1)';
const st=(n)=>{const m=((n%2)+2)%2,e=.5-.5*Math.cos(m*Math.PI);return {opacity:lo+(hi-lo)*e,transform:'scale('+(.38+.62*e).toFixed(3)+')'};};
for(let r=0,y=g/2;y<H+g*.5;r++,y+=g)for(let X=(r%2?g:g/2);X<W+g*.5;X+=g){const z=base*(1.05+Math.random()*.6),b=Math.ceil(z*1.2),c=document.createElement('canvas');c.width=c.height=Math.ceil(b*k);
const x=c.getContext('2d');x.scale(k,k);x.fillStyle=x.strokeStyle=L?'#1a5fd0':'#fff';x.lineJoin='round';x.lineWidth=1.2;x.translate(b/2,b/2);x.scale(z/24,z/24);x.translate(-12,-12);x.fill(IP);x.stroke(IP);
c.style.cssText='position:absolute;margin:0;max-width:none;max-height:none;left:'+(X-b/2)+'px;top:'+(y-b/2)+'px;width:'+b+'px;height:'+b+'px;opacity:0;will-change:transform,opacity';fx.appendChild(c);
const u=((W-X)+y)/Math.SQRT2;rows.push([c,u,((20-u/g*.17+Math.random()*.35)%2+2)%2]);}
const bz=(t,a,b)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t,when=(p)=>{let a=0,b=1;for(let i=0;i<18;i++){const m=(a+b)/2;bz(m,.04,.97)<p?a=m:b=m;}return bz((a+b)/2,.46,.5);};
const at=(u)=>when(Math.max(0,Math.min(1,(u+M)/D)));
let pulses=[],covered=false,want=null,left=false,gone=false;
const end=()=>{if(gone)return;gone=true;fx.remove();window.__bxFx=null;};
const leave=()=>{if(left||!covered||!want)return;left=true;const list=want;list.forEach((e)=>{e[0].nodeValue=e[1];});if(list.length)void document.documentElement.offsetHeight;
let ran=false;const roll=()=>{if(ran)return;ran=true;const last=sheets.length-1;
sheets.forEach((s,i)=>{const an=s.animate([{transform:'translateY(0)'},{transform:'translateY('+D+'px)'}],{duration:T2,delay:lag[last-i],easing:EZ,fill:'both'});if(!i)an.onfinish=end;});
rows.forEach(([c,u,f],i)=>{const d=Math.max(0,at(u)*T2-150),q=pulses[i],n=f+Math.max(0,(q.currentTime||0)+d-q.effect.getTiming().delay)/PD,o=st(n);
c.animate([o,{opacity:0,transform:'scale(.2)'}],{duration:320,delay:d,easing:'cubic-bezier(.4,0,.8,.6)',fill:'forwards'});});
setTimeout(end,T2+900);};requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(roll,40)));setTimeout(roll,400);};
let begun=false;const begin=()=>{if(begun)return;begun=true;
sheets.forEach((s,i)=>s.animate([{transform:'translateY('+(-D)+'px)'},{transform:'translateY(0)'}],{duration:T1,delay:lag[i],easing:EZ,fill:'both'}));
rows.forEach(([c,u,f],i)=>{const d=at(u)*T1+lag[2]+20;
c.animate([{opacity:0,transform:'scale(.1)'},st(f)],{duration:300,delay:d,easing:'cubic-bezier(.2,.7,.3,1)',fill:'both'});
pulses[i]=c.animate([st(0),st(1)],{duration:PD,delay:d+300,iterationStart:f,iterations:Infinity,direction:'alternate',easing:SN});});
setTimeout(()=>{covered=true;leave();},T1+lag[2]+60);};
requestAnimationFrame(()=>requestAnimationFrame(begin));setTimeout(begin,250);
window.__bxFx={in(){},out(list){want=list||[];leave();}};})()
};
