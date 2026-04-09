---
title: Navegacion de workspace y puntos de extension
description: Guia para localizar reglas, distinguir codigo generado y extender soluciones Dragon2028 sin romper el framework.
tags: [dragon2028, best-practices, workspace, generated-code, hooks]
version: 1.0.0
---

# Navegacion y extension en Dragon2028

## Como ubicar una funcionalidad

1. Detectar la solucion actual por `.vfpsln`.
2. Ubicar el proyecto principal en `Organic.BusinessLogic`.
3. Revisar `ProjectReference` internos.
4. Revisar `AppReference` para resolver soluciones hermanas.
5. Buscar la regla primero en la solucion actual y luego en las soluciones base referenciadas.

## Como distinguir que se puede editar

- `Organic.BusinessLogic`: codigo editable principal.
- `Organic.Hooks`: punto de extension controlado.
- `Organic.Generated`: codigo generado, no editable manualmente.
- `Organic.Tests`: pruebas y soporte de calidad.
- `Organic.Mocks`: objetos dobles y soporte de pruebas.

## Definiciones y origen del generado

- En la etapa actual puede haber definiciones en DBF dentro de `adn`.
- El destino de evolucion es XML dentro de la misma rama de definiciones.
- Si no se encuentra XML, revisar DBF como origen de la definicion.

## Herencia de entidades

- Clase base comun: `entidad.prg`.
- Clase generada: `din_entidad...`.
- Clase especializada editable: `ent_...`.
- Si la regla es comun a varios productos, debe vivir en la solucion base adecuada.
- Si la regla es especifica de Dragonfish o ZL, debe vivir en la especializacion final.
- Si una regla corresponde a `Nuevo`, `Modificar`, `Anular`, `Eliminar`, `Validar` o a sus metodos `Antes/Despues`, debe implementarse en la clase editable y no en el generado.
- Si el metodo aun no existe en la especializacion, crear el override con `Dodefault( ... )` pasando todos los parametros del metodo original.
