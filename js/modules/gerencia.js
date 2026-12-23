/* ══ INFORME PARA GERENCIA ══ */
const GER_SECCIONES=[
  ['resumen','Resumen financiero del mes'],
  ['areas','Presupuesto vs ejecutado por área'],
  ['fijos','Costos fijos'],
  ['variables','Compromisos variables seleccionados'],
  ['obligaciones','Obligaciones financieras'],
  ['credprov','Créditos con proveedores'],
  ['vencidos','Pagos vencidos y por vencer (próximos 7 días)'],
  ['np','Pagos no presupuestados (NP)'],
  ['otros','Otros asuntos importantes']
];
function escH(x){ return String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function gerCfg(){
  if(!DB.gerencia)DB.gerencia={};
  const g=DB.gerencia;
  if(!g.sec){ g.sec={}; GER_SECCIONES.forEach(([k])=>g.sec[k]=true); }
  if(g.sec.variables===undefined)g.sec.variables=true;
  if(!Array.isArray(g.extras))g.extras=[];
  if(!g.excl)g.excl={}; if(!g.incl)g.incl={};
  if(g.notas==null)g.notas='';
  return g;
}
function gerMesLabel(){ return `${DB.config.mes} ${DB.config.ano}`; }
function gerExtras(cat){
  const m=gerMesLabel();
  return gerCfg().extras.filter(e=>e.cat===cat&&(e.recurrente||e.mes===m));
}
function saldoInicioMesValor(){
  if(DB.config.saldoInicioMes!=null)return DB.config.saldoInicioMes;
  const M={enero:'01',febrero:'02',marzo:'03',abril:'04',mayo:'05',junio:'06',julio:'07',agosto:'08',septiembre:'09',octubre:'10',noviembre:'11',diciembre:'12'};
  const mm=M[String(DB.config.mes||'').toLowerCase()];
  const pref=mm?`${DB.config.ano}-${mm}`:'';
  const ord=Object.values(DB.cuadros).sort((a,b)=>fechaKey(a.fecha)<fechaKey(b.fecha)?-1:fechaKey(a.fecha)>fechaKey(b.fecha)?1:0);
  const delMes=pref?ord.filter(c=>fechaKey(c.fecha).startsWith(pref)):ord;
  const c=(delMes.length?delMes:ord)[0];
  return c?(c.saldoInicial||0):null;
}
function gerData(){
  const g=gerCfg();
  const ej=calcEjecutadoPorId();
  const items=DB.presupuesto||[];
  const ejecDe=i=>ej[i.id]||0;
  const cuadros=Object.values(DB.cuadros);
  const hoyMs=new Date().setHours(0,0,0,0);
  const diasA=iso=>Math.ceil((new Date(iso+'T00:00:00').getTime()-hoyMs)/86400000);
  const ordArea=a=>{const i=AREA_ORDER.indexOf(a);return i===-1?99:i;};

  // ── KPIs ──
  const totalPres=items.reduce((t,i)=>t+(i.valor||0),0);
  const totalEjec=items.reduce((t,i)=>t+ejecDe(i),0);
  const ingRec=cuadros.reduce((t,c)=>t+sumIngRecibidos(c),0);
  const ingEsp=cuadros.reduce((t,c)=>t+sumIngEsperados(c),0);
  const egrPag=cuadros.reduce((t,c)=>t+(c.pagos||[]).filter(p=>p.fecha).reduce((a,p)=>a+(p.valor||0),0),0);
  const _idsG=new Set(items.map(i=>i.id)); const pend=listaPendientes().filter(i=>_idsG.has(i.id)).reduce((t,i)=>t+i._pv,0); // igual que el módulo Pendientes
  const sIni=saldoInicioMesValor();
  const kpis=[
    ['SALDO INICIO DEL MES',sIni==null?'—':fmt(sIni),sIni!=null&&sIni<0],
    ['INGRESOS RECIBIDOS',fmt(ingRec),false],
    ['INGRESOS POR RECIBIR',fmt(ingEsp),false],
    ['EGRESOS PAGADOS',fmt(egrPag),false],
    ['SALDO ACTUAL',fmt(getSaldoDashboard().saldo),getSaldoDashboard().saldo<0],
    ['PRESUPUESTADO',fmt(totalPres),false],
    ['EJECUTADO',fmt(totalEjec)+(totalPres?` (${Math.round(totalEjec/totalPres*100)}%)`:''),false],
    ['COMPROMISOS PENDIENTES',fmt(pend),false]
  ];

  const sec=[];
  const totLin=[];
  const on=k=>g.sec[k]!==false;

  if(on('areas')){
    const areas={};
    items.forEach(i=>{ const a=i.area||'Sin área'; const r=areas[a]||(areas[a]={p:0,e:0}); r.p+=(i.valor||0); r.e+=ejecDe(i); });
    const keys=Object.keys(areas).sort((a,b)=>ordArea(a)-ordArea(b)||a.localeCompare(b));
    const rows=keys.map(a=>[a,fmt(areas[a].p),fmt(areas[a].e),areas[a].p?Math.round(areas[a].e/areas[a].p*100)+'%':'—',fmt(areas[a].p-areas[a].e)]);
    sec.push({key:'areas',titulo:'Presupuesto vs ejecutado por área',head:['Área','Presupuestado','Ejecutado','% Ejec.','Por ejecutar'],aligns:['l','r','r','r','r'],rows,
      foot:['TOTAL',fmt(totalPres),fmt(totalEjec),totalPres?Math.round(totalEjec/totalPres*100)+'%':'—',fmt(totalPres-totalEjec)]});
  }
  const ex_=g.excl||{}, inc_=g.incl||{};
  const mesOk=i=>!g.soloMes||!i.mes||(String(i.mes).toUpperCase()===String(DB.config.mes).toUpperCase()&&(!i.ano||i.ano==DB.config.ano));
  const esFijo=i=>String(i.tipo||'').toLowerCase()==='fijo'&&i.estado!=='Cancelado'&&!ex_[i.id]&&mesOk(i);
  const esVarSel=i=>String(i.tipo||'').toLowerCase()!=='fijo'&&!!inc_[i.id]&&i.estado!=='Cancelado'&&mesOk(i);
  const fijosL=items.filter(esFijo);
  const varsL=items.filter(esVarSel);
  const exF=gerExtras('Costo fijo');
  const ordI=(x,y)=>ordArea(x.area)-ordArea(y.area)||String(x.conc).localeCompare(String(y.conc));
  const filaI=i=>[i.area||'',i.conc||'',i.prov||'',i.estado||'',fmt(i.valor||0)];

  if(g.porArea){
    const areas={};
    fijosL.forEach(i=>{(areas[i.area||'Sin área']=areas[i.area||'Sin área']||[]).push({t:'Fijo',i});});
    varsL.forEach(i=>{(areas[i.area||'Sin área']=areas[i.area||'Sin área']||[]).push({t:'Variable',i});});
    exF.forEach(e=>{const a=e.area||'Sin área';(areas[a]=areas[a]||[]).push({t:'Fijo',e});});
    Object.keys(areas).sort((x,y)=>ordArea(x)-ordArea(y)||x.localeCompare(y)).forEach(a=>{
      const L=areas[a].sort((x,y)=>(x.t===y.t?0:x.t==='Fijo'?-1:1)||String((x.i||x.e).conc||(x.e||{}).concepto).localeCompare(String((y.i||y.e).conc||(y.e||{}).concepto)));
      const rows=L.map(o=>o.i?[o.t,o.i.conc||'',o.i.prov||'',o.i.estado||'',fmt(o.i.valor||0)]:[o.t,o.e.concepto,o.e.nota||'','Manual',fmt(o.e.valor||0)]);
      const keys=L.map(o=>o.i?o.i.id:null);
      const tp=L.reduce((t,o)=>t+((o.i||o.e).valor||0),0), te=L.reduce((t,o)=>t+(o.i?ejecDe(o.i):0),0);
      totLin.push(['Área '+a+' (fijos y variables)',tp]);
      sec.push({key:'area',titulo:'Área: '+a,head:['Tipo','Concepto','Proveedor / nota','Estado','Valor'],aligns:['l','l','l','l','r'],rows,keys,
        foot:['SUBTOTAL '+a.toUpperCase(),'','','',fmt(tp)],footSpan:4});
    });
  } else {
    if(on('fijos')){
      const f=fijosL.sort(ordI);
      const rows=f.map(filaI), keys=f.map(i=>i.id);
      exF.forEach(e=>{rows.push([e.area||'Adicional',e.concepto,e.nota||'','Manual',fmt(e.valor||0)]);keys.push(null);});
      const tp=f.reduce((t,i)=>t+(i.valor||0),0)+exF.reduce((t,e)=>t+(e.valor||0),0);
      totLin.push(['Costos fijos',tp]);
      sec.push({key:'fijos',titulo:'Costos fijos',head:['Área','Concepto','Proveedor / nota','Estado','Valor'],aligns:['l','l','l','l','r'],rows,keys,
        foot:['TOTAL COSTOS FIJOS','','','',fmt(tp)],footSpan:4});
    }
    if(on('variables')){
      const v=varsL.sort(ordI);
      totLin.push(['Compromisos variables',v.reduce((t,i)=>t+(i.valor||0),0)]);
      sec.push({key:'variables',titulo:'Compromisos variables seleccionados',head:['Área','Concepto','Proveedor / nota','Estado','Valor'],aligns:['l','l','l','l','r'],
        rows:v.map(filaI),keys:v.map(i=>i.id),
        foot:['TOTAL VARIABLES','','','',fmt(v.reduce((t,i)=>t+(i.valor||0),0))],footSpan:4});
    }
  }
  if(on('obligaciones')){
    const ob=(DB.obligaciones||[]).map((o,ix)=>({o,k:'OB:'+(o.id!=null?o.id:ix)})).filter(x=>x.o.estado!=='Cancelada'&&!ex_[x.k]);
    const ex=gerExtras('Obligación financiera');
    const rows=ob.map(({o})=>[o.entidad||'',o.tipo||'',fmt(o.cuota||0),fmt(o.capital||0),fmt(o.intereses||0),fmt(o.saldo||0),
      o.cuotaTotal?`${o.cuotaNum||1}/${o.cuotaTotal}`:'—',o.vcto?fechaVis(o.vcto):'—',o.estado||'']);
    const keys=ob.map(x=>x.k);
    ex.forEach(e=>{rows.push([e.concepto,'Adicional',fmt(e.valor||0),'—','—','—','—','—',e.nota||'Manual']);keys.push(null);});
    const sum=k=>ob.reduce((t,x)=>t+(x.o[k]||0),0);
    totLin.push(['Obligaciones financieras (cuotas)',sum('cuota')+ex.reduce((t,e)=>t+(e.valor||0),0)]);
    sec.push({key:'obligaciones',titulo:'Obligaciones financieras',head:['Entidad','Tipo','Cuota','Capital','Intereses','Saldo deuda','Cuota N°','Vcto.','Estado'],
      aligns:['l','l','r','r','r','r','c','c','l'],rows,keys,
      foot:['TOTAL','',fmt(sum('cuota')+ex.reduce((t,e)=>t+(e.valor||0),0)),fmt(sum('capital')),fmt(sum('intereses')),fmt(sum('saldo')),'','','']});
  }
  if(on('credprov')){
    const cp=(DB.credprov||[]).filter(p=>!ex_['CP:'+p.id]).map(p=>{
      const pag=pagosProveedor(p).filter(x=>x.pagado).reduce((t,x)=>t+x.valor,0);
      const pagadoTotal=p.saldo>0&&pag>=p.saldo;
      const d=p.vcto?diasA(p.vcto):null;
      let sit='Al día';
      if(pagadoTotal)sit='Pagado'; else if(d!==null&&d<0)sit='Vencido'; else if(d!==null&&d<=7)sit='Por vencer';
      return {p,pag,sit,d};
    }).filter(x=>(x.p.saldo||0)>0).sort((a,b)=>fechaKey(a.p.vcto)<fechaKey(b.p.vcto)?-1:1);
    const rows=cp.map(x=>[x.p.proveedor||'',x.p.area||'',fmt(x.p.cupo||0),fmt(x.p.saldo||0),fmt(x.pag),x.p.vcto?fechaVis(x.p.vcto):'—',x.sit]);
    totLin.push(['Créditos con proveedores (saldo)',cp.reduce((t,x)=>t+(x.p.saldo||0),0)]);
    sec.push({key:'credprov',titulo:'Créditos con proveedores',head:['Proveedor','Área','Cupo','Saldo','Pagado','Vcto.','Situación'],aligns:['l','l','r','r','r','c','l'],rows,keys:cp.map(x=>'CP:'+x.p.id),
      foot:['TOTAL','',fmt(cp.reduce((t,x)=>t+(x.p.cupo||0),0)),fmt(cp.reduce((t,x)=>t+(x.p.saldo||0),0)),fmt(cp.reduce((t,x)=>t+x.pag,0)),'','']});
  }
  if(on('vencidos')){
    const al=items.filter(i=>i.fechaPago&&!['Ejecutado','Cancelado','Reprogramado'].includes(i.estado)&&diasA(i.fechaPago)<=7)
      .sort((a,b)=>a.fechaPago<b.fechaPago?-1:1);
    const val=i=>(i.estado==='Pago Parcial'&&i._saldoPendiente>0)?i._saldoPendiente:(i.valor||0);
    const rows=al.map(i=>{const d=diasA(i.fechaPago);
      return [i.id||'',i.conc||'',i.area||'',i.prov||'',fechaVis(i.fechaPago),d<0?`Vencido ${-d}d`:d===0?'Hoy':`En ${d}d`,fmt(val(i))];});
    const tv=al.filter(i=>diasA(i.fechaPago)<0).reduce((t,i)=>t+val(i),0);
    sec.push({key:'vencidos',titulo:'Pagos vencidos y por vencer (próximos 7 días)',head:['ID','Concepto','Área','Proveedor','F. pago','Situación','Valor'],aligns:['l','l','l','l','c','l','r'],rows,
      foot:['TOTAL','','','','','',fmt(al.reduce((t,i)=>t+val(i),0))],nota:tv?`De los cuales ya vencidos: ${fmt(tv)}`:''});
  }
  if(on('np')){
    const np=cuadros.flatMap(c=>(c.pagos||[]).filter(p=>p.id==='NP'||p.tipo==='No Presupuestado').map(p=>({...p,cuadro:c.id})));
    const rows=np.map(p=>[p.cuadro,fechaVis(p.fecha),p.area||'',p.prov||'',p.conc||'',fmt(p.valor||0)]);
    sec.push({key:'np',titulo:'Pagos no presupuestados (NP)',head:['Cuadro','Fecha','Área','Proveedor','Concepto','Valor'],aligns:['l','c','l','l','l','r'],rows,
      foot:['TOTAL NP','','','','',fmt(np.reduce((t,p)=>t+(p.valor||0),0))]});
  }
  if(on('otros')){
    const ex=gerExtras('Otro');
    totLin.push(['Otros asuntos',ex.reduce((t,e)=>t+(e.valor||0),0)]);
    sec.push({key:'otros',titulo:'Otros asuntos importantes',head:['Asunto','Detalle','Valor'],aligns:['l','l','r'],
      rows:ex.map(e=>[e.concepto,e.nota||'',e.valor?fmt(e.valor):'—'])});
  }
  if(totLin.length){
    sec.push({key:'total',titulo:'Total del informe',head:['Concepto','Valor'],aligns:['l','r'],rows:totLin.map(r=>[r[0],fmt(r[1])]),
      foot:['TOTAL DEL INFORME',fmt(totLin.reduce((t,r)=>t+r[1],0))]});
  }
  return {kpis,sec,notas:g.notas||'',resumen:on('resumen')};
}

function renderGerencia(){
  document.getElementById('kpiRow').style.display='none';
  document.getElementById('topTitle').textContent='Informe para Gerencia';
  document.getElementById('topSub').textContent=`${gerMesLabel()} — elige qué incluir y agrega lo que gerencia debe saber`;
  document.getElementById('topActions').innerHTML=`<button class="btn btn-gold btn-sm" onclick="pdfGerencia()">⬇ PDF Gerencia</button>`;
  const g=gerCfg(), d=gerData();
  const mes=gerMesLabel();
  const extrasMes=g.extras.filter(e=>e.recurrente||e.mes===mes);
  const cand=(DB.presupuesto||[]).filter(i=>String(i.tipo||'').toLowerCase()!=='fijo'&&!['Cancelado','Ejecutado','Reprogramado'].includes(i.estado))
    .sort((x,y)=>AREA_ORDER.indexOf(x.area)-AREA_ORDER.indexOf(y.area)||String(x.conc).localeCompare(String(y.conc)));
  const varsSel=cand.filter(i=>g.incl[i.id]).length;
  let ultA=null, varsPick='';
  cand.forEach(i=>{
    if(i.area!==ultA){ultA=i.area;varsPick+=`<div style="font-weight:700;color:var(--gv1);margin:8px 0 2px">${escH(i.area||'Sin área')}</div>`;}
    varsPick+=`<label style="display:flex;align-items:center;gap:8px;padding:2px 0;cursor:pointer"><input type="checkbox" ${g.incl[i.id]?'checked':''} onchange="gerIncl('${escH(i.id)}',this.checked)"> <span style="flex:1">${escH(i.conc||'')} <span style="color:var(--fg3)">· ${escH(i.prov||'')} · ${escH(i.estado||'')}</span></span><strong>${fmt(i.valor||0)}</strong></label>`;
  });

  let html=`<div class="card" style="padding:16px;margin-bottom:14px">
    <div style="font-weight:700;font-size:13px;margin-bottom:8px">📋 Secciones del informe</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px 18px;font-size:12px">
      ${GER_SECCIONES.map(([k,l])=>`<label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" ${g.sec[k]!==false?'checked':''} onchange="gerToggleSec('${k}',this.checked)"> ${l}</label>`).join('')}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:6px 22px;font-size:12px;margin-top:12px">
      <label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" ${g.porArea?'checked':''} onchange="gerOpt('porArea',this.checked)"> <strong>Dividir el informe por áreas</strong></label>
      <label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" ${g.soloMes?'checked':''} onchange="gerOpt('soloMes',this.checked)"> Solo ítems del mes actual (${gerMesLabel()})</label>
      ${Object.keys(g.excl).length?`<button class="btn btn-sm" onclick="gerRestaurar()">↩ Restaurar ${Object.keys(g.excl).length} quitado(s)</button>`:''}
    </div>
    <details style="margin-top:12px" ${(g.pickOpen?'open':'')} ontoggle="gerCfg().pickOpen=this.open">
      <summary style="cursor:pointer;font-weight:700;font-size:13px">✅ Escoger compromisos variables para gerencia (${varsSel} seleccionados)</summary>
      <div style="max-height:260px;overflow:auto;margin-top:8px;border:1px solid var(--border);border-radius:var(--r);padding:6px 10px;font-size:12px">
        ${varsPick||'<div style="color:var(--fg3)">No hay compromisos variables pendientes.</div>'}
      </div>
      <div style="margin-top:6px;display:flex;gap:8px"><button class="btn btn-sm" onclick="gerSelVars(true)">Marcar todos</button><button class="btn btn-sm" onclick="gerSelVars(false)">Desmarcar todos</button></div>
    </details>
    <div style="margin-top:12px;font-size:12px;background:var(--surf2);border-radius:var(--r);padding:8px 12px">🏦 Las obligaciones financieras se leen directamente de la hoja <strong>Obligaciones</strong> y se actualizan solas. Para cambiar una cuota, saldo o vencimiento, edítalo allá. <a href="#" onclick="goMod('obligaciones');return false" style="color:var(--gv1);font-weight:700">Ir a Obligaciones →</a></div>
    <div style="font-weight:700;font-size:13px;margin:16px 0 6px">📝 Mensaje para gerencia <span style="font-weight:400;color:var(--fg3);font-size:11px">(aparece al inicio del informe)</span></div>
    <textarea id="ger_notas" rows="3" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--border);border-radius:var(--r);font:inherit;font-size:12px" placeholder="Ej: Se requiere aprobación para el pago del crédito X; el saldo cubre hasta la semana 3..." onchange="gerGuardarNotas(this.value)">${escH(g.notas)}</textarea>
    <div style="font-weight:700;font-size:13px;margin:16px 0 6px">➕ Agregar costo fijo, obligación u otro asunto</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">
      <div class="fg"><label>Tipo</label><select id="ger_cat" style="width:170px"><option>Costo fijo</option><option>Obligación financiera</option><option>Otro</option></select></div>
      <div class="fg"><label>Área (costo fijo)</label><select id="ger_area" style="width:130px"><option value="">—</option>${AREA_ORDER.map(a=>`<option>${a}</option>`).join('')}</select></div>
      <div class="fg"><label>Concepto</label><input id="ger_conc" style="width:210px" placeholder="Ej: Arriendo bodega"></div>
      <div class="fg"><label>Nota</label><input id="ger_nota" style="width:230px" placeholder="Detalle opcional"></div>
      <div class="fg"><label>Valor $</label><input id="ger_val" type="text" inputmode="numeric" data-miles style="width:130px" placeholder="0"></div>
      <label style="display:flex;align-items:center;gap:6px;font-size:11px;padding-bottom:8px"><input type="checkbox" id="ger_rec"> Se repite cada mes</label>
      <button class="btn btn-primary btn-sm" onclick="gerAgregarExtra()">+ Agregar</button>
    </div>
    ${extrasMes.length?`<div style="margin-top:10px;font-size:12px">
      ${extrasMes.map(e=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-top:1px solid var(--border)">
        <span><span class="chip chip-pend">${e.cat}</span> <strong>${escH(e.concepto)}</strong>${e.nota?` <span style="color:var(--fg3)">· ${escH(e.nota)}</span>`:''}${e.recurrente?' <span style="color:var(--fg3)">· cada mes</span>':''}</span>
        <span style="display:flex;align-items:center;gap:8px"><strong>${e.valor?fmt(e.valor):'—'}</strong>
          <button onclick="gerQuitarExtra('${e.id}')" style="background:none;border:none;cursor:pointer;color:var(--fg3)" title="Quitar">🗑</button></span></div>`).join('')}
    </div>`:''}
  </div>`;

  // Vista previa
  html+=`<div class="sec-head">Vista previa del informe</div><div class="card" style="padding:16px">`;
  if(d.notas)html+=`<div style="background:#FFF8E1;border-left:4px solid #F9A825;border-radius:var(--r2);padding:10px 14px;margin-bottom:14px;font-size:12px;white-space:pre-wrap">${escH(d.notas)}</div>`;
  if(d.resumen){
    html+=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:16px">
      ${d.kpis.map(k=>`<div style="background:var(--gv1);color:#fff;border-radius:var(--r);padding:10px 12px">
        <div style="font-size:9px;opacity:.8;font-weight:700">${k[0]}</div>
        <div style="font-size:14px;font-weight:700;color:${k[2]?'#EF9A9A':'#fff'}">${k[1]}</div></div>`).join('')}</div>`;
  }
  d.sec.forEach(s=>{
    html+=`<div style="font-weight:700;font-size:13px;color:var(--gv1);margin:16px 0 6px;border-bottom:2px solid var(--gold,#F9A825);padding-bottom:3px">${s.titulo}</div>`;
    if(!s.rows.length){ html+=`<div style="font-size:12px;color:var(--fg3);padding:6px 0">Sin registros.</div>`; return; }
    const al=c=>s.aligns[c]==='r'?'text-align:right':s.aligns[c]==='c'?'text-align:center':'';
    const xb=(r,ri)=>{const k=s.keys&&s.keys[ri];return `<td style="width:26px;text-align:center">${k?`<button title="Quitar del informe" onclick="gerExcluir('${escH(k)}')" style="background:none;border:none;cursor:pointer;color:var(--red)">✕</button>`:''}</td>`;};
    html+=`<div class="tbl-wrap"><table><thead><tr>${s.head.map((h,c)=>`<th style="${al(c)}">${h}</th>`).join('')}<th></th></tr></thead><tbody>
      ${s.rows.map((r,ri)=>`<tr>${r.map((v,c)=>{ return `<td style="${al(c)}">${escH(v)}</td>`; }).join('')}${xb(r,ri)}</tr>`).join('')}
      ${s.foot?`<tr style="background:var(--surf2);font-weight:700">${s.foot.map((v,c)=>`<td style="${al(c)}">${escH(v)}</td>`).join('')}<td></td></tr>`:''}
      </tbody></table></div>${s.nota?`<div style="font-size:11px;color:var(--red);margin-top:4px">${s.nota}</div>`:''}`;
  });
  html+=`</div>`;
  document.getElementById('scrollArea').innerHTML=html;
}
function gerObByKey(k){ const a=DB.obligaciones||[]; for(let ix=0;ix<a.length;ix++){ if('OB:'+(a[ix].id!=null?a[ix].id:ix)===k)return a[ix]; } return null; }
function gerEditObKey(k,f,v){ const o=gerObByKey(k); if(!o)return; o[f]=v; save(); renderGerencia(); }
function gerEditOb(ix,f,v){ const o=(DB.obligaciones||[])[ix]; if(!o)return; o[f]=v; save(); renderGerencia(); }
function gerOpt(k,v){ gerCfg()[k]=v; save(); renderGerencia(); }
function gerExcluir(k){ gerCfg().excl[k]=true; save(); renderGerencia(); toast('Quitado del informe (no se borra del presupuesto)','ok'); }
function gerRestaurar(){ gerCfg().excl={}; save(); renderGerencia(); }
function gerIncl(id,v){ const g=gerCfg(); if(v)g.incl[id]=true; else delete g.incl[id]; save(); renderGerencia(); }
function gerSelVars(v){
  const g=gerCfg(); g.pickOpen=true;
  (DB.presupuesto||[]).filter(i=>String(i.tipo||'').toLowerCase()!=='fijo'&&!['Cancelado','Ejecutado','Reprogramado'].includes(i.estado)).forEach(i=>{ if(v)g.incl[i.id]=true; else delete g.incl[i.id]; });
  save(); renderGerencia();
}
function gerToggleSec(k,v){ gerCfg().sec[k]=v; save(); renderGerencia(); }
function gerGuardarNotas(v){ gerCfg().notas=v; save(); renderGerencia(); }
function gerAgregarExtra(){
  const concepto=document.getElementById('ger_conc').value.trim();
  if(!concepto){ toast('Escribe el concepto','err'); return; }
  gerCfg().extras.push({
    id:'X'+Date.now(), cat:document.getElementById('ger_cat').value, concepto,
    nota:document.getElementById('ger_nota').value.trim(), valor:numInput('ger_val'), area:document.getElementById('ger_area').value,
    recurrente:document.getElementById('ger_rec').checked, mes:gerMesLabel()
  });
  save(); renderGerencia(); toast('✓ Agregado al informe','ok');
}
function gerQuitarExtra(id){ const g=gerCfg(); g.extras=g.extras.filter(e=>e.id!==id); save(); renderGerencia(); }

function pdfGerencia(){
  const d=gerData(), cfg=DB.config;
  const { jsPDF }=window.jspdf;
  const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'letter'});
  const PW=215.9,PH=279.4,ML=14,MR=14,MT=22,MB=12;
  let y=MT;
  const CW=PW-ML-MR;
  const nuevaPagina=h=>{ if(y+h>PH-MB){ doc.addPage(); y=MT; } };

  if(d.resumen){
    const cols=4, w=CW/cols, hh=15;
    d.kpis.forEach((k,i)=>{
      const cx=ML+(i%cols)*w, cy=y+Math.floor(i/cols)*(hh+2);
      doc.setFillColor(26,94,32); doc.rect(cx,cy,w-2,hh,'F');
      doc.setTextColor(165,214,167); doc.setFontSize(5.5); doc.setFont('helvetica','bold');
      doc.text(k[0],cx+(w-2)/2,cy+5,{align:'center'});
      doc.setFontSize(9); doc.setTextColor(k[2]?239:255,k[2]?154:255,k[2]?154:255);
      doc.text(k[1],cx+(w-2)/2,cy+11.5,{align:'center'});
    });
    y+=Math.ceil(d.kpis.length/cols)*(hh+2)+3;
  }
  if(d.notas){
    const lines=doc.splitTextToSize(d.notas,CW-8);
    const h=lines.length*4+8;
    nuevaPagina(h);
    doc.setFillColor(255,248,225); doc.rect(ML,y,CW,h,'F');
    doc.setFillColor(249,168,37); doc.rect(ML,y,1.2,h,'F');
    doc.setTextColor(93,64,55); doc.setFontSize(8); doc.setFont('helvetica','normal');
    doc.text(lines,ML+5,y+5.5);
    y+=h+5;
  }
  d.sec.forEach(s=>{
    nuevaPagina(26);
    doc.setFillColor(26,94,32); doc.rect(ML,y,CW,7,'F');
    doc.setFillColor(249,168,37); doc.rect(ML,y+7,CW,0.5,'F');
    doc.setTextColor(255,255,255); doc.setFontSize(8); doc.setFont('helvetica','bold');
    doc.text(s.titulo.toUpperCase(),ML+3,y+4.8);
    y+=9.5;
    if(!s.rows.length){
      doc.setTextColor(120,120,120); doc.setFont('helvetica','italic'); doc.setFontSize(7.5);
      doc.text('Sin registros.',ML+3,y+3); y+=9; return;
    }
    const body=s.rows.map(r=>r.map(String));
    if(s.foot){
      const fs={fontStyle:'bold',fillColor:[200,230,201],textColor:[26,94,32]};
      if(s.footSpan){
        body.push([{content:s.foot[0],colSpan:s.footSpan,styles:fs},...s.foot.slice(s.footSpan).map(v=>({content:String(v),styles:fs}))]);
      } else body.push(s.foot.map(v=>({content:String(v),styles:fs})));
    }
    const colStyles={}; s.aligns.forEach((a,i)=>{ colStyles[i]={halign:a==='r'?'right':a==='c'?'center':'left'}; });
    doc.autoTable({
      head:[s.head], body, startY:y, margin:{left:ML,right:MR,top:MT,bottom:MB},
      styles:{fontSize:7,cellPadding:2,overflow:'linebreak'},
      headStyles:{fillColor:[46,125,50],textColor:255,fontStyle:'bold',fontSize:7},
      columnStyles:colStyles,
      alternateRowStyles:{fillColor:[244,247,244]},
      didParseCell(h){ if(h.section==='head'){ const a=s.aligns[h.column.index]; h.cell.styles.halign=a==='r'?'right':a==='c'?'center':'left'; } }
    });
    y=doc.lastAutoTable.finalY+(s.nota?2:7);
    if(s.nota){ doc.setTextColor(198,40,40); doc.setFontSize(7); doc.setFont('helvetica','bold'); doc.text(s.nota,ML+1,y+3); y+=8; }
  });
  const n=doc.internal.getNumberOfPages();
  for(let p=1;p<=n;p++){
    doc.setPage(p);
    drawPDFHeader(doc,`INFORME PARA GERENCIA — ${gerMesLabel()}`,'Área Financiera',hoy(),p,PW,PH,ML,MR,cfg.empresa,cfg.nit);
  }
  doc.save(`GEHEMA_Informe_Gerencia_${cfg.mes}${cfg.ano}.pdf`);
  toast('✓ Informe para gerencia generado','ok');
}

