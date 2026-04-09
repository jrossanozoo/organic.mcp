---
title: Modelo de workspace y solucion Dragon2028
description: Como interpretar soluciones .vfpsln, proyectos .vfpproj y dependencias entre soluciones Dragon2028.
tags: [dragon2028, workspace, vfpsln, vfpproj, architecture]
version: 1.0.0
---

# Modelo de workspace Dragon2028

## Estructura base

Las soluciones viven al mismo nivel de carpetas.

```text
base/
|-- Organic.Core/
|-- Organic.Drawing/
|-- Organic.Generator/
|-- Organic.Feline/
|-- Organic.Dragonfish/
`-- Organic.ZL/
```

Cada carpeta de solucion contiene un `.vfpsln` y, como minimo, un proyecto principal en `Organic.BusinessLogic`.

## Proyectos de una solucion final

Una solucion final puede incluir proyectos como:

- `Organic.Generated`
- `Organic.Hooks`
- `Organic.BusinessLogic`
- `Organic.Tests`
- `Organic.Mocks`

El proyecto principal para reglas de negocio es el `.vfpproj` dentro de `Organic.BusinessLogic`.

## Referencias entre soluciones

- `ProjectReference` resuelve proyectos internos de la misma solucion.
- `AppReference` resuelve soluciones hermanas al mismo nivel de carpetas.
- Desde una solucion final, las rutas relevantes para explorar negocio son:
  - `Organic.BusinessLogic` de la propia solucion.
  - `Organic.BusinessLogic` de `Organic.Core`.
  - `Organic.BusinessLogic` de `Organic.Drawing`.
  - `Organic.BusinessLogic` de `Organic.Generator` cuando haga falta entender generacion.
  - `Organic.BusinessLogic` de `Organic.Feline`.

## Restricciones de dependencias

- `Organic.Core` no depende de otros modulos.
- `Organic.Drawing` depende de `Organic.Core`.
- `Organic.Generator` depende de `Organic.Core` y `Organic.Drawing`.
- `Organic.Feline` depende de `Organic.Core` y `Organic.Drawing`, pero no consume directamente el codigo fuente de `Organic.Generator`.
- Los productos finales dependen de las capas base ya construidas.
- No se admiten referencias cruzadas inversas entre `Core`, `Drawing` y `Feline`.

## Implicancias para asistencia

- Si el problema es de reglas base, buscar primero en `Organic.Feline`.
- Si el problema es de servicio comun, buscar en `Organic.Core`.
- Si el problema es de acople UI-entidad o controlador, buscar en `Organic.Drawing`.
- Si el problema involucra codigo generado, localizar la definicion en `Organic.Generated` o en ADN/XML, pero no editar el `din_` resultante.
