/* ══ PDFs ══ */
function drawPDFHeader(doc,title,sub,fecha,page,PW,PH,ML,MR,empresa,nit){
  doc.setFillColor(26,94,32); doc.rect(0,0,PW,16,'F');
  doc.setFillColor(249,168,37); doc.rect(0,16,PW,0.7,'F');
  doc.setTextColor(255,255,255); doc.setFontSize(10); doc.setFont('helvetica','bold');
  doc.text(title,ML,10);
  doc.setFontSize(7); doc.setFont('helvetica','normal');
  doc.text(`${empresa}  ·  NIT: ${nit}  ·  ${sub}`,ML,14.5);
  doc.text(`${fecha}  ·  Pág. ${page}`,PW-MR,10,{align:'right'});
  doc.setFillColor(55,71,79); doc.rect(0,PH-7,PW,7,'F');
  doc.setTextColor(180,180,180); doc.setFontSize(5.5);
  doc.text(`${empresa} — Documento confidencial`,ML,PH-3.2);
  doc.text('Generado automáticamente',PW-MR,PH-3.2,{align:'right'});
}

function pdfCuadro(){
  const id=DB.currentCuadro;
  if(!id||!DB.cuadros[id]){ toast('Sin cuadro activo','err'); return; }
  const c=DB.cuadros[id];
  const totalIng=sumIngRecibidos(c);
  const totalEgr=(c.pagos||[]).reduce((s,p)=>s+p.valor,0);
  const sf=(c.saldoInicial||0)+totalIng-totalEgr;
  const prevId=getPrevId(id);
  const { jsPDF }=window.jspdf;
  const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'letter'});
  const PW=215.9,PH=279.4,ML=14,MR=14,MT=20;
  const cfg=DB.config;

  drawPDFHeader(doc,`CUADRO DE PAGOS CON CONTROL DE SALDOS — ${id}  |  ${c.fecha||''}`,
    'Área Financiera',c.fecha||hoy(),1,PW,PH,ML,MR,cfg.empresa,cfg.nit);

  let y=MT+2;
  // KPI banner
  const kpiW=(PW-ML-MR)/5;
  const kpiLbls=[`SALDO INICIAL${prevId?' ('+prevId+')':''}`, '(+) INGRESOS','(-) EGRESOS','SALDO FINAL','N° PAGOS'];
  const kpiVals=[c.saldoInicial||0,totalIng,totalEgr,sf,(c.pagos||[]).length];
  doc.setFillColor(26,94,32); doc.rect(ML,y,PW-ML-MR,20,'F');
  doc.setFillColor(249,168,37); doc.rect(ML,y+20,PW-ML-MR,0.6,'F');
  kpiVals.forEach((v,i)=>{
    const x=ML+i*kpiW;
    doc.setTextColor(165,214,167); doc.setFontSize(5.5); doc.setFont('helvetica','bold');
    doc.text(kpiLbls[i],x+kpiW/2,y+6,{align:'center'});
    const isN=i===4; const neg=!isN&&v<0;
    doc.setFontSize(isN?18:9.5);
    doc.setTextColor(neg?239:255,neg?154:255,neg?154:255);
    doc.text(isN?String(v):fmt(v),x+kpiW/2,y+16,{align:'center'});
    if(i<4){ doc.setDrawColor(46,125,50); doc.line(x+kpiW,y,x+kpiW,y+20); }
  });
  y+=22;

  if(c.ingresos&&c.ingresos.length){
    const ingOrd=[...c.ingresos].sort((x,y)=>fechaKey(x.fecha)<fechaKey(y.fecha)?-1:fechaKey(x.fecha)>fechaKey(y.fecha)?1:0);
    const rowsI=ingOrd.map(i=>[fechaVis(i.fecha),i.desc||'',ingRecibido(i)?'Recibido':'Por recibir',fmt(i.valor)]);
    rowsI.push([{content:'TOTAL RECIBIDO',colSpan:3,styles:{halign:'right',fontStyle:'bold',fillColor:[200,230,201],textColor:[26,94,32]}},
      {content:fmt(totalIng),styles:{halign:'right',fontStyle:'bold',fillColor:[200,230,201],textColor:[26,94,32]}}]);
    const esp=sumIngEsperados(c);
    if(esp)rowsI.push([{content:'POR RECIBIR',colSpan:3,styles:{halign:'right',fontStyle:'bold',textColor:[230,81,0]}},
      {content:fmt(esp),styles:{halign:'right',fontStyle:'bold',textColor:[230,81,0]}}]);
    doc.autoTable({
      head:[['FECHA','ORIGEN DEL INGRESO','ESTADO','VALOR']],
      body:rowsI, startY:y, margin:{left:ML,right:MR},
      styles:{fontSize:7,cellPadding:2},
      headStyles:{fillColor:[46,125,50],textColor:255,fontStyle:'bold',fontSize:7},
      columnStyles:{0:{cellWidth:24},2:{cellWidth:28},3:{cellWidth:34,halign:'right',fontStyle:'bold'}},
      didParseCell(d){ if(d.section==='head'&&d.column.index===d.table.columns.length-1)d.cell.styles.halign='right'; },
    });
    y=doc.lastAutoTable.finalY+6;
  }

  const modoArea=_pagosOrden==='area';
  const pagos=sortAreaFecha(c.pagos||[]);
  // Agrupar por área con encabezado y subtotal
  const grupos=[]; sortAreaFecha(c.pagos||[]).forEach(p=>{
    const a=p.area||'Sin área';
    let g=grupos[grupos.length-1];
    if(!g||g.area!==a){ g={area:a,items:[],total:0}; grupos.push(g); }
    g.items.push(p); g.total+=(p.valor||0);
  });
  const rows=[];
  if(!modoArea){
    pagos.forEach(p=>rows.push([fechaVis(p.fecha),p.id,p.prov,p.conc,p.area,
      p.tipo&&p.tipo.toLowerCase().includes('fijo')?'FIJO':'VARIABL.',fmt(p.valor)]));
  }
  (modoArea?grupos:[]).forEach(g=>{
    rows.push([{content:g.area.toUpperCase(),colSpan:7,styles:{fillColor:[232,245,233],fontStyle:'bold',textColor:[26,94,32],fontSize:7.5}}]);
    g.items.forEach(p=>rows.push([fechaVis(p.fecha),p.id,p.prov,p.conc,p.area,
      p.tipo&&p.tipo.toLowerCase().includes('fijo')?'FIJO':'VARIABL.',fmt(p.valor)]));
    rows.push([
      {content:`Subtotal ${g.area} · ${g.items.length} pago${g.items.length!==1?'s':''}`,colSpan:6,styles:{halign:'right',fontStyle:'bold',fillColor:[200,230,201],textColor:[26,94,32]}},
      {content:fmt(g.total),styles:{halign:'right',fontStyle:'bold',fillColor:[200,230,201],textColor:[26,94,32]}}]);
  });
  rows.push([
    {content:`TOTAL GENERAL · ${pagos.length} PAGOS`,colSpan:6,styles:{halign:'right',fontStyle:'bold',fillColor:[26,94,32],textColor:[255,255,255]}},
    {content:fmt(totalEgr),styles:{halign:'right',fontStyle:'bold',fillColor:[26,94,32],textColor:[255,255,255]}}]);

  doc.autoTable({
    head:[['FECHA','ID PRESUP.','BENEFICIARIO','CONCEPTO','ÁREA','TIPO','VALOR']],
    body:rows, startY:y, margin:{left:ML,right:MR},
    styles:{fontSize:7,cellPadding:2.5,valign:'middle'},
    headStyles:{fillColor:[26,94,32],textColor:255,fontStyle:'bold',fontSize:7,lineWidth:0},
    columnStyles:{0:{cellWidth:19},1:{cellWidth:19},2:{cellWidth:33},3:{cellWidth:46},4:{cellWidth:26},5:{cellWidth:18},6:{cellWidth:26,halign:'right',fontStyle:'bold'}},
    didParseCell(d){ if(d.section==='head'&&d.column.index===d.table.columns.length-1)d.cell.styles.halign='right'; },
  });

  // Pág 2 control de saldos
  doc.addPage();
  drawPDFHeader(doc,`CONTROL DE SALDOS — ${id}`,'Área Financiera',c.fecha||hoy(),2,PW,PH,ML,MR,cfg.empresa,cfg.nit);
  y=MT+2;
  doc.setFillColor(26,94,32); doc.rect(ML,y,PW-ML-MR,10,'F');
  doc.setFillColor(249,168,37); doc.rect(ML,y+10,PW-ML-MR,0.5,'F');
  doc.setTextColor(255,255,255); doc.setFontSize(11); doc.setFont('helvetica','bold');
  doc.text(`CONTROL DE SALDOS — ${id}`,ML+4,y+7); y+=14;

  doc.autoTable({
    body:[[`Saldo inicial (fin ${prevId||'—'})`,fmt(c.saldoInicial||0)],
          ['(+) Ingresos del período',fmt(totalIng)],
          ['(-) Total egresos',fmt(totalEgr)],
          [`SALDO FINAL (${id})`,fmt(sf)]],
    startY:y, margin:{left:ML,right:MR}, tableWidth:110,
    styles:{fontSize:8,cellPadding:3},
    columnStyles:{0:{cellWidth:80},1:{cellWidth:30,halign:'right',fontStyle:'bold'}},
    didParseCell(d){
      if(d.row.index===3){d.cell.styles.fontStyle='bold';d.cell.styles.fontSize=10;d.cell.styles.fillColor=[255,249,196];}
      if(d.row.index===0&&d.column.index===1) d.cell.styles.textColor=(c.saldoInicial||0)<0?[198,40,40]:[46,125,50];
      if(d.row.index===1&&d.column.index===1) d.cell.styles.textColor=[46,125,50];
      if(d.row.index===2&&d.column.index===1) d.cell.styles.textColor=[230,81,0];
      if(d.row.index===3&&d.column.index===1) d.cell.styles.textColor=sf<0?[198,40,40]:[46,125,50];
    }
  });
  y=doc.lastAutoTable.finalY+8;

  // Egresos por área
  if(grupos.length){
    doc.setFillColor(26,94,32); doc.rect(ML,y,PW-ML-MR,8,'F');
    doc.setFillColor(249,168,37); doc.rect(ML,y+8,PW-ML-MR,0.5,'F');
    doc.setTextColor(255,255,255); doc.setFontSize(8); doc.setFont('helvetica','bold');
    doc.text('EGRESOS POR ÁREA',ML+4,y+5.5); y+=10;
    const rowsA=grupos.map(g=>[g.area,String(g.items.length),fmt(g.total),totalEgr?(g.total/totalEgr*100).toFixed(1)+'%':'—']);
    rowsA.push([{content:'TOTAL',styles:{fontStyle:'bold'}},{content:String(pagos.length),styles:{fontStyle:'bold'}},{content:fmt(totalEgr),styles:{fontStyle:'bold'}},{content:'100%',styles:{fontStyle:'bold'}}]);
    doc.autoTable({
      head:[['ÁREA','N° PAGOS','TOTAL','% DEL EGRESO']],
      body:rowsA, startY:y, margin:{left:ML,right:MR},
      styles:{fontSize:7.5,cellPadding:2.5},
      headStyles:{fillColor:[46,125,50],textColor:255,fontStyle:'bold',fontSize:7},
      columnStyles:{1:{halign:'center'},2:{halign:'right'},3:{halign:'right'}},
      alternateRowStyles:{fillColor:[244,247,244]},
    });
    y=doc.lastAutoTable.finalY+8;
  }

  // Historial
  const histIds=Object.keys(DB.cuadros).sort();
  doc.setFillColor(55,71,79); doc.rect(ML,y,PW-ML-MR,8,'F');
  doc.setFillColor(249,168,37); doc.rect(ML,y+8,PW-ML-MR,0.5,'F');
  doc.setTextColor(255,255,255); doc.setFontSize(8); doc.setFont('helvetica','bold');
  doc.text('HISTORIAL DE CUADROS — CADENA DE SALDOS',ML+4,y+5.5); y+=10;

  const histRows=histIds.map(hid=>{
    const hc=DB.cuadros[hid];
    const hi=sumIngRecibidos(hc);
    const he=(hc.pagos||[]).reduce((s,p)=>s+p.valor,0);
    const hsf=(hc.saldoInicial||0)+hi-he;
    return[hid,hc.fecha||'—',fmt(hc.saldoInicial||0),hi?fmt(hi):'—',fmt(he),fmt(hsf),hid===id?'ACTUAL':'Cerrado'];
  });

  doc.autoTable({
    head:[['CUADRO','FECHA','SALDO INICIAL','INGRESOS','EGRESOS','SALDO FINAL','ESTADO']],
    body:histRows, startY:y, margin:{left:ML,right:MR},
    styles:{fontSize:7,cellPadding:2.5},
    headStyles:{fillColor:[55,71,79],textColor:255,fontStyle:'bold',fontSize:7},
    columnStyles:{0:{fontStyle:'bold'},2:{halign:'right'},3:{halign:'right'},4:{halign:'right'},5:{halign:'right',fontStyle:'bold'},6:{halign:'center',fontSize:6.5}},
    alternateRowStyles:{fillColor:[244,247,244]},
    didParseCell(d){
      if(d.section==='body'&&histIds[d.row.index]===id){
        d.cell.styles.fillColor=[255,253,196];
        if(d.column.index===0||d.column.index===6)d.cell.styles.textColor=[249,168,37];
      }
      if(d.section==='body'&&d.column.index===5){
        const hid=histIds[d.row.index];
        const hc=DB.cuadros[hid];
        const hi=sumIngRecibidos(hc);
        const he=(hc.pagos||[]).reduce((s,p)=>s+p.valor,0);
        const v=(hc.saldoInicial||0)+hi-he;
        d.cell.styles.textColor=v<0?[198,40,40]:[46,125,50];
      }
    }
  });

  doc.save(`GEHEMA_${id}_Saldos.pdf`);
  toast('✓ PDF generado','ok');
}

function pdfPendientes(){
  sincEstadosPresupuesto();
  const aprobados=listaPendientes();
  if(!aprobados.length){ toast('Sin pendientes','warn'); return; }
  const { jsPDF }=window.jspdf;
  const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'letter'});
  const PW=215.9,PH=279.4,ML=14,MR=14,MT=20;
  const cfg=DB.config;
  drawPDFHeader(doc,`COMPROMISOS PENDIENTES — ${cfg.mes} ${cfg.ano}`,'Área Financiera',hoy(),1,PW,PH,ML,MR,cfg.empresa,cfg.nit);
  let y=MT+2;
  const totalPend=aprobados.reduce((s,i)=>s+i._pv,0);
  doc.setFillColor(26,94,32); doc.rect(ML,y,PW-ML-MR,10,'F');
  doc.setFillColor(249,168,37); doc.rect(ML,y+10,PW-ML-MR,0.5,'F');
  doc.setTextColor(255,255,255); doc.setFontSize(10); doc.setFont('helvetica','bold');
  doc.text(`COMPROMISOS PENDIENTES — ${cfg.mes} ${cfg.ano}  ·  ${fmt(totalPend)}`,ML+4,y+7); y+=14;

  const byArea={};
  aprobados.forEach(i=>{ if(!byArea[i.area])byArea[i.area]=[]; byArea[i.area].push(i); });
  const rows=[];
  AREA_ORDER.forEach(area=>{
    const its=(byArea[area]||[]);
    if(!its.length)return;
    rows.push([{content:`▸ ${area}`,colSpan:5,styles:{fontStyle:'bold',fillColor:[232,245,233],textColor:[46,125,50]}}]);
    sortArea(its).forEach(item=>rows.push([item.id,item.conc+(item._parcial?`  [SALDO PARCIAL · pagado ${fmt(item._pagado)} de ${fmt(item.valor)}]`:''),item.prov,item.cat,fmt(item._pv)]));
    const sub=its.reduce((s,i)=>s+i._pv,0);
    rows.push([{content:`SUBTOTAL ${area.toUpperCase()}`,colSpan:4,styles:{fontStyle:'bold',fillColor:[200,230,201],textColor:[26,94,32]}},
      {content:fmt(sub),styles:{fontStyle:'bold',halign:'right',fillColor:[200,230,201],textColor:[26,94,32]}}]);
  });
  rows.push([{content:'TOTAL COMPROMISOS PENDIENTES',colSpan:4,styles:{fontStyle:'bold',fillColor:[26,94,32],textColor:255}},
    {content:fmt(totalPend),styles:{fontStyle:'bold',halign:'right',fillColor:[26,94,32],textColor:255}}]);

  doc.autoTable({
    head:[['ID','CONCEPTO','PROVEEDOR','CATEGORÍA','VALOR']],
    body:rows, startY:y, margin:{left:ML,right:MR},
    styles:{fontSize:7,cellPadding:2.5},
    headStyles:{fillColor:[26,94,32],textColor:255,fontStyle:'bold',fontSize:7},
    columnStyles:{0:{cellWidth:20},1:{cellWidth:60},2:{cellWidth:50},3:{cellWidth:35},4:{cellWidth:30,halign:'right',fontStyle:'bold'}},
    alternateRowStyles:{fillColor:[244,247,244]},
  });
  doc.save(`GEHEMA_Pendientes_${cfg.mes}${cfg.ano}.pdf`);
  toast('✓ PDF Pendientes generado','ok');
}

function pdfVariacionesArea(){
  if(!DB.presupuesto.length){toast('Sin datos de presupuesto','err');return;}
  const areas=AREA_ORDER.filter(a=>DB.presupuesto.some(i=>i.area===a));
  if(!areas.length){toast('Sin áreas con datos','err');return;}
  const opts=areas.map(a=>`<option value="${a}">${a}</option>`).join('');
  document.getElementById('mconf_titulo').textContent='PDF Variaciones por Área';
  document.getElementById('mconf_msg').innerHTML=`
    <p style="margin-bottom:10px;color:var(--fg2)">Selecciona el área para generar el PDF:</p>
    <select id="pdfVarAreaSel" class="inp" style="width:100%">${opts}</select>`;
  const btn=document.getElementById('mconf_ok');
  btn.textContent='Generar PDF';
  btn.onclick=()=>{
    const area=document.getElementById('pdfVarAreaSel').value;
    btn.textContent='Aceptar';
    closeModal('modalConfirm');
    pdfVariaciones(area);
  };
  document.getElementById('modalConfirm').style.display='flex';
}
function pdfVariaciones(areaFiltro){
  if(!DB.presupuesto.length){toast('Sin datos de presupuesto','err');return;}
  const soloArea=areaFiltro||null;
  const {jsPDF}=window.jspdf;
  const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
  const C={
    gv1:[26,94,32], gv2:[46,125,50], gv3:[200,230,200], gv4:[241,248,241],
    gold:[251,192,45], goldbg:[255,249,196], goldfg:[93,64,55],
    red:[183,28,28], redbg:[255,235,238],
    grey:[55,71,79], greylt:[236,239,241],
    white:[255,255,255], black:[30,30,30]
  };
  const W=doc.internal.pageSize.getWidth();
  const H=doc.internal.pageSize.getHeight();
  const ML=12, MR=12, PW=W-ML-MR;
  const mes=DB.config.mes||'', ano=DB.config.ano||'';
  const today=new Date().toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'});

  // Recalcular ejecutados
  const _ej={};
  Object.assign(_ej, calcEjecutadoPorId());
  DB.presupuesto.forEach(it=>{ it.ejecutado=_ej[it.id]||0; });

  const fmtP=v=>{
    if(v===null||v===undefined)return '—';
    return '$ '+Math.round(v).toLocaleString('es-CO');
  };
  const fmtPct=v=>v+'%';

  const fuente=soloArea?DB.presupuesto.filter(i=>i.area===soloArea):DB.presupuesto;
  const totalPres=fuente.reduce((s,i)=>s+(i.valor||0),0);
  const totalEjec=fuente.reduce((s,i)=>s+(i.ejecutado||0),0);
  const totalVar=totalEjec-totalPres;
  const totalPct=totalPres?Math.round(totalEjec/totalPres*100):0;

  // Header / Footer
  function drawHeader(pageNum,totalPages){
    doc.setFillColor(...C.grey);
    doc.rect(0,0,W,14,'F');
    doc.setFillColor(...C.gold);
    doc.rect(0,14,W,0.8,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','bold'); doc.setFontSize(9);
    doc.text(`VARIACIONES PRESUPUESTALES ${mes} ${ano}`,ML,6);
    doc.setFont('helvetica','normal'); doc.setFontSize(7);
    doc.text('GEHEMA SAS  ·  NIT: 900.290.982  ·  Área Financiera',ML,11.5);
    doc.setFont('helvetica','bold'); doc.setFontSize(8);
    doc.text(`Página ${pageNum}`,W-ML,6,{align:'right'});
    doc.setFont('helvetica','normal'); doc.setFontSize(7);
    doc.text(`Ejec: ${fmtP(totalEjec)} / ${fmtP(totalPres)}`,W-ML,11.5,{align:'right'});
  }
  function drawFooter(){
    doc.setFillColor(...C.grey);
    doc.rect(0,H-8,W,8,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','normal'); doc.setFontSize(6.5);
    doc.text('GEHEMA SAS  ·  Documento confidencial — uso exclusivo Gerencia General',ML,H-3.5);
    doc.text(`Ejecución: ${totalPct}%  ·  Variación: ${fmtP(totalVar)}`,W-ML,H-3.5,{align:'right'});
  }

  const TOP=18;
  let curY=TOP;

  // ══ PORTADA ══
  doc.setFillColor(...C.gv1);
  doc.rect(ML,curY,PW,20,'F');
  doc.setTextColor(...C.white);
  doc.setFont('helvetica','bold'); doc.setFontSize(16);
  doc.text(`VARIACIONES ${mes} ${ano}`,ML+5,curY+11);
  doc.setFont('helvetica','normal'); doc.setFontSize(7.5);
  doc.setTextColor(180,230,180);
  doc.text('GEHEMA SAS  ·  NIT: 900.290.982',ML+5,curY+17);
  doc.text(`Emitido: ${today}  ·  Área Financiera`,W-ML,curY+17,{align:'right'});
  curY+=22;

  // KPI strip — 4 celdas
  const kw4=PW/4;
  const kpis=[
    ['PRESUPUESTADO', fmtP(totalPres), `${fuente.length} ítems`],
    ['EJECUTADO',     fmtP(totalEjec), totalEjec<=totalPres?'Dentro del presupuesto':'Sobre el presupuesto'],
    ['VARIACIÓN $',  fmtP(totalVar),  totalVar>0?'▲ Sobreejecución':'▼ Ahorro'],
    ['% EJECUCIÓN',  fmtPct(totalPct), totalPct>100?'Por encima':totalPct>80?'En proceso':'Baja ejecución']
  ];
  kpis.forEach(([lbl,val,sub],i)=>{
    const x=ML+i*kw4;
    if(i%2===0){doc.setFillColor(...C.gv1);}else{doc.setFillColor(...C.gv2);}
    doc.rect(x,curY,kw4,20,'F');
    doc.setTextColor(180,230,180); doc.setFont('helvetica','normal'); doc.setFontSize(6);
    doc.text(lbl,x+kw4/2,curY+5,{align:'center'});
    const valColor=(i===2&&totalVar>0)?[255,180,180]:(i===2&&totalVar<0)?[180,255,180]:C.white;
    doc.setTextColor(...valColor); doc.setFont('helvetica','bold'); doc.setFontSize(12);
    doc.text(val,x+kw4/2,curY+13,{align:'center'});
    doc.setFont('helvetica','normal'); doc.setFontSize(5.5); doc.setTextColor(180,230,180);
    doc.text(sub,x+kw4/2,curY+18.5,{align:'center'});
  });
  curY+=23;

  // ── RESUMEN POR ÁREA ──
  const resRows=[]; let rTot=[0,0,0];
  const areasActivas=soloArea?[soloArea]:AREA_ORDER.filter(a=>fuente.some(i=>i.area===a));
  areasActivas.forEach(area=>{
    const its=fuente.filter(i=>i.area===area);
    if(!its.length)return;
    const ap=its.reduce((s,i)=>s+(i.valor||0),0);
    const ae=its.reduce((s,i)=>s+(i.ejecutado||0),0);
    const av=ae-ap;
    const ap2=ap?Math.round(ae/ap*100):0;
    rTot[0]+=ap; rTot[1]+=ae; rTot[2]+=av;
    resRows.push([area, fmtP(ap), fmtP(ae), fmtP(av), fmtPct(ap2)]);
  });
  const totPct2=rTot[0]?Math.round(rTot[1]/rTot[0]*100):0;
  resRows.push(['TOTAL GENERAL', fmtP(rTot[0]), fmtP(rTot[1]), fmtP(rTot[2]), fmtPct(totPct2)]);

  doc.autoTable({
    startY:curY,
    head:[['ÁREA','PRESUPUESTADO','EJECUTADO','VARIACIÓN $','% EJEC.']],
    body:resRows,
    theme:'grid',
    headStyles:{fillColor:C.gv1,textColor:C.white,fontStyle:'bold',fontSize:8,halign:'center',cellPadding:2.5},
    bodyStyles:{fontSize:8,cellPadding:2.5},
    columnStyles:{
      0:{cellWidth:50,fontStyle:'bold'},
      1:{halign:'right'}, 2:{halign:'right'}, 3:{halign:'right'}, 4:{halign:'center'}
    },
    alternateRowStyles:{fillColor:[245,251,245]},
    didParseCell:(d)=>{
      if(d.section==='body'){
        const isTotal=d.row.index===resRows.length-1;
        if(isTotal){d.cell.styles.fillColor=C.gv1;d.cell.styles.textColor=C.white;d.cell.styles.fontStyle='bold';}
        else if(d.column.index===3){
          const raw=d.row.cells[3]?d.row.cells[3].raw:'';
          if(raw&&raw.includes('-'))d.cell.styles.textColor=C.gv2;
          else if(raw&&raw!=='—')d.cell.styles.textColor=C.red;
        }
      }
    },
    margin:{left:ML,right:MR}
  });
  curY=doc.lastAutoTable.finalY+8;

  // ══ DETALLE POR ÁREA ══
  const DCW=[18,56,24,28,28,22,15];
  const DHEAD=[['ID','CONCEPTO / PROVEEDOR','ESTADO','PRESUPUESTADO','EJECUTADO','VARIACIÓN $','% EJEC.']];

  function varRow(it){
    const var$=it.ejecutado-it.valor;
    const p=it.valor?Math.round(it.ejecutado/it.valor*100):0;
    return [
      it.id||'',
      (it.conc||'')+(it.prov&&it.prov!=='—'?'\n'+it.prov:''),
      it.estado||'Pendiente',
      fmtP(it.valor||0),
      it.ejecutado?fmtP(it.ejecutado):'—',
      it.ejecutado?fmtP(var$):'—',
      it.ejecutado?fmtPct(p):'—'
    ];
  }

  function colorVarCell(d){
    if(d.section!=='body'){return;}
    if(d.column.index===2){
      const st=d.cell.raw;
      if(st==='Ejecutado'){d.cell.styles.textColor=[13,71,161];d.cell.styles.fontStyle='bold';}
      else if(st==='Programado'){d.cell.styles.textColor=[69,39,160];d.cell.styles.fontStyle='bold';}
      else if(st==='Aprobado Gerencia'){d.cell.styles.textColor=C.gv2;d.cell.styles.fontStyle='bold';}
      else if(st==='Cancelado'){d.cell.styles.textColor=C.red;d.cell.styles.fontStyle='bold';}
      else if(st==='Pago Parcial'){d.cell.styles.textColor=[230,81,0];d.cell.styles.fontStyle='bold';}
      else if(st==='Reprogramado'){d.cell.styles.textColor=C.goldfg;d.cell.styles.fontStyle='bold';}
    }
    if(d.column.index===5&&d.cell.raw&&d.cell.raw!=='—'){
      const txt=d.cell.raw.replace(/[$\s.]/g,'').replace(',','.');
      const num=parseFloat(txt);
      if(!isNaN(num)){
        if(num>0)d.cell.styles.textColor=C.red;
        else if(num<0)d.cell.styles.textColor=C.gv2;
      }
    }
  }

  // Recopilar todos los NP de todos los cuadros
  const allNP=[];
  Object.values(DB.cuadros).forEach(cu=>{
    (cu.np||[]).forEach(np=>{ allNP.push({...np, cuadroId:cu.id}); });
  });

  areasActivas.forEach(area=>{
    const allArea=fuente.filter(i=>i.area===area);
    const npArea=allNP.filter(np=>np.area===area);
    if(!allArea.length && !npArea.length)return;
    const ejPresup=allArea.reduce((s,i)=>s+(i.ejecutado||0),0);
    const totNpArea=npArea.reduce((s,n)=>s+(n.valor||0),0);
    const ap=allArea.reduce((s,i)=>s+(i.valor||0),0);
    const ae=ejPresup+totNpArea;
    const av=ae-ap;
    const apct=ap?Math.round(ae/ap*100):0;

    // Encabezado de área
    let ay=doc.lastAutoTable.finalY+10;
    if(ay>H-50){doc.addPage();ay=TOP;}
    doc.setFillColor(...C.gv1);
    doc.rect(ML,ay,PW,16,'F');
    doc.setFillColor(...C.gold);
    doc.rect(ML,ay+16,PW,0.6,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','bold'); doc.setFontSize(13);
    doc.text(area.toUpperCase(),ML+4,ay+10);
    doc.setFontSize(11);
    doc.text(fmtP(ae)+' / '+fmtP(ap),W-ML,ay+10,{align:'right'});
    doc.setFont('helvetica','normal'); doc.setFontSize(6.5);
    doc.setTextColor(180,230,180);
    const npInfo=npArea.length?`  ·  NP: ${fmtP(totNpArea)}`:'';
    doc.text(`Variación: ${fmtP(av)}  ·  Ejecución: ${apct}%  ·  ${allArea.length} ítems${npInfo}`,ML+4,ay+15);
    doc.lastAutoTable={finalY:ay+17};

    // Tabla de ítems presupuestados
    if(allArea.length){
      const sortedItems=sortArea?sortArea(allArea):allArea;
      const footRow=[[
        {content:`TOTAL PRESUPUESTADO ${area.toUpperCase()}`,colSpan:3,styles:{halign:'left',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}},
        {content:fmtP(ap),styles:{halign:'right',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}},
        {content:fmtP(ejPresup),styles:{halign:'right',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv2}},
        {content:fmtP(ejPresup-ap),styles:{halign:'right',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}},
        {content:fmtPct(ap?Math.round(ejPresup/ap*100):0),styles:{halign:'center',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}}
      ]];
      doc.autoTable({
        startY:doc.lastAutoTable.finalY,
        head:DHEAD,
        body:sortedItems.map(varRow),
        foot:footRow,
        theme:'striped',
        headStyles:{fillColor:C.gv2,textColor:C.white,fontStyle:'bold',fontSize:7.5,halign:'center',cellPadding:2},
        bodyStyles:{fontSize:7,cellPadding:2},
        footStyles:{fontSize:7.5,cellPadding:2.5},
        columnStyles:{
          0:{cellWidth:DCW[0]},1:{cellWidth:DCW[1]},
          2:{cellWidth:DCW[2],halign:'center'},
          3:{cellWidth:DCW[3],halign:'right'},4:{cellWidth:DCW[4],halign:'right'},
          5:{cellWidth:DCW[5],halign:'right'},6:{cellWidth:DCW[6],halign:'center'}
        },
        alternateRowStyles:{fillColor:[245,251,245]},
        didParseCell:colorVarCell,
        showHead:'firstPage',
        margin:{left:ML,right:MR}
      });
    }

    // ── Sección NP ──
    if(npArea.length){
      let ny=doc.lastAutoTable.finalY+5;
      if(ny>H-40){doc.addPage();ny=TOP;}
      doc.setFillColor(230,81,0);
      doc.rect(ML,ny,PW,8,'F');
      doc.setTextColor(...C.white);
      doc.setFont('helvetica','bold'); doc.setFontSize(8);
      doc.text(`NP — NO PRESUPUESTADOS — ${area.toUpperCase()}  (${npArea.length} ítem${npArea.length>1?'s':''})`,ML+3,ny+5.5);
      doc.lastAutoTable={finalY:ny+8};
      const npBody=npArea.map(n=>[n.cuadroId||'—',n.fecha||'—',n.prov||'—',n.conc||'—',fmtP(n.valor||0)]);
      const npFoot=[[
        {content:'SUBTOTAL NO PRESUPUESTADO',colSpan:4,styles:{halign:'right',fontStyle:'bold',fillColor:[255,243,224],textColor:[230,81,0]}},
        {content:fmtP(totNpArea),styles:{halign:'right',fontStyle:'bold',fillColor:[255,243,224],textColor:[230,81,0]}}
      ]];
      doc.autoTable({
        startY:doc.lastAutoTable.finalY,
        head:[['CUADRO','FECHA','PROVEEDOR','CONCEPTO','VALOR']],
        body:npBody,foot:npFoot,theme:'striped',
        headStyles:{fillColor:[230,81,0],textColor:C.white,fontStyle:'bold',fontSize:7.5,halign:'center',cellPadding:2},
        bodyStyles:{fontSize:7,cellPadding:2},footStyles:{fontSize:7.5,cellPadding:2},
        columnStyles:{0:{cellWidth:22,halign:'center'},1:{cellWidth:22,halign:'center'},2:{cellWidth:38},3:{cellWidth:58},4:{cellWidth:46,halign:'right'}},
        alternateRowStyles:{fillColor:[255,243,224]},
        margin:{left:ML,right:MR}
      });
    }
  });

  // ── Ingresos: presupuestado vs recibido (solo en el informe general) ──
  if(!soloArea&&typeof ingresosMesData==='function'){
    const di=ingresosMesData();
    if(di.lineas.length){
      doc.addPage();
      agregarSeccionIngresosPDF(doc,di,TOP+2,{ML,MR,PW});
    }
  }

  // Headers y footers en todas las páginas
  const nPags=doc.internal.getNumberOfPages();
  for(let p=1;p<=nPags;p++){
    doc.setPage(p);
    drawHeader(p,nPags);
    drawFooter();
  }

  const sufijo=soloArea?'_'+soloArea.replace(/\s+/g,'_'):'';
  doc.save(`GEHEMA_Variaciones_${mes}${ano}${sufijo}.pdf`);
  toast(`✓ PDF Variaciones generado — ${nPags} página(s)`,'ok');
}
function pdfPresupuesto(areaFiltro){
  if(!DB.presupuesto.length){toast('Sin datos de presupuesto','err');return;}
  const soloArea=areaFiltro||null;
  const {jsPDF}=window.jspdf;
  const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
  // Colores
  const C={
    gv1:[26,94,32], gv2:[46,125,50], gv3:[200,230,200], gv4:[241,248,241],
    gold:[251,192,45], goldbg:[255,249,196], goldfg:[93,64,55],
    red:[183,28,28], redbg:[255,235,238],
    grey:[55,71,79], greylt:[236,239,241],
    white:[255,255,255], black:[30,30,30]
  };
  const W=doc.internal.pageSize.getWidth();
  const H=doc.internal.pageSize.getHeight();
  const ML=12, MR=12, PW=W-ML-MR;
  const mes=DB.config.mes||'', ano=DB.config.ano||'';

  // ── Recalcular ejecutado ──
  const _ejPorId={};
  Object.assign(_ejPorId, calcEjecutadoPorId());
  DB.presupuesto.forEach(it=>{ it.ejecutado=_ejPorId[it.id]||0; });

  const fmtP=v=>{
    if(!v&&v!==0)return '—';
    return '$ '+Math.round(v).toLocaleString('es-CO');
  };
  const today=new Date().toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'});

  // ── Recalcular ejecutado ──
  const _ej={};
  Object.assign(_ej, calcEjecutadoPorId());
  DB.presupuesto.forEach(it=>{ it.ejecutado=_ej[it.id]||0; });

  const fuente=soloArea?DB.presupuesto.filter(i=>i.area===soloArea):DB.presupuesto;
  const activos=fuente.filter(i=>i.estado!=='Reprogramado'&&i.estado!=='Cancelado');
  const totalPres=activos.reduce((s,i)=>s+(i.valor||0),0);
  const totalEjec=activos.reduce((s,i)=>s+(i.ejecutado||0),0);
  const pctG=totalPres?Math.round(totalEjec/totalPres*100):0;
  const nItems=activos.length;

  // ══ HELPERS ══
  // Encabezado de página (se aplica al final en bucle)
  function drawHeader(pageNum, totalPages){
    doc.setFillColor(...C.grey);
    doc.rect(0,0,W,14,'F');
    doc.setFillColor(...C.gold);
    doc.rect(0,14,W,0.8,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','bold'); doc.setFontSize(9);
    doc.text(`PRESUPUESTO ${mes} ${ano}`,ML,6);
    doc.setFont('helvetica','normal'); doc.setFontSize(7);
    doc.text('GEHEMA SAS  ·  NIT: 900.290.982  ·  Área Financiera',ML,11.5);
    doc.setFont('helvetica','bold'); doc.setFontSize(8);
    doc.text(`Página ${pageNum}`,W-ML,6,{align:'right'});
    doc.setFont('helvetica','normal'); doc.setFontSize(7);
    doc.text(fmtP(totalPres),W-ML,11.5,{align:'right'});
  }
  function drawFooter(){
    doc.setFillColor(...C.grey);
    doc.rect(0,H-8,W,8,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','normal'); doc.setFontSize(6.5);
    doc.text('GEHEMA SAS  ·  Documento confidencial — uso exclusivo Gerencia General',ML,H-3.5);
    doc.text(`Total: ${fmtP(totalPres)}  ·  ${nItems} ítems`,W-ML,H-3.5,{align:'right'});
  }

  // Margen superior tras encabezado
  const TOP=18;
  let curY=TOP;

  // ══ PÁGINA 1: PORTADA Y RESUMEN ══

  // Bloque título
  doc.setFillColor(...C.gv1);
  doc.rect(ML,curY,PW,20,'F');
  doc.setTextColor(...C.white);
  doc.setFont('helvetica','bold'); doc.setFontSize(16);
  doc.text(`PRESUPUESTO ${mes} ${ano}`,ML+5,curY+11);
  doc.setFont('helvetica','normal'); doc.setFontSize(7.5);
  doc.setTextColor(180,230,180);
  doc.text('GEHEMA SAS  ·  NIT: 900.290.982',ML+5,curY+17);
  doc.text(`Emitido: ${today}  ·  Área Financiera`,W-ML,curY+17,{align:'right'});
  curY+=22;

  // KPI strip — 4 celdas horizontales
  const kw4=PW/4;
  const kpis=[
    ['TOTAL PRESUPUESTADO', fmtP(totalPres), `${nItems} ítems activos`],
    ['TOTAL EJECUTADO',     fmtP(totalEjec), `Pendiente: ${fmtP(totalPres-totalEjec)}`],
    ['% EJECUCIÓN',        pctG+'%',         `${fmtP(totalPres-totalEjec)} por ejecutar`],
    ['N° ÍTEMS',           String(nItems),   `${AREA_ORDER.filter(a=>activos.some(i=>i.area===a)).length} áreas`]
  ];
  kpis.forEach(([lbl,val,sub],i)=>{
    const x=ML+i*kw4;
    doc.setFillColor(...(i%2===0?C.gv1:C.gv2));
    doc.rect(x,curY,kw4,20,'F');
    doc.setTextColor(180,230,180); doc.setFont('helvetica','normal'); doc.setFontSize(6);
    doc.text(lbl,x+kw4/2,curY+5,{align:'center'});
    doc.setTextColor(...C.white); doc.setFont('helvetica','bold'); doc.setFontSize(12);
    doc.text(val,x+kw4/2,curY+13,{align:'center'});
    doc.setFont('helvetica','normal'); doc.setFontSize(5.5); doc.setTextColor(180,230,180);
    doc.text(sub,x+kw4/2,curY+18.5,{align:'center'});
  });
  curY+=23;

  // ── RESUMEN POR ÁREA ──
  const resRows=[]; let rTot=[0,0,0];
  AREA_ORDER.forEach(area=>{
    const its=activos.filter(i=>i.area===area);
    if(!its.length)return;
    const ap=its.reduce((s,i)=>s+(i.valor||0),0);
    const ae=its.reduce((s,i)=>s+(i.ejecutado||0),0);
    const pend=ap-ae;
    const pct=ap?Math.round(ae/ap*100):0;
    rTot[0]+=ap; rTot[1]+=ae; rTot[2]+=pend;
    resRows.push([area, fmtP(ap), fmtP(ae), fmtP(pend), pct+'%']);
  });
  resRows.push(['TOTAL GENERAL', fmtP(rTot[0]), fmtP(rTot[1]), fmtP(rTot[2]), pctG+'%']);

  doc.autoTable({
    startY:curY,
    head:[['ÁREA','PRESUPUESTADO','EJECUTADO','PENDIENTE','% EJEC.']],
    body:resRows,
    theme:'grid',
    headStyles:{fillColor:C.gv1,textColor:C.white,fontStyle:'bold',fontSize:8,halign:'center',cellPadding:2.5},
    bodyStyles:{fontSize:8,cellPadding:2.5},
    columnStyles:{
      0:{cellWidth:50,fontStyle:'bold'},
      1:{halign:'right'}, 2:{halign:'right'}, 3:{halign:'right'}, 4:{halign:'center'}
    },
    alternateRowStyles:{fillColor:[245,251,245]},
    didParseCell:(d)=>{
      if(d.section==='body'){
        const isTotal=d.row.index===resRows.length-1;
        if(isTotal){d.cell.styles.fillColor=C.gv1;d.cell.styles.textColor=C.white;d.cell.styles.fontStyle='bold';}
      }
    },
    margin:{left:ML,right:MR}
  });
  curY=doc.lastAutoTable.finalY+8;

  // ── RESUMEN POR CATEGORÍA ──
  const catRows=[]; let cTot=0,cN=0;
  AREA_ORDER.forEach(area=>{
    const its=activos.filter(i=>i.area===area);
    [...new Set(its.map(i=>i.cat))].forEach(cat=>{
      const ci=its.filter(i=>i.cat===cat);
      const cv=ci.reduce((s,i)=>s+(i.valor||0),0);
      cTot+=cv; cN+=ci.length;
      catRows.push([area, cat, ci.length, fmtP(cv), totalPres?((cv/totalPres)*100).toFixed(1)+'%':'—']);
    });
  });
  catRows.push(['TOTAL','',cN,fmtP(cTot),'100.0%']);

  doc.autoTable({
    startY:curY,
    head:[['ÁREA','CATEGORÍA','ÍTEMS','VALOR','PARTICIPACIÓN']],
    body:catRows,
    theme:'striped',
    headStyles:{fillColor:C.gv1,textColor:C.white,fontStyle:'bold',fontSize:8,halign:'center',cellPadding:2.5},
    bodyStyles:{fontSize:8,cellPadding:2.5},
    columnStyles:{
      0:{cellWidth:40},1:{cellWidth:60},
      2:{halign:'center',cellWidth:16},
      3:{halign:'right',cellWidth:38},
      4:{halign:'right',cellWidth:32}
    },
    alternateRowStyles:{fillColor:[245,251,245]},
    didParseCell:(d)=>{
      if(d.section==='body'&&d.row.index===catRows.length-1){
        d.cell.styles.fillColor=C.gv1;d.cell.styles.textColor=C.white;d.cell.styles.fontStyle='bold';
      }
    },
    margin:{left:ML,right:MR}
  });

  // ══ DETALLE POR ÁREA (continuo, sin salto forzado) ══
  const COLS={
    head:[['ID','CONCEPTO / DESCRIPCIÓN','TIPO','VALOR','VENCIM.','ESTADO']],
    styles:{
      headStyles:{fillColor:C.gv2,textColor:C.white,fontStyle:'bold',fontSize:7.5,halign:'center',cellPadding:2},
      bodyStyles:{fontSize:7,cellPadding:2},
      columnStyles:{
        0:{cellWidth:20},
        1:{cellWidth:72},
        2:{cellWidth:14,halign:'center'},
        3:{cellWidth:32,halign:'right'},
        4:{cellWidth:19,halign:'center'},
        5:{cellWidth:29,halign:'center'}
      },
      alternateRowStyles:{fillColor:[245,251,245]},
      margin:{left:ML,right:MR}
    }
  };

  function colorEstado(d){
    if(d.section!=='body'||d.column.index!==5)return;
    const st=d.cell.raw;
    if(st==='Ejecutado')d.cell.styles.textColor=[13,71,161];
    else if(st==='Programado')d.cell.styles.textColor=[69,39,160];
    else if(st==='Aprobado Gerencia')d.cell.styles.textColor=C.gv1;
    else if(st==='Cancelado')d.cell.styles.textColor=C.red;
    else if(st==='Pago Parcial')d.cell.styles.textColor=[230,81,0];
    else if(st==='Reprogramado')d.cell.styles.textColor=C.goldfg;
    d.cell.styles.fontStyle='bold';
    if(d.section==='body'&&d.column.index===2){
      d.cell.styles.textColor=d.cell.raw==='Fijo'?C.gv1:[230,81,0];
      d.cell.styles.fontStyle='bold';
    }
  }

  function itemRow(it){
    const fp=it.fechaPago?new Date(it.fechaPago+'T00:00:00').toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit'}):'—';
    const desc=it.conc||'';
    const prov=(it.prov&&it.prov!=='—')?it.prov:'';
    return [it.id||'', desc+(prov?'\n'+prov:''), it.tipo||'—', fmtP(it.valor||0), fp, it.estado||'Pendiente'];
  }

  const areasDetalle=soloArea?[soloArea]:AREA_ORDER;
  areasDetalle.forEach(area=>{
    const allArea=fuente.filter(i=>i.area===area);
    if(!allArea.length)return;
    const aActivos=allArea.filter(i=>i.estado!=='Reprogramado'&&i.estado!=='Cancelado');
    const aReprog =allArea.filter(i=>i.estado==='Reprogramado');
    const aCancelados=allArea.filter(i=>i.estado==='Cancelado');
    const ap=aActivos.reduce((s,i)=>s+(i.valor||0),0);
    const ae=aActivos.reduce((s,i)=>s+(i.ejecutado||0),0);
    const aFijos=aActivos.filter(i=>i.tipo==='Fijo').reduce((s,i)=>s+(i.valor||0),0);
    const aVars =aActivos.filter(i=>i.tipo!=='Fijo').reduce((s,i)=>s+(i.valor||0),0);
    const cats=[...new Set(aActivos.map(i=>i.cat))];
    const reprogVal=aReprog.reduce((s,i)=>s+(i.valor||0),0);
    const cancelVal=aCancelados.reduce((s,i)=>s+(i.valor||0),0);

    // ── ENCABEZADO ÁREA ──
    let ay=doc.lastAutoTable.finalY+10;
    // Si queda poco espacio, nueva página
    if(ay>H-50){doc.addPage();ay=TOP;}
    doc.setFillColor(...C.gv1);
    doc.rect(ML,ay,PW,16,'F');
    doc.setFillColor(...C.gold);
    doc.rect(ML,ay+16,PW,0.6,'F');
    // Nombre área
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','bold'); doc.setFontSize(13);
    doc.text(area.toUpperCase(),ML+4,ay+10);
    // Total derecha
    doc.setFontSize(12);
    doc.text(fmtP(ap),W-ML,ay+10,{align:'right'});
    // Subtítulo
    doc.setFont('helvetica','normal'); doc.setFontSize(6.5);
    doc.setTextColor(180,230,180);
    const fijPct=ap?Math.round(aFijos/ap*100):0;
    const varPct=ap?Math.round(aVars/ap*100):0;
    const sub2=`Fijos: ${fmtP(aFijos)} (${fijPct}%)   Variables: ${fmtP(aVars)} (${varPct}%)   ${aActivos.length} ítems · ${cats.length} categoría${cats.length!==1?'s':''}${aReprog.length?' · '+aReprog.length+' reprog.':''}${aCancelados.length?' · '+aCancelados.length+' cancel.':''}`;
    doc.text(sub2,ML+4,ay+15);
    doc.lastAutoTable={finalY:ay+17};

    // ── ÍTEMS POR CATEGORÍA ──
    cats.forEach(cat=>{
      const citems=aActivos.filter(i=>i.cat===cat);
      const cv=citems.reduce((s,i)=>s+(i.valor||0),0);

      // Fila encabezado de categoría
      const cy=doc.lastAutoTable.finalY+3;
      doc.setFillColor(...C.gv4);
      doc.rect(ML,cy,PW,6.5,'F');
      doc.setDrawColor(...C.gv3);
      doc.line(ML,cy,ML,cy+6.5);
      doc.setTextColor(...C.gv1);
      doc.setFont('helvetica','bold'); doc.setFontSize(7.5);
      doc.text(cat,ML+4,cy+4.5);
      doc.setFont('helvetica','normal'); doc.setFontSize(7);
      doc.setTextColor(100,150,100);
      doc.text(`${citems.length} ítem${citems.length!==1?'s':''}  ·  ${fmtP(cv)}`,W-ML,cy+4.5,{align:'right'});
      doc.lastAutoTable={finalY:cy+6.5};

      doc.autoTable({
        startY:doc.lastAutoTable.finalY,
        head:COLS.head,
        body:citems.map(itemRow),
        theme:'striped',
        ...COLS.styles,
        foot:[[{content:`SUBTOTAL — ${cat}`,colSpan:3,styles:{halign:'left',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}},{content:fmtP(cv),styles:{halign:'right',fontStyle:'bold',fillColor:C.gv3,textColor:C.gv1}},{content:'',styles:{fillColor:C.gv3}},{content:'',styles:{fillColor:C.gv3}}]],
        footStyles:{fontSize:7,cellPadding:2},
        didParseCell:colorEstado,
        showHead:'firstPage'
      });
    });

    // ── REPROGRAMADOS ──
    if(aReprog.length){
      const ry=doc.lastAutoTable.finalY+4;
      doc.setFillColor(...C.goldbg);
      doc.setDrawColor(...C.gold);
      doc.rect(ML,ry,PW,7,'F');
      doc.line(ML,ry,ML+2,ry); doc.line(ML,ry,ML,ry+7); doc.line(ML,ry+7,ML+2,ry+7);
      doc.setTextColor(...C.goldfg);
      doc.setFont('helvetica','bold'); doc.setFontSize(8);
      doc.text('REPROGRAMADOS',ML+4,ry+5);
      doc.setFont('helvetica','normal'); doc.setFontSize(7);
      doc.text(`${aReprog.length} ítem${aReprog.length!==1?'s':''} · ${fmtP(reprogVal)} — no incluido en total activo`,W-ML,ry+5,{align:'right'});
      doc.lastAutoTable={finalY:ry+7};
      doc.autoTable({
        startY:doc.lastAutoTable.finalY,
        head:COLS.head,
        body:aReprog.map(itemRow),
        theme:'plain',
        headStyles:{...COLS.styles.headStyles,fillColor:C.goldbg,textColor:C.goldfg},
        bodyStyles:{...COLS.styles.bodyStyles,textColor:C.goldfg,fillColor:C.goldbg},
        columnStyles:COLS.styles.columnStyles,
        foot:[[{content:'SUBTOTAL REPROGRAMADOS — no incluido en total activo',colSpan:3,styles:{halign:'left',fontStyle:'bold',fillColor:C.goldbg,textColor:C.goldfg}},{content:fmtP(reprogVal),styles:{halign:'right',fontStyle:'bold',fillColor:C.goldbg,textColor:C.goldfg}},{content:'',styles:{fillColor:C.goldbg}},{content:'',styles:{fillColor:C.goldbg}}]],
        footStyles:{fontSize:7,cellPadding:2},
        margin:{left:ML,right:MR}
      });
    }

    // ── CANCELADOS ──
    if(aCancelados.length){
      const cry=doc.lastAutoTable.finalY+4;
      doc.setFillColor(...C.redbg);
      doc.rect(ML,cry,PW,7,'F');
      doc.setTextColor(...C.red);
      doc.setFont('helvetica','bold'); doc.setFontSize(8);
      doc.text('CANCELADOS',ML+4,cry+5);
      doc.setFont('helvetica','normal'); doc.setFontSize(7);
      doc.text(`${aCancelados.length} ítem${aCancelados.length!==1?'s':''} · ${fmtP(cancelVal)} — no incluido en total activo`,W-ML,cry+5,{align:'right'});
      doc.lastAutoTable={finalY:cry+7};
      doc.autoTable({
        startY:doc.lastAutoTable.finalY,
        head:COLS.head,
        body:aCancelados.map(itemRow),
        theme:'plain',
        headStyles:{...COLS.styles.headStyles,fillColor:C.redbg,textColor:C.red},
        bodyStyles:{...COLS.styles.bodyStyles,textColor:C.red,fillColor:C.redbg},
        columnStyles:COLS.styles.columnStyles,
        foot:[[{content:'SUBTOTAL CANCELADOS — no incluido en total activo',colSpan:3,styles:{halign:'left',fontStyle:'bold',fillColor:C.redbg,textColor:C.red}},{content:fmtP(cancelVal),styles:{halign:'right',fontStyle:'bold',fillColor:C.redbg,textColor:C.red}},{content:'',styles:{fillColor:C.redbg}},{content:'',styles:{fillColor:C.redbg}}]],
        footStyles:{fontSize:7,cellPadding:2},
        margin:{left:ML,right:MR}
      });
    }

    // ── TOTAL ÁREA ──
    const ty=doc.lastAutoTable.finalY+2;
    doc.setFillColor(...C.gv1);
    doc.rect(ML,ty,PW,10,'F');
    doc.setTextColor(...C.white);
    doc.setFont('helvetica','bold'); doc.setFontSize(10);
    doc.text(`TOTAL ${area.toUpperCase()}`,ML+4,ty+7);
    doc.text(fmtP(ap),W-ML,ty+7,{align:'right'});
    doc.lastAutoTable={finalY:ty+10};
  });

  // ── HEADERS Y FOOTERS EN TODAS LAS PÁGINAS ──
  const nPags=doc.internal.getNumberOfPages();
  for(let p=1;p<=nPags;p++){
    doc.setPage(p);
    drawHeader(p,nPags);
    drawFooter();
  }

  const sufijo=soloArea?'_'+soloArea.replace(/\s+/g,'_'):''
  doc.save(`GEHEMA_Presupuesto_${mes}${ano}${sufijo}.pdf`);
  toast(`✓ PDF generado — ${nPags} página(s)`,'ok');
}
function pdfPresupuestoArea(){
  if(!DB.presupuesto.length){toast('Sin datos de presupuesto','err');return;}
  // Reusar modal de confirm para elegir área
  const areas=AREA_ORDER.filter(a=>DB.presupuesto.some(i=>i.area===a));
  if(!areas.length){toast('Sin áreas con datos','err');return;}
  const opts=areas.map(a=>`<option value="${a}">${a}</option>`).join('');
  document.getElementById('mconf_titulo').textContent='PDF por Área';
  document.getElementById('mconf_msg').innerHTML=`
    <p style="margin-bottom:10px;color:var(--fg2)">Selecciona el área para generar el PDF:</p>
    <select id="pdfAreaSel" class="inp" style="width:100%">${opts}</select>`;
  const btn=document.getElementById('mconf_ok');
  btn.textContent='Generar PDF';
  btn.onclick=()=>{
    const area=document.getElementById('pdfAreaSel').value;
    btn.textContent='Aceptar';
    closeModal('modalConfirm');
    pdfPresupuesto(area);
  };
  document.getElementById('modalConfirm').style.display='flex';
}
function pdfSaldos(){
  toast('Selecciona un cuadro y usa el botón ⬇ PDF con Saldos','warn');
}

