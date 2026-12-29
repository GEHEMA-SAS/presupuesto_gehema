/* ══ MÓDULO: VARIACIONES ══ */
function renderVariaciones(){
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Variaciones Presupuestales';
  document.getElementById('topSub').textContent=`${DB.config.mes} ${DB.config.ano}`;
  document.getElementById('topActions').innerHTML=`<button class="btn btn-gold btn-sm" onclick="pdfVariaciones()">⬇ PDF Variaciones</button> <button class="btn btn-gold btn-sm" onclick="pdfVariacionesArea()">⬇ PDF por Área</button>`;

  const items=DB.presupuesto;
  if(!items.length){
    document.getElementById('scrollArea').innerHTML=`<div class="empty"><div class="ico">📉</div><h3>Sin presupuesto</h3><p>Importa el Excel primero para ver las variaciones.</p></div>`;
    return;
  }

  // Recalcular ejecutados desde los cuadros
  const ejecutadosPorId={};
  Object.assign(ejecutadosPorId, calcEjecutadoPorId());
  items.forEach(it=>{ it.ejecutado=ejecutadosPorId[it.id]||0; });

  const totalPres=items.reduce((s,i)=>s+i.valor,0);
  const totalEjec=items.reduce((s,i)=>s+i.ejecutado,0);
  const totalVar=totalEjec-totalPres;
  const totalPct=pct(totalEjec,totalPres);

  const byArea={};
  items.forEach(it=>{ if(!byArea[it.area])byArea[it.area]=[]; byArea[it.area].push(it); });

  let html=`<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px">
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Presupuestado</div>
      <div style="font-size:16px;font-weight:700;margin-top:4px;font-variant-numeric:tabular-nums">${fmt(totalPres)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Ejecutado</div>
      <div style="font-size:16px;font-weight:700;color:var(--gv2);margin-top:4px;font-variant-numeric:tabular-nums">${fmt(totalEjec)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Variación $</div>
      <div style="font-size:16px;font-weight:700;color:${totalVar>0?'var(--red)':'var(--gv2)'};margin-top:4px;font-variant-numeric:tabular-nums">${fmt(totalVar)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">% Ejecución</div>
      <div style="font-size:22px;font-weight:700;color:${totalPct>100?'var(--red)':totalPct>80?'var(--orange)':'var(--gv2)'};margin-top:4px">${totalPct}%</div>
      <div class="prog-bar" style="margin-top:8px"><div class="prog-fill ${totalPct>100?'over':totalPct>80?'warn':''}" style="width:${Math.min(totalPct,100)}%"></div></div>
    </div>
  </div>`;

  // ── Ingresos: presupuestado vs recibido (solo si hay presupuesto de ingresos y el usuario puede verlo) ──
  if(typeof Sync==='undefined'||Sync.puedeGuardar()){
    const di=ingresosMesData();
    if(di.lineas.length){
      const cv=v=>v>0?'var(--gv2)':v<0?'var(--red)':'var(--fg2)';
      html+=`<div class="var-area-head"><h4>💵 Ingresos — presupuestado vs recibido</h4>
        <span class="area-kpi">Recibido: ${fmt(di.tRec)} / ${fmt(di.tEsp)} · ${di.cumpl}% · Var: ${fmt(di.variacion)}</span></div>
        <div class="tbl-wrap" style="border-radius:0 0 var(--r) var(--r);margin-bottom:12px"><table><thead><tr><th>Cliente / fuente</th><th>Concepto</th><th class="r">Esperado</th><th class="r">Recibido</th><th class="r">Por recibir</th><th class="r">Variación $</th><th>% Cumpl.</th></tr></thead><tbody>
        ${di.lineas.map(l=>`<tr><td><strong>${escH(l.fuente)}</strong></td><td class="muted">${escH(l.conc||'')}</td><td class="r">${fmt(l.esperado)}</td><td class="r" style="color:var(--gv2)">${l.recibido?fmt(l.recibido):'—'}</td><td class="r" style="color:var(--orange)">${l.porRecibir?fmt(l.porRecibir):'—'}</td><td class="r" style="color:${cv(l.variacion)}">${fmt(l.variacion)}</td><td>${l.cumpl}%</td></tr>`).join('')}
        ${di.sinLinea.length?`<tr><td colspan="7" style="background:#FFF3E0;color:var(--orange);font-weight:700;font-size:11px">INGRESOS NO PRESUPUESTADOS</td></tr>
        ${di.sinLinea.map(i=>`<tr style="background:#FFF8F0"><td>${escH(i.desc||'')}</td><td class="muted">${escH(i._cuadro)} · ${escH(i.fecha||'')}</td><td class="r">—</td><td class="r" style="color:var(--orange)">${ingRecibido(i)?fmt(i.valor||0):'—'}</td><td class="r">${ingRecibido(i)?'—':fmt(i.valor||0)}</td><td></td><td></td></tr>`).join('')}
        <tr style="background:#FFE0B2;font-weight:700"><td colspan="3">Subtotal no presupuestado</td><td class="r">${fmt(di.sinRec)}</td><td class="r">${di.sinPor?fmt(di.sinPor):'—'}</td><td></td><td></td></tr>`:''}
        <tr class="tfoot-row"><td colspan="2">TOTAL INGRESOS</td><td class="r">${fmt(di.tEsp)}</td><td class="r">${fmt(di.totalRec)}</td><td class="r">${fmt(di.tPor+di.sinPor)}</td><td class="r" style="color:${cv(di.variacionTotal)}">${fmt(di.variacionTotal)}</td><td>${di.tEsp?Math.round(di.totalRec/di.tEsp*100):0}%</td></tr>
        </tbody></table></div>`;
    }
  }

  AREA_ORDER.forEach(area=>{
    const its=(byArea[area]||[]);
    if(!its.length)return;
    const aPres=its.reduce((s,i)=>s+i.valor,0);
    const aEjec=its.reduce((s,i)=>s+i.ejecutado,0);
    const aVar=aEjec-aPres;
    const aPct=pct(aEjec,aPres);
    html+=`<div class="var-area-head">
      <h4>${area}</h4>
      <span class="area-kpi">Ejec: ${fmt(aEjec)} / ${fmt(aPres)} · ${aPct}% · Var: ${fmt(aVar)}</span>
    </div>
    <div class="tbl-wrap" style="border-radius:0 0 var(--r) var(--r);margin-bottom:4px">
    <table><thead><tr>
      <th>ID</th><th>Concepto</th><th>Proveedor</th>
      <th class="r">Presupuestado</th><th class="r">Ejecutado</th><th class="r">Variación $</th><th>% Ejec</th><th>Estado</th>
    </tr></thead><tbody>`;
    sortArea(its).forEach(item=>{
      const var$=item.ejecutado-item.valor;
      const p=pct(item.ejecutado,item.valor);
      const estadoC={'Aprobado Gerencia':'chip-ok','Pendiente':'chip-pend','Solicitado a Gerencia':'chip-sol','Reprogramado':'chip-reprogram','Cancelado':'chip-cancel','Pago Parcial':'chip-parcial','Ejecutado':'chip-ejec','Programado':'chip-prog'}[item.estado]||'chip-pend';
      html+=`<tr>
        <td class="id">${item.id}</td><td>${item.conc}</td><td class="muted">${item.prov}</td>
        <td class="r bold">${fmt(item.valor)}</td>
        <td class="r" style="color:${item.ejecutado?'var(--gv2)':'var(--fg3)'}">${item.ejecutado?fmt(item.ejecutado):'—'}</td>
        <td class="r ${var$>0?'neg':var$<0?'pos':''}">${item.ejecutado?fmt(var$):'—'}</td>
        <td><span style="font-size:11px;font-weight:700;color:${p>100?'var(--red)':p>80?'var(--orange)':'var(--gv2)'}">${item.ejecutado?p+'%':'—'}</span></td>
        <td><span class="chip ${estadoC}">${item.estado}</span></td>
      </tr>`;
    });
    html+=`<tr class="tfoot-row"><td colspan="3">TOTAL ${area.toUpperCase()}</td>
      <td class="r">${fmt(aPres)}</td><td class="r" style="color:var(--gv2)">${fmt(aEjec)}</td>
      <td class="r ${aVar>0?'neg':'pos'}">${fmt(aVar)}</td><td>${aPct}%</td><td></td></tr>
    </tbody></table></div>`;
  });

  document.getElementById('scrollArea').innerHTML=html;
}

