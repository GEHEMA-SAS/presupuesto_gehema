/* ══ MÓDULO: CRÉDITOS PROVEEDORES ══ */
let _cpFiltro='todos';
function setCpFiltro(f){ _cpFiltro=f; renderCredProv(); }
function toggleCpDet(i){
  const d=document.getElementById('cpdet_'+i); if(!d)return;
  d.style.display=d.style.display==='none'?'table-row':'none';
}
// Pagos de un proveedor tomados de los cuadros.
// Coincide por: ID CPROV-xx · ítems del presupuesto de ese proveedor · nombre del beneficiario
// (sin tildes, puntos ni sufijos S.A.S/LTDA; también si un nombre contiene al otro).
function _normProv(x){
  return String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/\b(s\.?a\.?s\.?|s\.?a\.?|ltda\.?|e\.?u\.?|s\.?c\.?a\.?)(?=\s|$)/g,' ')
    .replace(/[^a-z0-9]+/g,' ').trim();
}
function _mismoProv(a,b){
  const x=_normProv(a), y=_normProv(b);
  if(!x||!y)return false;
  if(x===y)return true;
  const [c,l]=x.length<=y.length?[x,y]:[y,x];
  return c.length>=5&&(' '+l+' ').includes(' '+c+' ');
}
function pagosProveedor(p){
  // 1) El ID manda: cada fila de proveedor (una factura) solo recibe los pagos con SU id (p.id o CPROV-p.id).
  // 2) Un pago con id ajeno a la lista de proveedores se asigna por nombre solo si ese nombre
  //    pertenece a UNA sola fila (si el proveedor tiene varias facturas, sería ambiguo y no se asigna).
  const lista=DB.credprov||[];
  const idsCred=new Set();
  lista.forEach(q=>{ idsCred.add(q.id); idsCred.add('CPROV-'+q.id); });
  const filasMismoNombre=lista.filter(q=>_mismoProv(q.proveedor,p.proveedor)).length;
  const res=[];
  Object.values(DB.cuadros).forEach(c=>(c.pagos||[]).forEach(pg=>{
    let ok=false;
    if(pg.id===p.id||pg.id==='CPROV-'+p.id) ok=true;
    else if(idsCred.has(pg.id)) ok=false;
    else ok=filasMismoNombre===1&&_mismoProv(pg.prov,p.proveedor);
    if(ok) res.push({fecha:pg.fecha,valor:pg.valor||0,conc:pg.conc,cuadro:c.id,cerrado:!!c.cerrado,
                     pagado:!!(pg.fecha||c.cerrado)});
  }));
  return res.sort((x,y)=>fechaKey(x.fecha)<fechaKey(y.fecha)?-1:fechaKey(x.fecha)>fechaKey(y.fecha)?1:0);
}
// Si la factura ya existe en el presupuesto con su propio ID (PV-PRV-037), el ítem CPROV-PV-PRV-037
// sería un duplicado "por pagar". Se elimina el duplicado cuando ningún pago lo usa.
function limpiarDuplicadosCredProv(){
  const pres=DB.presupuesto||[];
  const usados=new Set();
  Object.values(DB.cuadros||{}).forEach(c=>(c.pagos||[]).forEach(pg=>usados.add(pg.id)));
  const ids=new Set(pres.map(i=>i.id));
  const dup=pres.filter(i=>/^CPROV-/.test(i.id||'')&&ids.has(i.id.slice(6))&&!usados.has(i.id));
  if(!dup.length)return 0;
  try{ tomarSnapshot('Antes de limpiar duplicados de proveedores'); }catch(e){}
  DB.presupuesto=pres.filter(i=>!dup.includes(i));
  return dup.length;
}
function renderCredProv(){
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Créditos Proveedores';
  const cfg=DB.config;
  const provs=DB.credprov||[];
  const hoyMs=new Date().setHours(0,0,0,0);
  const DIAS_POR_VENCER=7;

  // Enriquecer cada proveedor con sus pagos y su situación de vencimiento
  const info=provs.map((p,i)=>{
    const pagos=pagosProveedor(p);
    const pagado=pagos.filter(x=>x.pagado).reduce((s,x)=>s+x.valor,0);
    const prog=pagos.filter(x=>!x.pagado).reduce((s,x)=>s+x.valor,0);
    const pagadoTotal=(p.saldo>0&&pagado>=p.saldo);
    let diff=null;
    if(p.vcto) diff=Math.ceil((new Date(p.vcto+'T00:00:00').getTime()-hoyMs)/(1000*60*60*24));
    const activo=p.estado!=='Cancelado'&&!pagadoTotal;
    const vencido=activo&&diff!==null&&diff<0;
    const porVencer=activo&&diff!==null&&diff>=0&&diff<=DIAS_POR_VENCER;
    return {p,i,pagos,pagado,prog,pagadoTotal,diff,vencido,porVencer,conPagos:pagos.length>0};
  });
  const nVenc=info.filter(x=>x.vencido).length;
  const nPorV=info.filter(x=>x.porVencer).length;
  const nPag=info.filter(x=>x.conPagos).length;

  const totalCupo=provs.reduce((s,p)=>s+(p.cupo||0),0);
  const totalPagado=info.reduce((s,x)=>s+x.pagado,0);
  const totalSaldo=info.reduce((s,x)=>s+(x.pagadoTotal?0:Math.max(0,(x.p.saldo||0)-x.pagado)),0); // saldo menos lo ya pagado
  const totalDisp=totalCupo-totalSaldo;

  const card=(lbl,val,col,bg,bd)=>`<div style="flex:1;min-width:140px;background:${bg||'var(--surf)'};border:1px solid ${bd||'var(--border)'};border-radius:var(--r);padding:14px 18px">
      <div style="font-size:10px;color:${col==='var(--red)'&&bg?'var(--red)':'var(--fg3)'};margin-bottom:4px">${lbl}</div>
      <div style="font-size:18px;font-weight:700;color:${col}">${val}</div></div>`;

  let html=`
  <div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap">
    <div style="flex:1;min-width:140px;background:var(--gv1);color:#fff;border-radius:var(--r);padding:14px 18px">
      <div style="font-size:10px;opacity:.8;margin-bottom:4px">PROVEEDORES</div>
      <div style="font-size:22px;font-weight:700">${provs.length}</div>
    </div>
    ${card('CUPO TOTAL',fmt(totalCupo),'var(--gv1)')}
    ${card('SALDO PENDIENTE',fmt(totalSaldo),'var(--red)')}
    ${card('PAGADO (CON FECHA O CUADRO CERRADO)',fmt(totalPagado),'var(--gv2)')}
    ${card('DISPONIBLE',fmt(totalDisp),'var(--gv2)')}
    ${nVenc?card('⚠️ VENCIDOS',nVenc,'var(--red)','var(--redbg)','var(--redsurface)'):''}
  </div>
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
    <div style="font-weight:600;font-size:13px">${cfg.mes} ${cfg.ano} — ${provs.length} proveedores con crédito</div>
    <div style="display:flex;gap:8px">
      <button class="btn btn-primary" onclick="abrirModalCredProv(null)">🤝 + Proveedor</button>
      <button class="btn" style="background:var(--gv2);color:#fff" onclick="document.getElementById('fileCredProv').click()">📥 Importar Excel</button>
      <input type="file" id="fileCredProv" accept=".xlsx" style="display:none" onchange="importarExcel(event)">
      <button class="btn" style="background:var(--orange);color:#fff" onclick="sincronizarCredProvPresupuesto()">🔄 Sincronizar Presupuesto</button>
      <button class="btn btn-gold btn-sm" onclick="pdfCredProv()">⬇ PDF</button>
    </div>
  </div>`;

  if(!provs.length){
    html+=`<div class="empty"><div class="ico">🤝</div><h3>Sin proveedores con crédito</h3><p>Registra tus proveedores operacionales con crédito.</p></div>`;
    document.getElementById('scrollArea').innerHTML=html; return;
  }

  // Filtros
  const fbtn=(k,lbl,n,col)=>`<button onclick="setCpFiltro('${k}')" style="padding:6px 14px;border-radius:20px;font-size:12px;font-weight:600;cursor:pointer;border:1px solid ${_cpFiltro===k?col:'var(--border)'};background:${_cpFiltro===k?col:'var(--surf)'};color:${_cpFiltro===k?'#fff':'var(--fg2)'}">${lbl} (${n})</button>`;
  html+=`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;align-items:center">
    <span style="font-size:11px;color:var(--fg3);font-weight:600">FILTRAR:</span>
    ${fbtn('todos','Todos',provs.length,'var(--gv1)')}
    ${fbtn('vencidos','⚠️ Vencidos',nVenc,'var(--red)')}
    ${fbtn('porvencer','⏰ Por vencer (≤'+DIAS_POR_VENCER+'d)',nPorV,'var(--orange)')}
    ${fbtn('pagos','💳 Con pagos realizados',nPag,'var(--gv2)')}
  </div>`;

  const lista=info.filter(x=>_cpFiltro==='vencidos'?x.vencido:_cpFiltro==='porvencer'?x.porVencer:_cpFiltro==='pagos'?x.conPagos:true);
  if(!lista.length){
    html+=`<div class="empty" style="padding:30px"><div class="ico">🔎</div><h3>Sin proveedores en este filtro</h3></div>`;
    document.getElementById('scrollArea').innerHTML=html; return;
  }

  // Totales de lo que se está viendo (según el filtro)
  const pendDe=x=>x.pagadoTotal?0:Math.max(0,(x.p.saldo||0)-x.pagado);
  const tSaldo=lista.reduce((t,x)=>t+(x.p.saldo||0),0);
  const tPagado=lista.reduce((t,x)=>t+x.pagado,0);
  const tPend=lista.reduce((t,x)=>t+pendDe(x),0);
  const tCupo=lista.reduce((t,x)=>t+(x.p.cupo||0),0);
  const etFiltro={todos:'Todos los proveedores',vencidos:'Vencidos',porvencer:'Por vencer',pagos:'Con pagos realizados'}[_cpFiltro];
  html+=`<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:stretch;margin-bottom:12px;padding:12px 16px;background:var(--surf);border:1px solid var(--border);border-left:4px solid var(--gv1);border-radius:var(--r)">
    <div style="min-width:150px"><div style="font-size:10px;color:var(--fg3)">SELECCIÓN</div><div style="font-weight:700;font-size:13px">${etFiltro}</div><div style="font-size:11px;color:var(--fg2)">${lista.length} proveedor${lista.length!==1?'es':''}</div></div>
    <div style="min-width:150px"><div style="font-size:10px;color:var(--fg3)">SALDO DEL MES</div><div style="font-weight:700;font-size:15px">${fmt(tSaldo)}</div></div>
    <div style="min-width:150px"><div style="font-size:10px;color:var(--fg3)">PAGADO</div><div style="font-weight:700;font-size:15px;color:var(--gv2)">${fmt(tPagado)}</div></div>
    <div style="min-width:150px"><div style="font-size:10px;color:var(--fg3)">PENDIENTE POR PAGAR</div><div style="font-weight:700;font-size:15px;color:var(--red)">${fmt(tPend)}</div></div>
  </div>`;

  html+=`<div class="table-wrap"><table class="tbl"><thead><tr>
    <th>ID</th><th>PROVEEDOR</th><th>ÁREA</th><th>CATEGORÍA</th><th>PLAZO</th>
    <th class="r">CUPO</th><th class="r">SALDO MES</th><th class="r">PAGADO</th><th class="r">DISPONIBLE</th>
    <th>VCTO. PAGO</th><th>ESTADO</th><th></th>
  </tr></thead><tbody>`;

  lista.forEach(x=>{
    const {p,i}=x;
    const disp=(p.cupo||0)-(p.saldo||0);
    let vctoCell='—',vctoStyle='';
    if(p.vcto){
      const fLabel=new Date(p.vcto+'T00:00:00').toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit'});
      if(x.pagadoTotal){vctoCell=`✓ ${fLabel}`;vctoStyle='color:var(--gv2)';}
      else if(x.diff<0){vctoStyle='color:var(--red);font-weight:700';vctoCell=`⚠️ VENCIDO (${fLabel})`;}
      else if(x.diff===0){vctoStyle='color:var(--orange);font-weight:700';vctoCell=`⏰ HOY (${fLabel})`;}
      else if(x.diff<=DIAS_POR_VENCER){vctoStyle='color:var(--orange);font-weight:700';vctoCell=`⏰ ${x.diff}d (${fLabel})`;}
      else vctoCell=fLabel;
    }
    const estado=x.pagadoTotal?'Pagado':(p.estado||'Al día');
    const estC=estado==='Pagado'||estado==='Al día'?'chip-ok':estado==='Vencido'||x.vencido?'chip-danger':'chip-pend';
    const pagCell=x.conPagos
      ?`<button onclick="toggleCpDet(${i})" title="Ver detalle de pagos" style="background:none;border:none;cursor:pointer;padding:0;font:inherit;text-align:right">
          <div class="bold" style="color:var(--gv2)">${fmt(x.pagado)}</div>
          <div style="font-size:10px;color:var(--fg3)">${x.pagos.length} pago${x.pagos.length!==1?'s':''}${x.prog?' · prog. '+fmt(x.prog):''} ▾</div></button>`
      :`<span style="color:var(--fg3)">—</span>`;
    html+=`<tr>
      <td class="id" style="font-size:11px">${p.id}</td>
      <td class="bold">${p.proveedor}<div style="font-size:10px;color:var(--fg3)">${p.factura?'Fact: '+p.factura+' · ':''} ${p.plazo||''} días plazo</div></td>
      <td style="font-size:11px">${p.area}</td>
      <td style="font-size:11px">${p.cat}</td>
      <td class="r" style="font-size:11px">${p.plazo?p.plazo+'d':'—'}</td>
      <td class="r">${fmt(p.cupo||0)}</td>
      <td class="r bold" style="color:var(--red)">${fmt(p.saldo||0)}</td>
      <td class="r">${pagCell}</td>
      <td class="r" style="color:${disp>=0?'var(--gv2)':'var(--red)'}">${fmt(disp)}</td>
      <td style="font-size:11px;${vctoStyle}">${vctoCell}</td>
      <td><span class="chip ${estC}">${estado}</span></td>
      <td style="white-space:nowrap">
        <button onclick="abrirModalCredProv(${i})" style="background:none;border:none;cursor:pointer;font-size:13px;padding:2px 5px" title="Editar">✏️</button>
        <button onclick="elimCredProv(${i})" style="background:none;border:none;cursor:pointer;font-size:13px;padding:2px 5px" title="Eliminar">🗑</button>
      </td>
    </tr>`;
    if(x.conPagos){
      html+=`<tr id="cpdet_${i}" style="display:none;background:var(--surf2)"><td></td><td colspan="11" style="padding:8px 12px">
        <table style="width:100%;font-size:11px"><thead><tr style="color:var(--fg3)"><th style="text-align:left">Fecha</th><th style="text-align:left">Cuadro</th><th style="text-align:left">Concepto</th><th style="text-align:left">Estado</th><th class="r" style="text-align:right">Valor</th></tr></thead><tbody>
        ${x.pagos.map(g=>`<tr><td>${g.fecha||'—'}</td><td>${g.cuadro}</td><td>${g.conc||''}</td>
          <td>${g.cerrado?'<span style="color:var(--gv2);font-weight:600">Pagado</span>':'<span style="color:var(--orange);font-weight:600">Programado</span>'}</td>
          <td style="text-align:right;font-weight:600">${fmt(g.valor)}</td></tr>`).join('')}
        </tbody></table></td></tr>`;
    }
  });
  html+=`</tbody><tfoot><tr style="background:var(--surf2);font-weight:700;border-top:2px solid var(--border)">
    <td colspan="5" style="text-align:right;padding-right:12px">TOTAL ${etFiltro.toUpperCase()} · ${lista.length}</td>
    <td class="r">${fmt(tCupo)}</td><td class="r" style="color:var(--red)">${fmt(tSaldo)}</td>
    <td class="r" style="color:var(--gv2)">${fmt(tPagado)}</td><td class="r">${fmt(tCupo-tSaldo)}</td><td colspan="3"></td></tr></tfoot></table></div>`;
  document.getElementById('scrollArea').innerHTML=html;
}

// Crea o actualiza el ítem CPROV-xx del presupuesto SIN perder su estado ni lo ejecutado
function upsertCredProvPres(p){
  if((DB.presupuesto||[]).some(x=>x.id===p.id))return 'orig'; // ya está en el presupuesto con su ID original
  const presId='CPROV-'+p.id;
  const base={
    id:presId, area:p.area, cat:p.cat, tipo:'Variable',
    conc:`Pago proveedor - ${p.proveedor}${p.factura?' | Fact. '+p.factura:''}`,
    prov:p.proveedor, valor:p.saldo,
    mes:DB.config.mes, ano:DB.config.ano,
    fechaPago:p.vcto||''
  };
  const idx=DB.presupuesto.findIndex(x=>x.id===presId);
  if(idx>=0){
    const old=DB.presupuesto[idx];
    DB.presupuesto[idx]={...old,...base,estado:old.estado,ejecutado:old.ejecutado,
      _saldoPendiente:old._saldoPendiente,reprogramadoDesde:old.reprogramadoDesde};
    return 'act';
  }
  DB.presupuesto.push({...base,estado:'Aprobado Gerencia',ejecutado:0});
  return 'new';
}
function sincronizarCredProvPresupuesto(){
  let nuevos=0,act=0;
  const limp=limpiarDuplicadosCredProv();
  (DB.credprov||[]).forEach(p=>{
    if(!p.saldo||p.saldo<=0)return;
    const r=upsertCredProvPres(p);
    if(r==='new')nuevos++; else if(r==='act')act++;
  });
  try{ sincEstadosPresupuesto(); }catch(e){}
  save();
  if(DB.currentMod==='credprov')renderCredProv();
  toast(nuevos+act+limp?`✓ Presupuesto sincronizado: ${nuevos} nuevo(s), ${act} actualizado(s)${limp?', '+limp+' duplicado(s) eliminado(s)':''}`:'Sin cambios que sincronizar','ok');
}

function abrirModalCredProv(idx){
  const p=idx!=null?(DB.credprov||[])[idx]:null;
  document.getElementById('cp_idx').value=idx!=null?idx:'';
  document.getElementById('cp_id').value=p?p.id:'';
  document.getElementById('cp_proveedor').value=p?p.proveedor:'';
  document.getElementById('cp_area').value=p?p.area:'Operaciones';
  document.getElementById('cp_cat').value=p?p.cat:'';
  document.getElementById('cp_factura').value=p?p.factura:'';
  setNum('cp_cupo',p?p.cupo:'');
  document.getElementById('cp_plazo').value=p?p.plazo:'';
  setNum('cp_saldo',p?p.saldo:'');
  document.getElementById('cp_vcto').value=p?p.vcto:'';
  document.getElementById('cp_estado').value=p?(p.estado||'Al día'):'Al día';
  document.getElementById('modalCredProv').style.display='flex';
}

function guardarCredProv(){
  const idx=document.getElementById('cp_idx').value;
  const proveedor=document.getElementById('cp_proveedor').value.trim();
  if(!proveedor){toast('Ingresa el nombre del proveedor','err');return;}
  const obj={
    id:document.getElementById('cp_id').value.trim()||('CP-'+Date.now()),
    proveedor,
    area:document.getElementById('cp_area').value,
    cat:document.getElementById('cp_cat').value.trim(),
    factura:document.getElementById('cp_factura').value.trim(),
    cupo:numInput('cp_cupo')||0,
    plazo:parseInt(document.getElementById('cp_plazo').value)||0,
    saldo:numInput('cp_saldo')||0,
    vcto:document.getElementById('cp_vcto').value||'',
    estado:document.getElementById('cp_estado').value,
    mes:DB.config.mes, ano:DB.config.ano
  };
  if(!DB.credprov)DB.credprov=[];
  const idxInt=idx!==''?parseInt(idx):null;
  if(idxInt!=null)DB.credprov[idxInt]=obj;
  else DB.credprov.push(obj);
  closeModal('modalCredProv');
  if(obj.saldo>0)upsertCredProvPres(obj);
  try{ sincEstadosPresupuesto(); }catch(e){}
  save();renderCredProv();
  toast('✓ Proveedor guardado y sincronizado con el presupuesto','ok');
}

function elimCredProv(idx){
  if(!confirm)return;
  const p=(DB.credprov||[])[idx];
  if(!p)return;
  // Eliminar del presupuesto
  const presId='CPROV-'+p.id;
  const pi=DB.presupuesto.findIndex(x=>x.id===presId);
  if(pi>=0)DB.presupuesto.splice(pi,1);
  DB.credprov.splice(idx,1);
  save();renderCredProv();toast('✓ Proveedor eliminado','ok');
}

