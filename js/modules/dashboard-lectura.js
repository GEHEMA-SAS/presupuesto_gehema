/* ══ DASHBOARD DE SOLO LECTURA (por áreas) ══
   Resumen del presupuesto y los pagos de las áreas del usuario.
   No muestra saldos de caja, ingresos ni obligaciones financieras. */
function renderDashboardLectura(){
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Dashboard';
  document.getElementById('topSub').textContent=`${DB.config.mes||''} ${DB.config.ano||''} — Resumen de tus áreas`;
  document.getElementById('topActions').innerHTML='';
  sincEstadosPresupuesto();
  const ej=calcEjecutadoPorId();
  const items=(DB.presupuesto||[]).map(i=>({...i,ejecutado:ej[i.id]||0}));
  const sa=document.getElementById('scrollArea');
  if(!items.length){
    sa.innerHTML=`<div class="empty"><div class="ico">🔒</div><h3>Sin información para mostrar</h3>
      <p>${Sync.areas.length?'Tus áreas aún no tienen ítems cargados.':'Tu usuario todavía no tiene áreas asignadas. Pídele al administrador que te las asigne.'}</p></div>`;
    return;
  }
  const totalPres=items.reduce((t,i)=>t+(i.valor||0),0);
  const totalEjec=items.reduce((t,i)=>t+i.ejecutado,0);
  const pctEj=totalPres?Math.round(totalEjec/totalPres*100):0;
  const pend=items.filter(i=>(i.estado==='Aprobado Gerencia'||i.estado==='Programado')&&!i.ejecutado).reduce((t,i)=>t+(i.valor||0),0);
  const hoyMs=new Date().setHours(0,0,0,0);
  const valorVenc=i=>(i.estado==='Pago Parcial'&&i._saldoPendiente>0)?i._saldoPendiente:(i.valor||0);
  const venc=items.filter(i=>i.fechaPago&&!['Ejecutado','Cancelado','Reprogramado'].includes(i.estado)&&new Date(i.fechaPago+'T00:00:00').getTime()<hoyMs)
    .sort((a,b)=>a.fechaPago<b.fechaPago?-1:1);
  const totalVenc=venc.reduce((t,i)=>t+valorVenc(i),0);
  const np=Object.values(DB.cuadros||{}).flatMap(c=>(c.pagos||[]).filter(p=>p.id==='NP'||p.tipo==='No Presupuestado'));
  const totalNP=np.reduce((t,p)=>t+(p.valor||0),0);

  const tile=(ico,lbl,val,col)=>`<div class="card" style="padding:16px"><div style="font-size:22px;margin-bottom:6px">${ico}</div>
    <div style="font-size:10px;font-weight:700;color:var(--fg2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">${lbl}</div>
    <div style="font-size:15px;font-weight:700;color:${col};font-variant-numeric:tabular-nums;line-height:1.2">${val}</div></div>`;
  let html=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:22px">
    ${tile('📊','Total presupuestado',fmt(totalPres),'var(--fg)')}
    ${tile('✅','Ejecutado ('+pctEj+'%)',fmt(totalEjec),'var(--gv2)')}
    ${tile('🧮','Saldo por ejecutar',fmt(totalPres-totalEjec),'var(--orange)')}
    ${tile('⏳','Compromisos pendientes',fmt(pend),'var(--orange)')}
    ${tile('⚠️','Vencidos ('+venc.length+')',fmt(totalVenc),venc.length?'var(--red)':'var(--gv2)')}
    ${tile('➕','No presupuestados',fmt(totalNP)+(np.length?' · '+np.length:''),'var(--orange)')}
  </div>`;

  // Por área
  const areas={};
  items.forEach(i=>{const a=i.area||'Sin área';const r=areas[a]||(areas[a]={p:0,e:0,n:0});r.p+=i.valor||0;r.e+=i.ejecutado;r.n++;});
  const ord=a=>{const k=AREA_ORDER.indexOf(a);return k===-1?99:k;};
  html+=`<div class="card" style="padding:16px;margin-bottom:16px"><div style="font-weight:700;font-size:13px;margin-bottom:8px">📊 Ejecución por área</div>
    <div class="tbl-wrap"><table><thead><tr><th>Área</th><th class="r">Ítems</th><th class="r">Presupuestado</th><th class="r">Ejecutado</th><th class="r">Por ejecutar</th><th>% Ejec.</th></tr></thead><tbody>
    ${Object.keys(areas).sort((x,y)=>ord(x)-ord(y)||x.localeCompare(y)).map(a=>{const r=areas[a];const p=r.p?Math.round(r.e/r.p*100):0;
      return `<tr><td><strong>${escH(a)}</strong></td><td class="r">${r.n}</td><td class="r">${fmt(r.p)}</td><td class="r" style="color:var(--gv2)">${fmt(r.e)}</td><td class="r">${fmt(r.p-r.e)}</td>
      <td style="min-width:110px"><div class="prog-bar"><div class="prog-fill ${p>100?'over':p>80?'warn':''}" style="width:${Math.min(p,100)}%"></div></div><div style="font-size:10px;color:var(--fg3)">${p}%</div></td></tr>`;}).join('')}
    </tbody></table></div></div>`;

  // Por estado
  const est={};
  items.forEach(i=>{const e=i.estado||'Pendiente';const r=est[e]||(est[e]={n:0,v:0});r.n++;r.v+=i.valor||0;});
  html+=`<div class="card" style="padding:16px;margin-bottom:16px"><div style="font-weight:700;font-size:13px;margin-bottom:8px">🔖 Ítems por estado</div>
    <div class="tbl-wrap"><table><thead><tr><th>Estado</th><th class="r">Ítems</th><th class="r">Valor</th></tr></thead><tbody>
    ${Object.keys(est).sort().map(e=>`<tr><td>${escH(e)}</td><td class="r">${est[e].n}</td><td class="r">${fmt(est[e].v)}</td></tr>`).join('')}
    </tbody></table></div></div>`;

  // Vencidos
  html+=`<div class="card" style="padding:16px"><div style="font-weight:700;font-size:13px;margin-bottom:8px;color:${venc.length?'var(--red)':'var(--fg)'}">⚠️ Pagos vencidos de tus áreas (${venc.length})</div>`;
  html+=venc.length?`<div class="tbl-wrap"><table><thead><tr><th>ID</th><th>Concepto</th><th>Proveedor</th><th>Área</th><th>Fecha pago</th><th>Estado</th><th class="r">Valor</th></tr></thead><tbody>
    ${venc.map(i=>`<tr><td>${escH(i.id)}</td><td>${escH(i.conc||'')}</td><td>${escH(i.prov||'')}</td><td>${escH(i.area||'')}</td><td>${fechaVis(i.fechaPago)}</td><td>${escH(i.estado||'')}</td><td class="r" style="color:var(--red)">${fmt(valorVenc(i))}</td></tr>`).join('')}
    <tr style="font-weight:700"><td colspan="6" class="r">TOTAL VENCIDO</td><td class="r" style="color:var(--red)">${fmt(totalVenc)}</td></tr></tbody></table></div>`
    :`<div style="font-size:12px;color:var(--fg3)">No hay pagos vencidos. 👍</div>`;
  html+=`</div>`;
  sa.innerHTML=html;
}
