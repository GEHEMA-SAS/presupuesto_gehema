/* ══ CONFIG ══ */
function renderConfig(){
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Configuración';
  document.getElementById('topSub').textContent='';
  document.getElementById('topActions').innerHTML='';
  document.getElementById('cfg_mes').value=DB.config.mes;
  document.getElementById('cfg_ano').value=DB.config.ano;
  document.getElementById('cfg_empresa').value=DB.config.empresa;
  document.getElementById('cfg_nit').value=DB.config.nit;
  document.getElementById('modalConfig').style.display='flex';
}
function guardarConfig(){
  DB.config.mes=document.getElementById('cfg_mes').value.trim().toUpperCase();
  DB.config.ano=parseInt(document.getElementById('cfg_ano').value)||2026;
  DB.config.empresa=document.getElementById('cfg_empresa').value.trim();
  DB.config.nit=document.getElementById('cfg_nit').value.trim();
  save(); closeModal('modalConfig'); renderSidebar();
  toast('✓ Configuración guardada','ok');
}

function abrirNuevoMes(){
  // sugerir mes siguiente
  const MESES=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
  const idxActual=MESES.indexOf(DB.config.mes);
  let sigMes, sigAno=DB.config.ano;
  if(idxActual>=0&&idxActual<11){ sigMes=MESES[idxActual+1]; }
  else { sigMes='ENERO'; sigAno=DB.config.ano+1; }
  document.getElementById('nm_mes').value=sigMes;
  document.getElementById('nm_ano').value=sigAno;
  document.getElementById('nm_mesActual').textContent=`${DB.config.mes} ${DB.config.ano}`;
  const rp=(DB.presupuesto||[]).filter(i=>i.estado==='Reprogramado');
  const cb=document.getElementById('nm_reprog');
  cb.checked=rp.length>0; cb.disabled=rp.length===0;
  document.getElementById('nm_reprogInfo').textContent=rp.length
    ?`${rp.length} ítem${rp.length!==1?'s':''} por ${fmt(rp.reduce((t,i)=>t+(i.valor||0),0))}. Llegan como Pendiente y sin fecha de pago, para que los vuelvas a programar.`
    :'No hay ítems Reprogramados en este mes.';
  document.getElementById('modalNuevoMes').style.display='flex';
}

function confirmarNuevoMes(){
  const nuevoMes=document.getElementById('nm_mes').value;
  const nuevoAno=parseInt(document.getElementById('nm_ano').value)||DB.config.ano;
  const opPres=document.querySelector('input[name="nm_pres"]:checked')?.value||'nuevo';
  if(nuevoMes===DB.config.mes&&nuevoAno===DB.config.ano){
    toast('El mes nuevo debe ser distinto al actual','err'); return;
  }
  const traerReprog=!!document.getElementById('nm_reprog')?.checked;
  respaldoAutomatico('antes-nuevo-mes');
  // Archivar mes actual
  if(!DB.archivo)DB.archivo=[];
  DB.archivo.push({
    mes:DB.config.mes, ano:DB.config.ano,
    presupuesto:[...DB.presupuesto],
    cuadros:{...DB.cuadros},
    obligaciones:[...(DB.obligaciones||[])],
    flujoSemanal:[...(DB.flujoSemanal||[])],
    archivedAt:new Date().toISOString()
  });
  // Calcular saldo inicial para primer cuadro del nuevo mes
  const sfActual=getLastSaldo();
  // Nuevo mes
  DB.config.mes=nuevoMes;
  DB.config.ano=nuevoAno;
  DB.cuadros={};
  DB.currentCuadro=null;
  // Avanzar obligaciones al nuevo mes: cuotaNum+1, saldo-capital
  const obligsActuales=DB.obligaciones||[];
  const obligsNuevoMes=obligsActuales
    .filter(o=>o.estado!=='Cancelada')
    .map(o=>({
      ...o,
      cuotaNum:(o.cuotaNum||1)+1,
      saldo:Math.max(0,(o.saldo||0)-(o.capital||0)),
      mes:nuevoMes
    }))
    .filter(o=>o.saldo>0);
  DB.obligaciones=obligsNuevoMes;
  DB.flujoSemanal=[];
  if(opPres==='copiar'){
    // copiar ítems reseteando ejecutado y estado
    DB.presupuesto=DB.archivo[DB.archivo.length-1].presupuesto.map(i=>({
      ...i, ejecutado:0, estado:'Pendiente', mes:nuevoMes, ano:nuevoAno
    }));
  } else {
    DB.presupuesto=[];
  }
  // Traer los Reprogramados del mes que se cierra (sin duplicar los que ya vinieron con "copiar")
  let nReprog=0;
  if(traerReprog){
    const mesAnt=`${DB.archivo[DB.archivo.length-1].mes} ${DB.archivo[DB.archivo.length-1].ano}`;
    DB.archivo[DB.archivo.length-1].presupuesto.filter(i=>i.estado==='Reprogramado').forEach(i=>{
      if(DB.presupuesto.some(x=>x.id===i.id))return;
      const nuevo={...i, ejecutado:0, estado:'Pendiente', fechaPago:'', mes:nuevoMes, ano:nuevoAno, reprogramadoDesde:mesAnt};
      delete nuevo._saldoPendiente;
      DB.presupuesto.push(nuevo); nReprog++;
    });
  }
  // Crear primer cuadro del nuevo mes con saldo arrastrado
  const sufijo=nuevoMes.substring(0,3);
  const primerCuadro=`GH-01-${sufijo}`;
  DB.cuadros[primerCuadro]={
    id:primerCuadro,
    fecha:hoy(),
    saldoInicial:sfActual,
    ingresos:[],pagos:[],cerrado:false
  };
  DB.currentCuadro=primerCuadro;
  save();
  closeModal('modalNuevoMes');
  renderSidebar();
  goMod('pagos');
  toast(`✓ Nuevo mes ${nuevoMes} ${nuevoAno} abierto. Saldo inicial: ${fmt(sfActual)}${nReprog?' · '+nReprog+' reprogramado'+(nReprog!==1?'s':'')+' traído'+(nReprog!==1?'s':''):''}`,'ok');
}

function borrarTodo(){
  if(!confirm('¿Borrar TODOS los datos? Esto no se puede deshacer.'))return;
  DB={config:{mes:'NOVIEMBRE',ano:2026,empresa:'GEHEMA SAS',nit:'900.290.982'},presupuesto:{},cuadros:{},currentCuadro:null,currentMod:'pagos'};
  save(); location.reload();
}

