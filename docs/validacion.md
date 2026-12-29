# Validación de la base

- Instalación de dependencias: correcta.
- TypeScript estricto: correcto.
- Pruebas unitarias: fecha, validación de formatos y tamaño y búsqueda: 4/4.
- Build Next.js de producción: correcto.
- Navegación en modo muestra probada en Chromium: inicio, línea del tiempo, álbumes, detalle de álbum, colecciones, lugares, favoritos y perfil.
- Interacciones de muestra: apertura/cierre de los diálogos de alta y visualización, filtros de búsqueda, pestaña de fotolibro.
- Escritorio 1440 px y móvil 390 px: sin desbordamiento horizontal de la página; no se detectaron errores JavaScript en la prueba.
- No se verificaron las acciones que requieren datos reales, SMTP, Auth o las políticas de Supabase contra una instancia desplegada. Véase `pruebas-supabase.md`.

Las primitivas UI fueron adaptadas manualmente porque la CLI de shadcn no pudo descargar el registro. La CLI queda configurada para futuras incorporaciones.
