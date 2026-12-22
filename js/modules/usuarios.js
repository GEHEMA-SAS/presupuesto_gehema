/* ══ USUARIOS Y ACCESOS (solo editor) ══
   El editor asigna a cada usuario de solo lectura las áreas que puede ver.
   El rol de editor NO se puede cambiar desde aquí (solo desde la base de datos). */
async function renderUsuarios(){
  document.getElementById('kpiRow').style.display = 'none';
  document.getElementById('topTitle').textContent = 'Usuarios y accesos';
  document.getElementById('topSub').textContent = 'Asigna qué áreas puede ver cada usuario (solo lectura)';
  document.getElementById('topActions').innerHTML = '<button class="btn btn-primary btn-sm" onclick="renderUsuarios()">↻ Actualizar</button>';
  const sa = document.getElementById('scrollArea');
  sa.innerHTML = '<div class="card" style="padding:16px">Cargando…</div>';
  const { data, error } = await sb.from('profiles').select('*').order('created_at');
  if (error) { sa.innerHTML = '<div class="card" style="padding:16px;color:var(--red)">' + escH(error.message) + '</div>'; return; }
  const rows = data.map(u => `<tr>
    <td><strong>${escH(u.nombre || '')}</strong><div style="font-size:11px;color:var(--fg3)">${escH(u.email)}</div></td>
    <td>${u.role === 'editor' ? '<span class="chip chip-prog">Editor</span>' : '<span class="chip chip-pend">Solo lectura</span>'}</td>
    <td>${u.role === 'editor' ? '<em style="color:var(--fg3)">Todas las áreas</em>' :
      `<div class="usr-areas">${AREA_ORDER.map(a => `<label><input type="checkbox" data-u="${u.id}" value="${escH(a)}" ${(u.areas || []).includes(a) ? 'checked' : ''}> ${escH(a)}</label>`).join('')}</div>`}</td>
    <td>${u.role === 'editor' ? '' : `<button class="btn btn-primary btn-sm" onclick="guardarAreasUsuario('${u.id}')">Guardar</button>`}</td></tr>`).join('');
  sa.innerHTML = `<div class="card" style="padding:16px">
    <div style="font-size:12px;color:var(--fg2);margin-bottom:10px">Los usuarios nuevos entran sin áreas: no ven datos hasta que les marques al menos una.</div>
    <div class="tbl-wrap"><table class="usr-table"><thead><tr><th>Usuario</th><th>Rol</th><th>Áreas que puede ver</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
async function guardarAreasUsuario(id){
  const areas = [...document.querySelectorAll(`input[data-u="${id}"]:checked`)].map(c => c.value);
  const { error } = await sb.from('profiles').update({ areas }).eq('id', id);
  if (error) { toast(error.message, 'err'); return; }
  toast('✓ Áreas actualizadas', 'ok');
}
