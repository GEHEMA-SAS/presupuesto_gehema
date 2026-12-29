/* ══ MÓDULO: PRESUPUESTO DE INGRESOS ══
   - El editor presupuesta los ingresos esperados del mes (una línea por cliente/fuente).
   - Al registrar un ingreso en un cuadro se elige a qué línea pertenece (ing.linea = id de la línea).
   - Lo "recibido" sale de los ingresos marcados como Recibidos en los cuadros: no se digita dos veces.
   - Variación = Recibido − Esperado (positivo = se recibió más de lo presupuestado). */
const MESES_ING=['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];

function _mesAnoDeFecha(dmy){
  const k=fechaKey(dmy); if(!k||k.startsWith('9999'))return null;
  return {mes:MESES_ING[parseInt(k.substr(5,2),10)-1], ano:parseInt(k.substr(0,4),10)};
}
function lineasIngresosMes(mes,ano){
  return (DB.ingPres||[]).filter(l=>l.mes===mes&&String(l.ano)===String(ano));
}
// Cálculo por línea y totales del mes indicado (por defecto, el mes activo)
function ingresosMesData(mes,ano){
  mes=mes||DB.config.mes; ano=ano||DB.config.ano;
  const mm=String(MESES_ING.indexOf(mes)+1).padStart(2,'0');
  const pref=`${ano}-${mm}`;
  const todos=[]; // todos los ingresos de todos los cuadros
  Object.values(DB.cuadros||{}).forEach(c=>(c.ingresos||[]).forEach(i=>todos.push({...i,_cuadro:c.id,_ym:fechaKey(c.fecha).substr(0,7)})));
  const lineas=lineasIngresosMes(mes,ano).map(l=>{
    const mias=todos.filter(i=>i.linea===l.id);
    const recibido=mias.filter(ingRecibido).reduce((t,i)=>t+(i.valor||0),0);
    const porRecibir=mias.filter(i=>!ingRecibido(i)).reduce((t,i)=>t+(i.valor||0),0);
    const esperado=l.valor||0;
    return {...l,esperado,recibido,porRecibir,variacion:recibido-esperado,cumpl:esperado?Math.round(recibido/esperado*100):0};
  });
  const ids=new Set((DB.ingPres||[]).map(l=>l.id));
  // ingresos de cuadros del mes que NO están ligados a ninguna línea (no presupuestados)
  const sinLinea=todos.filter(i=>(!i.linea||!ids.has(i.linea))&&i._ym===pref);
  const sinRec=sinLinea.filter(ingRecibido).reduce((t,i)=>t+(i.valor||0),0);
  const sinPor=sinLinea.filter(i=>!ingRecibido(i)).reduce((t,i)=>t+(i.valor||0),0);
  const tEsp=lineas.reduce((t,l)=>t+l.esperado,0);
  const tRec=lineas.reduce((t,l)=>t+l.recibido,0);
  const tPor=lineas.reduce((t,l)=>t+l.porRecibir,0);
  return {mes,ano,lineas,sinLinea,sinRec,sinPor,tEsp,tRec,tPor,
          variacion:tRec-tEsp, cumpl:tEsp?Math.round(tRec/tEsp*100):0,
          totalRec:tRec+sinRec, variacionTotal:(tRec+sinRec)-tEsp};
}

function renderIngresosPres(){
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Presupuesto de Ingresos';
  document.getElementById('topSub').textContent=`${DB.config.mes} ${DB.config.ano}`;
  document.getElementById('topActions').innerHTML=`<button class="btn btn-gold btn-sm" onclick="pdfIngresos()">⬇ PDF Ingresos</button>`;
  const d=ingresosMesData();
  const col=v=>v>0?'var(--gv2)':v<0?'var(--red)':'var(--fg2)';
  const tile=(l,v,c)=>`<div class="card"><div class="kpi-label" style="color:var(--fg2)">${l}</div><div style="font-size:16px;font-weight:700;margin-top:4px;color:${c||'var(--fg)'};font-variant-numeric:tabular-nums">${v}</div></div>`;
  let html=`<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:18px">
    ${tile('Esperado',fmt(d.tEsp))}
    ${tile('Recibido (presupuestado)',fmt(d.tRec),'var(--gv2)')}
    ${tile('Por recibir (en cuadros)',fmt(d.tPor),'var(--orange)')}
    ${tile('Variación $',fmt(d.variacion),col(d.variacion))}
    ${tile('% Cumplimiento',d.cumpl+'%',d.cumpl>=100?'var(--gv2)':d.cumpl>=80?'var(--orange)':'var(--red)')}
  </div>
  <div class="card" style="margin-bottom:16px"><div style="font-weight:700;font-size:13px;margin-bottom:8px">➕ Agregar ingreso esperado — ${DB.config.mes} ${DB.config.ano}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">
      <div class="fg"><label>Cliente / fuente</label><input id="ip_fuente" placeholder="Ej. CREDIPAGO" style="width:190px"></div>
      <div class="fg"><label>Concepto</label><input id="ip_conc" placeholder="Ej. Recaudo cartera" style="width:210px"></div>
      <div class="fg"><label>Fecha estimada</label><input id="ip_fecha" placeholder="DD/MM/AAAA" style="width:120px"></div>
      <div class="fg"><label>Valor esperado $</label><input id="ip_valor" type="text" inputmode="numeric" data-miles placeholder="0" style="width:150px"></div>
      <button class="btn btn-primary btn-sm" onclick="addLineaIngreso()">+ Agregar</button>
      <button class="btn btn-sm" style="border:1px solid var(--border);color:var(--fg2)" onclick="copiarLineasMesAnterior()" title="Copia las líneas del mes anterior a este mes">📋 Copiar del mes anterior</button>
    </div></div>`;
  if(!d.lineas.length){
    html+=`<div class="empty"><div class="ico">💵</div><h3>Sin ingresos presupuestados en ${DB.config.mes}</h3><p>Agrega las líneas de ingreso esperado de este mes. Luego, al registrar un ingreso en un cuadro de pagos, eliges a qué línea pertenece.</p></div>`;
  } else {
    html+=`<div class="tbl-wrap"><table><thead><tr><th>Cliente / fuente</th><th>Concepto</th><th>Fecha est.</th><th class="r">Esperado</th><th class="r">Recibido</th><th class="r">Por recibir</th><th class="r">Variación $</th><th>% Cumpl.</th><th></th></tr></thead><tbody>
    ${d.lineas.map(l=>`<tr>
      <td><input type="text" value="${escH(l.fuente)}" onchange="editarLineaIngreso('${l.id}','fuente',this.value)" style="border:none;background:transparent;font:inherit;font-weight:700;width:100%;border-bottom:1px dashed var(--border)"></td>
      <td><input type="text" value="${escH(l.conc||'')}" onchange="editarLineaIngreso('${l.id}','conc',this.value)" style="border:none;background:transparent;font:inherit;width:100%;border-bottom:1px dashed var(--border)"></td>
      <td><input type="text" value="${escH(fechaVis(l.fecha)==='—'?'':fechaVis(l.fecha))}" placeholder="DD/MM/AAAA" onchange="editarLineaIngreso('${l.id}','fecha',this.value)" style="border:none;background:transparent;font:inherit;width:95px;border-bottom:1px dashed var(--border)"></td>
      <td class="r"><input type="text" inputmode="numeric" data-miles value="${fmtMilesStr(l.esperado)}" onchange="editarLineaIngreso('${l.id}','valor',this.value)" style="border:none;background:transparent;font:inherit;font-weight:700;width:120px;text-align:right;border-bottom:1px dashed var(--border)"></td>
      <td class="r" style="color:var(--gv2)">${l.recibido?fmt(l.recibido):'—'}</td>
      <td class="r" style="color:var(--orange)">${l.porRecibir?fmt(l.porRecibir):'—'}</td>
      <td class="r" style="color:${col(l.variacion)};font-weight:700">${fmt(l.variacion)}</td>
      <td><span style="font-size:11px;font-weight:700;color:${l.cumpl>=100?'var(--gv2)':l.cumpl>=80?'var(--orange)':'var(--red)'}">${l.cumpl}%</span></td>
      <td><button style="background:none;border:none;cursor:pointer;color:var(--fg3);font-size:14px" onclick="eliminarLineaIngreso('${l.id}')" title="Eliminar línea">✕</button></td></tr>`).join('')}
    <tr class="tfoot-row"><td colspan="3">TOTAL PRESUPUESTADO</td><td class="r">${fmt(d.tEsp)}</td><td class="r">${fmt(d.tRec)}</td><td class="r">${fmt(d.tPor)}</td><td class="r" style="color:${col(d.variacion)}">${fmt(d.variacion)}</td><td>${d.cumpl}%</td><td></td></tr>
    </tbody></table></div>`;
  }
  if(d.sinLinea.length){
    html+=`<div class="var-area-head" style="margin-top:18px"><h4>Ingresos NO presupuestados (sin línea asignada)</h4><span class="area-kpi">Recibido: ${fmt(d.sinRec)}${d.sinPor?' · Por recibir: '+fmt(d.sinPor):''}</span></div>
    <div class="tbl-wrap" style="border-radius:0 0 var(--r) var(--r)"><table><thead><tr><th>Cuadro</th><th>Fecha</th><th>Origen</th><th>Estado</th><th class="r">Valor</th></tr></thead><tbody>
    ${d.sinLinea.map(i=>`<tr><td class="id">${escH(i._cuadro)}</td><td>${escH(i.fecha||'')}</td><td>${escH(i.desc||'')}</td><td>${ingRecibido(i)?'✓ Recibido':'⏳ Por recibir'}</td><td class="r">${fmt(i.valor||0)}</td></tr>`).join('')}
    </tbody></table></div>
    <div style="font-size:11px;color:var(--fg3);margin-top:6px">Para presupuestarlos, asígnales una línea desde el cuadro de pagos correspondiente.</div>`;
  }
  html+=`<div class="card" style="margin-top:16px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap">
    <div><div class="kpi-label" style="color:var(--fg2)">Total recibido en el mes (incluye no presupuestados)</div><div style="font-size:18px;font-weight:700;color:var(--gv2)">${fmt(d.totalRec)}</div></div>
    <div><div class="kpi-label" style="color:var(--fg2)">Variación total vs esperado</div><div style="font-size:18px;font-weight:700;color:${col(d.variacionTotal)}">${fmt(d.variacionTotal)}</div></div></div>`;
  document.getElementById('scrollArea').innerHTML=html;
}

function addLineaIngreso(){
  const fuente=document.getElementById('ip_fuente').value.trim();
  const conc=document.getElementById('ip_conc').value.trim();
  const fecha=document.getElementById('ip_fecha').value.trim();
  const valor=numInput('ip_valor');
  if(!fuente||!valor){toast('Escribe el cliente/fuente y el valor esperado','err');return;}
  if(fecha&&!dmyToIso(fecha)){toast('Fecha inválida (usa DD/MM/AAAA)','err');return;}
  if(!DB.ingPres)DB.ingPres=[];
  DB.ingPres.push({id:'ING-'+Date.now().toString(36),mes:DB.config.mes,ano:DB.config.ano,fuente,conc,fecha:dmyToIso(fecha)||'',valor});
  save(); renderIngresosPres(); toast('✓ Ingreso esperado agregado','ok');
}
function editarLineaIngreso(id,campo,v){
  const l=(DB.ingPres||[]).find(x=>x.id===id); if(!l)return;
  if(campo==='valor'){ l.valor=parseNum(v); }
  else if(campo==='fecha'){ if(v&&!dmyToIso(v)){toast('Fecha inválida','err');renderIngresosPres();return;} l.fecha=dmyToIso(v)||''; }
  else if(campo==='fuente'){ if(!String(v).trim()){toast('El nombre no puede quedar vacío','err');renderIngresosPres();return;} l.fuente=String(v).trim(); }
  else l[campo]=String(v).trim();
  save(); renderIngresosPres();
}
function eliminarLineaIngreso(id){
  const l=(DB.ingPres||[]).find(x=>x.id===id); if(!l)return;
  const usados=Object.values(DB.cuadros||{}).reduce((n,c)=>n+(c.ingresos||[]).filter(i=>i.linea===id).length,0);
  mostrarConfirm('Eliminar línea de ingreso',`Se eliminará <b>${escH(l.fuente)}</b> (${fmt(l.valor||0)}).`+(usados?`<br><br>Tiene <b>${usados}</b> ingreso(s) asociado(s) en cuadros; pasarán a "no presupuestados". Los ingresos no se borran.`:''),()=>{
    DB.ingPres=DB.ingPres.filter(x=>x.id!==id); save(); renderIngresosPres();
  });
}
function copiarLineasMesAnterior(){
  const i=MESES_ING.indexOf(DB.config.mes); if(i<0)return;
  const mPrev=i===0?MESES_ING[11]:MESES_ING[i-1], aPrev=i===0?DB.config.ano-1:DB.config.ano;
  const src=lineasIngresosMes(mPrev,aPrev);
  if(!src.length){toast(`No hay líneas en ${mPrev} ${aPrev}`,'err');return;}
  const ya=new Set(lineasIngresosMes(DB.config.mes,DB.config.ano).map(l=>l.fuente+'|'+l.conc));
  let n=0;
  src.forEach(l=>{ if(ya.has(l.fuente+'|'+l.conc))return;
    DB.ingPres.push({id:'ING-'+Date.now().toString(36)+(n++),mes:DB.config.mes,ano:DB.config.ano,fuente:l.fuente,conc:l.conc,fecha:'',valor:l.valor}); });
  save(); renderIngresosPres(); toast(n?`✓ ${n} línea(s) copiadas de ${mPrev}`:'Ya estaban todas copiadas','ok');
}

// Selector de línea para el cuadro de pagos (se usa al registrar y al editar un ingreso)
function opcionesLineaIngreso(cuadro,sel){
  const my=_mesAnoDeFecha(cuadro.fecha)||{mes:DB.config.mes,ano:DB.config.ano};
  const ls=lineasIngresosMes(my.mes,my.ano);
  return `<option value="">— Sin presupuestar —</option>`+ls.map(l=>`<option value="${l.id}" ${sel===l.id?'selected':''}>${escH(l.fuente)}${l.conc?' · '+escH(l.conc):''} (${fmt(l.valor||0)})</option>`).join('');
}
function editarIngresoLinea(i,v){
  const c=DB.cuadros[DB.currentCuadro]; if(!c||c.cerrado)return;
  const ing=(c.ingresos||[])[i]; if(!ing)return;
  if(v)ing.linea=v; else delete ing.linea;
  save(); renderPagos(); toast('✓ Línea de ingreso actualizada','ok');
}

/* PDF independiente del presupuesto de ingresos */
function pdfIngresos(){
  const {jsPDF}=window.jspdf;
  const d=ingresosMesData();
  if(!d.lineas.length&&!d.sinLinea.length){toast('Sin información de ingresos este mes','warn');return;}
  const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
  const cfg=DB.config;
  doc.setFillColor(26,94,32); doc.rect(0,0,210,18,'F');
  doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(12);
  doc.text(`INGRESOS: PRESUPUESTADO VS RECIBIDO — ${cfg.mes} ${cfg.ano}`,12,9);
  doc.setFont('helvetica','normal'); doc.setFontSize(7); doc.text('GEHEMA SAS  ·  NIT: 900.290.982  ·  Área Financiera',12,14);
  agregarSeccionIngresosPDF(doc,d,24,{ML:12,MR:12,PW:186});
  doc.save(`GEHEMA_Ingresos_${cfg.mes}${cfg.ano}.pdf`);
  toast('✓ PDF Ingresos generado','ok');
}
// Sección reutilizable (PDF de ingresos y PDF de variaciones). Devuelve la Y final.
function agregarSeccionIngresosPDF(doc,d,y,o){
  const P=v=>'$ '+Math.round(v||0).toLocaleString('es-CO');
  const GV1=[26,94,32],GV2=[46,125,50];
  doc.setFillColor(...GV1); doc.rect(o.ML,y,o.PW,9,'F');
  doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(10);
  doc.text(`INGRESOS — PRESUPUESTADO VS RECIBIDO · ${d.mes} ${d.ano}`,o.ML+3,y+6);
  y+=11;
  const kw=o.PW/4, k=[['ESPERADO',P(d.tEsp)],['RECIBIDO',P(d.tRec)],['VARIACIÓN $',P(d.variacion)],['% CUMPLIMIENTO',d.cumpl+'%']];
  k.forEach(([l,v],i)=>{ const x=o.ML+i*kw; doc.setFillColor(...(i%2?GV2:GV1)); doc.rect(x,y,kw,14,'F');
    doc.setTextColor(180,230,180); doc.setFont('helvetica','normal'); doc.setFontSize(6); doc.text(l,x+kw/2,y+4.5,{align:'center'});
    doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(10.5); doc.text(v,x+kw/2,y+11,{align:'center'}); });
  y+=17;
  const body=d.lineas.map(l=>[l.fuente,l.conc||'',l.fecha?fechaVis(l.fecha):'—',P(l.esperado),l.recibido?P(l.recibido):'—',l.porRecibir?P(l.porRecibir):'—',P(l.variacion),l.cumpl+'%']);
  body.push(['TOTAL PRESUPUESTADO','','',P(d.tEsp),P(d.tRec),P(d.tPor),P(d.variacion),d.cumpl+'%']);
  if(d.sinLinea.length)body.push(['Ingresos NO presupuestados','(detalle abajo)','','—',P(d.sinRec),d.sinPor?P(d.sinPor):'—','',''] );
  body.push(['TOTAL RECIBIDO EN EL MES','','',P(d.tEsp),P(d.totalRec),'',P(d.variacionTotal),d.tEsp?Math.round(d.totalRec/d.tEsp*100)+'%':'—']);
  const nL=d.lineas.length;
  doc.autoTable({startY:y,head:[['CLIENTE / FUENTE','CONCEPTO','FECHA EST.','ESPERADO','RECIBIDO','POR RECIBIR','VARIACIÓN $','% CUMPL.']],body,theme:'grid',
    headStyles:{fillColor:GV1,textColor:255,fontStyle:'bold',fontSize:7,halign:'center',cellPadding:2},
    bodyStyles:{fontSize:7,cellPadding:2},
    columnStyles:{0:{cellWidth:36,fontStyle:'bold'},1:{cellWidth:34},2:{cellWidth:18,halign:'center'},3:{halign:'right'},4:{halign:'right'},5:{halign:'right'},6:{halign:'right'},7:{halign:'center',cellWidth:16}},
    didParseCell:h=>{ if(h.section!=='body')return; const r=h.row.index;
      if(r===nL||r===body.length-1){h.cell.styles.fillColor=r===nL?[200,230,201]:GV1;h.cell.styles.textColor=r===nL?GV1:255;h.cell.styles.fontStyle='bold';}
      else if(d.sinLinea.length&&r===nL+1){h.cell.styles.fillColor=[255,243,224];h.cell.styles.textColor=[230,81,0];}
      else if(h.column.index===6&&r<nL){ const v=d.lineas[r].variacion; h.cell.styles.textColor=v<0?[183,28,28]:v>0?GV2:[90,90,90]; } },
    margin:{left:o.ML,right:o.MR}});
  let yf=doc.lastAutoTable.finalY;
  // Detalle de ingresos NO presupuestados
  if(d.sinLinea.length){
    const NA=[230,81,0];
    const ord=[...d.sinLinea].sort((a,b)=>fechaKey(a.fecha)<fechaKey(b.fecha)?-1:fechaKey(a.fecha)>fechaKey(b.fecha)?1:0);
    const det=ord.map(i=>[i._cuadro,i.fecha||'—',i.desc||'',ingRecibido(i)?'Recibido':'Por recibir',P(i.valor)]);
    det.push(['SUBTOTAL NO PRESUPUESTADO','','','',P(d.sinRec+d.sinPor)]);
    yf+=7;
    if(yf>270){doc.addPage();yf=20;}
    doc.setFillColor(...NA); doc.rect(o.ML,yf,o.PW,8,'F');
    doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(9);
    doc.text('INGRESOS NO PRESUPUESTADOS — DETALLE',o.ML+3,yf+5.5);
    doc.setFont('helvetica','normal'); doc.setFontSize(7);
    doc.text(`Recibido: ${P(d.sinRec)}${d.sinPor?'  ·  Por recibir: '+P(d.sinPor):''}`,o.ML+o.PW-3,yf+5.5,{align:'right'});
    doc.autoTable({startY:yf+8,head:[['CUADRO','FECHA','ORIGEN / CONCEPTO','ESTADO','VALOR']],body:det,theme:'striped',
      headStyles:{fillColor:NA,textColor:255,fontStyle:'bold',fontSize:7,halign:'center',cellPadding:2},
      bodyStyles:{fontSize:7,cellPadding:2},
      columnStyles:{0:{cellWidth:38,halign:'center'},1:{cellWidth:24,halign:'center'},3:{cellWidth:24,halign:'center'},4:{cellWidth:34,halign:'right',fontStyle:'bold'}},
      alternateRowStyles:{fillColor:[255,243,224]},
      didParseCell:h=>{ if(h.section==='body'&&h.row.index===det.length-1){h.cell.styles.fillColor=[255,224,178];h.cell.styles.textColor=NA;h.cell.styles.fontStyle='bold';} },
      margin:{left:o.ML,right:o.MR}});
    yf=doc.lastAutoTable.finalY;
  }
  return yf;
}
