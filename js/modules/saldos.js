/* ══ MÓDULO: CONTROL DE SALDOS ══ */
function renderSaldos(){
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Control de Saldos';
  document.getElementById('topSub').textContent='Historial encadenado';
  document.getElementById('topActions').innerHTML=`<button class="btn btn-gold btn-sm" onclick="pdfSaldos()">⬇ PDF Historial</button>`;

  const ids=Object.keys(DB.cuadros).sort();
  if(!ids.length){
    document.getElementById('scrollArea').innerHTML=`<div class="empty"><div class="ico">🔗</div><h3>Sin historial</h3><p>Importa cuadros desde el Excel para ver la cadena de saldos.</p></div>`;
    return;
  }

  let acumIng=0, acumEgr=0;
  const rows=ids.map(id=>{
    const c=DB.cuadros[id];
    const ing=sumIngRecibidos(c);
    const egr=(c.pagos||[]).reduce((s,p)=>s+p.valor,0);
    const sf=(c.saldoInicial||0)+ing-egr;
    acumIng+=ing; acumEgr+=egr;
    return{id,fecha:c.fecha,si:c.saldoInicial||0,ing,egr,sf,n:(c.pagos||[]).length,isCur:id===DB.currentCuadro};
  });

  const sfFinal=rows.length?rows[rows.length-1].sf:0;
  let html=`
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:20px">
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Total ingresos ${DB.config.mes}</div>
      <div style="font-size:17px;font-weight:700;color:var(--gv2);margin-top:4px;font-variant-numeric:tabular-nums">${fmt(acumIng)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Total egresos ${DB.config.mes}</div>
      <div style="font-size:17px;font-weight:700;color:var(--red);margin-top:4px;font-variant-numeric:tabular-nums">${fmt(acumEgr)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Saldo final acumulado</div>
      <div style="font-size:17px;font-weight:700;color:${sfFinal<0?'var(--red)':'var(--gv2)'};margin-top:4px;font-variant-numeric:tabular-nums">${fmt(sfFinal)}</div></div>
  </div>
  <div class="sec-head">Cadena de Saldos</div>
  <div class="tbl-wrap"><table>
    <thead><tr><th>Cuadro</th><th>Fecha</th><th class="r">Saldo Inicial</th><th class="r">Ingresos</th>
      <th class="r">Egresos</th><th class="r">Saldo Final</th><th style="text-align:center">Pagos</th><th>Estado</th></tr></thead>
    <tbody>`;

  rows.forEach(r=>{
    const sfC=r.sf<0?'neg':'pos';
    const siC=r.si<0?'neg':'pos';
    const cls=r.isCur?'gold-row':'';
    html+=`<tr class="${cls}" style="cursor:pointer" onclick="selectCuadro('${r.id}')">
      <td class="id" style="color:${r.isCur?'var(--gold)':'var(--gv1)'}">${r.id}</td>
      <td>${r.fecha||'—'}</td>
      <td class="r ${siC}">${fmt(r.si)}</td>
      <td class="r" style="color:var(--gv2)">${r.ing?fmt(r.ing):'—'}</td>
      <td class="r" style="color:var(--orange)">${fmt(r.egr)}</td>
      <td class="r bold ${sfC}">${fmt(r.sf)}</td>
      <td style="text-align:center">${r.n}</td>
      <td><span class="chip ${r.isCur?'chip-current':'chip-ok'}">${r.isCur?'ACTUAL':'Cerrado'}</span></td>
    </tr>`;
  });
  html+=`</tbody></table></div>`;
  document.getElementById('scrollArea').innerHTML=html;
}

