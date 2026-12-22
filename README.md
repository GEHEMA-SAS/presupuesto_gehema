# GEHEMA — Sistema de Pagos (versión en línea)

Aplicación web (sin servidor propio) publicada en **GitHub Pages**, con base de datos y
autenticación en **Supabase** (plan gratuito alcanza).

| Qué | Dónde |
|---|---|
| Sitio web | GitHub Pages (archivos estáticos) |
| Usuarios / contraseñas | Supabase Auth |
| Datos | Supabase PostgreSQL (una fila `app_state`, con historial de 40 versiones) |
| Seguridad | RLS + funciones `get_state()` / `save_state()` en `supabase/schema.sql` |

## Roles

- **Editor** (solo tú): ve todo, edita todo, asigna áreas a los demás. Se define por el correo `owner_email` en `schema.sql`.
- **Solo lectura por área**: el servidor le entrega *únicamente* el presupuesto, los pagos y los proveedores de las áreas que le asignes
  (Financiero, Gestión Humana, Operaciones, Administrativo, Gerencia, HSEQ). No recibe ingresos, saldos de caja, obligaciones financieras ni informe de gerencia.
  El filtro se hace **en la base de datos**, no en el navegador, así que no se puede saltar desde la consola.
- El rol de editor **no se puede cambiar desde la aplicación** (solo desde el SQL Editor).

## Puesta en marcha (≈ 20 minutos)

### 1. Supabase
1. Crea una cuenta en https://supabase.com → **New project** (guarda la contraseña de la base).
2. En **Authentication → Providers → Email** deja activo el correo/contraseña.
   (Recomendado: **Authentication → URL Configuration → Site URL** = la URL de tu GitHub Pages, ver paso 3.)
3. Abre `supabase/schema.sql`, **cambia `TU_CORREO@dominio.com` por tu correo** y pégalo completo en **SQL Editor → Run**.
4. **Project Settings → API**: copia *Project URL* y *anon public key*.
5. Pégalos en `js/config.js`. (La anon key es pública por diseño; **nunca** uses la `service_role`.)

### 2. GitHub
```bash
cd gehema-app
git init -b main
git add .
git commit -m "GEHEMA: versión en línea"
git remote add origin https://github.com/TU_USUARIO/gehema.git
git push -u origin main
```
(Crea antes el repositorio vacío en github.com. Puede ser **privado**.)

### 3. Publicar
En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
El flujo `.github/workflows/pages.yml` publica en cada `git push`. La URL queda:
`https://TU_USUARIO.github.io/gehema/` — ponla como *Site URL* en Supabase (paso 1.2).

> Páginas privadas de GitHub Pages requieren plan Team/Enterprise; el sitio abierto no expone datos: sin iniciar sesión solo se ve la pantalla de ingreso.

### 4. Primer ingreso
1. Abre la URL → **Crear cuenta** con **tu correo (el del `owner_email`)**: quedas como **Editor**.
2. Si en el mismo navegador tenías datos de la versión anterior, la app te ofrece **subirlos a la nube**.
   (Alternativa: *Importar backup* con el JSON que ya exportaste.)
3. Cada persona crea su cuenta desde la pantalla de ingreso. Entra a **👥 Usuarios y accesos** y marca las áreas que puede ver.
   Mientras no tenga áreas, no ve datos.

## Estructura del proyecto
```
index.html                 Estructura de la página y carga de scripts
css/styles.css             Estilos (+ login y modo lectura)
js/config.js               URL y anon key de Supabase   ← lo único que editas
js/boot.js                 Arranque, sesión, chip de usuario
js/cloud/auth.js           Pantalla de ingreso / registro / recuperar contraseña
js/cloud/sync.js           Lectura/escritura en la nube, control de versión, conflictos
js/cloud/permisos.js       Interfaz de solo lectura
js/core/*.js               Estado, utilidades, respaldos, navegación, importar/exportar
js/modules/*.js            Dashboard, Presupuesto, Cuadros de pagos, Programar, Saldos,
                           Variaciones, Pendientes, Obligaciones, Créditos proveedores,
                           Informe Gerencia, Configuración, Usuarios
js/pdf/pdfs.js             Todos los informes PDF
supabase/schema.sql        Tablas, seguridad (RLS) y funciones
.github/workflows/pages.yml  Publicación automática
```

## Cómo funciona el guardado
- Cada cambio del editor se envía a la nube ~1 s después (`☁ Guardado` en el panel izquierdo).
- Cada guardado lleva el **número de versión**. Si abres la app en dos sitios a la vez, el segundo guardado se rechaza con aviso
  (descarga tu copia y recarga) en lugar de pisar los datos del otro.
- Se guardan las últimas 40 versiones. Para volver a una: instrucciones al final de `schema.sql`.
- Los usuarios de solo lectura ven los datos al abrir o al pulsar **↻ Actualizar**.

## Límites conocidos
- Los usuarios de solo lectura ven la hoja *Cuadros de pagos* sin saldos de caja (los saldos/ingresos no se les envían, por lo que sus totales de saldo no aplican).
- Es **un solo editor** a la vez por diseño (tu requisito). Para más editores habría que cambiar el rol en `profiles` desde el SQL Editor.
- Desactivar el registro libre (Supabase → Authentication → Sign In / Providers → "Allow new users to sign up") si prefieres crear tú las cuentas
  (Authentication → Users → Add user); el trigger les asigna perfil de solo lectura igual.
