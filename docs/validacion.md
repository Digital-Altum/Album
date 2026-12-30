# Validación local de Universo

- TypeScript estricto y compilación Next.js de producción completados. Las seis pruebas existentes pasaron.
- Se aplicaron las migraciones `001`–`011` a una instancia aislada. Los casos de conservación comprueban rutas privadas de archivos, relaciones y favoritos después de convertir colecciones en álbumes.
- Supabase local verificó invitaciones entre cuentas, el cupo de cinco personas, el aislamiento de cuentas ajenas, cargas JPEG, MP4 y HEIC y la revocación de acceso a nuevas URLs firmadas.
- Se verificaron la ruleta y su historial, los estados de lugares, un trazo recibido en tiempo real por otra cuenta, la autoría, los conflictos de edición, los comentarios y la apertura de cápsulas según la hora de la base de datos.
- En Chrome se cargó un HEIC desde el formulario, se abrió el menú móvil, se dibujó y exportó una pizarra como recuerdo y se comprobaron el mapa, los marcadores y la capa de provincias de Perú. El editor abrió sin desbordamiento horizontal a 390, 820 y 1600 px.
- Quedan por verificar el S Pen en un dispositivo físico, la búsqueda de direcciones con una clave del proveedor y el entorno de producción. [Guía de pruebas con Supabase](pruebas-supabase.md)
