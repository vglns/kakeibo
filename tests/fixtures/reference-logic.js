// Referenzimplementierung der Rechenlogik in reinem JavaScript, nur für Tests.
/* ===== LOGIC (rein, testbar) ===== */
const r2=v=>Math.round((v+Number.EPSILON)*100)/100;
const num=s=>{s=String(s??'').trim().replace(/[€\s]/g,'');if(!s)return 0;
  if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
  else if(/\.\d{3}$/.test(s))s=s.replace(/\./g,'');
  const v=parseFloat(s);return isFinite(v)?r2(v):0};
const mk=(y,m)=>y+'-'+String(m).padStart(2,'0');
const pk=k=>k.split('-').map(Number);
const addM=(k,n)=>{const[y,m]=pk(k);const t=y*12+m-1+n;return mk(Math.floor(t/12),t%12+1)};
const diffM=(a,b)=>{const[ya,ma]=pk(a),[yb,mb]=pk(b);return (yb-ya)*12+mb-ma};
const daysIn=k=>{const[y,m]=pk(k);return new Date(y,m,0).getDate()};
const fundBase=f=>{const n=+f.interval||12;return Math.floor((+f.amount||0)/n*100)/100};
function fundInfo(f,k){
  const n=+f.interval||12;
  if(!f.start)return{state:'none',rate:0};
  if(f.end&&f.end<f.start)return{state:'ended',rate:0};
  const d=diffM(f.start,k);
  if(d<0)return{state:'before',rate:0};
  if(f.end&&diffM(f.end,k)>0)return{state:'ended',rate:0};
  const pos=d%n,base=fundBase(f),last=pos===n-1;
  const rate=last?r2((+f.amount||0)-base*(n-1)):base;
  const saved=last?r2(+f.amount||0):r2(base*(pos+1));
  const cycle=addM(f.start,d-pos);
  return{state:'active',rate,saved,pos,n,cycle,next:addM(cycle,n),due:pos===0}}
const sfTotal=(funds,k)=>r2(funds.reduce((a,f)=>a+fundInfo(f,k).rate,0));
function weeksOf(k){const[y,m]=pk(k),n=daysIn(k),w=[];let d=1;
  while(d<=n){const dow=new Date(y,m-1,d).getDay();const e=Math.min(n,d+(dow===0?0:7-dow));w.push({s:d,e,days:e-d+1});d=e+1}
  return w}
function calc(S,k){
  const m=S.months[k],sum=l=>r2((l||[]).reduce((a,r)=>a+(+r.a||0),0));
  const inc=sum(m.income),own=sum(m.fixed),sf=sfTotal(S.funds,k),fix=r2(own+sf),cap=r2(inc-fix),goal=+m.goal||0,bud=r2(cap-goal),n=daysIn(k);
  const day=bud>=0?Math.floor(bud/n*100)/100:r2(bud/n);
  const spentDay=Array(n+2).fill(0);(m.log||[]).forEach(e=>{if(e.d>=1&&e.d<=n)spentDay[e.d]=r2(spentDay[e.d]+(+e.a||0))});
  const weeks=weeksOf(k),adj=r2(bud-day*n);let carry=0;
  weeks.forEach((w,i)=>{const L=i===weeks.length-1;w.adj=L?adj:0;w.budget=r2(day*w.days+w.adj);w.carryIn=carry;w.avail=r2(w.budget+carry);
    w.spent=r2(spentDay.slice(w.s,w.e+1).reduce((a,b)=>a+b,0));w.rest=r2(w.avail-w.spent);carry=w.rest});
  const spent=r2(spentDay.reduce((a,b)=>a+b,0));
  return{inc,own,sf,fix,cap,goal,bud,n,day,weeks,spent,rest:r2(bud-spent),spentDay}}
/* ===== END LOGIC ===== */
export { r2, num, addM, diffM, daysIn, fundInfo, sfTotal, weeksOf, calc }
