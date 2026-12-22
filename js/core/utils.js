/* ══ UTILS ══ */
function closeModal(id){ document.getElementById(id).style.display='none'; }
function mostrarConfirm(titulo, msg, onOk){
  document.getElementById('mconf_titulo').textContent=titulo;
  document.getElementById('mconf_msg').innerHTML=msg;
  const btn=document.getElementById('mconf_ok');
  btn.onclick=()=>{ closeModal('modalConfirm'); onOk(); };
  document.getElementById('modalConfirm').style.display='flex';
}
function initDrop(id){
  const dz=document.getElementById(id); if(!dz)return;
  dz.addEventListener('dragover',e=>{e.preventDefault();dz.classList.add('over')});
  dz.addEventListener('dragleave',()=>dz.classList.remove('over'));
  dz.addEventListener('drop',e=>{
    e.preventDefault(); dz.classList.remove('over');
    const inp=document.getElementById('xlsmInput');
    inp.files=e.dataTransfer.files; importarExcel({target:inp});
  });
}

