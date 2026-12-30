# Constelaciones en Universo

## Experiencia

`/constelaciones` muestra las constelaciones accesibles y permite crear una con nombre, descripción y foto opcional. La cuenta comienza con la lista vacía. Las rutas `/constelaciones/[constellationId]` contienen su inicio, línea del tiempo, álbumes, lugares, favoritos y configuración. La ruta identifica el contexto, por lo que dos pestañas pueden abrir constelaciones distintas.

La persona que crea una constelación conserva la administración. Cada cuenta invitada puede consultar y aportar con su propia sesión. Si alguien sale o se le retira el acceso, su autoría y sus aportaciones se conservan. Eliminar una constelación la retira de la aplicación y corta su acceso. Las filas y los objetos se conservan para recuperación administrativa.

## Datos y permisos

| Operación | Creador | Persona invitada |
| --- | --- | --- |
| Ver los recuerdos y la portada | Sí | Sí |
| Guardar recuerdos, álbumes y lugares | Sí | Sí |
| Editar o retirar recuerdos, álbumes y vínculos | Todos | Aportaciones propias |
| Marcar favoritos | Propios | Propios |
| Editar nombre, descripción y portada, invitar, retirar acceso y eliminar la constelación | Sí | — |
| Salir de la constelación | — | Sí |

`spaces` almacena las constelaciones y su creador. `space_members` conserva el acceso de cada cuenta como registro interno. La aceptación y revocación se serializan con un bloqueo por constelación. PostgreSQL comprueba el tope de cinco personas en el momento de aceptar, contando al creador. Los accesos de lectura otorgados con `003` y `004` conservan su alcance anterior si ya existían.

Recuerdos, grupos, lugares y favoritos usan `space_id`. Las claves compuestas impiden asociarlos entre constelaciones. `memory_assets` permite reutilizar el original al copiar un recuerdo con autorización. Las portadas JPG, PNG y WebP se guardan en `constellation-covers` con un máximo de 5 MB. Una foto HEIC se convierte en el navegador para usarla como portada. El bucket de recuerdos conserva el original HEIC y su vista previa.

Las URLs de archivos que emite Universo duran cinco minutos. Retirar el acceso corta solicitudes nuevas. Las URLs de archivos ya firmadas siguen disponibles hasta su vencimiento en Storage. La sustitución o retirada de una portada oculta el objeto anterior y conserva sus bytes para una futura purga autorizada. [Control de acceso de Supabase Storage](https://supabase.com/docs/guides/storage/security/access-control)

## Invitaciones

Cada enlace concede acceso a una persona. Permanece disponible hasta su uso o anulación, incluso si la constelación se llena y luego vuelve a tener lugar. Una invitación vinculada a un correo exige el enlace y una cuenta con esa dirección. Se entrega desde la aplicación de correo del creador por medio de un mensaje preparado, o se copia y se comparte por otro canal. La entrega se confirma y realiza en el cliente de correo. La base conserva el hash del token y el navegador usa una cookie HttpOnly de sesión para llevarlo a través del inicio de sesión.

## Migración y recuperación

1. En un entorno nuevo aplica las migraciones en orden. En uno existente comprueba el historial y aplica solo las pendientes. Antes de migrar un entorno real registra recuentos, rutas de objetos y políticas, guarda un respaldo y reproduce el cambio en un entorno aislado. Coordina `005` con la versión de la aplicación que usa las rutas nuevas.
2. `005` detiene la creación de espacios personales automáticos y convierte cada espacio personal con contenido en una constelación **Mis recuerdos**, accesible inicialmente a su titular. Conserva los identificadores, archivos, relaciones y favoritos. Los contenedores automáticos vacíos quedan ocultos. Los enlaces anteriores que ya vencieron se anulan. Los ya usados quedan consumidos.
3. Si una constelación activa ya supera las cinco personas, `005` se revierte para que el responsable revise ese acceso antes de repetir. Cada archivo de migración es una transacción independiente. Después de publicar, ante un fallo corrige hacia adelante o restaura el respaldo en una instancia aislada antes de plantear la restauración del entorno activo. Mantén el bucket privado durante la recuperación.
4. `006` convierte las colecciones antiguas en álbumes con los mismos IDs, relaciones y favoritos. Las rutas antiguas dentro de una constelación llevan al álbum equivalente.

Consulta [la guía de integración](pruebas-supabase.md) para verificar las cuentas, los enlaces, la navegación y Storage antes de publicar.
