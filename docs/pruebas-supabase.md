# Validación de integración (requiere un proyecto Supabase)

Después de ejecutar las migraciones, usa dos cuentas de prueba, A y B, en navegadores o perfiles separados.

1. A crea dos álbumes y un lugar. Sube un JPG y un MP4 de prueba. Selecciona el lugar al subir uno de los recuerdos y comprueba que aparece en Lugares y en la cronología. Revisa que los objetos se guardan en el bucket privado bajo el UUID de A.
2. A añade la misma foto a ambos álbumes desde el visor. Comprueba que hay un solo original en Storage. Marca como favoritos la foto, el video, un álbum y el lugar. Refresca Favoritos y verifica que aparecen los cuatro. Quita uno y comprueba que desaparece.
3. B inicia sesión. No debe ver datos de A. En el SQL Editor (rol administrador) localiza los IDs de las filas para poder ensayar accesos deliberados desde un cliente autenticado como B.
4. Con un cliente autenticado **como B** (no SQL Editor ni service_role), intenta consultar, editar y borrar una fila de A. Consulta vacía y ninguna modificación. Intenta insertar una membresía con grupo de B y recuerdo de A; debe fallar. Intenta subir y solicitar URL firmada para una ruta que empieza por el UUID de A; debe fallar.
5. Abre la URL pública convencional del objeto sin autenticación; debe fallar. Una URL firmada válida sí funciona como token de acceso temporal; no la compartas.
6. A elimina uno de los álbumes. El recuerdo y su asociación con el segundo álbum siguen disponibles. Al eliminar el recuerdo desaparecen el objeto y sus relaciones.
7. Sube una foto `.HEIC` y comprueba que se ve en la galería y en el visor. Para ese recuerdo, el bucket privado debe contener `original` y `preview.jpg`. Comprueba que al eliminar el recuerdo desaparecen ambos objetos. Prueba también archivos no admitidos y >50 MB. Deben rechazarse.
8. Confirma que cerrar sesión devuelve a login y que abrir una ruta protegida sin sesión redirige a login.

No ejecutar estas pruebas sobre datos personales reales. Documentar el resultado antes de publicar.
