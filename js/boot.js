/* ══ ARRANQUE ══ */
const Boot = {
  async iniciar(){
    try {
      await Sync.pull();
      const { data: { user } } = await sb.auth.getUser();
      Sync.email = user ? user.email : '';
      // Primera vez del editor: ofrecer subir los datos que ya tenía en este navegador
      if (Sync.esEditor() && !(DB.presupuesto || []).length && !Object.keys(DB.cuadros || {}).length) {
        let local = null;
        try { local = JSON.parse(localStorage.getItem('gehema_v2') || 'null'); } catch (e) {}
        if (local && ((local.presupuesto || []).length || Object.keys(local.cuadros || {}).length)) {
          await new Promise(res => mostrarConfirm('Subir datos existentes a la nube',
            'Encontré datos de la versión anterior guardados en <b>este navegador</b> y la nube está vacía. ¿Los subo ahora?',
            () => { DB = { ...JSON.parse(JSON.stringify(DB_BASE)), ...local }; Sync._ultimo = ''; save(); res(); }));
        }
      }
      Permisos.aplicar();
      this.chip();
      load();
      renderSidebar();
      goMod(DB.currentMod || 'pagos');
      if (Sync.esEditor()) { try { bannerBackup(); } catch (e) {} }
      document.addEventListener('visibilitychange', () => { if (!document.hidden && Sync.role === 'viewer') Boot.recargar(true); });
    } catch (e) {
      console.error(e);
      Auth.modo = 'login';
      Auth.mostrarLogin({ t: 'No se pudo cargar tu perfil: ' + (e.message || e) + '. Si es tu primer ingreso, verifica que ejecutaste supabase/schema.sql.' });
    }
  },

  async recargar(silencioso){
    await Sync.pull(); this.chip(); load(); renderSidebar(); goMod(DB.currentMod || 'pagos');
    if (!silencioso) toast('Datos actualizados desde la nube', 'ok');
  },

  chip(){
    const c = document.getElementById('userChip'); c.style.display = 'block';
    const ed = Sync.esEditor(), pg = Sync.esPagos();
    c.innerHTML = `<div class="uc-name">${escH(Sync.nombre || Sync.email)}</div>
      <span class="uc-role ${ed || pg ? 'ed' : 'ro'}">${ed ? 'Editor' : pg ? 'Operador de pagos' : 'Solo lectura'}</span>
      ${ed || pg ? '' : `<div class="uc-areas">${escH(Sync.areas.join(' · ') || 'Sin áreas asignadas')}</div>`}
      <div class="uc-sync" id="ucSync"></div>
      <div class="uc-btns"><button onclick="Boot.recargar()">↻ Actualizar</button><button onclick="Auth.salir()">Salir</button></div>`;
    Sync.setEstado(Sync.estado);
  }
};

(async function(){
  const cfg = window.GEHEMA_CONFIG || {};
  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return Auth.mostrarSetup();
  window.sb = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return Auth.mostrarLogin();
  await Boot.iniciar();
})();
