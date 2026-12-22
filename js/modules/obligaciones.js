/* ══ MÓDULO: OBLIGACIONES FINANCIERAS ══ */
function renderObligaciones(){
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Obligaciones Financieras';
  document.getElementById('topSub').textContent=`${DB.config.mes} ${DB.config.ano} — Créditos, Leasings y Deuda`;
  document.getElementById('topActions').innerHTML=`<button class="btn btn-primary btn-sm" onclick="abrirModalOblig()">+ Agregar</button> <button class="btn btn-sm" style="background:var(--orange);color:#fff" onclick="sincronizarObligacionesPresupuesto()">🔄 Sincronizar Presupuesto</button> <button class="btn btn-gold btn-sm" onclick="pdfObligaciones()">⬇ PDF</button>`;

  const obligs=DB.obligaciones||[];
  if(!obligs.length){
    document.getElementById('scrollArea').innerHTML=`<div class="empty"><div class="ico">🏦</div><h3>Sin obligaciones registradas</h3><p>Haz clic en <strong>+ Agregar</strong> para registrar un crédito, leasing o deuda.</p></div>`;
    return;
  }

  const totalCuotas=obligs.reduce((s,o)=>s+o.cuota,0);
  const totalCapital=obligs.reduce((s,o)=>s+o.capital,0);
  const totalInt=obligs.reduce((s,o)=>s+o.intereses,0);
  const totalSaldo=obligs.reduce((s,o)=>s+o.saldo,0);
  const vigentes=obligs.filter(o=>o.estado==='Vigente');
  const enNeg=obligs.filter(o=>o.estado==='En negociación');

  let html=`<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px">
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Total cuotas del mes</div>
      <div style="font-size:16px;font-weight:700;color:var(--red);margin-top:4px;font-variant-numeric:tabular-nums">${fmt(totalCuotas)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Capital</div>
      <div style="font-size:16px;font-weight:700;margin-top:4px;font-variant-numeric:tabular-nums">${fmt(totalCapital)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Intereses</div>
      <div style="font-size:16px;font-weight:700;color:var(--orange);margin-top:4px;font-variant-numeric:tabular-nums">${fmt(totalInt)}</div></div>
    <div class="card"><div class="kpi-label" style="color:var(--fg2)">Saldo total deuda</div>
      <div style="font-size:16px;font-weight:700;color:var(--red);margin-top:4px;font-variant-numeric:tabular-nums">${fmt(totalSaldo)}</div></div>
  </div>`;

  // Tabla por tipo
  const byTipo={};
  obligs.forEach(o=>{ if(!byTipo[o.tipo])byTipo[o.tipo]=[]; byTipo[o.tipo].push(o); });

  Object.entries(byTipo).forEach(([tipo,list])=>{
    const tCuota=list.reduce((s,o)=>s+o.cuota,0);
    const tSaldo=list.reduce((s,o)=>s+o.saldo,0);
    html+=`<div class="var-area-head"><h4>${tipo}</h4>
      <span class="area-kpi">Cuotas: ${fmt(tCuota)}  ·  Saldo total: ${fmt(tSaldo)}</span>
    </div>
    <div class="tbl-wrap" style="border-radius:0 0 var(--r) var(--r);margin-bottom:4px">
    <table><thead><tr>
      <th>ID</th><th>Entidad / Obligación</th><th>Vencimiento</th><th>Mes</th>
      <th class="r">Cuota Total</th><th class="r">Capital</th><th class="r">Intereses</th>
      <th class="r">Saldo Deuda</th><th>Estado</th><th></th>
    </tr></thead><tbody>`;
    list.forEach((o,oi)=>{
      const globalIdx=DB.obligaciones.indexOf(o);
      const estC=o.estado==='Vigente'?'chip-ok':o.estado==='En negociación'?'chip-reprogram':'chip-pend';
      const cuotaC=o.cuota>0?'neg':'';
      html+=`<tr>
        <td class="id" style="font-size:11px;max-width:100px;overflow:hidden;text-overflow:ellipsis">${o.id}</td>
        <td class="bold" style="font-size:12px">${o.entidad}<div style="font-size:10px;color:var(--fg3);font-weight:400">${o.valorInicial?'Capital original: '+fmt(o.valorInicial)+' · ':''} Cuota ${o.cuotaNum||'?'}${o.cuotaTotal?' de '+o.cuotaTotal+' (faltan '+(o.cuotaTotal-o.cuotaNum)+')':''} · Vcto: ${o.vcto||'—'}</div></td>
        <td style="font-size:11px;white-space:nowrap">${o.vcto}</td>
        <td class="muted">${o.mes}</td>
        <td class="r ${cuotaC}">${o.cuota?fmt(o.cuota):'—'}</td>
        <td class="r">${o.capital?fmt(o.capital):'—'}</td>
        <td class="r" style="color:${o.intereses?'var(--orange)':'var(--fg3)'}">${o.intereses?fmt(o.intereses):'—'}</td>
        <td class="r bold">${o.saldo?fmt(o.saldo):'—'}</td>
        <td><span class="chip ${estC}">${o.estado}</span></td>
        <td style="white-space:nowrap">
          <button onclick="editarOblig(${globalIdx})" style="background:none;border:none;cursor:pointer;font-size:13px;padding:2px 5px" title="Editar">✏️</button>
          <button onclick="cancelarObligAnticipado(${globalIdx})" style="background:none;border:none;cursor:pointer;font-size:13px;padding:2px 5px" title="Cancelar anticipadamente">💳</button>
          <button onclick="eliminarOblig(${globalIdx})" style="background:none;border:none;cursor:pointer;font-size:13px;padding:2px 5px" title="Eliminar">🗑</button>
        </td>
      </tr>`;
    });
    html+=`<tr class="tfoot-row">
      <td colspan="4">SUBTOTAL ${tipo.toUpperCase()}</td>
      <td class="r">${fmt(tCuota)}</td><td></td><td></td>
      <td class="r">${fmt(tSaldo)}</td><td></td>
    </tr></tbody></table></div>`;
  });

  // Total general
  html+=`<div style="margin-top:12px;padding:14px 18px;background:var(--redbg);border:1px solid var(--redsurface);border-radius:var(--r);display:flex;justify-content:space-between;align-items:center">
    <div>
      <div style="font-weight:700;font-size:13px;color:var(--red)">TOTAL OBLIGACIONES — ${obligs.length} créditos/leasings</div>
      <div style="font-size:11px;color:var(--fg2);margin-top:2px">${vigentes.length} vigentes · ${enNeg.length} en negociación</div>
    </div>
    <div style="text-align:right">
      <div style="font-size:11px;color:var(--fg2)">Cuotas del mes</div>
      <div style="font-size:20px;font-weight:700;color:var(--red);font-variant-numeric:tabular-nums">${fmt(totalCuotas)}</div>
      <div style="font-size:11px;color:var(--fg2);margin-top:4px">Saldo total deuda: <strong style="color:var(--red)">${fmt(totalSaldo)}</strong></div>
    </div>
  </div>`;

  document.getElementById('scrollArea').innerHTML=html;
}

function abrirModalOblig(idx){
  const o=idx!=null?DB.obligaciones[idx]:null;
  document.getElementById('ob_idx').value=idx!=null?idx:'';
  document.getElementById('ob_id').value=o?o.id:'';
  document.getElementById('ob_entidad').value=o?o.entidad:'';
  document.getElementById('ob_tipo').value=o?o.tipo:'Crédito';
  setNum('ob_valorInicial',o?o.valorInicial:'');
  setNum('ob_cuota',o?o.cuota:'');
  setNum('ob_capital',o?o.capital:'');
  setNum('ob_intereses',o?o.intereses:'');
  setNum('ob_saldo',o?o.saldo:'');
  document.getElementById('ob_cuotaNum').value=o?o.cuotaNum:1;
  document.getElementById('ob_cuotaTotal').value=o?o.cuotaTotal:'';
  document.getElementById('ob_vcto').value=o?o.vcto:'';
  document.getElementById('ob_mesInicio').value=o?o.mesInicio||'':'';
  document.getElementById('ob_estado').value=o?(o.estado||'Vigente'):'Vigente';
  document.getElementById('modalOblig').style.display='flex';
}
function editarOblig(idx){ abrirModalOblig(idx); }
function guardarOblig(){
  const idx=document.getElementById('ob_idx').value;
  const id=document.getElementById('ob_id').value.trim();
  const entidad=document.getElementById('ob_entidad').value.trim();
  if(!entidad){toast('Ingresa la entidad/obligación','err');return;}
  const obj={
    id:id||('OB-'+Date.now()),
    entidad,
    tipo:document.getElementById('ob_tipo').value,
    valorInicial:numInput('ob_valorInicial')||0,
    cuota:numInput('ob_cuota')||0,
    capital:numInput('ob_capital')||0,
    intereses:numInput('ob_intereses')||0,
    saldo:numInput('ob_saldo')||0,
    cuotaNum:parseInt(document.getElementById('ob_cuotaNum').value)||1,
    cuotaTotal:parseInt(document.getElementById('ob_cuotaTotal').value)||0,
    vcto:document.getElementById('ob_vcto').value||'',
    mesInicio:document.getElementById('ob_mesInicio').value||'',
    mes:DB.config.mes,
    estado:document.getElementById('ob_estado').value
  };
  if(!DB.obligaciones)DB.obligaciones=[];
  const idxInt=idx!==''?parseInt(idx):null;
  if(idxInt!=null)DB.obligaciones[idxInt]=obj;
  else DB.obligaciones.push(obj);
  // Sincronizar con presupuesto
  const presId='OBLIG-'+obj.id;
  const presExist=DB.presupuesto.findIndex(p=>p.id===presId);
  // Verificar si la obligación aplica para el mes activo
  const MESES_ORD=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
  const mesActivoIdx=MESES_ORD.indexOf(DB.config.mes);
  const mesInicioIdx=obj.mesInicio?MESES_ORD.indexOf(obj.mesInicio):-1;
  // Si tiene mes de inicio y es posterior al mes activo, no sincronizar al presupuesto
  if(mesInicioIdx>mesActivoIdx){
    // Eliminar del presupuesto si ya existía
    const presIdFut='OBLIG-'+obj.id;
    const presIdxFut=DB.presupuesto.findIndex(p=>p.id===presIdFut);
    if(presIdxFut>=0)DB.presupuesto.splice(presIdxFut,1);
    closeModal('modalOblig');
    save();renderObligaciones();
    toast('✓ Obligación guardada — aparecerá en presupuesto desde '+obj.mesInicio,'ok');
    return;
  }
  // Convertir vcto a fechaPago formato YYYY-MM-DD
  let fechaPagoOblig='';
  if(obj.vcto){
    // Soporta DD/MM/YYYY o YYYY-MM-DD
    const partes=obj.vcto.split('/');
    if(partes.length===3&&partes[2].length===4){
      fechaPagoOblig=`${partes[2]}-${partes[1].padStart(2,'0')}-${partes[0].padStart(2,'0')}`;
    } else if(obj.vcto.includes('-')){
      fechaPagoOblig=obj.vcto;
    }
  }
  const presItem={
    id:presId,
    area:'Financiero',
    cat:'Obligaciones Financieras',
    tipo:'OPEX',
    conc:`${obj.tipo} - ${obj.entidad} (Cuota ${obj.cuotaNum})`,
    prov:obj.entidad,
    valor:obj.cuota,
    estado:'Aprobado Gerencia',
    ejecutado:0,
    mes:DB.config.mes,
    ano:DB.config.ano,
    fechaPago:fechaPagoOblig
  };
  if(presExist>=0)DB.presupuesto[presExist]=presItem;
  else DB.presupuesto.push(presItem);
  closeModal('modalOblig');
  save();renderObligaciones();
  toast(idxInt!=null?'✓ Obligación y presupuesto actualizados':'✓ Obligación agregada al presupuesto','ok');
}
function sincronizarObligacionesPresupuesto(){
  const obligs=DB.obligaciones||[];
  if(!obligs.length){toast('Sin obligaciones para sincronizar','err');return;}
  const MESES_ORD=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
  const mesActivoIdx=MESES_ORD.indexOf(DB.config.mes);
  let count=0;
  obligs.forEach(obj=>{
    const mesInicioIdx=obj.mesInicio?MESES_ORD.indexOf(obj.mesInicio):-1;
    if(mesInicioIdx>mesActivoIdx)return;
    if(!obj.cuota||obj.cuota<=0)return;
    let fechaPagoOblig='';
    if(obj.vcto){
      const partes=obj.vcto.split('/');
      if(partes.length===3&&partes[2].length===4){
        fechaPagoOblig=`${partes[2]}-${partes[1].padStart(2,'0')}-${partes[0].padStart(2,'0')}`;
      } else if(obj.vcto.includes('-'))fechaPagoOblig=obj.vcto;
    }
    const presId='OBLIG-'+obj.id;
    const presItem={
      id:presId, area:'Financiero', cat:'Obligaciones Financieras', tipo:'OPEX',
      conc:`${obj.tipo} - ${obj.entidad} (Cuota ${obj.cuotaNum})`,
      prov:obj.entidad, valor:obj.cuota, estado:'Aprobado Gerencia',
      ejecutado:0, mes:DB.config.mes, ano:DB.config.ano, fechaPago:fechaPagoOblig
    };
    const idx=DB.presupuesto.findIndex(p=>p.id===presId);
    if(idx>=0)DB.presupuesto[idx]=presItem; else DB.presupuesto.push(presItem);
    count++;
  });
  save();
  toast(count?`✓ ${count} obligación(es) sincronizadas al presupuesto`:'Sin obligaciones aplicables al mes activo','ok');
}

function cancelarObligAnticipado(idx){
  const o=DB.obligaciones[idx];
  if(!o)return;
  document.getElementById('cancelObligDesc').textContent='Obligación: '+o.entidad+' · Saldo actual: '+fmt(o.saldo);
  document.getElementById('cancelObligIdx').value=idx;
  document.getElementById('cancelObligFecha').value=new Date().toISOString().split('T')[0];
  setNum('cancelObligSaldo',o.saldo||'');
  document.getElementById('cancelObligObs').value='';
  document.getElementById('modalCancelOblig').style.display='flex';
}
function ejecutarCancelOblig(){
  const idx=parseInt(document.getElementById('cancelObligIdx').value);
  const o=DB.obligaciones[idx];
  if(!o)return;
  const fecha=document.getElementById('cancelObligFecha').value||hoy();
  const saldoCancelado=numInput('cancelObligSaldo')||o.saldo||0;
  const obs=document.getElementById('cancelObligObs').value.trim();
  // Marcar como cancelada
  o.estado='Cancelada';
  o.fechaCancelacion=fecha;
  o.saldo=0;
  o.obsCancelacion=obs||'Cancelación anticipada';
  // Eliminar del presupuesto
  const presId='OBLIG-'+o.id;
  const presIdx=DB.presupuesto.findIndex(p=>p.id===presId);
  if(presIdx>=0)DB.presupuesto.splice(presIdx,1);
  closeModal('modalCancelOblig');
  save();renderObligaciones();
  toast('✅ Obligación "'+o.entidad+'" cancelada anticipadamente ('+fmt(saldoCancelado)+')','ok');
}
function eliminarOblig(idx){
  const o=DB.obligaciones[idx];
  if(!o)return;
  document.getElementById('elimObligDesc').textContent='¿Eliminar "'+o.entidad+'" ('+fmt(o.saldo)+' saldo)?';
  document.getElementById('elimObligIdx').value=idx;
  document.getElementById('modalElimOblig').style.display='flex';
}
function ejecutarElimOblig(){
  const idx=parseInt(document.getElementById('elimObligIdx').value);
  DB.obligaciones.splice(idx,1);
  closeModal('modalElimOblig');
  save();renderObligaciones();toast('✓ Obligación eliminada','ok');
}
function pdfCredProv(){
  const provs=DB.credprov||[];
  if(!provs.length){toast('Sin proveedores con crédito para exportar','warn');return;}
  const {jsPDF}=window.jspdf;
  const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
  const W=doc.internal.pageSize.getWidth();
  const H=doc.internal.pageSize.getHeight();
  const ML=12, MR=12, PW=W-ML-MR;
  const cfg=DB.config;
  const mes=cfg.mes||'', ano=cfg.ano||'';
  const C={
    gv1:[26,94,32], gv2:[46,125,50], gv3:[200,230,200], gv4:[241,248,241],
    gold:[251,192,45], goldfg:[93,64,55],
    red:[183,28,28], redbg:[255,235,238],
    orange:[230,81,0],
    grey:[55,71,79], white:[255,255,255]
  };
  const today=new Date().toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'});
  const hoyMs=new Date().setHours(0,0,0,0);

  const totalCupo=provs.reduce((s,p)=>s+(p.cupo||0),0);
  const totalSaldo=provs.reduce((s,p)=>s+(p.saldo||0),0);
  const totalDisp=totalCupo-totalSaldo;
  const vencidos=provs.filter(p=>{
    if(!p.vcto||p.estado==='Cancelado')return false;
    return new Date(p.vcto+'T00:00:00').getTime()<hoyMs;
  }).length;

  function drawHeader(pageNum,totalPages){
    doc.setFillColor(...C.grey);
    doc.rect(0,0,W,14,'F');
    doc.setFillColor(...C.gold);
    doc.rect(0,14,W,0.8,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','bold'); doc.setFontSize(9);
    doc.text(`CRÉDITOS PROVEEDORES — ${mes} ${ano}`,ML,6);
    doc.setFont('helvetica','normal'); doc.setFontSize(7);
    doc.text(`GEHEMA SAS  ·  NIT: ${cfg.nit||'900.290.982'}  ·  Área Financiera`,ML,11.5);
    doc.setFont('helvetica','bold'); doc.setFontSize(8);
    doc.text(`Página ${pageNum}`,W-ML,6,{align:'right'});
    doc.setFont('helvetica','normal'); doc.setFontSize(7);
    doc.text('Saldo: '+fmt(totalSaldo)+' / '+fmt(totalCupo),W-ML,11.5,{align:'right'});
  }
  function drawFooter(){
    doc.setFillColor(...C.grey);
    doc.rect(0,H-8,W,8,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','normal'); doc.setFontSize(6.5);
    doc.text('GEHEMA SAS  ·  Documento confidencial — uso exclusivo Gerencia General',ML,H-3.5);
    doc.text(`Disponible: ${fmt(totalDisp)}  ·  ${provs.length} proveedores`,W-ML,H-3.5,{align:'right'});
  }

  const TOP=18;
  let curY=TOP;

  // Portada
  doc.setFillColor(...C.gv1);
  doc.rect(ML,curY,PW,20,'F');
  doc.setTextColor(...C.white);
  doc.setFont('helvetica','bold'); doc.setFontSize(16);
  doc.text(`CRÉDITOS PROVEEDORES — ${mes} ${ano}`,ML+5,curY+11);
  doc.setFont('helvetica','normal'); doc.setFontSize(7.5);
  doc.setTextColor(180,230,180);
  doc.text(`${cfg.empresa||'GEHEMA SAS'}  ·  NIT: ${cfg.nit||'900.290.982'}`,ML+5,curY+17);
  doc.text(`Emitido: ${today}  ·  Área Financiera`,W-ML,curY+17,{align:'right'});
  curY+=22;

  // KPI strip — 5 celdas
  const kw=PW/5;
  const kpis=[
    ['PROVEEDORES', provs.length+' registros', vencidos?vencidos+' vencidos':'Al día'],
    ['CUPO TOTAL', fmt(totalCupo), 'Límite de crédito'],
    ['SALDO PENDIENTE', fmt(totalSaldo), 'Por pagar'],
    ['DISPONIBLE', fmt(totalDisp), 'Crédito libre'],
    ['VENCIDOS', vencidos+' proveedor'+(vencidos!==1?'es':''), 'Requieren atención']
  ];
  kpis.forEach(([lbl,val,sub],i)=>{
    const x=ML+i*kw;
    if(i===4&&vencidos>0){doc.setFillColor(...C.red);}
    else if(i%2===0){doc.setFillColor(...C.gv1);}
    else{doc.setFillColor(...C.gv2);}
    doc.rect(x,curY,kw,20,'F');
    doc.setTextColor(180,230,180); doc.setFont('helvetica','normal'); doc.setFontSize(5.5);
    doc.text(lbl,x+kw/2,curY+4.5,{align:'center'});
    doc.setTextColor(...C.white); doc.setFont('helvetica','bold'); doc.setFontSize(10);
    doc.text(val,x+kw/2,curY+13,{align:'center'});
    doc.setFont('helvetica','normal'); doc.setFontSize(5); doc.setTextColor(180,230,180);
    doc.text(sub,x+kw/2,curY+18.5,{align:'center'});
  });
  curY+=23;

  // Resumen por área
  const byArea={};
  provs.forEach(p=>{ if(!byArea[p.area])byArea[p.area]=[]; byArea[p.area].push(p); });
  const resRows=[];
  AREA_ORDER.forEach(area=>{
    const list=byArea[area]||[];
    if(!list.length)return;
    const tc=list.reduce((s,p)=>s+(p.cupo||0),0);
    const ts=list.reduce((s,p)=>s+(p.saldo||0),0);
    resRows.push([area, list.length, fmt(tc), fmt(ts), fmt(tc-ts)]);
  });
  resRows.push(['TOTAL GENERAL', provs.length, fmt(totalCupo), fmt(totalSaldo), fmt(totalDisp)]);

  doc.autoTable({
    startY:curY,
    head:[['ÁREA','PROVEEDORES','CUPO TOTAL','SALDO PENDIENTE','DISPONIBLE']],
    body:resRows,
    theme:'grid',
    headStyles:{fillColor:C.gv1,textColor:C.white,fontStyle:'bold',fontSize:8,halign:'center',cellPadding:2.5},
    bodyStyles:{fontSize:8,cellPadding:2.5},
    columnStyles:{
      0:{cellWidth:60,fontStyle:'bold'},
      1:{cellWidth:28,halign:'center'},
      2:{halign:'right'}, 3:{halign:'right'}, 4:{halign:'right'}
    },
    alternateRowStyles:{fillColor:[245,251,245]},
    didParseCell:(d)=>{
      if(d.section==='body'&&d.row.index===resRows.length-1){
        d.cell.styles.fillColor=C.gv1;d.cell.styles.textColor=C.white;d.cell.styles.fontStyle='bold';
      }
    },
    margin:{left:ML,right:MR}
  });
  curY=doc.lastAutoTable.finalY+8;

  // Detalle completo
  const rows=provs.map(p=>{
    let vctoLabel='—';
    if(p.vcto){
      const vd=new Date(p.vcto+'T00:00:00').getTime();
      const diff=Math.ceil((vd-hoyMs)/(1000*60*60*24));
      const fLabel=new Date(p.vcto+'T00:00:00').toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit'});
      if(diff<0)vctoLabel='VENCIDO ('+fLabel+')';
      else if(diff===0)vctoLabel='HOY ('+fLabel+')';
      else vctoLabel=fLabel+(diff<=3?' ('+diff+'d)':'');
    }
    const disp=(p.cupo||0)-(p.saldo||0);
    const pct=p.cupo?Math.round((p.saldo/p.cupo)*100):0;
    return [
      p.id||'',
      p.proveedor||'',
      p.area||'',
      p.cat||'',
      p.plazo?p.plazo+'d':'—',
      p.factura||'—',
      fmt(p.cupo||0),
      fmt(p.saldo||0),
      fmt(disp),
      pct+'%',
      vctoLabel,
      p.estado||'Al día'
    ];
  });

  doc.autoTable({
    startY:curY,
    head:[['ID','PROVEEDOR','ÁREA','CATEGORÍA','PLAZO','FACTURA','CUPO','SALDO','DISPONIBLE','%USO','VCTO. PAGO','ESTADO']],
    body:rows,
    foot:[[
      {content:'TOTAL',colSpan:6,styles:{halign:'left',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}},
      {content:fmt(totalCupo),styles:{halign:'right',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}},
      {content:fmt(totalSaldo),styles:{halign:'right',fontStyle:'bold',fillColor:C.gv3,textColor:C.red}},
      {content:fmt(totalDisp),styles:{halign:'right',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv2}},
      {content:'',styles:{fillColor:C.gv3}},
      {content:'',styles:{fillColor:C.gv3}},
      {content:'',styles:{fillColor:C.gv3}}
    ]],
    theme:'striped',
    headStyles:{fillColor:C.gv2,textColor:C.white,fontStyle:'bold',fontSize:7,halign:'center',cellPadding:2},
    bodyStyles:{fontSize:7,cellPadding:2},
    footStyles:{fontSize:7,cellPadding:2},
    columnStyles:{
      0:{cellWidth:22},
      1:{cellWidth:52},
      2:{cellWidth:24},
      3:{cellWidth:28},
      4:{cellWidth:14,halign:'center'},
      5:{cellWidth:22},
      6:{cellWidth:28,halign:'right'},
      7:{cellWidth:28,halign:'right'},
      8:{cellWidth:28,halign:'right'},
      9:{cellWidth:14,halign:'center'},
      10:{cellWidth:24,halign:'center'},
      11:{cellWidth:20,halign:'center'}
    },
    alternateRowStyles:{fillColor:[245,251,245]},
    didParseCell:(d)=>{
      if(d.section!=='body')return;
      if(d.column.index===11){
        const st=d.cell.raw;
        if(st==='Al día'){d.cell.styles.textColor=C.gv2;d.cell.styles.fontStyle='bold';}
        else if(st==='Vencido'){d.cell.styles.textColor=C.red;d.cell.styles.fontStyle='bold';}
        else{d.cell.styles.textColor=C.orange;d.cell.styles.fontStyle='bold';}
      }
      if(d.column.index===10){
        const v=d.cell.raw||'';
        if(v.includes('VENCIDO')){d.cell.styles.textColor=C.red;d.cell.styles.fontStyle='bold';}
        else if(v.includes('HOY')||(v.includes('d)'))){d.cell.styles.textColor=C.orange;d.cell.styles.fontStyle='bold';}
      }
    },
    margin:{left:ML,right:MR}
  });

  const nPags=doc.internal.getNumberOfPages();
  for(let p=1;p<=nPags;p++){
    doc.setPage(p);
    drawHeader(p,nPags);
    drawFooter();
  }

  doc.save(`GEHEMA_CreditosProveedores_${mes}${ano}.pdf`);
  toast(`✓ PDF Créditos Proveedores generado — ${nPags} página(s)`,'ok');
}
function pdfObligaciones(){
  const obligs=DB.obligaciones||[];
  if(!obligs.length){ toast('Sin obligaciones para exportar','warn'); return; }
  const {jsPDF}=window.jspdf;
  const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
  const W=doc.internal.pageSize.getWidth();
  const H=doc.internal.pageSize.getHeight();
  const ML=12, MR=12, PW=W-ML-MR;
  const cfg=DB.config;
  const mes=cfg.mes||'', ano=cfg.ano||'';
  const C={
    gv1:[26,94,32], gv2:[46,125,50], gv3:[200,230,200], gv4:[241,248,241],
    gold:[251,192,45], goldfg:[93,64,55],
    red:[183,28,28], redbg:[255,235,238],
    orange:[230,81,0], orangebg:[255,243,224],
    grey:[55,71,79], white:[255,255,255]
  };
  const today=new Date().toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'});

  const totalCuotas=obligs.reduce((s,o)=>s+(o.cuota||0),0);
  const totalCapital=obligs.reduce((s,o)=>s+(o.capital||0),0);
  const totalIntereses=obligs.reduce((s,o)=>s+(o.intereses||0),0);
  const totalSaldo=obligs.reduce((s,o)=>s+(o.saldo||0),0);
  const totalValorInicial=obligs.reduce((s,o)=>s+(o.valorInicial||0),0);
  const vigentes=obligs.filter(o=>o.estado==='Vigente').length;

  function drawHeader(pageNum,totalPages){
    doc.setFillColor(...C.grey);
    doc.rect(0,0,W,14,'F');
    doc.setFillColor(...C.gold);
    doc.rect(0,14,W,0.8,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','bold'); doc.setFontSize(9);
    doc.text(`OBLIGACIONES FINANCIERAS — ${mes} ${ano}`,ML,6);
    doc.setFont('helvetica','normal'); doc.setFontSize(7);
    doc.text(`GEHEMA SAS  ·  NIT: ${cfg.nit||'900.290.982'}  ·  Área Financiera`,ML,11.5);
    doc.setFont('helvetica','bold'); doc.setFontSize(8);
    doc.text(`Página ${pageNum}`,W-ML,6,{align:'right'});
    doc.setFont('helvetica','normal'); doc.setFontSize(7);
    doc.text(fmt(totalCuotas)+' cuota mes',W-ML,11.5,{align:'right'});
  }
  function drawFooter(){
    doc.setFillColor(...C.grey);
    doc.rect(0,H-8,W,8,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','normal'); doc.setFontSize(6.5);
    doc.text('GEHEMA SAS  ·  Documento confidencial — uso exclusivo Gerencia General',ML,H-3.5);
    doc.text(`Saldo total: ${fmt(totalSaldo)}  ·  ${obligs.length} obligaciones`,W-ML,H-3.5,{align:'right'});
  }

  const TOP=18;
  let curY=TOP;

  // ══ PORTADA ══
  doc.setFillColor(...C.gv1);
  doc.rect(ML,curY,PW,20,'F');
  doc.setTextColor(...C.white);
  doc.setFont('helvetica','bold'); doc.setFontSize(16);
  doc.text(`OBLIGACIONES FINANCIERAS — ${mes} ${ano}`,ML+5,curY+11);
  doc.setFont('helvetica','normal'); doc.setFontSize(7.5);
  doc.setTextColor(180,230,180);
  doc.text(`${cfg.empresa||'GEHEMA SAS'}  ·  NIT: ${cfg.nit||'900.290.982'}`,ML+5,curY+17);
  doc.text(`Emitido: ${today}  ·  Área Financiera`,W-ML,curY+17,{align:'right'});
  curY+=22;

  // KPI strip — 6 celdas
  const kw=PW/6;
  const kpis=[
    ['OBLIGACIONES', obligs.length+' créditos', vigentes+' vigentes'],
    ['CUOTA MENSUAL', fmt(totalCuotas), 'Cap + Int del mes'],
    ['CAPITAL MES', fmt(totalCapital), 'Amortización'],
    ['INTERESES MES', fmt(totalIntereses), 'Costo financiero'],
    ['SALDO TOTAL', fmt(totalSaldo), 'Deuda vigente'],
    ['VALOR INICIAL', fmt(totalValorInicial), 'Cartera original']
  ];
  kpis.forEach(([lbl,val,sub],i)=>{
    const x=ML+i*kw;
    if(i%2===0){doc.setFillColor(...C.gv1);}else{doc.setFillColor(...C.gv2);}
    doc.rect(x,curY,kw,20,'F');
    doc.setTextColor(180,230,180); doc.setFont('helvetica','normal'); doc.setFontSize(5.5);
    doc.text(lbl,x+kw/2,curY+4.5,{align:'center'});
    doc.setTextColor(...C.white); doc.setFont('helvetica','bold'); doc.setFontSize(9);
    doc.text(val,x+kw/2,curY+13,{align:'center'});
    doc.setFont('helvetica','normal'); doc.setFontSize(5); doc.setTextColor(180,230,180);
    doc.text(sub,x+kw/2,curY+18.5,{align:'center'});
  });
  curY+=23;

  // Resumen por tipo
  const byTipo={};
  obligs.forEach(o=>{ if(!byTipo[o.tipo])byTipo[o.tipo]=[]; byTipo[o.tipo].push(o); });
  const resRows=[];
  Object.entries(byTipo).forEach(([tipo,list])=>{
    const tc=list.reduce((s,o)=>s+(o.cuota||0),0);
    const ts=list.reduce((s,o)=>s+(o.saldo||0),0);
    const tv=list.reduce((s,o)=>s+(o.valorInicial||0),0);
    resRows.push([tipo, list.length, fmt(tv), fmt(tc), fmt(ts)]);
  });
  resRows.push(['TOTAL GENERAL', obligs.length, fmt(totalValorInicial), fmt(totalCuotas), fmt(totalSaldo)]);

  doc.autoTable({
    startY:curY,
    head:[['TIPO','CANT.','VALOR INICIAL','CUOTA MES','SALDO TOTAL']],
    body:resRows,
    theme:'grid',
    headStyles:{fillColor:C.gv1,textColor:C.white,fontStyle:'bold',fontSize:8,halign:'center',cellPadding:2.5},
    bodyStyles:{fontSize:8,cellPadding:2.5},
    columnStyles:{
      0:{cellWidth:60,fontStyle:'bold'},
      1:{cellWidth:20,halign:'center'},
      2:{halign:'right'}, 3:{halign:'right'}, 4:{halign:'right'}
    },
    alternateRowStyles:{fillColor:[245,251,245]},
    didParseCell:(d)=>{
      if(d.section==='body'&&d.row.index===resRows.length-1){
        d.cell.styles.fillColor=C.gv1;d.cell.styles.textColor=C.white;d.cell.styles.fontStyle='bold';
      }
    },
    margin:{left:ML,right:MR}
  });
  curY=doc.lastAutoTable.finalY+8;

  // ══ DETALLE POR TIPO ══
  Object.entries(byTipo).forEach(([tipo,list])=>{
    const tCuota=list.reduce((s,o)=>s+(o.cuota||0),0);
    const tSaldo=list.reduce((s,o)=>s+(o.saldo||0),0);

    // Encabezado de tipo
    let ty=doc.lastAutoTable.finalY+10;
    if(ty>H-50){doc.addPage();ty=TOP;}
    doc.setFillColor(...C.gv1);
    doc.rect(ML,ty,PW,14,'F');
    doc.setFillColor(...C.gold);
    doc.rect(ML,ty+14,PW,0.6,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','bold'); doc.setFontSize(12);
    doc.text(tipo.toUpperCase(),ML+4,ty+9);
    doc.setFontSize(10);
    doc.text(fmt(tSaldo)+' saldo · '+fmt(tCuota)+' cuota mes',W-ML,ty+9,{align:'right'});
    doc.setFont('helvetica','normal'); doc.setFontSize(6.5);
    doc.setTextColor(180,230,180);
    doc.text(`${list.length} obligacion${list.length!==1?'es':''} · ${list.filter(o=>o.estado==='Vigente').length} vigentes`,ML+4,ty+13.5);
    doc.lastAutoTable={finalY:ty+15};

    // Tabla detalle
    const rows=list.map(o=>[
      o.id||'',
      o.entidad||'',
      o.vcto||'—',
      o.cuotaNum&&o.cuotaTotal?`${o.cuotaNum}/${o.cuotaTotal}`:(o.cuotaNum||'—'),
      o.cuotaTotal&&o.cuotaNum?(o.cuotaTotal-o.cuotaNum)+'':' —',
      o.valorInicial?fmt(o.valorInicial):'—',
      o.cuota?fmt(o.cuota):'—',
      o.capital?fmt(o.capital):'—',
      o.intereses?fmt(o.intereses):'—',
      o.saldo?fmt(o.saldo):'—',
      o.estado||'—'
    ]);

    doc.autoTable({
      startY:doc.lastAutoTable.finalY,
      head:[['ID','ENTIDAD / OBLIGACIÓN','VCTO','C.N°/TOT','PEND.','V. INICIAL','CUOTA $','CAPITAL','INTERESES','SALDO','ESTADO']],
      body:rows,
      foot:[[
        {content:'SUBTOTAL '+tipo.toUpperCase(),colSpan:5,styles:{halign:'left',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}},
        {content:'',styles:{fillColor:C.gv3}},
        {content:fmt(tCuota),styles:{halign:'right',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}},
        {content:'',styles:{fillColor:C.gv3}},
        {content:'',styles:{fillColor:C.gv3}},
        {content:fmt(tSaldo),styles:{halign:'right',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}},
        {content:'',styles:{fillColor:C.gv3}}
      ]],
      theme:'striped',
      headStyles:{fillColor:C.gv2,textColor:C.white,fontStyle:'bold',fontSize:7,halign:'center',cellPadding:2},
      bodyStyles:{fontSize:7,cellPadding:2},
      footStyles:{fontSize:7,cellPadding:2},
      columnStyles:{
        0:{cellWidth:24},
        1:{cellWidth:62},
        2:{cellWidth:16,halign:'center'},
        3:{cellWidth:14,halign:'center'},
        4:{cellWidth:12,halign:'center'},
        5:{cellWidth:28,halign:'right'},
        6:{cellWidth:26,halign:'right'},
        7:{cellWidth:24,halign:'right'},
        8:{cellWidth:22,halign:'right'},
        9:{cellWidth:28,halign:'right'},
        10:{cellWidth:22,halign:'center'}
      },
      alternateRowStyles:{fillColor:[245,251,245]},
      didParseCell:(d)=>{
        if(d.section==='body'&&d.column.index===10){
          const st=d.cell.raw;
          if(st==='Vigente'){d.cell.styles.textColor=C.gv2;d.cell.styles.fontStyle='bold';}
          else if(st==='Cancelado'){d.cell.styles.textColor=C.red;d.cell.styles.fontStyle='bold';}
          else if(st==='En negociación'){d.cell.styles.textColor=C.orange;d.cell.styles.fontStyle='bold';}
        }
      },
      showHead:'firstPage',
      margin:{left:ML,right:MR}
    });
  });

  // Total general al final
  const fy=doc.lastAutoTable.finalY+2;
  doc.setFillColor(...C.red);
  doc.rect(ML,fy,PW,10,'F');
  doc.setTextColor(...C.white);
  doc.setFont('helvetica','bold'); doc.setFontSize(10);
  doc.text('TOTAL OBLIGACIONES',ML+4,fy+7);
  doc.text('Cuota: '+fmt(totalCuotas)+'   Saldo: '+fmt(totalSaldo),W-ML,fy+7,{align:'right'});
  doc.lastAutoTable={finalY:fy+10};

  // Headers y footers en todas las páginas
  const nPags=doc.internal.getNumberOfPages();
  for(let p=1;p<=nPags;p++){
    doc.setPage(p);
    drawHeader(p,nPags);
    drawFooter();
  }

  doc.save(`GEHEMA_ObligacionesFinancieras_${mes}${ano}.pdf`);
  toast(`✓ PDF Obligaciones generado — ${nPags} página(s)`,'ok');
}

