# AGENTS.md — Universo

## Propósito

Universo es una aplicación web privada para conservar, organizar y compartir recuerdos mediante fotografías, videos, historias y experiencias. Su identidad es emocional, editorial, cálida, íntima y atemporal; no es una red social ni un gestor empresarial.

Todo el contenido pertenece a una **Constelación** privada. Cada persona utiliza su propia cuenta. Una constelación puede tener de una a cinco personas, contando a su creador. «Planes» se refiere a los deseos y actividades que se guardan dentro de una constelación. Las invitaciones dan acceso mediante un solo flujo, sin suscripciones ni niveles elegibles.

## Forma de trabajo

- Lee primero este archivo, el README, package.json, las migraciones y los módulos relacionados. El repositorio actual es la fuente de verdad; verifica versiones y funcionalidades antes de asumirlas.
- Conserva los cambios del usuario y la arquitectura existente. No reescribas ni reorganices masivamente el proyecto sin una razón demostrable.
- Implementa directamente en los archivos; evita entregar solo fragmentos o promesas.
- Trabaja por incrementos verificables. Antes de cambios complejos, explica brevemente el enfoque, riesgos y criterios de aceptación. Solicita aprobación antes de migraciones destructivas, cambios irreversibles, despliegues o acciones sobre producción. No bloquees cambios locales seguros por pedir aprobaciones innecesarias.
- No inventes datos reales, resultados de pruebas, servicios conectados, credenciales ni funcionalidades. Los datos de prueba deben estar aislados y claramente identificados.
- Consulta documentación oficial cuando necesites verificar APIs, versiones, límites o comportamiento de dependencias. No introduzcas dependencias sin evaluarlas.
- Al terminar, informa archivos relevantes, cambios, comprobaciones ejecutadas, limitaciones y próximos pasos. No ocultes errores.

## Stack

Mantén Next.js App Router, React, TypeScript estricto, Tailwind CSS, shadcn/ui, Supabase (Auth/PostgreSQL/Storage/Realtime cuando corresponda), Zod y Lucide React. Respeta el gestor de paquetes y lockfile existentes. No actualices versiones principales ni sustituyas infraestructura sin motivo y autorización cuando implique una migración significativa.

## Arquitectura Feature-First

```text
src/
  app/                       # rutas, layouts, loading, error, route handlers
  modules/
    auth/
    dashboard/
    memories/
    timeline/
    albums/
    groups/
    favorites/
    places/
    settings/
    constellations/          # lista, configuración e invitaciones
    plans/                   # lista de deseos y ruleta
    whiteboards/
    journal/
    time-capsules/
  shared/
    components/ui/           # componentes base shadcn
    components/layout/
    hooks/
    lib/
    supabase/                # configuración, clientes y tipos de BD
supabase/migrations/
tests/
docs/
```

La estructura representa el objetivo, no exige crear carpetas vacías. Los módulos pueden tener api, components, hooks, lib, pages, schemas, services, types o utils cuando exista una necesidad real.

- Las rutas de app/ delegan a los módulos; no agregues un router paralelo.
- Separa lógica de negocio, acceso a datos, validación y presentación. Evita servicios/repositorios redundantes que solo encapsulen una llamada.
- Mantén dependencias explícitas, APIs públicas de módulo cuando sean útiles, y evita ciclos. Shared no depende de módulos de negocio.
- Centraliza lógica repetida. Mantén la gestión de álbumes en `groups`.
- Server Components por defecto; Client Components solo para interactividad, APIs del navegador o necesidades justificadas. Nunca importes código server-only en el cliente.
- Tipos estrictos y validación Zod en los límites de entrada. Evita any, casts injustificados, suppressions y código muerto.
- Usa mecanismos comunes para errores, estados de carga y formularios, no múltiples implementaciones.

## UI, UX y diseño

Consulta los diseños exportados de Google Stitch y docs/diseno-stitch.md si existen. La referencia visual entregada por el usuario es prioritaria.

- shadcn/ui oficial: https://ui.shadcn.com/docs/components. Revisa los componentes existentes antes de añadir nuevos. Usa la CLI y components.json configurado; los componentes base viven en src/shared/components/ui/. Si alguno fue adaptado manualmente, alinéalo con su implementación oficial sin perder el diseño. No sobrescribas personalizaciones sin revisar el diff.
- Paleta: fondo #FAF8F5, superficies #F2EFE9, texto #282622, secundario #635C54, terracota #B96F56, primario accesible #8B4A34, salvia #8E9B85.
- Instrument Serif para títulos; Inter para navegación, formularios y metadatos.
- Fotografías protagonistas; composición editorial, espacios en blanco, bordes delicados, animaciones sutiles. Evita dashboards genéricos, textos de relleno y exceso de tarjetas.
- Interfaz en español natural. La entrada es «Mis constelaciones». Sitúa la navegación de contenido dentro de la constelación identificada por la ruta.
- Respeta la navegación horizontal y el logotipo de Universo. Adapta navegación, menús y formularios a escritorio, tablet y móvil.
- Incluye accesibilidad: teclado, foco visible, etiquetas, contraste, mensajes de error, reduced motion y objetivos táctiles adecuados.
- Toda acción visible debe funcionar, estar claramente deshabilitada con explicación o mantenerse fuera de la interfaz.

## Constelaciones y seguridad

- Reutiliza `spaces`, `space_members` y `space_invitations` para constelaciones y accesos internos. Las cuentas nuevas empiezan sin constelaciones.
- Cada entidad compartida se vincula al espacio efectivo y conserva su autor. Las relaciones entre entidades deben impedir referencias cruzadas entre espacios.
- La autorización efectiva reside en PostgreSQL/RLS, funciones autorizadas y Storage; jamás en filtros de frontend. Claves públicas con JWT; service_role solo en servidor cuando sea indispensable y con autorización explícita. No exponer secretos ni datos privados en logs.
- El creador administra datos, foto, invitaciones y personas con acceso. Las personas invitadas pueden aportar y gestionar sus aportaciones. PostgreSQL valida el tope de cinco cuentas en la aceptación transaccional.
- Las invitaciones usan tokens aleatorios de alta entropía, hash persistido, un uso y anulación. Permanecen activas hasta que se usan o se anulan. Verifica la coincidencia de cuenta si se vinculan a un correo.
- El contexto del espacio activo debe estar sincronizado entre rutas, consultas, mutaciones y cachés; incluir el identificador de espacio en claves de caché. Al cambiar de espacio, cancelar o invalidar consultas y no mostrar datos del anterior. El espacio recibido del cliente no prueba autorización.
- Buckets privados, rutas de objetos seguras, URLs firmadas de duración razonable y generación autorizada. Documenta la vigencia residual de una firma al retirar acceso.
- Respeta propiedad de archivos y metadatos; copiar/mover contenido entre espacios exige operación explícita y validación de permisos y relaciones. Nunca comparte contenido personal implícitamente.
- RLS en tablas, relaciones y Storage. Revisa grants, funciones SECURITY DEFINER (si se usan, restringe EXECUTE y fija search_path), canales Realtime privados y autorización de cada operación.
- Conserva datos existentes mediante migraciones incrementales: ampliar, rellenar, validar restricciones, cambiar lectores/escritores y posteriormente retirar compatibilidad cuando sea seguro.
- No ejecutes migraciones o borrados en producción sin autorización. Incluye estrategia de rollback/reconciliación y respaldo cuando corresponda.

## Datos multimedia, rendimiento y colaboración

- Originales en Storage, metadatos y relaciones en PostgreSQL. No guardar base64 de originales en las tablas ni duplicarlos por cada álbum.
- Usa paginación, consultas por vista, índices basados en consultas reales, miniaturas, lazy loading y cargas reanudables para archivos grandes cuando se implementen.
- Valida tamaño, tipo de archivo, entradas y autorización. Maneja fallos parciales entre Storage y DB, reintentos y limpieza de huérfanos.
- Mapas: usa datos geográficos reales; respeta licencias, atribución, límites y privacidad de proveedores. No inventes coordenadas o disponibilidad de APIs.
- Pizarras: carga el editor solo cuando haga falta. Usa Pointer Events, detecta capacidades del lápiz y no prometas presión/inclinación universal. Persiste trazos/objetos editables y miniaturas independientes; no persistir el lienzo completo en cada evento. Colaboración incremental con versiones, reconexión y manejo de conflictos.
- Cápsulas: el acceso por fecha debe verificarse en servidor/DB y también para archivos y URLs, no solo mediante apariencia visual.

## Calidad y definición de terminado

Para cada cambio, cuando corresponda:

1. Ejecuta los scripts existentes de typecheck, lint, test, format:check y build. Si alguno falta, indícalo y propón o implementa su configuración sin falsear el resultado. No desactives comprobaciones para pasar.
2. Comprueba estados vacío, cargando, error y éxito, así como escritorio y móvil. Prueba interacciones con navegador si está disponible.
3. Para cambios de acceso, prueba con usuario A, miembro B, usuario ajeno C y usuario revocado: lectura, escritura, relaciones, archivos, invitaciones y cambio de contexto. No uses service_role para simular estas pruebas de autorización.
4. Incluye migraciones versionadas, documentación y variables en .env.example sin secretos. Mantén tipos de BD sincronizados con el esquema efectivo.
5. Si no hay instancia real o credenciales de prueba, documenta lo que no se pudo verificar; no digas que una integración pasó sin haberla ejecutado.

No hagas commits, push ni despliegues sin que el usuario lo solicite o autorice. No borres cambios ajenos. Mantén el alcance solicitado y registra decisiones técnicas relevantes.
