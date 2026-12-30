# Constelaciones en Universo

## Experiencia

`/constelaciones` muestra las constelaciones accesibles y permite crear una con nombre, descripción y foto opcional. La cuenta comienza con la lista vacía. Las rutas `/constelaciones/[constellationId]` contienen su inicio, recuerdos, álbumes, favoritos y configuración. La ruta identifica el contexto, por lo que dos pestañas pueden abrir constelaciones distintas.

La persona que crea una constelación conserva la administración. Cada cuenta invitada puede consultar y aportar con su propia sesión. Si alguien sale o se le retira el acceso, su autoría y sus aportaciones se conservan. Eliminar una constelación la retira de la aplicación y corta su acceso. Las filas y los objetos se conservan para recuperación administrativa.

## Datos y permisos

| Operación                                                                                | Creador | Persona invitada     |
| ---------------------------------------------------------------------------------------- | ------- | -------------------- |
| Ver los recuerdos y la portada                                                           | Sí      | Sí                   |
| Guardar recuerdos y álbumes                                                              | Sí      | Sí                   |
| Editar o retirar recuerdos, álbumes y vínculos                                           | Todos   | Aportaciones propias |
| Marcar favoritos                                                                         | Propios | Propios              |
| Editar nombre, descripción y portada, invitar, retirar acceso y eliminar la constelación | Sí      | —                    |
| Salir de la constelación                                                                 | —       | Sí                   |

`spaces` almacena las constelaciones y su creador. `space_members` conserva el acceso de cada cuenta como registro interno. La aceptación y revocación se serializan con un bloqueo por constelación. PostgreSQL comprueba el tope de cinco personas en el momento de aceptar, contando al creador. Los accesos de lectura otorgados con `003` y `004` conservan su alcance anterior si ya existían.

Recuerdos, grupos, lugares y favoritos usan `space_id`. Las claves compuestas impiden asociarlos entre constelaciones. `memory_assets` permite reutilizar el original al copiar un recuerdo con autorización. Las portadas JPG, PNG y WebP se guardan en `constellation-covers` con un máximo de 5 MB. Una foto HEIC se convierte en el navegador para usarla como portada. El bucket de recuerdos conserva el original HEIC y su vista previa.

Las URLs de archivos que emite Universo duran cinco minutos. Retirar el acceso corta solicitudes nuevas. Las URLs de archivos ya firmadas siguen disponibles hasta su vencimiento en Storage. La sustitución o retirada de una portada oculta el objeto anterior y conserva sus bytes para una futura purga autorizada. [Control de acceso de Supabase Storage](https://supabase.com/docs/guides/storage/security/access-control)

## Invitaciones

El creador introduce el correo de una cuenta existente y pulsa **Enviar invitación**. La persona la encuentra en **Solicitudes**. PostgreSQL comprueba el identificador y el correo de la cuenta y concede acceso solo al aceptar. Para invitar a alguien que todavía no tiene cuenta, se puede generar y copiar un enlace de un solo uso. La base conserva el hash del enlace y una cookie HttpOnly mantiene el token durante el inicio de sesión.

## Migración y recuperación

1. En un entorno nuevo aplica las migraciones en orden. En uno existente comprueba el historial y aplica solo las pendientes. Antes de migrar un entorno real registra recuentos, rutas de objetos y políticas, guarda un respaldo y reproduce el cambio en un entorno aislado. Coordina `005` con la versión de la aplicación que usa las rutas nuevas.
2. `005` detiene la creación de espacios personales automáticos y convierte cada espacio personal con contenido en una constelación **Mis recuerdos**, accesible inicialmente a su titular. Conserva los identificadores, archivos, relaciones y favoritos. Los contenedores automáticos vacíos quedan ocultos. Los enlaces anteriores que ya vencieron se anulan. Los ya usados quedan consumidos.
3. Si una constelación activa ya supera las cinco personas, `005` se revierte para que el responsable revise ese acceso antes de repetir. Cada archivo de migración es una transacción independiente. Después de publicar, ante un fallo corrige hacia adelante o restaura el respaldo en una instancia aislada antes de plantear la restauración del entorno activo. Mantén el bucket privado durante la recuperación.
4. `006` convierte las colecciones antiguas en álbumes con los mismos IDs, relaciones y favoritos. Las rutas antiguas dentro de una constelación llevan al álbum equivalente.
5. `012` añade las solicitudes internas y conserva los enlaces emitidos. `013` añade consultas acotadas para las portadas de álbumes, favoritos y recuerdos de aniversario. Las antiguas rutas de Lugares y Línea del tiempo redirigen y los registros previos se conservan en la base.

Consulta [la guía de integración](pruebas-supabase.md) para verificar las cuentas, los enlaces, la navegación y Storage antes de publicar.
