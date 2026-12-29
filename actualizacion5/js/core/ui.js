/* ══ TOAST ══ */
function toast(msg,type='ok'){
  const c=document.getElementById('toasts');
  const t=document.createElement('div');
  t.className=`toast ${type}`;
  t.textContent=msg;
  c.appendChild(t);
  setTimeout(()=>t.remove(),3200);
}

/* ══ SIDEBAR ══ */
function renderSidebar(){
  // Mes label
  document.getElementById('sbMesLabel').textContent=`${DB.config.mes} ${DB.config.ano}`;
  // Cuadro list
  const cl=document.getElementById('cuadroList');
  const ids=Object.keys(DB.cuadros).sort();
  cl.innerHTML=ids.length?ids.map(id=>{
    const n=(DB.cuadros[id].pagos||[]).length;
    const act=id===DB.currentCuadro?'active':'';
    return`<div class="sb-item ${act}" onclick="selectCuadro('${id}')">
      <span class="ico">📋</span>${id}
      <span class="sb-badge">${n}</span>
    </div>`;
  }).join(''):'<div style="padding:6px 18px;font-size:11px;color:rgba(255,255,255,.3)">Sin cuadros</div>';
  // Módulo activo
  document.querySelectorAll('.sb-item[data-m]').forEach(el=>el.classList.toggle('active',el.dataset.m===DB.currentMod));
  // Saldo (misma regla que el dashboard: solo pagos con fecha de pago)
  const sf=getSaldoDashboard().saldo;
  const sfEl=document.getElementById('sbSaldo');
  sfEl.textContent=fmt(sf);
  sfEl.style.color=sf<0?'var(--redsurface)':'#A5D6A7';
}

/* ══ NAVEGACIÓN ══ */
function goMod(m){
  DB.currentMod=m; save(); renderSidebar();
  if(m==='dashboard')renderDashboard();
  else if(m==='presupuesto')renderPresupuesto();
  else if(m==='pagos')renderPagos();
  else if(m==='saldos')renderSaldos();
  else if(m==='variaciones')renderVariaciones();
  else if(m==='pendientes')renderPendientes();
  else if(m==='obligaciones')renderObligaciones();
  else if(m==='credprov')renderCredProv();
  else if(m==='gerencia')renderGerencia();
  else if(m==='ingpres')renderIngresosPres();
  else if(m==='usuarios')renderUsuarios();
  else if(m==='config')renderConfig();
}
function selectCuadro(id){
  DB.currentCuadro=id; save(); renderSidebar();
  DB.currentMod='pagos'; renderPagos();
}

