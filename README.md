# Universo — álbum digital privado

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

1. Crea un proyecto en Supabase, por ejemplo `universo`, dentro de la organización que elijas.
2. Copia `.env.example` como `.env.local` (en Windows PowerShell: `Copy-Item .env.example .env.local`).
3. Desde la sección Connect / API Keys de tu proyecto, completa:

```env
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

No uses la clave secreta ni service_role en el frontend. También funciona una clave anon legacy si la colocas en la misma variable. 4. En un proyecto de pruebas nuevo, aplica las migraciones de `supabase/migrations/` en orden. En una instalación existente comprueba el historial y aplica solo las que falten. Coordina el código con [las migraciones de Constelaciones](docs/constelaciones.md). 5. En el panel de Supabase, abre **Authentication → Sign In / Providers → Email**. Mantén habilitado el proveedor, desactiva **Confirm email** y guarda. Supabase abrirá una sesión al crear una cuenta nueva, sin enviar un correo de confirmación. 6. En **Authentication → URL Configuration**, establece `http://localhost:3000` como Site URL en desarrollo y `http://localhost:3000/auth/callback` como Redirect URL. En producción, registra el dominio HTTPS y su callback. 7. Reinicia `npm run dev`. En un entorno de pruebas, crea una cuenta desde `/login`. Al iniciar verás **Mis constelaciones**. Crea una con nombre, descripción y foto opcional para abrir su biblioteca.

## Arquitectura modular / feature-first

```text
src/
  app/                            # rutas Next, layouts, callback de Auth, CSS global
    (memories)/
      constelaciones/
        [constellationId]/       # inicio, biblioteca y configuración de esa constelación
          albumes/[id]/
          linea-del-tiempo/
          favoritos/
          lugares/
          planes/
          pizarras/[boardId]/
          diario/[entryId]/
          capsulas/[capsuleId]/
          configuracion/
      perfil/
    auth/callback/
    invitaciones/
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
    constellations/               # lista, portadas, administración e invitaciones
    groups/                       # operaciones y vistas de álbumes
      api/
      components/
    favorites/                    # favoritos privados por cuenta y espacio
    places/                       # mapa, territorios y visitas
    plans/                        # lista de deseos, ruleta e historial
    whiteboards/                  # editor, persistencia y colaboración
    journal/                      # entradas y comentarios
    time-capsules/                # sellado, destinatarios y apertura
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

App Router define las rutas y delega la composición a los módulos. `groups` concentra las operaciones y componentes de los álbumes. Los módulos consumen servicios públicos de otros módulos cuando existe una relación de dominio.

### Añadir componentes shadcn/ui

La CLI ya tiene los alias de `shared` definidos. Ejemplo:

```bash
npx shadcn@latest add checkbox dropdown-menu sheet
```

Las primitivas iniciales adaptan los patrones de shadcn/ui New York y Radix. El menú móvil usa Sheet, instalado desde el registro oficial y adaptado a la utilidad `cn` y a los textos del proyecto. [Componentes de shadcn/ui](https://ui.shadcn.com/docs/components)

### Flujo de datos

- Las lecturas obtienen el espacio activo validado por el servidor. `getLibrary()` se memoiza por petición y genera URLs firmadas temporales. Las mutaciones envían el identificador del espacio, y Supabase valida el permiso de la sesión con RLS o mediante una función autorizada.
- Las cargas reservan una ruta y envían el archivo directamente al bucket privado. Una función confirma el recuerdo y su vínculo al álbum en una transacción. Si falla, la aplicación intenta cancelar la reserva y limpiar la carga pendiente.
- El límite inicial es 50 MB por archivo (sin streaming de carga). Las imágenes HEIC/HEIF conservan sus bytes originales y generan en el navegador una copia JPEG de hasta 2048 px en el lado más largo para el visor y las galerías. Ambas se guardan en el bucket privado. Captura, lugar e historia son campos editables manualmente.
- Las claves compuestas de `group_members` limitan las asociaciones al mismo espacio. Copiar un recuerdo a otro espacio crea otra ficha que referencia el mismo archivo.
- Puedes crear lugares desde su página o al añadir un recuerdo. El catálogo se comparte dentro del espacio. Los favoritos de recuerdos, álbumes y lugares pertenecen a cada persona.

### Seguridad y datos

```text
auth.users ── spaces ── space_members ── auth.users
               ├── space_invitations
               ├── places ── memories ── memory_assets
               └── memory_groups ── group_members ── memories
Storage / memories/{autor_de_la_carga}/{id_de_la_carga}/original
```

Todo el contenido pertenece a una constelación privada. Su creador puede invitar hasta cuatro personas más mediante enlaces de un uso que se mantienen activos hasta que alguien los use o el creador los anule. Universo puede preparar un mensaje en el cliente de correo o copiar un enlace para compartir por otro medio. Los buckets de recuerdos y portadas son privados y Universo firma sus enlaces de lectura por cinco minutos. Consulta [Constelaciones](docs/constelaciones.md) para ver los permisos y la migración.

### Comprobaciones

```bash
npm run typecheck
npm test
npm run build
npm start
```

En Supabase local, ejecuta `tests/constellations.sql` desde una sesión PostgreSQL administrativa. La prueba cambia a `authenticated` para comprobar RLS y revierte la transacción de prueba al terminar. Repite los flujos desde el navegador según [las pruebas de integración](docs/pruebas-supabase.md).

### Publicación

En Cloudflare Workers, conecta el Worker `album` al repositorio `Album` y a su rama de producción. En **Settings → Builds** usa estos comandos.

| Campo de Cloudflare | Valor            |
| ------------------- | ---------------- |
| Build command       | Dejar vacío      |
| Deploy command      | `npm run deploy` |

El script `deploy` compila Next.js, genera `.open-next/worker.js` y publica ese artefacto. Deja vacío **Build command** para compilar una sola vez. `wrangler.jsonc` declara el nombre `album` tanto para el Worker como para su referencia interna `WORKER_SELF_REFERENCE`. [Configuración de Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)

En **Settings → Builds → Build variables and secrets**, configura `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` para que Next.js las incorpore al compilar. Registra también las URLs de Auth del dominio definitivo y mantén los archivos `.env` y `.dev.vars` locales fuera de Git.

## Alcance y próximos pasos

La aplicación incluye registro, perfil, recuerdos multimedia, álbumes, cronología, fotolibro y favoritos. Dentro de cada constelación también están:

- **Planes** con categorías, presupuesto, filtros y ruleta. Las visitas pueden vincular lugares, recuerdos y álbumes.
- **Lugares** con marcadores, límites territoriales y estados visitado y pendiente. El mapa de calles y la búsqueda de direcciones se habilitan con claves opcionales. [Datos, proveedores y configuración](docs/mapa.md)
- **Pizarras** con dibujo, texto, revisiones por elemento y autoría. El editor admite punteros táctiles y lápices compatibles. También exporta PNG y puede guardar la exportación como recuerdo.
- **Diario y cápsulas** con relatos, comentarios y archivos privados. Una cápsula sellada conserva sus destinatarios y fecha. El servidor autoriza su apertura y sus archivos.

Las pruebas locales de integración usan Auth, PostgreSQL, Storage y Realtime de Supabase. El envío de invitaciones se realiza en la aplicación de correo. Quedan pendientes el despliegue, la recuperación de contraseña, las cargas reanudables, la lectura EXIF y la política de respaldo, purga y eliminación de cuenta. [Guía de verificación](docs/pruebas-supabase.md)
