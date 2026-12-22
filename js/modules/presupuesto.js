/* ══ MÓDULO: PRESUPUESTO ══ */
let _presAreaFiltro='TODAS';
let _presEstadoFiltro='TODOS';
let _presCatFiltro='TODAS';
function setPresEstado(v){ _presEstadoFiltro=v; renderPresupuesto(); }
function setPresCat(v){ _presCatFiltro=v; renderPresupuesto(); }
function renderPresupuesto(areaFiltro){
  if(areaFiltro!==undefined){ if(areaFiltro!==_presAreaFiltro)_presCatFiltro='TODAS'; _presAreaFiltro=areaFiltro; }
  sincEstadosPresupuesto();
  // Siempre recalcular ejecutado desde los cuadros al renderizar
  const _ejPorId={};
  Object.assign(_ejPorId, calcEjecutadoPorId());
  DB.presupuesto.forEach(it=>{
    it.ejecutado=_ejPorId[it.id]||0;
    if(!it.ejecutado&&it.estado==='Ejecutado') it.estado='Pendiente';
  });
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Presupuesto Mensual';
  document.getElementById('topSub').textContent=`${DB.config.mes} ${DB.config.ano}`;

  const solCount=DB.presupuesto.filter(i=>i.estado==='Solicitado a Gerencia').length;
  const solBadge=solCount?` <span style="background:#1565C0;color:#fff;border-radius:10px;padding:1px 8px;font-size:10px;font-weight:700;vertical-align:middle">${solCount} pendientes aprobación</span>`:'';
  document.getElementById('topActions').innerHTML=`
    <select class="btn btn-secondary btn-sm" style="cursor:pointer" onchange="setPresEstado(this.value)" title="Filtrar por estado">
      ${[['TODOS','🔖 Todos los estados'],['Aprobado Gerencia','Aprobado Gerencia'],['Programado','Programado'],['Pago Parcial','Parcial'],['Ejecutado','Ejecutado']].map(([v,l])=>{
        const n=DB.presupuesto.filter(i=>(_presAreaFiltro==='TODAS'||i.area===_presAreaFiltro)&&(v==='TODOS'||i.estado===v)).length;
        return `<option value="${v}" ${_presEstadoFiltro===v?'selected':''}>${l} (${n})</option>`;}).join('')}
    </select>
    <select class="btn btn-secondary btn-sm" style="cursor:pointer" onchange="setPresCat(this.value)" title="Filtrar por categoría">
      <option value="TODAS">🏷️ Todas las categorías</option>
      ${(()=>{const m={};DB.presupuesto.filter(i=>(_presAreaFiltro==='TODAS'||i.area===_presAreaFiltro)&&(_presEstadoFiltro==='TODOS'||i.estado===_presEstadoFiltro)).forEach(i=>{const c=(i.cat||'').trim()||'(Sin categoría)';m[c]=(m[c]||0)+1;});
        if(_presCatFiltro!=='TODAS'&&!(_presCatFiltro in m))m[_presCatFiltro]=0;
        return Object.keys(m).sort((a,b)=>a.localeCompare(b)).map(c=>`<option value="${escH(c)}" ${_presCatFiltro===c?'selected':''}>${escH(c)} (${m[c]})</option>`).join('');})()}
    </select>
    <select class="btn btn-secondary btn-sm" style="cursor:pointer" onchange="renderPresupuesto(this.value)">
      <option value="TODAS" ${_presAreaFiltro==='TODAS'?'selected':''}>📊 Todas las áreas</option>
      ${AREA_ORDER.map(a=>`<option value="${a}" ${_presAreaFiltro===a?'selected':''}>${a}</option>`).join('')}
    </select>
    <button class="btn btn-secondary btn-sm" onclick="document.getElementById('xlsmInput').click()">📂 Importar Excel</button>
    <button class="btn btn-primary btn-sm" onclick="abrirNuevoItem()">+ Agregar ítem</button>
    <button class="btn btn-gold btn-sm" onclick="pdfPresupuesto()">⬇ PDF General</button>
    <button class="btn btn-gold btn-sm" onclick="pdfPresupuestoArea()">⬇ PDF por Área</button>
  `;

  const items=DB.presupuesto.filter(i=>(_presAreaFiltro==='TODAS'||i.area===_presAreaFiltro)&&(_presEstadoFiltro==='TODOS'||i.estado===_presEstadoFiltro)&&(_presCatFiltro==='TODAS'||((i.cat||'').trim()||'(Sin categoría)')===_presCatFiltro));
  if(!items.length&&DB.presupuesto.length){
    document.getElementById('scrollArea').innerHTML=`<div class="empty">
      <div class="ico">🔎</div><h3>Sin ítems con ese filtro</h3>
      <p>No hay ítems con los filtros elegidos (estado: <strong>${_presEstadoFiltro}</strong>, categoría: <strong>${escH(_presCatFiltro)}</strong>${_presAreaFiltro!=='TODAS'?', área: '+_presAreaFiltro:''}).</p>
      <button class="btn btn-secondary" onclick="_presEstadoFiltro='TODOS';setPresCat('TODAS')">Quitar filtros</button>
    </div>`;
    return;
  }
  if(!items.length){
    document.getElementById('scrollArea').innerHTML=`<div class="empty">
      <div class="ico">📊</div>
      <h3>Sin presupuesto</h3>
      <p>Importa el Excel XLSM o agrega ítems manualmente.</p>
      <div class="drop-zone" id="dz" onclick="document.getElementById('xlsmInput').click()">
        <p>📂 <strong>Haz clic o arrastra</strong> el archivo XLSM</p>
      </div>
    </div>`;
    initDrop('dz'); return;
  }

  const totalPres=items.reduce((s,i)=>s+i.valor,0);
  const totalEjec=items.reduce((s,i)=>s+i.ejecutado,0);
  const pctEjec=pct(totalEjec,totalPres);

  // Agrupar por área
  const byArea={};
  items.forEach(item=>{
    if(!byArea[item.area])byArea[item.area]=[];
    byArea[item.area].push(item);
  });

  const totalPend=totalPres-totalEjec;
  let html=`<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px">
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Total presupuestado</div>
      <div style="font-size:18px;font-weight:700;margin-top:4px;font-variant-numeric:tabular-nums">${fmt(totalPres)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Total ejecutado</div>
      <div style="font-size:18px;font-weight:700;margin-top:4px;color:var(--gv2);font-variant-numeric:tabular-nums">${fmt(totalEjec)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Saldo pendiente por ejecutar</div>
      <div style="font-size:18px;font-weight:700;margin-top:4px;color:${totalPend<0?'var(--red)':'var(--orange)'};font-variant-numeric:tabular-nums">${fmt(totalPend)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">% Ejecución</div>
      <div style="font-size:18px;font-weight:700;margin-top:4px;color:${pctEjec>100?'var(--red)':pctEjec>80?'var(--orange)':'var(--gv2)'}">${pctEjec}%</div>
      <div class="prog-bar" style="margin-top:8px"><div class="prog-fill ${pctEjec>100?'over':pctEjec>80?'warn':''}" style="width:${Math.min(pctEjec,100)}%"></div></div>
    </div>
  </div>`;

  AREA_ORDER.forEach(area=>{
    const its=sortArea(byArea[area]||[]);
    if(!its.length)return;
    const aPres=its.reduce((s,i)=>s+i.valor,0);
    const aEjec=its.reduce((s,i)=>s+i.ejecutado,0);
    const aPct=pct(aEjec,aPres);
    html+=`<div class="var-area-head">
      <h4>${area}</h4>
      <span class="area-kpi">${fmt(aEjec)} / ${fmt(aPres)} · ${aPct}%</span>
    </div>
    <div class="tbl-wrap" style="border-radius:0 0 var(--r) var(--r);margin-bottom:4px">
    <table><thead><tr>
      <th>ID</th><th>Concepto</th><th>Proveedor</th><th>Cat.</th><th>Tipo</th>
      <th class="r">Presupuestado</th><th class="r">Ejecutado</th><th class="r">Variación</th><th>Estado</th><th>📅 F. Pago</th><th></th>
    </tr></thead><tbody>`;
    const hoyMs=new Date().setHours(0,0,0,0);
    its.forEach((item,i)=>{
      const idx=DB.presupuesto.indexOf(item);
      const var$=item.ejecutado-item.valor;
      const varC=var$<0?'pos':var$>0?'neg':'';
      const estadoChip={
        'Aprobado Gerencia':'chip-ok','Pendiente':'chip-pend','Programado':'chip-prog',
        'Solicitado a Gerencia':'chip-sol',
        'Reprogramado':'chip-reprogram','Cancelado':'chip-cancel',
        'Ejecutado':'chip-ejec','Pago Parcial':'chip-parcial'
      }[item.estado]||'chip-pend';
      let fechaCell='—', fechaStyle='';
      if(item.fechaPago&&item.estado!=='Ejecutado'&&item.estado!=='Cancelado'){
        const fp=new Date(item.fechaPago+'T00:00:00').getTime();
        const diff=Math.ceil((fp-hoyMs)/(1000*60*60*24));
        const fLabel=new Date(item.fechaPago+'T00:00:00').toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit'});
        if(diff<0){fechaStyle='color:var(--red);font-weight:700';fechaCell=`⚠️ VENCIDO (${fLabel})`;}
        else if(diff===0){fechaStyle='color:var(--orange);font-weight:700';fechaCell=`⏰ HOY (${fLabel})`;}
        else if(diff<=3){fechaStyle='color:var(--orange);font-weight:700';fechaCell=`⏰ ${diff}d (${fLabel})`;}
        else{fechaCell=fLabel;}
      }
      html+=`<tr>
        <td class="id">${item.id}</td>
        <td>${item.conc}</td>
        <td class="muted">${item.prov}</td>
        <td class="muted">${item.cat}</td>
        <td><span class="chip ${item.tipo==='Fijo'?'chip-ok':'chip-pend'}">${item.tipo==='Fijo'?'FIJO':'VAR'}</span></td>
        <td class="r bold">${fmt(item.valor)}</td>
        <td class="r ${item.ejecutado?'bold':''}" style="color:${item.ejecutado?'var(--gv2)':'var(--fg3)'}">${item.ejecutado?fmt(item.ejecutado):'—'}</td>
        <td class="r ${varC}">${item.ejecutado?fmt(var$):'—'}</td>
        <td><span class="chip ${estadoChip}">${item.estado}</span></td>
        <td style="font-size:11px;white-space:nowrap;${fechaStyle}">${fechaCell}</td>
        <td style="white-space:nowrap">
          <button class="btn btn-secondary btn-xs" onclick="editarItem(${idx})">✏</button>
          <button class="btn btn-xs" style="background:var(--redbg);color:var(--red)" onclick="eliminarItem(${idx})">✕</button>
          ${item.estado==='Ejecutado'?`<button class="btn btn-xs" style="background:var(--orangebg);color:var(--orange);margin-left:2px" title="Reabrir como Pago Parcial" onclick="abrirReabrir(${idx})">↩</button>`:''}
        </td>
      </tr>`;
    });
    html+=`</tbody></table></div>`;
  });

  document.getElementById('scrollArea').innerHTML=html;
}

function abrirNuevoItem(idx=null){
  _editItemIdx=idx;
  document.getElementById('niTitle').textContent=idx!==null?'Editar ítem presupuestal':'Agregar ítem presupuestal';
  if(idx!==null){
    const it=DB.presupuesto[idx];
    document.getElementById('ni_id').value=it.id||'';
    document.getElementById('ni_area').value=it.area||'Financiero';
    document.getElementById('ni_cat').value=it.cat||'';
    document.getElementById('ni_tipo').value=it.tipo||'Fijo';
    document.getElementById('ni_conc').value=it.conc||'';
    document.getElementById('ni_prov').value=it.prov||'';
    setNum('ni_val',it.valor||0);
    document.getElementById('ni_est').value=it.estado||'Aprobado Gerencia';
    document.getElementById('ni_fechaPago').value=it.fechaPago||'';
  } else {
    ['ni_id','ni_cat','ni_conc','ni_prov'].forEach(id=>document.getElementById(id).value='');
    setNum('ni_val',0);
    document.getElementById('ni_area').value='Financiero';
    document.getElementById('ni_tipo').value='Fijo';
    document.getElementById('ni_est').value='Aprobado Gerencia';
    document.getElementById('ni_fechaPago').value='';
  }
  document.getElementById('modalNuevoItem').style.display='flex';
}
function editarItem(idx){ abrirNuevoItem(idx); }
function abrirReabrir(idx){
  const item=DB.presupuesto[idx]; if(!item||item.estado!=='Ejecutado')return;
  document.getElementById('reabrir_desc').textContent=item.id+' — '+item.conc;
  document.getElementById('reabrir_pres').textContent=fmt(item.valor);
  setNum('reabrir_saldo','');
  document.getElementById('reabrir_idx').value=idx;
  document.getElementById('modalReabrirEjec').style.display='flex';
  setTimeout(()=>document.getElementById('reabrir_saldo').focus(),100);
}
function ejecutarReabrir(){
  const idx=parseInt(document.getElementById('reabrir_idx').value);
  const saldo=numInput('reabrir_saldo')||0;
  if(saldo<=0){toast('Ingresa un saldo mayor a 0','warn');return;}
  const item=DB.presupuesto[idx]; if(!item)return;
  item.estado='Pago Parcial';
  item._saldoPendiente=saldo;
  item.ejecutado=item.valor-saldo;
  save();
  closeModal('modalReabrirEjec');
  renderPresupuesto();
  toast('✓ Ítem reabierto como Pago Parcial — saldo: '+fmt(saldo),'ok');
}
function eliminarItem(idx){
  const it=DB.presupuesto[idx];
  if(!it)return;
  document.getElementById('elimItemDesc').textContent='¿Eliminar "'+it.conc+'" ('+fmt(it.valor)+') del presupuesto? Esta acción no se puede deshacer.';
  document.getElementById('elimItemIdx').value=idx;
  document.getElementById('modalElimItem').style.display='flex';
}
function ejecutarElimItem(){
  const idx=parseInt(document.getElementById('elimItemIdx').value);
  DB.presupuesto.splice(idx,1);
  closeModal('modalElimItem');
  save(); renderPresupuesto(); toast('✓ Ítem eliminado','ok');
}
function guardarItem(){
  const item={
    id:document.getElementById('ni_id').value.trim(),
    area:document.getElementById('ni_area').value,
    cat:document.getElementById('ni_cat').value.trim(),
    tipo:document.getElementById('ni_tipo').value,
    conc:document.getElementById('ni_conc').value.trim(),
    prov:document.getElementById('ni_prov').value.trim(),
    valor:numInput('ni_val')||0,
    estado:document.getElementById('ni_est').value,
    ejecutado:0, variacion:0,
    mes:DB.config.mes, ano:DB.config.ano,
    fechaPago:document.getElementById('ni_fechaPago').value||''
  };
  if(!item.conc){ toast('Ingresa el concepto','err'); return; }
  if(_editItemIdx!==null) DB.presupuesto[_editItemIdx]={...DB.presupuesto[_editItemIdx],...item};
  else DB.presupuesto.push(item);
  save(); closeModal('modalNuevoItem'); renderPresupuesto();
  toast('✓ Ítem guardado','ok');
}

