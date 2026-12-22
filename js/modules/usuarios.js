/* ══ USUARIOS Y ACCESOS (solo editor) ══
   El editor asigna a cada usuario de solo lectura las áreas que puede ver.
   El rol de editor NO se puede cambiar desde aquí (solo desde la base de datos). */
async function renderUsuarios(){
  document.getElementById('kpiRow').style.display = 'none';
  document.getElementById('topTitle').textContent = 'Usuarios y accesos';
  document.getElementById('topSub').textContent = 'Asigna el rol y las áreas de cada usuario';
  document.getElementById('topActions').innerHTML = '<button class="btn btn-primary btn-sm" onclick="renderUsuarios()">↻ Actualizar</button>';
  const sa = document.getElementById('scrollArea');
  sa.innerHTML = '<div class="card" style="padding:16px">Cargando…</div>';
  const { data, error } = await sb.from('profiles').select('*').order('created_at');
  if (error) { sa.innerHTML = '<div class="card" style="padding:16px;color:var(--red)">' + escH(error.message) + '</div>'; return; }
  const rows = data.map(u => `<tr>
    <td><strong>${escH(u.nombre || '')}</strong><div style="font-size:11px;color:var(--fg3)">${escH(u.email)}</div></td>
    <td>${u.role === 'editor' ? '<span class="chip chip-prog">Editor</span>' :
      `<select onchange="cambiarRolUsuario('${u.id}',this.value)"><option value="viewer" ${u.role === 'viewer' ? 'selected' : ''}>Solo lectura</option><option value="pagos" ${u.role === 'pagos' ? 'selected' : ''}>Operador de pagos</option></select>`}</td>
    <td>${u.role === 'editor' ? '<em style="color:var(--fg3)">Todas las áreas</em>' : u.role === 'pagos' ? '<em style="color:var(--fg3)">Todas las áreas (edita solo cuadros abiertos)</em>' :
      `<div class="usr-areas">${AREA_ORDER.map(a => `<label><input type="checkbox" data-u="${u.id}" value="${escH(a)}" ${(u.areas || []).includes(a) ? 'checked' : ''}> ${escH(a)}</label>`).join('')}</div>`}</td>
    <td>${u.role === 'editor' || u.role === 'pagos' ? '' : `<button class="btn btn-primary btn-sm" onclick="guardarAreasUsuario('${u.id}')">Guardar</button>`}</td></tr>`).join('');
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

async function cambiarRolUsuario(id, role){
  const { error } = await sb.rpc('set_user_role', { p_id: id, p_role: role });
  if (error) { toast(error.message, 'err'); }
  else toast('✓ Rol actualizado', 'ok');
  renderUsuarios();
}
