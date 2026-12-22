/* Reglas derivadas de estados del presupuesto */
// Deriva el estado "Programado" desde los cuadros: un ítem con pago en un cuadro abierto está Programado
function sincEstadosPresupuesto(){
  try{ if(limpiarDuplicadosCredProv())save(); }catch(e){}
  const abiertos={};
  Object.values(DB.cuadros||{}).forEach(cu=>{
    if(cu.cerrado)return;
    (cu.pagos||[]).forEach(pg=>{ if(pg.id&&pg.id!=='NP')abiertos[pg.id]=true; });
  });
  const ej=calcEjecutadoPorId();
  const reprogramables=['Aprobado Gerencia','Pendiente','Solicitado a Gerencia','Pago Parcial'];
  let cambios=0;
  (DB.presupuesto||[]).forEach(it=>{
    if(abiertos[it.id]&&reprogramables.includes(it.estado)){ it.estado='Programado'; cambios++; }
    else if(!abiertos[it.id]&&it.estado==='Programado'){ it.estado=(ej[it.id]>0)?'Pago Parcial':'Aprobado Gerencia'; cambios++; }
  });
  if(cambios)save();
  return cambios;
}
