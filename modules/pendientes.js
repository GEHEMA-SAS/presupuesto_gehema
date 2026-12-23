/* ══ MÓDULO: PENDIENTES ══ */
// Lista de compromisos pendientes: aprobados/programados sin pagar + SALDOS de pagos parciales.
// Cada ítem trae _pv (valor pendiente) y _parcial (true si ya tiene un pago parcial).
function listaPendientes(){
  const ej=calcEjecutadoPorId();
  const out=[];
  (DB.presupuesto||[]).forEach(i=>{
    const pagado=ej[i.id]||0, valor=i.valor||0;
    const parcial=pagado>0&&pagado<valor&&(i.estado==='Pago Parcial'||i.estado==='Programado');
    if(parcial){
      const saldo=(i.estado==='Pago Parcial'&&i._saldoPendiente>0)?i._saldoPendiente:Math.max(0,valor-pagado);
      if(saldo>0)out.push({...i,_pv:saldo,_parcial:true,_pagado:pagado});
    } else if((i.estado==='Aprobado Gerencia'||i.estado==='Programado')&&!i.ejecutado&&!pagado){
      out.push({...i,_pv:valor,_parcial:false,_pagado:0});
    }
  });
  return out;
}
function renderPendientes(){
  sincEstadosPresupuesto();
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Compromisos Pendientes';
  document.getElementById('topSub').textContent=`${DB.config.mes} ${DB.config.ano}`;
  document.getElementById('topActions').innerHTML=`<button class="btn btn-gold btn-sm" onclick="pdfPendientes()">⬇ PDF Pendientes</button>`;

  const aprobados=listaPendientes();
  if(!aprobados.length){
    document.getElementById('scrollArea').innerHTML=`<div class="empty"><div class="ico">⏳</div><h3>Sin pendientes aprobados</h3><p>Todos los ítems aprobados han sido ejecutados o no hay presupuesto cargado.</p></div>`;
    return;
  }

  const totalPend=aprobados.reduce((s,i)=>s+i._pv,0);
  const nParc=aprobados.filter(i=>i._parcial).length, vParc=aprobados.filter(i=>i._parcial).reduce((t,i)=>t+i._pv,0);
  const byArea={};
  aprobados.forEach(i=>{ if(!byArea[i.area])byArea[i.area]=[]; byArea[i.area].push(i); });

  let html=`<div class="card" style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center">
    <div><div class="kpi-label" style="color:var(--fg2)">Total compromisos pendientes</div>
      <div style="font-size:20px;font-weight:700;color:var(--orange);margin-top:4px;font-variant-numeric:tabular-nums">${fmt(totalPend)}</div>
      ${nParc?`<div style="font-size:11px;color:var(--fg2);margin-top:4px">Incluye ${nParc} saldo(s) de pagos parciales por ${fmt(vParc)}</div>`:''}</div>
    <div style="font-size:28px;font-weight:700;color:var(--fg2)">${aprobados.length} ítems</div>
  </div>`;

  AREA_ORDER.forEach(area=>{
    const its=(byArea[area]||[]);
    if(!its.length)return;
    const aTotal=its.reduce((s,i)=>s+i._pv,0);
    html+=`<div class="var-area-head"><h4>${area}</h4><span class="area-kpi">${its.length} ítems · ${fmt(aTotal)}</span></div>
    <div class="tbl-wrap" style="border-radius:0 0 var(--r) var(--r);margin-bottom:4px">
    <table><thead><tr><th>ID</th><th>Concepto</th><th>Proveedor</th><th>Cat.</th><th class="r">Valor</th></tr></thead>
    <tbody>`;
    sortArea(its).forEach(item=>{
      html+=`<tr><td class="id">${item.id}</td><td>${item.conc}${item._parcial?` <span class="chip chip-pend" title="Ya se pagó ${fmt(item._pagado)} de ${fmt(item.valor)}">Saldo parcial</span><div style="font-size:10px;color:var(--fg3)">Presupuestado ${fmt(item.valor)} · pagado ${fmt(item._pagado)}</div>`:''}</td>
        <td class="muted">${item.prov}</td><td class="muted">${item.cat}</td>
        <td class="r bold" style="color:var(--orange)">${fmt(item._pv)}</td></tr>`;
    });
    html+=`<tr class="tfoot-row"><td colspan="4">SUBTOTAL ${area.toUpperCase()}</td><td class="r">${fmt(aTotal)}</td></tr>
    </tbody></table></div>`;
  });

  document.getElementById('scrollArea').innerHTML=html;
}

