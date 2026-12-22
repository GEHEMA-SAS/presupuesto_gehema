/* ══ RESPALDOS ══ */
const LS_LASTBK='GEHEMA_lastBackup', LS_SNAPS='GEHEMA_snaps';
function ultimoBackup(){ try{return localStorage.getItem(LS_LASTBK)||'';}catch(e){return '';} }
function descargarBackup(nombre){
  const blob=new Blob([JSON.stringify(DB,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url; a.download=nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
  try{ localStorage.setItem(LS_LASTBK,new Date().toISOString()); }catch(e){}
}
// Punto de restauración guardado en el navegador (últimos 3). No reemplaza el archivo descargado.
function tomarSnapshot(motivo){
  try{
    const data=JSON.stringify(DB);
    const max=Math.min(3,Math.floor(3500000/Math.max(data.length,1))-1);
    if(max<1){ localStorage.removeItem(LS_SNAPS); return; }
    const arr=JSON.parse(localStorage.getItem(LS_SNAPS)||'[]');
    arr.unshift({t:new Date().toISOString(),motivo,mes:DB.config.mes,ano:DB.config.ano,data});
    let keep=arr.slice(0,max);
    while(keep.length){
      try{ localStorage.setItem(LS_SNAPS,JSON.stringify(keep)); break; }catch(e){ keep.pop(); }
    }
  }catch(e){}
}
function respaldoAutomatico(motivo){
  tomarSnapshot(motivo);
  try{
    const d=new Date(), z=n=>String(n).padStart(2,'0');
    const stamp=`${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`;
    descargarBackup(`GEHEMA_auto_${motivo}_${DB.config.mes}${DB.config.ano}_${stamp}.json`);
    toast('💾 Respaldo descargado automáticamente','ok');
  }catch(e){}
}
function bannerBackup(){
  const lb=ultimoBackup();
  const dias=lb?Math.floor((Date.now()-new Date(lb).getTime())/86400000):null;
  if(dias!==null&&dias<3)return '';
  const txt=lb?`Hace ${dias} día${dias!==1?'s':''} que no descargas un respaldo`:'Aún no has descargado ningún respaldo';
  return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:#FFF8E1;border:1px solid #F9A825;border-radius:var(--r);padding:10px 14px;margin-bottom:14px;font-size:12px;color:#5D4037">
    <span>💾 <strong>${txt}.</strong> Tus datos viven solo en este navegador.</span>
    <button class="btn btn-sm" style="background:#F9A825;color:#000" onclick="exportarJSON();renderDashboard()">Descargar respaldo ahora</button></div>`;
}
function abrirRestaurar(){
  let snaps=[]; try{ snaps=JSON.parse(localStorage.getItem(LS_SNAPS)||'[]'); }catch(e){}
  document.getElementById('mconf_titulo').textContent='↩ Restaurar punto anterior';
  document.getElementById('mconf_msg').innerHTML=snaps.length
    ?`<p style="margin-bottom:10px;color:var(--fg2)">Se guardan solos al cerrar o reabrir un cuadro, abrir un mes nuevo e importar datos. Restaurar reemplaza los datos actuales (antes se guarda un punto con el estado de ahora).</p>`+
      snaps.map((x,i)=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--border)">
        <div><div style="font-weight:600;font-size:12px">${new Date(x.t).toLocaleString('es-CO')}</div>
        <div style="font-size:11px;color:var(--fg3)">${x.motivo} · ${x.mes} ${x.ano}</div></div>
        <button class="btn btn-secondary btn-sm" onclick="restaurarSnapshot(${i})">Restaurar</button></div>`).join('')
    :`<p style="color:var(--fg2)">Aún no hay puntos de restauración. Se crean solos al cerrar o reabrir un cuadro, abrir un mes nuevo o importar datos.</p>`;
  const btn=document.getElementById('mconf_ok');
  btn.textContent='Cerrar'; btn.onclick=()=>closeModal('modalConfirm');
  document.getElementById('modalConfirm').style.display='flex';
}
function restaurarSnapshot(i){
  let snaps=[]; try{ snaps=JSON.parse(localStorage.getItem(LS_SNAPS)||'[]'); }catch(e){}
  const x=snaps[i]; if(!x)return;
  if(!confirm('¿Restaurar los datos al '+new Date(x.t).toLocaleString('es-CO')+'? Se reemplazan los datos actuales.'))return;
  try{
    const d=JSON.parse(x.data);
    tomarSnapshot('antes-restaurar');
    DB=d; save(); closeModal('modalConfirm'); renderSidebar(); goMod(DB.currentMod||'dashboard');
    toast('✓ Datos restaurados','ok');
  }catch(e){ toast('No se pudo restaurar: '+e.message,'err'); }
}

// Ejecutado real: cuenta un pago solo si tiene fecha de pago o su cuadro está cerrado
function calcEjecutadoPorId(){
  const m={};
  Object.values(DB.cuadros).forEach(cu=>(cu.pagos||[]).forEach(pg=>{
    if(cu.cerrado||pg.fecha) m[pg.id]=(m[pg.id]||0)+(pg.valor||0);
  }));
  return m;
}
function fmtDate(v){
  if(!v)return'';
  if(v instanceof Date) return v.toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'});
  if(String(v).includes('/'))return v;
  const d=new Date(v); if(!isNaN(d)) return d.toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'});
  return v;
}
function calcSaldo(c){
  if(!c)return 0;
  const ing=sumIngRecibidos(c);
  const egr=(c.pagos||[]).reduce((s,p)=>s+p.valor,0);
  return (c.saldoInicial||0)+ing-egr;
}
function getLastSaldo(){
  const ids=Object.keys(DB.cuadros).sort();
  if(!ids.length)return 0;
  return calcSaldo(DB.cuadros[ids[ids.length-1]]);
}
function getPrevId(id){
  const ids=Object.keys(DB.cuadros).sort();
  const idx=ids.indexOf(id);
  return idx>0?ids[idx-1]:null;
}

