/* ══ MÓDULO: PENDIENTES ══ */
function renderPendientes(){
  sincEstadosPresupuesto();
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Compromisos Pendientes';
  document.getElementById('topSub').textContent=`${DB.config.mes} ${DB.config.ano}`;
  document.getElementById('topActions').innerHTML=`<button class="btn btn-gold btn-sm" onclick="pdfPendientes()">⬇ PDF Pendientes</button>`;

  const aprobados=DB.presupuesto.filter(i=>(i.estado==='Aprobado Gerencia'||i.estado==='Programado')&&!i.ejecutado);
  if(!aprobados.length){
    document.getElementById('scrollArea').innerHTML=`<div class="empty"><div class="ico">⏳</div><h3>Sin pendientes aprobados</h3><p>Todos los ítems aprobados han sido ejecutados o no hay presupuesto cargado.</p></div>`;
    return;
  }

  const totalPend=aprobados.reduce((s,i)=>s+i.valor,0);
  const byArea={};
  aprobados.forEach(i=>{ if(!byArea[i.area])byArea[i.area]=[]; byArea[i.area].push(i); });

  let html=`<div class="card" style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center">
    <div><div class="kpi-label" style="color:var(--fg2)">Total compromisos pendientes</div>
      <div style="font-size:20px;font-weight:700;color:var(--orange);margin-top:4px;font-variant-numeric:tabular-nums">${fmt(totalPend)}</div></div>
    <div style="font-size:28px;font-weight:700;color:var(--fg2)">${aprobados.length} ítems</div>
  </div>`;

  AREA_ORDER.forEach(area=>{
    const its=(byArea[area]||[]);
    if(!its.length)return;
    const aTotal=its.reduce((s,i)=>s+i.valor,0);
    html+=`<div class="var-area-head"><h4>${area}</h4><span class="area-kpi">${its.length} ítems · ${fmt(aTotal)}</span></div>
    <div class="tbl-wrap" style="border-radius:0 0 var(--r) var(--r);margin-bottom:4px">
    <table><thead><tr><th>ID</th><th>Concepto</th><th>Proveedor</th><th>Cat.</th><th class="r">Valor</th></tr></thead>
    <tbody>`;
    sortArea(its).forEach(item=>{
      html+=`<tr><td class="id">${item.id}</td><td>${item.conc}</td>
        <td class="muted">${item.prov}</td><td class="muted">${item.cat}</td>
        <td class="r bold" style="color:var(--orange)">${fmt(item.valor)}</td></tr>`;
    });
    html+=`<tr class="tfoot-row"><td colspan="4">SUBTOTAL ${area.toUpperCase()}</td><td class="r">${fmt(aTotal)}</td></tr>
    </tbody></table></div>`;
  });

  document.getElementById('scrollArea').innerHTML=html;
}

