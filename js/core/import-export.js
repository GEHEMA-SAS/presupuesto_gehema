/* ══ IMPORTAR EXCEL ══ */
function importarExcel(evt){
  const file=evt.target.files[0]; if(!file)return;
  tomarSnapshot('antes-importar-excel');
  const reader=new FileReader();
  reader.onload=e=>{
    try{
      const wb=XLSX.read(new Uint8Array(e.target.result),{type:'array',cellDates:true});

      // ── PAGOS ──
      const wsPagos=wb.Sheets['PAGOS']||wb.Sheets[wb.SheetNames[2]];
      if(wsPagos){
        const rows=XLSX.utils.sheet_to_json(wsPagos,{header:1,raw:false});
        const cuadrosEnc=new Set();
        for(let i=1;i<rows.length;i++){
          const id=(rows[i][0]||'').toString().trim();
          if(/GH-\d{2}-.+/i.test(id))cuadrosEnc.add(id);
        }
        cuadrosEnc.forEach(cid=>{
          const pagos=[];
          for(let i=1;i<rows.length;i++){
            if((rows[i][0]||'').toString().trim()!==cid)continue;
            const r=rows[i];
            pagos.push({
              fecha:fmtDate(r[1]),id:(r[2]||'').trim(),
              prov:(r[3]||'').trim(),conc:(r[4]||'').trim(),
              cat:(r[5]||'').trim(),tipo:(r[6]||'').trim(),
              area:(r[7]||'').trim(),
              valor:parseFloat((r[8]||'0').toString().replace(/[^0-9.-]/g,''))||0
            });
          }
          if(!pagos.length)return;
          if(!DB.cuadros[cid]){
            DB.cuadros[cid]={id:cid,fecha:pagos[0].fecha||hoy(),saldoInicial:getLastSaldo(),ingresos:[],pagos,cerrado:false};
          } else if(!DB.cuadros[cid].cerrado){ DB.cuadros[cid].pagos=pagos; }
        });
        if(cuadrosEnc.size){
          const last=[...cuadrosEnc].sort().pop();
          DB.currentCuadro=last; DB.currentMod='pagos';
        }
      }

      // ── OBLIGACIONES_FIN (sheet8) ──
      const wsOblig = wb.Sheets['OBLIGACIONES_FIN'] || wb.Sheets[wb.SheetNames[7]];
      if(wsOblig){
        const rows = XLSX.utils.sheet_to_json(wsOblig, {header:1, raw:true});
        const obligs = [];
        for(let i=5; i<rows.length; i++){
          const r = rows[i];
          if(!r[2]) continue; // sin entidad → saltar
          const vctoRaw = r[8];
          let vcto = '';
          if(vctoRaw && typeof vctoRaw==='number' && vctoRaw>40000){
            const d = new Date(Math.round((vctoRaw - 25569)*86400*1000));
            vcto = d.toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'});
          } else if(vctoRaw) vcto = String(vctoRaw);
          obligs.push({
            id: String(r[0]||'').trim(),
            tipo: String(r[1]||'').trim(),
            entidad: String(r[2]||'').trim(),
            mes: String(r[3]||'').trim(),
            estado: String(r[4]||'').trim(),
            vcto,
            cuotaNum: r[7]||0,
            cuota: parseFloat(r[9])||0,
            capital: parseFloat(r[10])||0,
            intereses: parseFloat(r[11])||0,
            saldo: parseFloat(r[12])||0
          });
        }
        if(obligs.length){
          // Agregar/actualizar por ID sin borrar los existentes
          obligs.forEach(o=>{
            const idx=DB.obligaciones.findIndex(x=>x.id&&x.id===o.id);
            if(idx>=0)DB.obligaciones[idx]=o; else DB.obligaciones.push(o);
          });
          toast(`✓ Obligaciones: ${obligs.length} registros importados`,'ok');
        }
      }

      // ── FLUJO_CAJA (sheet7) ──
      const wsFlujo = wb.Sheets['FLUJO_CAJA'] || wb.Sheets[wb.SheetNames[6]];
      if(wsFlujo){
        const rows = XLSX.utils.sheet_to_json(wsFlujo, {header:1, raw:true});
        const flujo = [];
        for(let i=2; i<rows.length; i++){
          const r = rows[i];
          if(!r[0]||String(r[0]).startsWith('TOTAL'))break;
          if(String(r[0]).startsWith('S')){
            flujo.push({semana:String(r[0]),periodo:String(r[1]||''),requerido:parseFloat(r[4])||0,pagado:parseFloat(r[5])||0,pendiente:parseFloat(r[6])||0});
          }
        }
        if(flujo.length) DB.flujoSemanal = flujo;
      }

      // ── PRESUPUESTO ──
      const wsPres=wb.Sheets['PRESUPUESTO']||wb.Sheets[wb.SheetNames[5]];
      if(wsPres){
        const rows=XLSX.utils.sheet_to_json(wsPres,{header:1,raw:false});
        const mesActivo=DB.config.mes.substring(0,3).toUpperCase();
        const items=[];
        // Detectar formato: plantilla simple (<=12 cols) o XLSM complejo
        const hdr1=(rows[3]||[]); // fila 4 (índice 3) tiene encabezados en ambos
        const esSimple=hdr1.length<=12||(hdr1[2]||'').toString().toUpperCase().includes('ÁREA');
        const startRow=esSimple?4:1; // plantilla simple: datos desde fila 5 (idx 4)
        for(let i=startRow;i<rows.length;i++){
          const r=rows[i];
          if(!r[0])continue;
          let id,mes,cat,area,conc,prov,valor,tipo,estado,fechaPago,ejecutado=0,variacion=0;
          if(esSimple){
            // A=ID B=MES C=ÁREA D=CAT E=CONCEPTO F=PROVEEDOR G=VALOR H=TIPO I=ESTADO J=FECHA PAGO
            id=(r[0]||'').toString().trim(); mes=(r[1]||'').toString().trim();
            area=(r[2]||'').toString().trim(); cat=(r[3]||'').toString().trim();
            conc=(r[4]||'').toString().trim(); prov=(r[5]||'').toString().trim();
            valor=parseFloat((r[6]||'0').toString().replace(/[^0-9.-]/g,''))||0;
            tipo=(r[7]||'Fijo').toString().trim(); estado=(r[8]||'Pendiente').toString().trim();
            fechaPago=(r[9]||'').toString().trim();
          } else {
            id=(r[0]||'').toString().trim(); mes=(r[1]||'').toString().trim();
            cat=(r[2]||'').toString().trim(); area=(r[4]||'').toString().trim();
            conc=(r[7]||'').toString().trim(); prov=(r[8]||'').toString().trim();
            valor=parseFloat((r[10]||'0').toString().replace(/[^0-9.-]/g,''))||0;
            tipo=(r[11]||'Fijo').toString().trim(); estado=(r[16]||'Pendiente').toString().trim();
            ejecutado=parseFloat((r[21]||'0').toString().replace(/[^0-9.-]/g,''))||0;
            variacion=parseFloat((r[23]||'0').toString().replace(/[^0-9.-]/g,''))||0;
            fechaPago=(r[24]||'').toString().trim();
          }
          if(!valor)continue;
          const mesUp=mes.toUpperCase();
          if(mesUp&&mesUp!==mesActivo&&mesUp!==DB.config.mes.toUpperCase())continue;
          items.push({id,mes,cat,area,conc,prov,tipo,estado,valor,ejecutado,variacion,fechaPago});
        }
        if(items.length){
          // Agregar/actualizar por ID sin borrar los existentes
          items.forEach(it=>{
            const idx=DB.presupuesto.findIndex(x=>x.id&&x.id===it.id);
            if(idx>=0)DB.presupuesto[idx]={...DB.presupuesto[idx],...it};
            else DB.presupuesto.push(it);
          });
          toast(`✓ Presupuesto: ${items.length} ítems importados/actualizados`,'ok');
        }
      }

      // ── CREDITOS_PROVEEDORES ──
      const wsCProv=wb.Sheets['CREDITOS_PROVEEDORES']||wb.Sheets['CRÉDITOS_PROVEEDORES'];
      if(wsCProv){
        const rows=XLSX.utils.sheet_to_json(wsCProv,{header:1,raw:true});
        const cprovs=[];
        for(let i=5;i<rows.length;i++){
          const r=rows[i];
          if(!r[1]&&!r[2])continue; // sin proveedor ni área → saltar
          const prov=(r[1]||'').toString().trim();
          if(!prov)continue;
          // Fecha vencimiento (col I = idx 8): puede ser número serial Excel o string YYYY-MM-DD
          let vcto='';
          const vctoRaw=r[8];
          if(vctoRaw&&typeof vctoRaw==='number'&&vctoRaw>40000){
            const d=new Date(Math.round((vctoRaw-25569)*86400*1000));
            vcto=d.toISOString().slice(0,10);
          } else if(vctoRaw) vcto=String(vctoRaw).trim();
          cprovs.push({
            id: (r[0]||'').toString().trim()||('CP-'+Date.now()+'-'+i),
            proveedor: prov,
            area: (r[2]||'').toString().trim(),
            cat: (r[3]||'').toString().trim(),
            plazo: parseInt(r[4])||0,
            factura: (r[5]||'').toString().trim(),
            cupo: parseFloat(r[6])||0,
            saldo: parseFloat(r[7])||0,
            vcto,
            estado: (r[9]||'Vigente').toString().trim(),
            mes: (r[10]||DB.config.mes).toString().trim(),
            ano: parseInt(r[11])||DB.config.ano,
            obs: (r[12]||'').toString().trim()
          });
        }
        if(cprovs.length){
          // Agregar/actualizar por ID sin borrar los existentes
          cprovs.forEach(cp=>{
            const idx=DB.credprov.findIndex(x=>x.id&&x.id===cp.id);
            if(idx>=0)DB.credprov[idx]=cp; else DB.credprov.push(cp);
          });
          toast(`✓ Créditos Proveedores: ${cprovs.length} registros importados`,'ok');
        }
      }

      save(); renderSidebar(); goMod(DB.currentMod);
      toast(`✓ Excel importado`,'ok');
    }catch(err){ toast('Error: '+err.message,'err'); console.error(err); }
  };
  reader.readAsArrayBuffer(file);
  evt.target.value='';
}

/* ══ EXPORTAR / IMPORTAR JSON ══ */
function exportarJSON(){
  descargarBackup(`GEHEMA_backup_${DB.config.mes}${DB.config.ano}.json`);
  toast('✓ Backup exportado','ok');
}
function importarJSON(evt){
  const file=evt.target.files[0]; if(!file)return;
  const r=new FileReader();
  r.onload=e=>{
    try{
      const d=JSON.parse(e.target.result);
      tomarSnapshot('antes-importar-backup');
      DB={...DB,...d}; save(); renderSidebar(); goMod(DB.currentMod);
      toast('✓ Backup importado','ok');
    }catch(err){ toast('Error JSON: '+err.message,'err'); }
  };
  r.readAsText(file); evt.target.value='';
}

