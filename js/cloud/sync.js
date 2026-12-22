/* ══ SINCRONIZACIÓN CON LA NUBE ══
   - Todos los usuarios LEEN con la función get_state() (el servidor filtra por área).
   - Solo el EDITOR guarda, con save_state() y control de versión (evita pisar cambios).
   save() de la app llama a Sync.onSave() en cada cambio. */
const Sync = {
  role: null, areas: [], nombre: '', email: '', version: 0,
  _t: null, _busy: false, _again: false, _ultimo: '', estado: 'ok', _bloq: false,

  esEditor(){ return this.role === 'editor'; },
  esPagos(){ return this.role === 'pagos'; },          // perfil intermedio: solo cuadros de pagos abiertos
  puedeGuardar(){ return this.role === 'editor' || this.role === 'pagos'; },

  _snap(){ // estado sin datos de navegación (para no guardar en la nube por cambiar de pestaña)
    return JSON.stringify(DB, (k, v) => (k === 'currentMod' || k === 'currentCuadro') ? undefined : v);
  },

  async pull(){
    const { data, error } = await sb.rpc('get_state');
    if (error) throw error;
    this.role = data.role; this.areas = data.areas || []; this.nombre = data.nombre || '';
    this.version = data.version || 0;
    DB = { ...JSON.parse(JSON.stringify(DB_BASE)), ...(data.data || {}) };
    this._ultimo = this._snap();
    this._bloq = false;
    this.setEstado('ok');
    return data;
  },

  onSave(){
    if (!this.puedeGuardar() || this._bloq) return;
    try { localStorage.setItem('gehema_cloud_cache', JSON.stringify(DB)); } catch (e) {}
    if (this._snap() === this._ultimo) return;       // solo cambió la navegación
    this.setEstado('pend');
    clearTimeout(this._t);
    this._t = setTimeout(() => this.push(), 1200);
  },

  async push(){
    if (!this.puedeGuardar() || this._bloq) return;
    if (this._busy) { this._again = true; return; }
    this._busy = true; this.setEstado('guardando');
    const snap = this._snap();
    try {
      const { data, error } = await sb.rpc('save_state', { p_data: JSON.parse(snap), p_expected: this.version });
      if (error) throw error;
      this.version = data; this._ultimo = snap; this.setEstado('ok');
    } catch (e) {
      const msg = String(e.message || e);
      if (e.code === '40001' || /CONFLICT/.test(msg)) {
        this._bloq = true; this.setEstado('conflicto'); this.mostrarConflicto();
      } else {
        this.setEstado('error');
        clearTimeout(this._t); this._t = setTimeout(() => this.push(), 8000);
      }
    } finally {
      this._busy = false;
      if (this._again) { this._again = false; this.onSave(); }
    }
  },

  mostrarConflicto(){
    mostrarConfirm('⚠️ Otra sesión guardó cambios',
      'Los datos en la nube son más recientes que los que tienes abiertos, por eso <b>no se guardó</b> lo último que hiciste.<br><br>Pulsa <b>Aceptar</b> para descargar una copia de lo que tienes y recargar los datos de la nube.',
      async () => { try { exportarJSON(); } catch (e) {} await Boot.recargar(); });
  },

  setEstado(e){
    this.estado = e;
    const el = document.getElementById('ucSync'); if (!el) return;
    const t = { ok: '☁ Guardado', pend: '☁ Cambios sin guardar…', guardando: '☁ Guardando…', error: '⚠ Sin conexión, reintentando', conflicto: '⛔ Conflicto de versión' }[e] || '';
    el.textContent = this.puedeGuardar() ? t : '👁 Solo lectura';
    el.style.color = (e === 'error' || e === 'conflicto') ? '#FFAB91' : '#A5D6A7';
  }
};
window.addEventListener('beforeunload', e => {
  if (Sync.puedeGuardar() && (Sync.estado === 'pend' || Sync.estado === 'guardando' || Sync.estado === 'error')) { e.preventDefault(); e.returnValue = ''; }
});
