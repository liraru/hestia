# Guía de puesta en marcha de Hestia

## 1. Código

1. Descomprime las entregas en orden (1a, 1b, 1c, 2 y 3) en la raíz del proyecto, con los borrados y movimientos de cada una.
2. Borra la pantalla provisional: `git rm -r src/app/features/pending`
3. `npm install` (añade `marked` y actualiza `package-lock.json`).
4. `npm test` y `npm run build`.

## 2. Base de datos (SQL Editor de Supabase)

- Instalación nueva: `supabase/reset.sql` y después `supabase/schema.sql`. **`reset.sql` borra todos los datos.**
- Si ya ejecutaste el `schema.sql` de la entrega 1a: solo `supabase/002_add_shopping_item.sql`, que no borra nada.

## 3. Supabase Auth

- Desactiva el registro público («Allow new users to sign up»). Cualquier cuenta puede editar lo compartido.
- Las cuentas se crean a mano en Authentication → Users; el perfil se genera solo.

## 4. GitHub

- Settings → Pages: origen «GitHub Actions».
- El entorno `github-pages` debe tener los secretos `SUPABASE_URL` y `SUPABASE_ANON_KEY`, que usa `keepalive.yml`.
- El despliegue se lanza al subir a `master`. Lanza también el keep-alive a mano una vez.

## 5. Logotipo

- Copia el logo a `public/logo.png`. Sin él se usa el icono de la aplicación.

## 6. Móvil

1. Desinstala la aplicación anterior.
2. Abre `https://<usuario>.github.io/hestia/` e inicia sesión.
3. Instálala de nuevo (en iPhone: Safari → Compartir → Añadir a pantalla de inicio).
4. En «Mi cuenta», indica tu altura y peso objetivo.

## 7. Comprobaciones

- Sin sesión solo se ven el logo y el formulario.
- Cada usuario ve solo sus registros de peso.
- Un cambio en la compra aparece en otro dispositivo sin recargar.
- Desde una receta se puede añadir un ingrediente a la compra.
