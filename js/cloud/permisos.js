/* ══ PERMISOS EN LA INTERFAZ ══
   La seguridad REAL está en el servidor (RLS + get_state/save_state).
   Esto solo evita que el usuario de solo lectura vea botones que no puede usar. */
const Permisos = {
  MODS_LECTURA: ['dashboard', 'presupuesto', 'pagos', 'variaciones', 'pendientes', 'credprov'],
  // funciones de onclick/onchange/oninput permitidas en modo lectura (navegar, filtrar, exportar PDF)
  OK: /^(goMod|selectCuadro|closeModal|toggle[A-Za-z]*|setPresEstado|setPresCat|setCpFiltro|renderPresupuesto|renderPendientes|renderCredProv|filtrar[A-Za-z]*|pdf[A-Za-z]*|\s*)$/,

  // Perfil intermedio (Operador de pagos): en el módulo Cuadros de Pagos puede usar todo MENOS esto
  PAGOS_BLOQ: /^(reabrirCuadro|cerrarCuadro|abrirNuevoCuadro|crearCuadro)$/,

  aplicar(){
    const pg = Sync.esPagos();
    const ro = !Sync.esEditor();
    document.body.classList.toggle('ro', ro);
    document.body.classList.toggle('pg', pg);
    if (!ro) return;
    if (pg) {
      // refuerzo en el cliente: estas funciones quedan anuladas (el servidor además las rechaza)
      ['reabrirCuadro', 'cerrarCuadro', 'abrirNuevoCuadro', 'crearCuadro'].forEach(f => {
        window[f] = () => toast('Solo el editor general puede abrir, cerrar o crear cuadros', 'err');
      });
    }
    if (!document.getElementById('roBanner')) {
      const b = document.createElement('div'); b.id = 'roBanner'; b.className = 'ro-banner';
      b.textContent = pg
        ? '💳 Operador de pagos — puedes editar los cuadros de pagos que estén ABIERTOS. No puedes abrir, cerrar ni crear cuadros; el resto del sistema es de solo lectura.'
        : '👁 Modo solo lectura — ves únicamente la información de tus áreas: ' + (Sync.areas.join(', ') || '(ninguna asignada todavía)');
      const tb = document.querySelector('.topbar'); tb.parentNode.insertBefore(b, tb);
    }
    // navegación restringida
    const _goMod = window.goMod;
    window.goMod = m => _goMod(Permisos.MODS_LECTURA.includes(m) ? m : 'presupuesto');
    DB.currentMod = pg ? 'pagos' : 'dashboard'; // solo lectura abre en su Dashboard; operador de pagos en Cuadros de Pagos
    // bloqueo de acciones que modifican datos
    const nombreFn = (el, attr) => ((el.getAttribute(attr) || '').match(/^\s*([A-Za-z_$][\w$]*)/) || [, ''])[1];
    const bloquear = (e, attr) => {
      const el = e.target.closest ? e.target.closest('[' + attr + ']') : null;
      if (!el) return;
      const fn = nombreFn(el, attr);
      const okPagos = pg && DB.currentMod === 'pagos' && !Permisos.PAGOS_BLOQ.test(fn);
      if (!Permisos.OK.test(fn) && !okPagos) { e.preventDefault(); e.stopImmediatePropagation(); toast('Tu usuario es de solo lectura', 'err'); }
    };
    document.addEventListener('click', e => bloquear(e, 'onclick'), true);
    document.addEventListener('change', e => bloquear(e, 'onchange'), true);
    document.addEventListener('input', e => bloquear(e, 'oninput'), true);
    // los campos de captura quedan deshabilitados salvo los que tienen filtros permitidos
    const deshabilitar = () => document.querySelectorAll(pg ? '#scrollArea input,#scrollArea textarea,#scrollArea select' : '#scrollArea input,#scrollArea textarea,#scrollArea select,.modal input,.modal textarea,.modal select').forEach(el => {
      if (pg && DB.currentMod === 'pagos') return;
      const f = nombreFn(el, 'onchange') || nombreFn(el, 'oninput');
      if (!f || !Permisos.OK.test(f)) el.disabled = true;
    });
    new MutationObserver(deshabilitar).observe(document.getElementById('scrollArea'), { childList: true, subtree: true });
  }
};
