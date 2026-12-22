/* ══ MÓDULO: DASHBOARD ══ */
function renderDashboard(){
  if(typeof Sync!=='undefined'&&!Sync.esEditor())return renderDashboardLectura();
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Dashboard';
  document.getElementById('topSub').textContent=`${DB.config.mes} ${DB.config.ano} — Resumen ejecutivo`;
  document.getElementById('topActions').innerHTML=`<button class="btn btn-secondary btn-sm" onclick="document.getElementById('xlsmInput').click()">📂 Actualizar Excel</button>`;

  const items=DB.presupuesto;
  const cuadros=Object.values(DB.cuadros);
  sincEstadosPresupuesto();
  const _ejD=calcEjecutadoPorId();
  DB.presupuesto.forEach(it=>{ it.ejecutado=_ejD[it.id]||0; });
  const sd=getSaldoDashboard();
  const sf=sd.saldo;
  const totalPres=items.reduce((s,i)=>s+i.valor,0);
  const totalEjec=items.reduce((s,i)=>s+i.ejecutado,0);
  const totalPend=items.filter(i=>(i.estado==='Aprobado Gerencia'||i.estado==='Programado')&&!i.ejecutado).reduce((s,i)=>s+i.valor,0);
  const totalObligs=DB.obligaciones.reduce((s,o)=>s+o.cuota,0);
  const pctEjec=pct(totalEjec,totalPres);
  const sfColor=sf<0?'var(--red)':'var(--gv2)';

  // Saldo inicial del mes — primer cuadro del mes activo (por fecha)
  const mesCfg=DB.config.mes||''; const anoCfg=DB.config.ano||'';
  const MESES_NUM={'enero':'01','febrero':'02','marzo':'03','abril':'04','mayo':'05','junio':'06',
    'julio':'07','agosto':'08','septiembre':'09','octubre':'10','noviembre':'11','diciembre':'12'};
  const mesNum=MESES_NUM[mesCfg.toLowerCase()]||'';
  const prefMes=mesNum?`${anoCfg}-${mesNum}`:'';
  const cuadrosOrden=Object.values(DB.cuadros).sort((a,b)=>fechaKey(a.fecha)<fechaKey(b.fecha)?-1:fechaKey(a.fecha)>fechaKey(b.fecha)?1:0);
  const cuadrosMes=prefMes?cuadrosOrden.filter(c=>fechaKey(c.fecha).startsWith(prefMes)):cuadrosOrden;
  const primerCuadro=(cuadrosMes.length?cuadrosMes:cuadrosOrden)[0]||null;
  // Prioridad: valor manual guardado en config, si no el saldoInicial del primer cuadro del mes
  const saldoIniMes=DB.config.saldoInicioMes!=null?DB.config.saldoInicioMes:(primerCuadro?primerCuadro.saldoInicial||0:null);

  // Pagos vencidos
  const hoyDash=new Date().setHours(0,0,0,0);
  const vencidos=(DB.presupuesto||[]).filter(it=>{
    if(!it.fechaPago)return false;
    if(it.estado==='Ejecutado'||it.estado==='Cancelado')return false;
    return new Date(it.fechaPago+'T00:00:00').getTime()<hoyDash;
  });
  const valorVenc=i=>i.estado==='Pago Parcial'&&i._saldoPendiente>0?i._saldoPendiente:i.valor;
  const totalVencido=vencidos.reduce((s,i)=>s+valorVenc(i),0);

  // ── KPI tiles ──
  let html=`${bannerBackup()}<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:22px">
    <div class="card" style="padding:16px;border-left:3px solid var(--gv2);cursor:pointer" title="Clic para editar saldo de inicio del mes" onclick="editarSaldoIniMes()">
      <div style="display:flex;justify-content:space-between;align-items:flex-start">
        <div style="font-size:22px;margin-bottom:6px">🏁</div>
        <span style="font-size:10px;color:var(--gv2);font-weight:600">✏</span>
      </div>
      <div style="font-size:10px;font-weight:700;color:var(--fg2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">Saldo Inicio ${mesCfg}</div>
      <div style="font-size:15px;font-weight:700;color:${saldoIniMes!==null&&saldoIniMes<0?'var(--red)':'var(--fg)'};font-variant-numeric:tabular-nums;line-height:1.2">${saldoIniMes!==null?fmt(saldoIniMes):'—'}</div>
    </div>
    <div class="card" style="padding:16px">
      <div style="font-size:22px;margin-bottom:6px">💰</div>
      <div style="font-size:10px;font-weight:700;color:var(--fg2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">Saldo Actual</div>
      <div style="font-size:15px;font-weight:700;color:${sf<0?'var(--red)':'var(--gv2)'};font-variant-numeric:tabular-nums;line-height:1.2">${fmt(sf)}</div>
      ${sd.nSinFecha?`<div style="font-size:10px;color:var(--orange);margin-top:6px">⏳ ${sd.nSinFecha} pago${sd.nSinFecha!==1?'s':''} sin fecha (${fmt(sd.sinFecha)}) no descontado${sd.nSinFecha!==1?'s':''}</div>`:''}
    </div>
    ${tile('📊','Total Presupuestado',fmt(totalPres),'var(--fg)')}
    ${tile('✅','Ejecutado',fmt(totalEjec)+'  ('+pctEjec+'%)','var(--gv2)')}
    ${tile('⏳','Compromisos Pendientes',fmt(totalPend),'var(--orange)')}
    ${tile('🏦','Oblig. Financieras Mes',fmt(totalObligs),'var(--red)')}
    ${vencidos.length?`<div class="card" style="padding:16px;border:2px solid var(--red);background:var(--redbg)">
      <div style="font-size:22px;margin-bottom:6px">🚨</div>
      <div style="font-size:10px;font-weight:700;color:var(--red);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">Pagos Vencidos (${vencidos.length})</div>
      <div style="font-size:15px;font-weight:700;color:var(--red);font-variant-numeric:tabular-nums;line-height:1.2">${fmt(totalVencido)}</div>
    </div>`:''}
  </div>`;

  // ── Tile ingresos del mes ──
  const totalIngMes=Object.values(DB.cuadros).reduce((s,c)=>s+sumIngRecibidos(c),0);
  const todosIngresos=Object.values(DB.cuadros).flatMap(c=>(c.ingresos||[]).map(i=>({...i,cuadroId:c.id})));
  const totalIngEsp=Object.values(DB.cuadros).reduce((t,c)=>t+sumIngEsperados(c),0);
  if(todosIngresos.length){
    html+=`<div class="card" style="padding:16px;border-left:3px solid var(--gv2);cursor:pointer" onclick="toggleIngDash()" title="Ver detalle de ingresos">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
        <div style="font-size:22px">💵</div>
        <span id="ingDashToggle" style="font-size:11px;color:var(--gv2);font-weight:600">▼ Ver detalle</span>
      </div>
      <div style="font-size:10px;font-weight:700;color:var(--fg2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">Ingresos Recibidos del Mes (${todosIngresos.filter(ingRecibido).length})</div>
      <div style="font-size:15px;font-weight:700;color:var(--gv2);font-variant-numeric:tabular-nums">${fmt(totalIngMes)}</div>
      ${totalIngEsp?`<div style="font-size:10px;color:var(--orange);margin-top:6px">⏳ Por recibir: ${fmt(totalIngEsp)} (${todosIngresos.filter(i=>!ingRecibido(i)).length})</div>`:''}
    </div>
    <div id="ingDashDetail" style="display:none;margin-bottom:16px">
      <div class="tbl-wrap" style="border:1px solid var(--gv2);border-top:none;border-radius:0 0 var(--r) var(--r)">
        <table><thead style="background:#E8F5E9"><tr>
          <th>Cuadro</th><th>Fecha</th><th>Descripción</th><th>Estado</th><th class="r">Valor</th>
        </tr></thead><tbody>
        ${todosIngresos.sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||'')).map(i=>`<tr>
          <td class="id">${i.cuadroId}</td>
          <td style="white-space:nowrap;font-size:11px">${i.fecha||'—'}</td>
          <td>${i.desc||'—'}</td>
          <td>${ingRecibido(i)?`<span class="chip chip-ok">✓ Recibido${i.fechaRecibido?' · '+i.fechaRecibido:''}</span>`:'<span class="chip chip-pend">⏳ Por recibir</span>'}</td>
          <td class="r bold" style="color:${ingRecibido(i)?'var(--gv2)':'var(--orange)'}">${fmt(i.valor)}</td>
        </tr>`).join('')}
        <tr style="background:#E8F5E9;font-weight:700">
          <td colspan="4" style="text-align:right;padding-right:12px">TOTAL RECIBIDO</td>
          <td class="r" style="color:var(--gv2)">${fmt(totalIngMes)}</td>
        </tr>
        ${totalIngEsp?`<tr style="background:var(--orangebg);font-weight:700">
          <td colspan="4" style="text-align:right;padding-right:12px">POR RECIBIR</td>
          <td class="r" style="color:var(--orange)">${fmt(totalIngEsp)}</td>
        </tr>`:''}
        </tbody></table>
      </div>
    </div>`
  }

  // ── Tile pagos NP (No Presupuestados) ──
  const todosNP=Object.values(DB.cuadros).flatMap(c=>(c.pagos||[])
    .filter(p=>p.id==='NP'||p.tipo==='No Presupuestado')
    .map(p=>({...p,cuadroId:c.id})));
  if(todosNP.length){
    const totalNP=todosNP.reduce((t,p)=>t+(p.valor||0),0);
    const nSinF=todosNP.filter(p=>!p.fecha).length;
    html+=`<div class="card" style="padding:16px;border-left:3px solid var(--orange);cursor:pointer;margin-top:12px" onclick="toggleNPDash()" title="Ver detalle de pagos NP">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
        <div style="font-size:22px">🧾</div>
        <span id="npDashToggle" style="font-size:11px;color:var(--orange);font-weight:600">▼ Ver detalle</span>
      </div>
      <div style="font-size:10px;font-weight:700;color:var(--fg2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">Pagos No Presupuestados — NP (${todosNP.length})</div>
      <div style="font-size:15px;font-weight:700;color:var(--orange);font-variant-numeric:tabular-nums">${fmt(totalNP)}</div>
      ${nSinF?`<div style="font-size:10px;color:var(--orange);margin-top:6px">⏳ ${nSinF} sin fecha de pago</div>`:''}
    </div>
    <div id="npDashDetail" style="display:none;margin-bottom:16px">
      <div class="tbl-wrap" style="border:1px solid var(--orange);border-top:none;border-radius:0 0 var(--r) var(--r)">
        <table><thead style="background:var(--orangebg)"><tr>
          <th>Cuadro</th><th>Fecha</th><th>Área</th><th>Proveedor</th><th>Concepto</th><th class="r">Valor</th>
        </tr></thead><tbody>
        ${todosNP.sort((a,b)=>(dmyToIso(a.fecha)||'9999').localeCompare(dmyToIso(b.fecha)||'9999')).map(p=>`<tr>
          <td class="id">${p.cuadroId}</td>
          <td style="white-space:nowrap;font-size:11px">${p.fecha||'<span style="color:var(--orange);font-weight:700">⏳ Sin fecha</span>'}</td>
          <td class="muted">${p.area||''}</td>
          <td>${p.prov||''}</td>
          <td class="muted">${p.conc||''}</td>
          <td class="r bold" style="color:var(--orange)">${fmt(p.valor||0)}</td>
        </tr>`).join('')}
        <tr style="background:var(--orangebg);font-weight:700">
          <td colspan="5" style="text-align:right;padding-right:12px">TOTAL NP</td>
          <td class="r" style="color:var(--orange)">${fmt(totalNP)}</td>
        </tr>
        </tbody></table>
      </div>
    </div>`;
  }

  function tile(ico,label,val,color){
    return`<div class="card" style="padding:16px">
      <div style="font-size:22px;margin-bottom:6px">${ico}</div>
      <div style="font-size:10px;font-weight:700;color:var(--fg2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">${label}</div>
      <div style="font-size:15px;font-weight:700;color:${color};font-variant-numeric:tabular-nums;line-height:1.2">${val}</div>
    </div>`;
  }

  // ── Gráfica ejecución por área ──
  const byArea={};
  items.forEach(i=>{ if(!byArea[i.area]){byArea[i.area]={pres:0,ejec:0};} byArea[i.area].pres+=i.valor; byArea[i.area].ejec+=i.ejecutado; });
  const areas=AREA_ORDER.filter(a=>byArea[a]);
  const maxPres=Math.max(...areas.map(a=>byArea[a].pres),1);

  html+=`<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
  <div class="card">
    <div class="card-head"><div class="card-title">📉 Ejecución por Área</div></div>`;
  areas.forEach(area=>{
    const d=byArea[area];
    const p=pct(d.ejec,d.pres);
    const barW=Math.min(100,Math.round(d.pres/maxPres*100));
    const fillW=Math.min(100,Math.round(d.ejec/d.pres*100||0));
    const col=p>100?'var(--red)':p>80?'var(--orange)':'var(--gv2)';
    html+=`<div style="margin-bottom:12px">
      <div style="display:flex;justify-content:space-between;margin-bottom:3px">
        <span style="font-size:11px;font-weight:600">${area}</span>
        <span style="font-size:11px;color:${col};font-weight:700">${p}%</span>
      </div>
      <div style="position:relative;height:10px;background:var(--border2);border-radius:5px;width:${barW}%">
        <div style="position:absolute;left:0;top:0;height:100%;border-radius:5px;width:${fillW}%;background:${col};transition:width .4s"></div>
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:2px">
        <span style="font-size:9px;color:var(--fg3)">Ejec: ${fmt(d.ejec)}</span>
        <span style="font-size:9px;color:var(--fg3)">Pres: ${fmt(d.pres)}</span>
      </div>
    </div>`;
  });
  html+=`</div>`;

  // ── Flujo semanal ──
  // Si no vino del Excel, se calcula con los datos de la app (fecha de pago estimada vs pagos con fecha)
  let flujoAuto=false, sinFechaEst=0;
  let flujoUse=DB.flujoSemanal||[];
  if(!flujoUse.length&&prefMes){
    const [yy,mm]=prefMes.split('-').map(Number);
    const ultimo=new Date(yy,mm,0).getDate();
    const tramos=[[1,7],[8,14],[15,21],[22,28],[29,ultimo]].filter(t=>t[0]<=ultimo);
    const semanas=tramos.map((t,k)=>({semana:'S'+(k+1),periodo:`${t[0]}–${t[1]} ${mesCfg.substring(0,3).toLowerCase()}`,desde:t[0],hasta:t[1],requerido:0,pagado:0,pendiente:0}));
    const enSemana=iso=>{
      if(!iso||iso.slice(0,7)!==prefMes)return null;
      const d=parseInt(iso.slice(8,10));
      return semanas.find(w=>d>=w.desde&&d<=w.hasta)||null;
    };
    (DB.presupuesto||[]).forEach(it=>{
      if(it.estado==='Cancelado'||it.estado==='Reprogramado')return;
      if(!it.fechaPago){ sinFechaEst++; return; }
      const w=enSemana(it.fechaPago); if(!w)return;
      w.requerido+=(it.estado==='Pago Parcial'&&it._saldoPendiente>0)?it._saldoPendiente:(it.valor||0);
    });
    Object.values(DB.cuadros).forEach(cu=>(cu.pagos||[]).forEach(pg=>{
      const iso=dmyToIso(pg.fecha);
      const w=enSemana(iso); if(!w)return;
      w.pagado+=(pg.valor||0);
      if(pg.id==='NP')w.requerido+=(pg.valor||0); // un NP no tiene fecha estimada: cuenta como requerido al pagarse
    }));
    semanas.forEach(w=>{ w.pendiente=Math.max(0,w.requerido-w.pagado); });
    flujoUse=semanas.filter(w=>w.requerido>0||w.pagado>0);
    flujoAuto=flujoUse.length>0;
  }
  html+=`<div class="card">
    <div class="card-head"><div class="card-title">📆 Flujo Semanal del Mes</div>${flujoAuto?'<span style="font-size:10px;color:var(--fg3)">calculado con fechas de pago</span>':''}</div>`;
  if(flujoUse.length){
    const maxR=Math.max(...flujoUse.map(f=>Math.max(f.requerido,f.pagado)),1);
    const semColors=['#1A5E20','#2E7D32','#43A047','#66BB6A','#81C784'];
    flujoUse.forEach((f,i)=>{
      const reqPct=Math.round(f.requerido/maxR*100);
      const pagPct=Math.round(f.pagado/maxR*100);
      const pctCob=f.requerido?pct(f.pagado,f.requerido):(f.pagado?100:0);
      html+=`<div style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;margin-bottom:3px">
          <span style="font-size:11px;font-weight:600">${f.semana} <span style="font-weight:400;color:var(--fg2)">${f.periodo}</span></span>
          <span style="font-size:10px;color:${pctCob>=100?'var(--gv2)':pctCob>50?'var(--orange)':'var(--red)'};font-weight:700">${pctCob}% cubierto</span>
        </div>
        <div style="position:relative;height:10px;background:var(--border2);border-radius:5px">
          <div style="position:absolute;left:0;top:0;height:100%;border-radius:5px;width:${reqPct}%;background:var(--border);"></div>
          <div style="position:absolute;left:0;top:0;height:100%;border-radius:5px;width:${pagPct}%;background:${semColors[i]||'var(--gv2)'};"></div>
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:2px">
          <span style="font-size:9px;color:var(--fg3)">Pag: ${fmt(f.pagado)}</span>
          <span style="font-size:9px;color:var(--fg3)">Req: ${fmt(f.requerido)}</span>
        </div>
      </div>`;
    });
  } else {
    html+=`<div style="color:var(--fg3);font-size:12px;padding:12px 0">Sin ítems con fecha de pago estimada ni pagos con fecha en ${mesCfg} ${anoCfg}. Ponles fecha de pago para ver el flujo semanal, o importa el Excel.</div>`;
  }
  if(flujoAuto&&sinFechaEst){
    html+=`<div style="font-size:10px;color:var(--fg3);margin-top:4px">${sinFechaEst} ítem${sinFechaEst!==1?'s':''} del presupuesto sin fecha de pago estimada no se incluye${sinFechaEst!==1?'n':''}.</div>`;
  }
  html+=`</div></div>`;

  // ── Alertas pagos urgentes ──
  const hoyAlMs=new Date().setHours(0,0,0,0);
  const alertas=(DB.presupuesto||[]).filter(it=>{
    if(!it.fechaPago)return false;
    if(it.estado==='Ejecutado'||it.estado==='Cancelado')return false;
    const diff=Math.ceil((new Date(it.fechaPago+'T00:00:00').getTime()-hoyAlMs)/(1000*60*60*24));
    return diff<=3;
  }).sort((a,b)=>new Date(a.fechaPago)-new Date(b.fechaPago));
  if(alertas.length){
    const soloVenc=alertas.filter(it=>new Date(it.fechaPago+'T00:00:00').getTime()<hoyAlMs);
    const totalAlerta=alertas.reduce((s,i)=>s+i.valor,0);
    const totalSoloVenc=soloVenc.reduce((s,i)=>s+i.valor,0);
    html+=`<div class="sec-head" style="background:var(--red);color:#fff;display:flex;justify-content:space-between;align-items:center;cursor:pointer" onclick="toggleVencidosDash()">
      <span>⚠️ Pagos urgentes — vencidos o en los próximos 3 días</span>
      <span style="display:flex;align-items:center;gap:10px">
        <span style="font-size:12px;opacity:.9">${soloVenc.length>0?'🚨 Vencidos: '+fmt(totalSoloVenc)+'  · ':''}Total: ${fmt(totalAlerta)}</span>
        <span id="vencidosDashToggle" style="font-size:13px;font-weight:700">▲</span>
      </span>
    </div>
    <div id="vencidosDashDetail">
    <div class="tbl-wrap" style="border:2px solid var(--red);border-radius:0 0 var(--r) var(--r);margin-bottom:16px"><table>
    <thead style="background:var(--redbg)"><tr><th>ID</th><th>Concepto</th><th>Área</th><th>Proveedor</th><th class="r">Valor</th><th>Estado</th><th>F. Pago</th></tr></thead><tbody>`;
    alertas.forEach(it=>{
      const diff=Math.ceil((new Date(it.fechaPago+'T00:00:00').getTime()-hoyAlMs)/(1000*60*60*24));
      const fLabel=new Date(it.fechaPago+'T00:00:00').toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'});
      const badge=diff<0?`<span style="background:var(--red);color:#fff;border-radius:4px;padding:2px 7px;font-size:10px;font-weight:700">VENCIDO</span>`
        :diff===0?`<span style="background:var(--orange);color:#fff;border-radius:4px;padding:2px 7px;font-size:10px;font-weight:700">HOY</span>`
        :`<span style="background:var(--orange);color:#fff;border-radius:4px;padding:2px 7px;font-size:10px;font-weight:700">en ${diff}d</span>`;
      html+=`<tr style="background:${diff<0?'var(--redbg)':'#FFF8E1'}">
        <td class="id">${it.id}</td><td>${it.conc}</td><td class="muted">${it.area||''}</td>
        <td class="muted">${it.prov}</td><td class="r bold neg">${fmt(it.estado==='Pago Parcial'&&it._saldoPendiente>0?it._saldoPendiente:it.valor)}</td>
        <td><span class="chip ${it.estado==='Pago Parcial'?'chip-parcial':'chip-pend'}">${it.estado}</span></td>
        <td style="white-space:nowrap">${badge} ${fLabel}</td></tr>`;
    });
    html+=`</tbody></table></div></div>`;
  }

  // ── Vencimientos próximos ──
  const hoy30=new Date(); hoy30.setDate(hoy30.getDate()+30);
  const proximos=(DB.obligaciones||[]).filter(o=>o.cuota>0&&o.estado!=='En negociación').slice(0,6);
  if(proximos.length){
    html+=`<div class="sec-head">🏦 Obligaciones Vigentes este Mes</div>
    <div class="tbl-wrap"><table>
      <thead><tr><th>Entidad</th><th>Tipo</th><th>Vencimiento</th><th class="r">Cuota</th><th class="r">Capital</th><th class="r">Intereses</th><th class="r">Saldo Deuda</th><th>Estado</th></tr></thead>
      <tbody>`;
    proximos.forEach(o=>{
      const estC=o.estado==='Vigente'?'chip-ok':o.estado==='En negociación'?'chip-reprogram':'chip-pend';
      html+=`<tr>
        <td class="bold" style="font-size:12px">${o.entidad}</td>
        <td class="muted">${o.tipo}</td>
        <td>${o.vcto}</td>
        <td class="r bold neg">${fmt(o.cuota)}</td>
        <td class="r">${o.capital?fmt(o.capital):'—'}</td>
        <td class="r">${o.intereses?fmt(o.intereses):'—'}</td>
        <td class="r bold">${o.saldo?fmt(o.saldo):'—'}</td>
        <td><span class="chip ${estC}">${o.estado}</span></td>
      </tr>`;
    });
    html+=`</tbody></table></div>`;
  }

  // ── Historial saldos mini ──
  const histIds=Object.keys(DB.cuadros).sort();
  if(histIds.length){
    html+=`<div class="sec-head" style="margin-top:20px">🔗 Cadena de Saldos</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">`;
    histIds.forEach(hid=>{
      const hc=DB.cuadros[hid];
      const sf2=calcSaldo(hc);
      const sfC=sf2<0?'var(--red)':'var(--gv2)';
      const isCur=hid===DB.currentCuadro;
      html+=`<div class="card" style="flex:1;min-width:140px;padding:12px;cursor:pointer;border:${isCur?'2px solid var(--gold)':'1px solid var(--border)'}" onclick="selectCuadro('${hid}')">
        <div style="font-size:11px;font-weight:700;color:${isCur?'var(--gold)':'var(--gv1)'}">${hid}</div>
        <div style="font-size:9px;color:var(--fg3);margin-top:1px">${hc.fecha||''}</div>
        <div style="font-size:14px;font-weight:700;color:${sfC};margin-top:6px;font-variant-numeric:tabular-nums">${fmt(sf2)}</div>
        <div style="font-size:9px;color:var(--fg3)">${(hc.pagos||[]).length} pagos</div>
      </div>`;
    });
    html+=`</div>`;
  }

  if(!items.length&&!cuadros.length&&!DB.obligaciones.length){
    html=`<div class="empty">
      <div class="ico">🏠</div><h3>Bienvenido a GEHEMA</h3>
      <p>Importa tu Excel XLSM para ver todos los datos aquí.</p>
      <div class="drop-zone" id="dz" onclick="document.getElementById('xlsmInput').click()">
        <p>📂 <strong>Haz clic o arrastra</strong> el archivo XLSM (90daff26 o posterior)</p>
      </div>
    </div>`;
    document.getElementById('scrollArea').innerHTML=html;
    initDrop('dz'); return;
  }

  document.getElementById('scrollArea').innerHTML=html;
}

function editarSaldoIniMes(){
  document.getElementById('saldoIniMesLabel').textContent=DB.config.mes+' '+DB.config.ano;
  setNum('saldoIniInput',DB.config.saldoInicioMes!=null?DB.config.saldoInicioMes:'');
  document.getElementById('modalSaldoIni').style.display='flex';
  setTimeout(()=>document.getElementById('saldoIniInput').focus(),100);
}
function guardarSaldoIniMes(){
  const _raw=document.getElementById('saldoIniInput').value.trim();
  const val=(_raw===''||_raw==='-')?NaN:parseNum(_raw);
  if(isNaN(val)){toast('Ingresa un valor válido','warn');return;}
  DB.config.saldoInicioMes=val;
  save();
  closeModal('modalSaldoIni');
  renderDashboard();
  toast('✓ Saldo inicio del mes guardado','ok');
}
function toggleVencidosDash(){
  const d=document.getElementById('vencidosDashDetail');
  const t=document.getElementById('vencidosDashToggle');
  if(!d)return;
  const open=d.style.display==='none';
  d.style.display=open?'block':'none';
  if(t)t.textContent=open?'▲':'▼';
}
function toggleNPDash(){
  const d=document.getElementById('npDashDetail');
  const t=document.getElementById('npDashToggle');
  if(!d)return;
  const open=d.style.display==='none';
  d.style.display=open?'block':'none';
  if(t)t.textContent=open?'▲ Ocultar':'▼ Ver detalle';
}
function toggleIngDash(){
  const d=document.getElementById('ingDashDetail');
  const t=document.getElementById('ingDashToggle');
  if(!d)return;
  const open=d.style.display==='none';
  d.style.display=open?'block':'none';
  if(t)t.textContent=open?'▲ Ocultar':'▼ Ver detalle';
}

