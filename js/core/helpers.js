/* ══ HELPERS ══ */
function fmt(v){
  if(v===null||v===undefined)return'—';
  const neg=v<0;
  const s=Math.abs(Math.round(v)).toLocaleString('de-DE');
  return neg?`$ -${s}`:`$ ${s}`;
}
function pct(a,b){ return b?Math.round(a/b*100):0; }
// Formato con puntos de miles en campos de valor ($ 1.234.567)
function fmtMilesStr(v){
  if(typeof v==='number')v=String(Math.round(v));
  let t=String(v==null?'':v);
  const neg=t.trim().startsWith('-');
  const dig=t.replace(/\D/g,'');
  if(!dig)return neg?'-':'';
  return (neg?'-':'')+dig.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
}
function milesInput(el){
  const pos=el.selectionStart, antes=el.value;
  const digAntes=antes.slice(0,pos).replace(/\D/g,'').length;
  const nuevo=fmtMilesStr(antes);
  if(nuevo===antes)return;
  el.value=nuevo;
  let n=0,i=0; for(;i<nuevo.length&&n<digAntes;i++){ if(/\d/.test(nuevo[i]))n++; }
  try{ el.setSelectionRange(i,i); }catch(e){}
}
document.addEventListener('input',e=>{ const t=e.target; if(t&&t.dataset&&t.dataset.miles!==undefined)milesInput(t); });
function numInput(id){ const el=document.getElementById(id); return el?parseNum(el.value):0; }
function setNum(id,v){ const el=document.getElementById(id); if(el)el.value=(v===''||v==null)?'':fmtMilesStr(v); }
function parseNum(s){
  if(!s)return 0;
  return parseFloat(String(s).replace(/\./g,'').replace(',','.').replace(/[^0-9.\-]/g,''))||0;
}
let _pagosOrden='area'; // agrupado por área; dentro de cada área, cronológico
function setPagosOrden(v){ _pagosOrden=v; renderPagos(); }
function fechaVis(f){ return isoToDmy(f)||f||'—'; } // muestra siempre DD/MM/AAAA
function fechaKey(f){ return dmyToIso(f)||'9999-99-99'; } // sin fecha al final
function sortFecha(arr){ return [...arr].sort((a,b)=>{
  const fa=fechaKey(a.fecha), fb=fechaKey(b.fecha);
  if(fa!==fb)return fa<fb?-1:1;
  const ai=AREA_ORDER.indexOf(a.area), bi=AREA_ORDER.indexOf(b.area);
  if(ai!==bi)return(ai===-1?99:ai)-(bi===-1?99:bi);
  return String(a.id||'').localeCompare(String(b.id||''));
}); }
// Por área (orden fijo) y, dentro de cada área, por fecha de pago (sin fecha al final)
function sortAreaFecha(arr){ return [...arr].sort((a,b)=>{
  const ai=AREA_ORDER.indexOf(a.area), bi=AREA_ORDER.indexOf(b.area);
  if(ai!==bi)return(ai===-1?99:ai)-(bi===-1?99:bi);
  if((a.area||'')!==(b.area||''))return String(a.area||'').localeCompare(String(b.area||''));
  const fa=fechaKey(a.fecha), fb=fechaKey(b.fecha);
  if(fa!==fb)return fa<fb?-1:1;
  return String(a.id||'').localeCompare(String(b.id||''));
}); }
function sortArea(arr){ return [...arr].sort((a,b)=>{
  const ai=AREA_ORDER.indexOf(a.area), bi=AREA_ORDER.indexOf(b.area);
  if(ai!==bi)return(ai===-1?99:ai)-(bi===-1?99:bi);
  if(a.cat<b.cat)return-1; if(a.cat>b.cat)return 1;
  if((a.id||'')<(b.id||''))return-1; if((a.id||'')>(b.id||''))return 1;
  return 0;
}); }
function hoy(){
  const d=new Date();
  return d.toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'});
}
function dmyToIso(f){
  if(!f)return'';
  const m=String(f).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if(m)return `${m[3]}-${m[2]}-${m[1]}`;
  return /^\d{4}-\d{2}-\d{2}/.test(String(f))?String(f).slice(0,10):'';
}
function isoToDmy(iso){
  const m=String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m?`${m[3]}/${m[2]}/${m[1]}`:'';
}
// Saldo del dashboard: solo descuenta pagos que ya tienen fecha de pago
function getSaldoDashboard(){
  const ids=Object.keys(DB.cuadros).sort();
  if(!ids.length)return {saldo:0,sinFecha:0,nSinFecha:0};
  const c=DB.cuadros[ids[ids.length-1]];
  const ing=sumIngRecibidos(c);
  let egr=0,sinFecha=0,n=0;
  (c.pagos||[]).forEach(p=>{ if(p.fecha)egr+=(p.valor||0); else {sinFecha+=(p.valor||0);n++;} });
  return {saldo:(c.saldoInicial||0)+ing-egr,sinFecha,nSinFecha:n};
}
// Ingresos: un ingreso 'Esperado' (por recibir) no afecta saldos hasta que se marque Recibido
function ingRecibido(i){ return i.estado!=='Esperado'; }
function sumIngRecibidos(c){ return (c.ingresos||[]).filter(ingRecibido).reduce((t,i)=>t+(i.valor||0),0); }
function sumIngEsperados(c){ return (c.ingresos||[]).filter(i=>!ingRecibido(i)).reduce((t,i)=>t+(i.valor||0),0); }

