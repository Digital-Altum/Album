---
name: "Universo — Santuario Digital de Memorias"
description: "Sistema de diseño editorial, íntimo y atemporal para preservar recuerdos personales en fotografía, video y escritura."
---

## Overview

**Universo** es un santuario digital personal para preservar recuerdos significativos: fotografías, videos, álbumes, colecciones y relatos escritos. Combina la intimidad de un diario manuscrito, la elegancia de un libro de fotografía de mesa y la claridad de una galería contemporánea.

El estilo visual es **editorial, nostálgico, íntimo, cinematográfico y minimalista**. Las fotografías y los videos son siempre los protagonistas absolutos; la interfaz retrocede con generosos espacios en blanco, tipografía serif expresiva, superficies cálidas de papel marfil y lino, y detalles sutiles sin ruido visual.

### Do's and Don'ts
- **Do:** Usar amplios márgenes, composiciones editoriales asimétricas y jerarquía tipográfica clara entre `Instrument Serif` e `Inter`.
- **Do:** Tratar cada fotografía con bordes limpios, esquinas suaves y pies de foto discretos.
- **Do:** Redactar todo el texto visible de la interfaz en español natural, cálido y cercano.
- **Don't:** Usar gradientes llamativos, glassmorphism (`backdrop-blur`), tarjetas genéricas de dashboard, insignias innecesarias o contadores numéricos agresivos.
- **Don't:** Encapsular fotografías en múltiples bordes o sombras pesadas.

## Colors

La paleta parte de tonos cálidos de papel y tinta orgánica: marfil cálido (`#FAF8F5`) como lienzo principal, lino suave (`#F2EFE9`) para superficies secundarias, carbón profundo (`#282622`) para la lectura, gris cálido (`#817970`) para metadatos, terracota apagado (`#B96F56`) como acento emocional principal y verde salvia (`#8E9B85`) como acento complementario.

Para garantizar legibilidad WCAG AA en botones y texto interactivo, los roles `primary` y `secondary` utilizan tonos profundos derivados de la terracota y la salvia, mientras que los hexadecimales exactos de marca permanecen disponibles como tokens nominales.

```yaml
colors:
  ivory: "#FAF8F5"
  linen: "#F2EFE9"
  charcoal: "#282622"
  warm-gray: "#817970"
  terracotta: "#B96F56"
  sage: "#8E9B85"
  light:
    primary: "#8B4A34"
    on-primary: "#FFFFFF"
    primary-container: "#F6DDD6"
    on-primary-container: "#55200D"
    secondary: "#56624F"
    on-secondary: "#FFFFFF"
    secondary-container: "#E8F5DC"
    on-secondary-container: "#283423"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FAF8F5"
    on-background: "#282622"
    surface: "#FAF8F5"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F2EFE9"
    surface-container: "#EAE6DF"
    surface-container-high: "#E2DDD5"
    on-surface: "#282622"
    on-surface-variant: "#635C54"
    outline: "#817970"
    outline-variant: "#DFD9D0"
    inverse-surface: "#282622"
    inverse-on-surface: "#FAF8F5"
    scrim: "#282622"
  dark:
    primary: "#FFB59D"
    on-primary: "#55200D"
    primary-container: "#713621"
    on-primary-container: "#FFDBD0"
    secondary: "#BDCBB3"
    on-secondary: "#283423"
    secondary-container: "#3E4A38"
    on-secondary-container: "#D9E7CE"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#1B1917"
    on-background: "#F2EFE9"
    surface: "#1B1917"
    surface-container-lowest: "#141210"
    surface-container-low: "#24211E"
    surface-container: "#2B2824"
    surface-container-high: "#35312C"
    on-surface: "#F2EFE9"
    on-surface-variant: "#B5ACA3"
    outline: "#8E867D"
    outline-variant: "#45403A"
    inverse-surface: "#FAF8F5"
    inverse-on-surface: "#282622"
    scrim: "#000000"
```

## Typography

La jerarquía tipográfica combina **Instrument Serif** para títulos editoriales, nombres de álbumes y encabezados de sección —aportando calidez literaria y atemporalidad— con **Inter** para navegación, metadatos, fechas y relatos de lectura cómoda.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Serif"
    fontSize: 56px
    fontWeight: 400
    lineHeight: 62px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 38px
    letterSpacing: -0.25px
  display-md:
    fontFamily: "Instrument Serif"
    fontSize: 42px
    fontWeight: 400
    lineHeight: 48px
    letterSpacing: -0.4px
  display-md-mobile:
    fontFamily: "Instrument Serif"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 34px
    letterSpacing: -0.2px
  headline-lg:
    fontFamily: "Instrument Serif"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Instrument Serif"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 30px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.3px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
```

## Layout & Spacing

El diseño utiliza una **cuadrícula editorial fluida con ancho máximo contenido** (`1360px` sobre lienzo de `1440px` en escritorio, y fluido con márgenes de `20px` en móvil de `390px`). El espaciado sigue una escala base de `4px` y `8px` con generosos respiraderos verticales entre capítulos narrativos.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 56px
  page-margin: 40px
  page-margin-mobile: 20px
```

## Elevation & Depth

La profundidad se construye mediante **capas tonales** sobre papel (`surface` `#FAF8F5` → `surface-container-low` `#F2EFE9` → `surface-container-lowest` `#FFFFFF`) y **líneas sutiles** (`outline-variant` `#DFD9D0`). Las fotografías descansan directamente sobre el lienzo o enmarcadas por un sutil pasepartú, evitando sombras dramáticas o efectos de cristal esmerilado.

## Shapes

Los radios son suaves y contenidos, inspirados en esquinas de papel fotográfico y encuadernación artesanal.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

El movimiento es sereno, orgánico y nunca estridente. Las imágenes responden al cursor con un leve acercamiento casi imperceptible y las transiciones de estado fluyen con suavidad.

```yaml
motion:
  state-change:
    duration: 180ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 300ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  image-hover:
    duration: 500ms
    delay: 0ms
    timingFunction: cubic-bezier(0.25, 0.1, 0.25, 1)
```

## Voice & Content Strategy

- **Tono:** Íntimo, sereno, evocador y cálido en español. Habla en primera o segunda persona cercana (*"Buenos días, Sofía"*, *"En un día como hoy"*, *"Añadir recuerdos"*).
- **Capitalización:** Tipo oración (*sentence case*) en botones, etiquetas, menús y títulos (*"Mis álbumes"*, *"Viaje a Cusco"*).
- **Terminología:** Usar siempre *recuerdos* (en lugar de "archivos" o "elementos"), *álbumes*, *colecciones*, *lugares* y *favoritos*.
- **Fechas y cifras:** Formato editorial en español (*"14 de octubre de 2024"*, *"Octubre 2024"*, *"24 fotografías · 2 videos"*).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
