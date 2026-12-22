/* ══ AUTENTICACIÓN (correo + contraseña, Supabase Auth) ══ */
const Auth = {
  modo: 'login',

  _overlay(html){
    let o = document.getElementById('authBg');
    if (!o) { o = document.createElement('div'); o.id = 'authBg'; o.className = 'auth-bg'; document.body.appendChild(o); }
    o.innerHTML = html; return o;
  },
  ocultar(){ const o = document.getElementById('authBg'); if (o) o.remove(); },

  mostrarSetup(){
    this._overlay(`<div class="auth-card"><h1>GEHEMA</h1><p class="sub">Falta conectar la base de datos</p>
      <p style="font-size:13px;line-height:1.5">Abre <b>js/config.js</b> y pega la <b>URL</b> y la <b>anon key</b> de tu proyecto Supabase.
      Los pasos están en el <b>README.md</b>.</p></div>`);
  },

  mostrarLogin(msg){
    const reg = this.modo === 'registro', rec = this.modo === 'recuperar';
    this._overlay(`<form class="auth-card" id="authForm" autocomplete="on">
      <h1>GEHEMA</h1><p class="sub">${rec ? 'Recuperar contraseña' : reg ? 'Crear cuenta' : 'Sistema de Pagos — ingreso de usuarios'}</p>
      ${reg ? '<label>Nombre</label><input id="au_nombre" autocomplete="name" required>' : ''}
      <label>Correo</label><input id="au_email" type="email" autocomplete="username" required>
      ${rec ? '' : '<label>Contraseña</label><input id="au_pass" type="password" minlength="6" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" required>'}
      <button class="auth-btn" id="au_btn" type="submit">${rec ? 'Enviar enlace' : reg ? 'Crear cuenta' : 'Entrar'}</button>
      <div class="auth-msg" id="au_msg"></div>
      <div class="auth-foot">
        ${rec || reg ? '<button type="button" class="auth-link" data-m="login">← Volver a ingresar</button>' : '<button type="button" class="auth-link" data-m="registro">Crear cuenta</button><button type="button" class="auth-link" data-m="recuperar">Olvidé mi contraseña</button>'}
      </div></form>`);
    document.querySelectorAll('#authForm .auth-link').forEach(b => b.onclick = () => { Auth.modo = b.dataset.m; Auth.mostrarLogin(); });
    document.getElementById('authForm').onsubmit = e => { e.preventDefault(); Auth.enviar(); };
    if (msg) this.msg(msg.t, msg.k);
  },

  msg(t, k){ const m = document.getElementById('au_msg'); if (m) { m.className = 'auth-msg ' + (k || 'err'); m.textContent = t; } },

  async enviar(){
    const email = document.getElementById('au_email').value.trim();
    const pass = (document.getElementById('au_pass') || {}).value;
    const btn = document.getElementById('au_btn'); btn.disabled = true;
    try {
      if (this.modo === 'recuperar') {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] });
        if (error) throw error;
        this.msg('Te enviamos un enlace para restablecer la contraseña.', 'ok');
      } else if (this.modo === 'registro') {
        const nombre = document.getElementById('au_nombre').value.trim();
        const { data, error } = await sb.auth.signUp({ email, password: pass, options: { data: { nombre } } });
        if (error) throw error;
        if (data.session) { this.ocultar(); await Boot.iniciar(); }
        else { this.modo = 'login'; this.mostrarLogin({ t: 'Cuenta creada. Revisa tu correo para confirmarla y luego ingresa. El administrador debe asignarte tus áreas.', k: 'ok' }); }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password: pass });
        if (error) throw error;
        this.ocultar(); await Boot.iniciar();
      }
    } catch (e) {
      const m = String(e.message || e);
      this.msg(/Invalid login/i.test(m) ? 'Correo o contraseña incorrectos.' : /not confirmed/i.test(m) ? 'Debes confirmar tu correo primero.' : m);
    } finally { const b = document.getElementById('au_btn'); if (b) b.disabled = false; }
  },

  async salir(){
    try { await Sync.push(); } catch (e) {}
    await sb.auth.signOut(); location.reload();
  }
};
