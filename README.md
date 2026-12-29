# Siempre — álbum digital privado

Base de una aplicación web para guardar fotografías, videos y sus historias. Reimplementa en React el diseño editorial entregado por Stitch (inicio escritorio/móvil, línea del tiempo, álbumes), con marfil, lino, terracota, Instrument Serif e Inter.

## Stack

- Next.js 15 (App Router), React 19, TypeScript estricto.
- Tailwind CSS 4 y componentes shadcn/ui adaptados manualmente (Radix UI, CVA, clsx y tailwind-merge). Componentes disponibles dentro de `src/shared/components/ui`. CLI configurada en `components.json`.
- Supabase Auth, PostgreSQL, Storage privado y Row Level Security.
- Zod para validar formularios; Lucide para iconos.
- Node.js 22.13+; npm. Usa el lockfile incluido.

## 1. Ejecutar la vista previa

```bash
npm ci
npm run dev
```

Abre http://localhost:3000. Sin variables de Supabase presentes, verás **una muestra explícitamente identificada**, con imágenes de Stitch y operaciones de escritura deshabilitadas. No hay una base de datos ficticia ni semillas en producción.

## 2. Conectar Supabase

1. Crea un proyecto en Supabase, por ejemplo `siempre`, dentro de la organización que elijas.
2. Copia `.env.example` como `.env.local` (en Windows PowerShell: `Copy-Item .env.example .env.local`).
3. Desde la sección Connect / API Keys de tu proyecto, completa:

```env
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

   No uses la clave secreta ni service_role en el frontend. También funciona una clave anon legacy si la colocas en la misma variable.
4. En un proyecto nuevo, ejecuta los archivos completos de `supabase/migrations/` en orden, una vez cada uno. Si ya aplicaste `202612290001_initial.sql`, ejecuta solo `202612290002_places_and_favorites.sql`. Puedes usar el SQL Editor o `supabase db push` en un proyecto enlazado a la CLI.
5. En el panel de Supabase, abre **Authentication → Sign In / Providers → Email**. Mantén habilitado el proveedor, desactiva **Confirm email** y guarda. Supabase abrirá una sesión al crear una cuenta nueva, sin enviar un correo de confirmación.
6. En **Authentication → URL Configuration**, establece `http://localhost:3000` como Site URL en desarrollo y `http://localhost:3000/auth/callback` como Redirect URL. En producción, registra el dominio HTTPS y su callback.
7. Reinicia `npm run dev`. En un entorno de pruebas, crea una cuenta desde `/login`. Al terminar el registro, se abrirá el álbum con la biblioteca vacía.

## Arquitectura modular / feature-first

```text
src/
  app/                            # rutas Next, layouts, callback de Auth, CSS global
    (memories)/
      albumes/[id]/
      linea-del-tiempo/
      favoritos/
      lugares/
      perfil/
    auth/callback/
    login/
  modules/
    auth/                         # sesión, login y registro
      api/
      components/
      pages/
    dashboard/                    # inicio editorial
      pages/
    memories/                     # multimedia, metadatos y visor
      api/                        # lecturas servidor y mutaciones cliente
      components/
      lib/                        # modelo, fechas, validación
    timeline/                     # filtros, agrupación cronológica
      components/
      lib/
      pages/
    albums/pages/
    groups/                       # operaciones y componentes de álbumes
      api/
      components/
    favorites/                    # favoritos de recuerdos, álbumes y lugares
    places/                       # lugares guardados y sugerencias de ubicación
    settings/
      components/
      pages/
  shared/
    components/
      ui/                         # shadcn/ui: primitivas reutilizables
      layout/                     # navegación común
    lib/                          # cn + utilidades independientes del negocio
    supabase/                     # clientes, configuración y tipos PostgreSQL
  middleware.ts                   # renovación de sesión
supabase/migrations/
public/demo/                      # imágenes de muestra optimizadas
tests/
docs/
```

App Router define las rutas y delega la composición a los módulos. `groups` concentra las operaciones y componentes reutilizados por las vistas de álbumes. Los módulos consumen servicios públicos de otros módulos cuando existe una relación de dominio.

### Añadir componentes shadcn/ui

La CLI ya tiene los alias de `shared` definidos. Ejemplo:

```bash
npx shadcn@latest add checkbox dropdown-menu sheet
```

Las primitivas iniciales adaptan los patrones de shadcn/ui New York y Radix. El menú móvil usa Sheet, instalado desde el registro oficial y adaptado a la utilidad `cn` y a los textos del proyecto. [Componentes de shadcn/ui](https://ui.shadcn.com/docs/components)

### Flujo de datos

- Lecturas: Server Components → `getLibrary()` (memoización por petición, sin caché persistente) → Supabase con cookies de sesión → DTOs con URLs firmadas temporales.
- Escrituras: componentes cliente → funciones de API de cada módulo → Supabase con clave pública y JWT → RLS → `router.refresh()`.
- Las cargas van directamente al bucket privado, no pasan por el servidor Next.js; se guarda un registro por archivo. Si falla la inserción del registro, se intenta limpiar el objeto. Si falla la asociación al grupo después de guardar, se informa sin volver a subir el archivo.
- El límite inicial es 50 MB por archivo (sin streaming de carga). Las imágenes HEIC/HEIF conservan sus bytes originales y generan en el navegador una copia JPEG de hasta 2048 px en el lado más largo para el visor y las galerías. Ambas se guardan en el bucket privado. Captura, lugar e historia son campos editables manualmente.
- La tabla relacional `group_members` permite incluir el mismo recuerdo en varios álbumes sin duplicar el objeto. Las llaves foráneas compuestas limitan las asociaciones a datos de la misma cuenta.
- La migración de lugares crea un lugar por nombre y cuenta a partir de las ubicaciones existentes. Puedes crear lugares desde su página y seleccionarlos al añadir o editar recuerdos. El corazón guarda fotos, videos, álbumes y lugares en Favoritos.

### Seguridad y datos

```text
auth.users
  ├── places (1:N) ── memories (1:N)
  ├── memories (1:N)
  └── memory_groups (1:N)
         └── group_members (N:M) ── memories
Storage / memories/{user_id}/{memory_id}/original
```

Las tablas tienen RLS. El usuario no puede leer ni escribir filas de otros usuarios. El bucket no es público y el primer segmento de cada ruta debe coincidir con el usuario autenticado. Las URLs firmadas son válidas durante una hora; quien obtenga una URL firmada puede usarla durante esa ventana. No se almacenan en la base de datos. No se implementa compartir álbumes públicamente ni invitaciones en esta base.

### Comprobaciones

```bash
npm run typecheck
npm test
npm run build
npm start
```

Prueba también con dos cuentas de prueba de Supabase según `docs/pruebas-supabase.md`.

### Publicación

Sube el contenido de esta carpeta a un repositorio nuevo (p. ej., `siempre-web`). Puedes conectar GitHub a Vercel, configurar las dos variables de entorno y registrar las URLs de Auth del dominio definitivo. Nunca subas `.env.local`.

## Alcance y próximos pasos

La aplicación incluye registro e inicio de sesión, perfil, carga múltiple, historias, álbumes, cronología, fotolibro, creación de lugares y favoritos de fotos, videos, álbumes y lugares.

Pendientes para producción: pruebas de integración RLS/Storage en tu proyecto; recuperación de contraseña; carga reanudable TUS para videos grandes; miniaturas y procesamiento de medios; lectura EXIF; mapa con geocodificación; compartir con permisos; paginación de UI y consultas por vista (la base obtiene la biblioteca en lotes y firma sus URLs); reintentos/reconciliación de archivos huérfanos si ocurre un fallo entre Storage y DB; política de respaldo y eliminación de cuenta. Las fotografías de la muestra son las que entregó Stitch. Las cuentas reales comienzan vacías. La portada de cada álbum usa su recuerdo más reciente.
