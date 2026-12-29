/* ══ CONSTANTES ══ */
const AREA_ORDER = ['Financiero','Gestión Humana','Operaciones','Administrativo','Gerencia','HSEQ'];
const KEY = 'gehema_v2';

/* ══ ESTADO ══ */
let DB = {
  config: { mes:'NOVIEMBRE', ano:2026, empresa:'GEHEMA SAS', nit:'900.290.982' },
  presupuesto: [],   // {id,area,cat,tipo,conc,prov,valor,estado,ejecutado,mes,ano}
  cuadros: {},       // {id:{id,fecha,saldoInicial,ingresos:[],pagos:[],cerrado}}
  currentCuadro: null,
  currentMod: 'dashboard',
  obligaciones: [],   // {id,tipo,entidad,mes,estado,vcto,cuota,capital,intereses,saldo,cuotaNum}
  credprov: [],        // {id,proveedor,area,cat,cupo,plazo,saldo,vcto,estado,mes,ano}
  flujoSemanal: [],   // {semana,periodo,requerido,pagado,pendiente}
  ingPres: []         // presupuesto de ingresos: {id,mes,ano,fuente,conc,fecha,valor}
};
let _editItemIdx = null;
const DB_BASE = JSON.parse(JSON.stringify(DB)); // plantilla vacía del estado

/* ══ PERSISTENCIA ══
   La persistencia real vive en js/cloud/sync.js (Supabase).
   save() avisa a la capa de sincronización; load() solo recalcula estados derivados. */
function save(){ if(typeof Sync!=='undefined') Sync.onSave(); }
function load(){ try{ sincEstadosPresupuesto(); }catch(e){} }
