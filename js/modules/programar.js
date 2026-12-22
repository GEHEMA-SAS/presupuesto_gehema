/* ══ PROGRAMAR PAGOS ══ */
function abrirProgramar(){
  if(!DB.currentCuadro||!DB.cuadros[DB.currentCuadro]){
    toast('Primero selecciona o crea un cuadro de pagos','err'); return;
  }
  if(DB.cuadros[DB.currentCuadro].cerrado){toast('Este cuadro está cerrado y no se puede modificar','err');return;}
  document.getElementById('prog_fecha').value='';
  // Poblar áreas dinámicamente
  const selArea=document.getElementById('prog_area');
  selArea.innerHTML='<option value="TODAS">Todas las áreas</option>'+AREA_ORDER.map(a=>`<option value="${a}">${a}</option>`).join('');
  selArea.value='TODAS';
  document.getElementById('prog_estado').value='Aprobado Gerencia';
  document.getElementById('prog_incl_np').checked=false;
  document.getElementById('prog_incl_prog').checked=false;
  filtrarProgItems();
  document.getElementById('modalProgramar').style.display='flex';
}

function filtrarProgItems(){
  const areaF=document.getElementById('prog_area').value;
  const estF=document.getElementById('prog_estado').value;
  const inclNP=document.getElementById('prog_incl_np').checked;
  const cuadroYaTiene=new Set((DB.cuadros[DB.currentCuadro]?.pagos||[]).map(p=>p.id));

  let items=DB.presupuesto.filter(i=>{
    const inclProg=document.getElementById('prog_incl_prog').checked;
    if(i.estado==='Ejecutado')return false;
    if(i.estado==='Programado'&&!inclProg)return false; // ya programado (salvo que se pida repetirlo)
    if(areaF!=='TODAS'&&i.area!==areaF)return false;
    if(estF!=='TODOS'&&i.estado!==estF&&!(inclProg&&i.estado==='Programado'))return false;
    return true;
  });

  // ítems NP (sin ID presupuestal definido) opcionales
  let npExtra=[];
  if(inclNP){
    // items con id vacío o "NP" se muestran igual
    npExtra=DB.presupuesto.filter(i=>(!i.id||i.id.trim()==='NP'||i.id.startsWith('NP'))&&!items.includes(i));
  }
  const all=[...items,...npExtra];

  const tbody=document.getElementById('progItemsTbody');
  if(!all.length){
    tbody.innerHTML=`<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--fg3)">Sin ítems con ese filtro</td></tr>`;
    document.getElementById('prog_total').textContent='';
    return;
  }

  tbody.innerHTML=all.map((item,i)=>{
    const yaEsta=cuadroYaTiene.has(item.id);
    const estC={'Programado':'#4527A0','Aprobado Gerencia':'#2E7D32','Solicitado a Gerencia':'#1565C0','Pendiente':'#E65100','Reprogramado':'#5D4037','Cancelado':'#C62828'}[item.estado]||'#546E7A';
    return`<tr style="border-bottom:1px solid var(--border2);background:${i%2?'var(--surf2)':'var(--surf)'}">
      <td style="padding:7px 10px;text-align:center">
        <input type="checkbox" class="prog-chk" data-idx="${DB.presupuesto.indexOf(item)}" data-val="${item.valor}" ${yaEsta?'title="Ya está en el cuadro"':''}>
      </td>
      <td style="padding:7px 6px;font-size:11px;color:var(--fg3)">${item.id||'NP'}${yaEsta?'<div style="color:#4527A0;font-weight:700;font-size:9px">YA EN CUADRO</div>':''}</td>
      <td style="padding:7px 6px;font-size:11px">${item.area}</td>
      <td style="padding:7px 6px"><div style="font-weight:600;font-size:12px">${item.conc}</div>
        <div style="font-size:10px;color:var(--fg2)">${item.prov||''}</div></td>
      <td style="padding:7px 6px;text-align:right;font-variant-numeric:tabular-nums">${
        item.estado==='Pago Parcial'&&item._saldoPendiente>0
          ?`<div style="font-weight:700;color:var(--orange)">${fmt(item._saldoPendiente)}</div><div style="font-size:10px;color:var(--fg3)">de ${fmt(item.valor)}</div>`
          :`<span style="font-weight:700">${fmt(item.valor)}</span>`
      }</td>
      <td style="padding:7px 6px"><span style="font-size:10px;font-weight:700;color:${estC}">${item.estado}</span></td>
      <td style="padding:7px 6px;font-size:11px;white-space:nowrap">${(()=>{
        if(!item.fechaPago||item.estado==='Ejecutado'||item.estado==='Cancelado')return '<span style="color:var(--fg3)">—</span>';
        const hoyMs=new Date().setHours(0,0,0,0);
        const fp=new Date(item.fechaPago+'T00:00:00').getTime();
        const diff=Math.ceil((fp-hoyMs)/(1000*60*60*24));
        const fLabel=new Date(item.fechaPago+'T00:00:00').toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit'});
        if(diff<0)return `<span style="color:var(--red);font-weight:700">⚠️ VENCIDO (${fLabel})</span>`;
        if(diff===0)return `<span style="color:var(--orange);font-weight:700">⏰ HOY</span>`;
        if(diff<=3)return `<span style="color:var(--orange);font-weight:700">⏰ ${diff}d (${fLabel})</span>`;
        return `<span style="color:var(--fg2)">${fLabel}</span>`;
      })()}</td>
    </tr>`;
  }).join('');

  // actualizar total en tiempo real
  tbody.querySelectorAll('.prog-chk').forEach(cb=>{
    cb.addEventListener('change',actualizarTotalProg);
  });
  actualizarTotalProg();
}

function selTodosItems(sel){
  document.querySelectorAll('.prog-chk').forEach(cb=>cb.checked=sel);
  actualizarTotalProg();
}

function actualizarTotalProg(){
  const checks=[...document.querySelectorAll('.prog-chk:checked')];
  const total=checks.reduce((s,cb)=>s+parseFloat(cb.dataset.val||0),0);
  const n=checks.length;
  document.getElementById('prog_total').textContent=n?`${n} ítem(s) seleccionados · ${fmt(total)}`:'';
}

function abrirNP(){
  if(!DB.currentCuadro||!DB.cuadros[DB.currentCuadro]){toast('Selecciona un cuadro primero','err');return;}
  if(DB.cuadros[DB.currentCuadro].cerrado){toast('Este cuadro está cerrado y no se puede modificar','err');return;}
  document.getElementById('np_prov').value='';
  document.getElementById('np_conc').value='';
  setNum('np_val','');
  document.getElementById('np_fecha').value=new Date().toISOString().split('T')[0];
  document.getElementById('modalNP').style.display='flex';
}
function guardarNP(){
  const prov=document.getElementById('np_prov').value.trim();
  const conc=document.getElementById('np_conc').value.trim();
  const val=numInput('np_val')||0;
  const area=document.getElementById('np_area').value;
  const fecha=document.getElementById('np_fecha').value||hoy();
  if(!prov){toast('Ingresa el proveedor','err');return;}
  if(!conc){toast('Ingresa el concepto','err');return;}
  if(!val){toast('Ingresa un valor válido','err');return;}
  const c=DB.cuadros[DB.currentCuadro];
  if(c.cerrado){closeModal('modalNP');toast('Este cuadro está cerrado y no se puede modificar','err');return;}
  if(!c.pagos)c.pagos=[];
  c.pagos.push({_uid:Date.now()+'_np',id:'NP',prov,conc,area,tipo:'No Presupuestado',valor:val,fecha,estado:'Aprobado Gerencia'});
  if(!c.np)c.np=[];
  c.np.push({cuadro:DB.currentCuadro,fecha,area,prov,conc,valor:val,estado:'Aprobado Gerencia'});
  closeModal('modalNP');
  save();renderPagos();toast('✓ NP agregado: '+fmt(val),'ok');
}

function reabrirCuadro(){
  const c=DB.cuadros[DB.currentCuadro];
  if(!c||!c.cerrado)return;
  mostrarConfirm(
    `¿Reabrir el cuadro ${DB.currentCuadro}?`,
    `El cuadro quedará editable. Lo ejecutado en el presupuesto solo seguirá contando los pagos que tengan fecha de pago; al volver a cerrarlo se aplica todo de nuevo.`,
    ()=>{
      tomarSnapshot('antes-reabrir-'+DB.currentCuadro);
      c.cerrado=false;
      const ej=calcEjecutadoPorId(); // ahora solo cuentan los pagos con fecha
      const ids=new Set((c.pagos||[]).filter(p=>p.id&&p.id!=='NP').map(p=>p.id));
      ids.forEach(id=>{
        const item=DB.presupuesto.find(i=>i.id===id);
        if(!item)return;
        item.ejecutado=ej[id]||0;
        item.estado='Programado';
        if(item.ejecutado>0&&item.ejecutado<(item.valor||0)) item._saldoPendiente=Math.max(0,(item.valor||0)-item.ejecutado);
        else delete item._saldoPendiente;
      });
      save();renderPagos();renderSidebar();
      if(DB.currentMod==='presupuesto')renderPresupuesto();
      toast(`✓ Cuadro ${DB.currentCuadro} reabierto`,'ok');
    }
  );
}

function cerrarCuadro(){
  const c=DB.cuadros[DB.currentCuadro];
  if(!c)return;
  const sinF=(c.pagos||[]).filter(p=>!p.fecha).length;
  if(sinF){toast(`Hay ${sinF} pago${sinF!==1?'s':''} sin fecha de pago. Colócale la fecha antes de cerrar el cuadro`,'err');return;}
  mostrarConfirm(
    `¿Cerrar el cuadro ${DB.currentCuadro}?`,
    `Los ítems de pago completo quedarán como <strong>Ejecutado</strong> en el presupuesto. Los pagos parciales quedarán como <strong>Pago Parcial</strong> y se podrán llamar de nuevo.`,
    ()=>{
      c.cerrado=true;
      // Acumular ejecutado por ID y detectar tipo de pago
      const ejAcum={};  // id → {total, tipoPago}
      (c.pagos||[]).forEach(p=>{
        if(!p.id||p.id==='NP')return;
        if(!ejAcum[p.id])ejAcum[p.id]={total:0,tipoPago:'completo'};
        ejAcum[p.id].total+=p.valor||0;
        // Si algún pago del ítem es parcial, queda parcial
        if(p.tipoPago==='parcial')ejAcum[p.id].tipoPago='parcial';
      });
      const _ejC=calcEjecutadoPorId(); // c.cerrado ya es true: cuenta todos sus pagos
      Object.entries(ejAcum).forEach(([id,{total,tipoPago}])=>{
        const item=DB.presupuesto.find(i=>i.id===id);
        if(!item)return;
        item.ejecutado=_ejC[id]||0;
        if(tipoPago==='completo'){
          item.estado='Ejecutado';
        } else {
          item.estado='Pago Parcial';
          // actualizar saldo pendiente para próximos cuadros
          item._saldoPendiente=Math.max(0,(item.valor||0)-item.ejecutado);
        }
      });
      save();renderPagos();renderSidebar();
      toast(`✓ Cuadro ${DB.currentCuadro} cerrado`,'ok');
      respaldoAutomatico('cierre-'+DB.currentCuadro);
    }
  );
}

// Cola de ítems a programar (para edición de proveedor/concepto)
let _progCola=[];
let _progColaIdx=0;
let _progFecha='';

function confirmarProgramar(){
  const c=DB.cuadros[DB.currentCuadro];
  if(!c){toast('Sin cuadro activo','err');return;}
  if(c.cerrado){closeModal('modalProgramar');toast('Este cuadro está cerrado y no se puede modificar','err');return;}
  const fechaVal=document.getElementById('prog_fecha').value;
  _progFecha=fechaVal?isoToDmy(fechaVal):'';
  const checks=[...document.querySelectorAll('.prog-chk:checked')];
  if(!checks.length){toast('Selecciona al menos un ítem','err');return;}
  _progCola=checks.map(cb=>{
    const idx=parseInt(cb.dataset.idx);
    const item=DB.presupuesto[idx];
    return {...item, _presIdx:idx};
  }).filter(Boolean);
  _progColaIdx=0;
  closeModal('modalProgramar');
  procesarSiguienteProgItem();
}

function procesarSiguienteProgItem(){
  if(_progColaIdx>=_progCola.length){
    // Todos procesados — guardar
    const c=DB.cuadros[DB.currentCuadro];
    if(!c.pagos)c.pagos=[];
    _progCola.forEach((item,i)=>{
      c.pagos.push({
        _uid:Date.now()+'_'+i,
        id:item.id||'NP',
        prov:item._provFinal||item.prov||item.conc,
        conc:item._concFinal||item.conc,
        area:item.area,
        tipo:item.tipo||'Variable',
        valor:item._valorFinal!=null?item._valorFinal:item.valor,
        valorPres:item.valor,
        fecha:_progFecha,
        estado:item.estado,
        tipoPago:item._tipoPago||'completo'
      });
    });
    _progCola.forEach(item=>{
      const pi=DB.presupuesto[item._presIdx];
      if(pi&&item.id&&item.id!=='NP')pi.estado='Programado';
    });
    save(); renderPagos();
    if(DB.currentMod==='presupuesto')renderPresupuesto();
    toast(`✓ ${_progCola.length} ítem(s) programados en el cuadro ${DB.currentCuadro}`,'ok');
    _progCola=[];
    return;
  }
  const item=_progCola[_progColaIdx];
  // Mostrar modal de confirmación de proveedor/concepto
  document.getElementById('pc_titulo').textContent=`Ítem ${_progColaIdx+1} de ${_progCola.length}: ${item.id}`;
  document.getElementById('pc_area').textContent=item.area;
  // Mostrar saldo pendiente si es pago parcial, si no el valor total
  const saldoMostrar=item.estado==='Pago Parcial'&&item._saldoPendiente>0?item._saldoPendiente:item.valor;
  document.getElementById('pc_valor').textContent=
    item.estado==='Pago Parcial'
      ?`Saldo pendiente: ${fmt(saldoMostrar)} (de ${fmt(item.valor)})`
      :fmt(item.valor);
  document.getElementById('pc_prov').value=item.prov||'';
  document.getElementById('pc_conc').value=item.conc||'';
  setNum('pc_valorReal',item.estado==='Pago Parcial'?saldoMostrar:'');
  // Resetear radio: parciales vienen por defecto como parcial
  const esParcial=item.estado==='Pago Parcial';
  document.getElementById('tp_completo').checked=!esParcial;
  document.getElementById('tp_parcial').checked=esParcial;
  document.getElementById('modalProgConf').style.display='flex';
}

function onTipoPagoChange(){
  // reservado para futuros cambios de UI según tipo
}

function confirmarProgItem(){
  const prov=document.getElementById('pc_prov').value.trim();
  const conc=document.getElementById('pc_conc').value.trim();
  const valorRealStr=document.getElementById('pc_valorReal').value.trim();
  const valorReal=valorRealStr!==''?parseNum(valorRealStr):null;
  const tipoPago=document.querySelector('input[name="tipoPago"]:checked')?.value||'completo';
  _progCola[_progColaIdx]._provFinal=prov;
  _progCola[_progColaIdx]._concFinal=conc;
  _progCola[_progColaIdx]._tipoPago=tipoPago;
  if(valorReal!==null&&!isNaN(valorReal))_progCola[_progColaIdx]._valorFinal=valorReal;
  closeModal('modalProgConf');
  _progColaIdx++;
  procesarSiguienteProgItem();
}

function saltarProgItem(){
  _progCola.splice(_progColaIdx,1);
  closeModal('modalProgConf');
  procesarSiguienteProgItem();
}

