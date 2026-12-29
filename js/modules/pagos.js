/* ══ MÓDULO: CUADROS DE PAGOS ══ */
function renderPagos(){
  const id=DB.currentCuadro;
  const kpi=document.getElementById('kpiRow');

  if(!id||!DB.cuadros[id]){
    kpi.style.display='none';
    document.getElementById('topTitle').textContent='Cuadros de Pagos';
    document.getElementById('topSub').textContent='';
    document.getElementById('topActions').innerHTML=`
      <button class="btn btn-secondary btn-sm" onclick="document.getElementById('xlsmInput').click()">📂 Importar Excel</button>
      <button class="btn btn-primary btn-sm" onclick="abrirNuevoCuadro()">+ Nuevo Cuadro</button>`;
    document.getElementById('scrollArea').innerHTML=`<div class="empty">
      <div class="ico">💳</div><h3>Sin cuadro seleccionado</h3>
      <p>Selecciona un cuadro del panel izquierdo o crea uno nuevo.</p>
      <button class="btn btn-primary" onclick="abrirNuevoCuadro()">+ Nuevo Cuadro</button>
    </div>`;
    return;
  }

  const c=DB.cuadros[id];
  const totalIng=sumIngRecibidos(c);
  const totalEgr=(c.pagos||[]).reduce((s,p)=>s+p.valor,0);
  const sf=(c.saldoInicial||0)+totalIng-totalEgr;
  const prevId=getPrevId(id);

  document.getElementById('topTitle').textContent=id;
  document.getElementById('topSub').textContent=c.fecha||'';
  document.getElementById('topActions').innerHTML=`
    <button class="btn btn-secondary btn-sm" onclick="document.getElementById('xlsmInput').click()">📂 Importar Excel</button>
    <button class="btn btn-primary btn-sm" onclick="abrirNuevoCuadro()">+ Nuevo Cuadro</button>
    ${c.cerrado||!(c.pagos||[]).some(p=>p.fecha)?'':`<button class="btn btn-sm" style="border:1px solid var(--orange);color:var(--orange)" onclick="quitarFechasCuadro()" title="Deja los pagos de este cuadro como programados (sin fecha) para que no cuenten como pagados">⏳ Quitar fechas</button>`}
    ${c.cerrado?'':`<button class="btn btn-primary btn-sm" style="background:#1565C0" onclick="abrirProgramar()">📋 Programar Pagos</button>
    <button class="btn btn-secondary btn-sm" style="background:#E65100;color:#fff" onclick="abrirNP()">+ NP</button>`}
    <button class="btn btn-gold btn-sm" onclick="pdfCuadro()">⬇ PDF con Saldos</button>
    ${c.cerrado?'':`<button class="btn btn-sm" style="border:1px solid var(--border);color:var(--fg2)" onclick="editarSaldoInicial()">✏️ Saldo Inicial</button>`}
    ${c.cerrado?'<span class="chip chip-ok" style="padding:6px 12px">✓ CERRADO</span><button class="btn btn-secondary btn-sm" style="border:1px solid var(--orange);color:var(--orange)" onclick="reabrirCuadro()">🔓 Reabrir Cuadro</button>':'<button class="btn btn-secondary btn-sm" style="border:1px solid var(--gv2);color:var(--gv2)" onclick="cerrarCuadro()">🔒 Cerrar Cuadro</button>'}`;

  // KPI
  kpi.style.display='grid';
  document.getElementById('kl0').textContent=`Saldo Inicial${prevId?' ('+prevId+')':''}`;
  const si=c.saldoInicial||0;
  document.getElementById('kv0').textContent=fmt(si);
  document.getElementById('kv0').className='kpi-val '+(si<0?'neg':'pos');
  document.getElementById('kv1').textContent=fmt(totalIng);
  document.getElementById('kv2').textContent=fmt(totalEgr);
  document.getElementById('kv3').textContent=fmt(sf);
  document.getElementById('kv3').className='kpi-val '+(sf<0?'neg':'pos');
  document.getElementById('kv4').textContent=(c.pagos||[]).length;

  // Ingresos
  let html=`<div class="sec-head">Ingresos del período</div>
  <div class="ing-box">
    ${c.cerrado?'':`<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">
      <div class="fg"><label>Fecha</label><input id="ingF" placeholder="DD/MM/AAAA" style="width:120px"></div>
      <div class="fg"><label>Origen</label><input id="ingD" placeholder="Ej. CREDIPAGO" style="width:200px"></div>
      <div class="fg"><label>Valor $</label><input id="ingV" placeholder="12.000.000" style="width:150px"></div>
      <div class="fg"><label>Línea de ingreso presupuestado</label><select id="ingL" style="width:220px">${opcionesLineaIngreso(c,'')}</select></div>
      <div class="fg"><label>Estado</label><select id="ingE" style="width:130px"><option value="Recibido">✓ Recibido</option><option value="Esperado">⏳ Por recibir</option></select></div>
      <button class="btn btn-primary btn-sm" onclick="addIngreso()">+ Agregar</button>
    </div>`}`;
  (c.ingresos||[]).map((ing,i)=>({ing,i})).sort((a,b)=>{
    const fa=fechaKey(a.ing.fecha), fb=fechaKey(b.ing.fecha);
    return fa===fb?a.i-b.i:(fa<fb?-1:1);
  }).forEach(({ing,i})=>{
    html+=`<div class="ing-item">
      <div class="ing-item-info"><div class="ing-item-date">${ing.fecha}</div>
        ${c.cerrado?`<div class="ing-item-desc">${ing.desc}</div>`:`<input type="text" class="ing-item-desc" value="${String(ing.desc||'').replace(/"/g,'&quot;')}" title="Editar concepto del ingreso"
          style="border:none;background:transparent;font:inherit;color:inherit;width:100%;min-width:180px;border-bottom:1px dashed var(--border);cursor:text"
          onchange="editarIngresoDesc(${i},this.value)">`}</div>
      ${(()=>{
        const ln=(DB.ingPres||[]).find(l=>l.id===ing.linea);
        if(c.cerrado)return `<div style="font-size:11px;color:var(--fg2);min-width:120px">${ln?escH(ln.fuente):'<em style="color:var(--fg3)">Sin presupuestar</em>'}</div>`;
        return `<select title="Línea del presupuesto de ingresos" onchange="editarIngresoLinea(${i},this.value)" style="font-size:11px;max-width:190px">${opcionesLineaIngreso(c,ing.linea||'')}</select>`;
      })()}
      ${(()=>{
        const rec=ingRecibido(ing);
        const chip=`<span class="chip ${rec?'chip-ok':'chip-pend'}">${rec?'✓ Recibido':'⏳ Por recibir'}</span>`;
        const btn=c.cerrado?chip:`<button onclick="marcarIngreso(${i})" title="${rec?'Marcar como por recibir':'Marcar como recibido'}" style="background:none;border:none;cursor:pointer;padding:0">${chip}</button>`;
        return `<div style="text-align:center;min-width:96px">${btn}${rec&&ing.fechaRecibido?`<div style="font-size:9px;color:var(--fg3)">${ing.fechaRecibido}</div>`:''}</div>`;
      })()}
      ${c.cerrado?`<div class="ing-item-val">${fmt(ing.valor)}</div>`:`<input type="text" inputmode="numeric" data-miles value="${fmtMilesStr(ing.valor||0)}" title="Editar valor del ingreso" class="ing-item-val"
        style="border:none;background:transparent;font:inherit;color:inherit;width:120px;text-align:right;border-bottom:1px dashed var(--border);cursor:text"
        onchange="editarIngresoValor(${i},this.value)">`}
      ${c.cerrado?'':`<button style="background:none;border:none;cursor:pointer;color:var(--fg3);font-size:14px" onclick="removeIngreso(${i})">✕</button>`}
    </div>`;
  });
  { const _er=sumIngEsperados(c);
    html+=`<div style="display:flex;gap:18px;flex-wrap:wrap;justify-content:flex-end;font-size:12px;margin-top:8px;padding-top:8px;border-top:1px solid var(--border)">
      <span>Recibido: <strong style="color:var(--gv2)">${fmt(totalIng)}</strong></span>
      <span>Por recibir: <strong style="color:var(--orange)">${fmt(_er)}</strong></span></div>`; }
  html+=`</div>`;

  // Pagos — construir mapa de índice real ANTES de ordenar
  const pagosOrig=c.pagos||[];
  const modoArea=_pagosOrden==='area';
  const pagos=sortAreaFecha(pagosOrig);
  html+=`<div class="sec-head">Pagos del cuadro (${pagos.length}) <span style="font-weight:400;font-size:11px;opacity:.85">· por área y en orden de fecha de pago</span></div>
  <div class="tbl-wrap"><table>
    <thead><tr><th>Fecha</th><th>ID Presup.</th><th>Beneficiario</th><th>Concepto</th><th>Área</th><th>Tipo</th><th class="r">Valor</th><th style="width:36px"></th></tr></thead>
    <tbody>`;
  const subArea={};
  pagos.forEach(p=>{const a=subArea[p.area]||(subArea[p.area]={n:0,v:0}); a.n++; a.v+=(p.valor||0);});
  const subRow=a=>`<tr style="background:var(--surf2);font-weight:700;border-top:1px solid var(--border)">
      <td colspan="5" style="text-align:right;padding-right:16px;font-size:12px">Subtotal ${a} · ${subArea[a].n} pago${subArea[a].n!==1?'s':''}</td>
      <td></td><td class="r" style="font-variant-numeric:tabular-nums">${fmt(subArea[a].v)}</td><td></td></tr>`;
  let lastArea=null;
  pagos.forEach((p,pi)=>{const realIdx=pagosOrig.indexOf(p);
    if(modoArea&&p.area!==lastArea){
      if(lastArea!==null) html+=subRow(lastArea);
      lastArea=p.area;
      html+=`<tr class="area-row"><td colspan="8">▸ ${p.area}</td></tr>`; }
    const isNP=p.id==='NP'||p.tipo==='No Presupuestado';
    const tipoTag=isNP
      ?`<span class="chip" style="background:var(--orangebg);color:var(--orange)">NP</span>`
      :p.tipo&&p.tipo.toLowerCase().includes('fijo')
        ?`<span class="chip chip-ok">FIJO</span>`:`<span class="chip chip-pend">VARIABL.</span>`;
    const puedeEliminar=!c.cerrado;
    const fechaCell=c.cerrado
      ?`<td>${fechaVis(p.fecha)}</td>`
      :`<td><input type="date" value="${dmyToIso(p.fecha)}" title="${p.fecha?'Editar fecha de pago':'Sin fecha: este pago aún no afecta el Saldo Actual del dashboard'}"
          style="border:none;background:${p.fecha?'transparent':'#FFF3E0'};font-size:12px;color:inherit;width:110px;cursor:pointer;border-bottom:1px dashed ${p.fecha?'var(--border)':'var(--orange)'}"
          onchange="editarFechaPago('${id}',${realIdx},this.value)">${p.fecha?'':'<div style="font-size:9px;color:var(--orange);font-weight:700">⏳ SIN FECHA</div>'}</td>`;
    const valorCell=c.cerrado
      ?`<td class="r bold" ${isNP?'style="color:var(--orange)"':''}>${fmt(p.valor)}</td>`
      :`<td class="r bold" ${isNP?'style="color:var(--orange)"':''}><input type="text" inputmode="numeric" data-miles value="${fmtMilesStr(p.valor||0)}" title="Editar valor del pago"
          style="border:none;background:transparent;font-size:13px;font-weight:700;color:inherit;width:115px;text-align:right;cursor:pointer;border-bottom:1px dashed var(--border)"
          onchange="editarValorPago('${id}',${realIdx},this.value)"></td>`;
    html+=`<tr ${isNP?'style="background:var(--orangebg)"':''}>${fechaCell}<td class="id" ${isNP?'style="color:var(--orange);font-weight:700"':''}>${p.id}</td><td>${p.prov}</td>
      <td class="muted">${p.conc}</td><td class="muted">${p.area}</td>
      <td>${tipoTag}</td>${valorCell}
      <td>${puedeEliminar?`<button onclick="removePago('${id}',${realIdx})" style="background:none;border:none;color:var(--fg3);cursor:pointer;font-size:14px;padding:2px 4px" title="Quitar pago">🗑</button>`:''}</td></tr>`;
  });
  if(modoArea&&lastArea!==null) html+=subRow(lastArea);
  html+=`<tr class="tfoot-row"><td colspan="5" style="text-align:right;padding-right:16px">${pagos.length} PAGOS</td>
    <td></td><td class="r">${fmt(totalEgr)}</td><td></td></tr>
  </tbody></table></div>
  ${modoArea?'':`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;font-size:11px">
    <span style="color:var(--fg3);font-weight:600;align-self:center">POR ÁREA:</span>
    ${Object.keys(subArea).sort((a,b)=>{const ia=AREA_ORDER.indexOf(a),ib=AREA_ORDER.indexOf(b);return (ia===-1?99:ia)-(ib===-1?99:ib);}).map(a=>`<span style="background:var(--surf);border:1px solid var(--border);border-radius:12px;padding:3px 10px">${a}: <strong>${fmt(subArea[a].v)}</strong> <span style="color:var(--fg3)">(${subArea[a].n})</span></span>`).join('')}
  </div>`}
  <div style="margin-top:16px;padding:14px 18px;background:var(--surf);border:1px solid var(--border);border-radius:var(--r);display:flex;justify-content:space-between;align-items:center">
    <span style="font-weight:700">SALDO FINAL ${id}</span>
    <span style="font-size:20px;font-weight:700;color:${sf<0?'var(--red)':'var(--gv2)'};font-variant-numeric:tabular-nums">${fmt(sf)}</span>
  </div>`;

  document.getElementById('scrollArea').innerHTML=html;
}

function abrirNuevoCuadro(){
  setNum('nc_si',getLastSaldo());
  document.getElementById('nc_fecha').value=new Date().toISOString().split('T')[0];
  document.getElementById('nc_id').value='';
  document.getElementById('modalNuevoCuadro').style.display='flex';
}
function crearCuadro(){
  const id=document.getElementById('nc_id').value.trim().toUpperCase();
  const fecha=document.getElementById('nc_fecha').value;
  const si=numInput('nc_si')||0;
  if(!id){ toast('Ingresa el ID','err'); return; }
  if(DB.cuadros[id]){ toast('Ya existe ese ID','err'); return; }
  DB.cuadros[id]={id,fecha:fmtDate(new Date(fecha)),saldoInicial:si,ingresos:[],pagos:[],cerrado:false};
  DB.currentCuadro=id; save(); closeModal('modalNuevoCuadro');
  renderSidebar(); goMod('pagos');
  toast(`✓ Cuadro ${id} creado`,'ok');
}
function editarSaldoInicial(){
  const id=DB.currentCuadro;
  const c=DB.cuadros[id]; if(!c){toast('Sin cuadro activo','err');return;}
  if(c.cerrado){toast('Este cuadro está cerrado y no se puede modificar','err');return;}
  const actual=c.saldoInicial||0;
  document.getElementById('mconf_titulo').textContent='Editar Saldo Inicial';
  document.getElementById('mconf_msg').innerHTML=`
    <p style="margin-bottom:10px;color:var(--fg2)">Saldo inicial del cuadro <strong>${id}</strong>:</p>
    <input id="siEdit" class="inp" type="text" inputmode="numeric" data-miles style="width:100%;font-size:16px" value="${fmtMilesStr(actual)}" placeholder="0">
    <p style="margin-top:8px;font-size:11px;color:var(--fg3)">El saldo final se recalcula automáticamente.</p>`;
  const btn=document.getElementById('mconf_ok');
  btn.textContent='Guardar';
  btn.onclick=()=>{
    const v=numInput('siEdit');
    c.saldoInicial=v;
    save(); closeModal('modalConfirm'); renderPagos();
    toast(`✓ Saldo inicial actualizado a ${fmt(v)}`,'ok');
  };
  document.getElementById('modalConfirm').style.display='flex';
  setTimeout(()=>{ const el=document.getElementById('siEdit'); if(el){el.focus();el.select();} },100);
}
function addIngreso(){
  const c=DB.cuadros[DB.currentCuadro]; if(!c)return;
  if(c.cerrado){toast('Este cuadro está cerrado y no se puede modificar','err');return;}
  const fecha=document.getElementById('ingF').value.trim();
  const desc=document.getElementById('ingD').value.trim();
  const valor=parseNum(document.getElementById('ingV').value);
  if(!fecha||!desc||!valor){ toast('Completa los campos de ingreso','err'); return; }
  if(!c.ingresos)c.ingresos=[];
  const estado=document.getElementById('ingE')?.value==='Esperado'?'Esperado':'Recibido';
  const linea=document.getElementById('ingL')?.value||'';
  c.ingresos.push({fecha,desc,valor,estado,fechaRecibido:estado==='Recibido'?hoy():'',...(linea?{linea}:{})});
  save(); renderPagos(); renderSidebar(); toast(`✓ Ingreso ${fmt(valor)} ${estado==='Esperado'?'(por recibir)':'recibido'}`,'ok');
}
function editarIngresoDesc(i,nuevo){
  const c=DB.cuadros[DB.currentCuadro]; if(!c||c.cerrado)return;
  const ing=(c.ingresos||[])[i]; if(!ing)return;
  const d=String(nuevo||'').trim();
  if(!d){toast('El concepto no puede quedar vacío','err');renderPagos();return;}
  ing.desc=d;
  save();
  toast('✓ Concepto actualizado','ok');
}
function marcarIngreso(i){
  const c=DB.cuadros[DB.currentCuadro]; if(!c)return;
  if(c.cerrado){toast('Este cuadro está cerrado y no se puede modificar','err');return;}
  const ing=(c.ingresos||[])[i]; if(!ing)return;
  if(ingRecibido(ing)){ ing.estado='Esperado'; ing.fechaRecibido=''; }
  else { ing.estado='Recibido'; ing.fechaRecibido=hoy(); }
  save(); renderPagos(); renderSidebar();
  toast(ingRecibido(ing)?'✓ Ingreso marcado como recibido: ya cuenta en el saldo':'Ingreso marcado por recibir: no cuenta en el saldo','ok');
}
function editarIngresoValor(i,v){
  const c=DB.cuadros[DB.currentCuadro]; if(!c||c.cerrado)return;
  const ing=(c.ingresos||[])[i]; if(!ing)return;
  const val=parseNum(v);
  if(!val){toast('Valor inválido','err');renderPagos();return;}
  ing.valor=val; save(); renderPagos(); renderSidebar();
  toast('✓ Valor actualizado','ok');
}
function removeIngreso(i){
  const c=DB.cuadros[DB.currentCuadro]; if(!c)return;
  if(c.cerrado){toast('Este cuadro está cerrado y no se puede modificar','err');return;}
  c.ingresos.splice(i,1); save(); renderPagos();
}
function quitarFechasCuadro(){
  const c=DB.cuadros[DB.currentCuadro]; if(!c||c.cerrado)return;
  const n=(c.pagos||[]).filter(p=>p.fecha).length;
  if(!n)return;
  mostrarConfirm(
    `¿Quitar la fecha a los ${n} pagos del cuadro ${DB.currentCuadro}?`,
    `Quedarán como <strong>programados sin fecha</strong>: no se descuentan del Saldo Actual ni cuentan como pagados (Ejecutado, % y flujo semanal) hasta que les pongas la fecha real de pago.`,
    ()=>{
      (c.pagos||[]).forEach(p=>{ p.fecha=''; });
      save();renderPagos();renderSidebar();
      toast(`✓ ${n} pagos quedaron sin fecha`,'ok');
    }
  );
}
function editarFechaPago(cuadroId, idx, nuevaFecha){
  const c=DB.cuadros[cuadroId]; if(!c||c.cerrado)return;
  const p=(c.pagos||[])[idx]; if(!p)return;
  p.fecha=nuevaFecha?isoToDmy(nuevaFecha):'';
  save();
  renderPagos();
  toast(p.fecha?'✓ Fecha actualizada — el pago ya afecta el Saldo Actual':'Pago sin fecha: no afecta el Saldo Actual','ok');
}
function editarValorPago(cuadroId, idx, nuevoValor){
  const c=DB.cuadros[cuadroId]; if(!c||c.cerrado)return;
  const p=(c.pagos||[])[idx]; if(!p)return;
  const val=parseNum(nuevoValor);
  p.valor=val;
  save();
  renderPagos();
  toast('✓ Valor actualizado','ok');
}
function removePago(cuadroId, idx){
  const c=DB.cuadros[cuadroId]; if(!c||c.cerrado)return;
  const p=(c.pagos||[])[idx]; if(!p)return;
  document.getElementById('elimPagoDesc').textContent='¿Quitar "'+p.prov+'" ('+fmt(p.valor)+') del cuadro?';
  document.getElementById('elimCuadroId').value=cuadroId;
  document.getElementById('elimPagoIdx').value=idx;
  document.getElementById('modalElimPago').style.display='flex';
}
function ejecutarElimPago(){
  const cuadroId=document.getElementById('elimCuadroId').value;
  const idx=parseInt(document.getElementById('elimPagoIdx').value);
  const c=DB.cuadros[cuadroId]; if(!c)return;
  if(c.cerrado){closeModal('modalElimPago');toast('Este cuadro está cerrado y no se puede modificar','err');return;}
  const p=(c.pagos||[])[idx];
  if(p){
    c.pagos.splice(idx,1);
    // Recalcular ejecutado de todos los ítems desde los cuadros
    const ejPorId={};
    Object.assign(ejPorId, calcEjecutadoPorId());
    DB.presupuesto.forEach(it=>{ it.ejecutado=ejPorId[it.id]||0; });
    // Si ya no queda ningún pago de ese ítem en los cuadros, deja de estar Programado
    const _idQ=p.id;
    const _quedan=Object.values(DB.cuadros).some(cu=>(cu.pagos||[]).some(pg=>pg.id===_idQ));
    const _it=DB.presupuesto.find(i=>i.id===_idQ);
    if(_it&&!_quedan&&_it.estado==='Programado') _it.estado=_it.ejecutado>0?'Pago Parcial':'Aprobado Gerencia';
    else if(_it&&!_quedan&&_it.estado==='Ejecutado'&&!_it.ejecutado) _it.estado='Aprobado Gerencia';
  }
  closeModal('modalElimPago');
  save(); renderPagos(); renderSidebar();
  if(DB.currentMod==='presupuesto')renderPresupuesto();
  toast('✓ Pago quitado del cuadro','ok');
}

