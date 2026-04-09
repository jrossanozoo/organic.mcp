---
title: Ciclo de vida de entidades y componentes
description: Como ubicar reglas de negocio en metodos de entidad, detalles, items y componentes dentro de Dragon2028.
tags: [dragon2028, best-practices, entidades, componentes, detalles, votacion, foxpro]
version: 1.0.0
---

# Ciclo de vida de entidades y componentes en Dragon2028

## Metodos principales de entidad

- Las operaciones basicas de la entidad incluyen `Nuevo()`, `Modificar()`, `Anular()`, `Eliminar()`, `Cancelar()`, `Grabar()` y `Validar()`.
- Para enganchar reglas antes o despues de una operacion, revisar `AntesDeGrabar()`, `AntesDeAnular()`, `DespuesDeGrabar()` y `DespuesDeAnular()`.
- `CargaManual()` permite saber si la entidad esta en modo edicion/manual y es una referencia importante para calculos o validaciones interactivos.

## Donde implementar reglas

- Si la especializacion `ent_...` ya tiene el metodo, agregar la regla ahi.
- Si el metodo existe solo en `din_...` o en `entidad.prg`, crear el override en la clase editable.
- Al crear el override, conservar el contrato del metodo y llamar a `Dodefault( parametro1, parametro2, ... )` cuando el metodo reciba parametros.
- No mover estas reglas a generado, salvo lectura diagnostica del flujo actual.

## Detalles e items

- Los detalles son colecciones y sus items heredan de `itemactivo.prg`.
- Los nombres de las propiedades de detalle vienen del ADN y deben respetarse.
- En una factura, por ejemplo, pueden existir detalles como articulos y valores; el item actual se trabaja desde `oItem`.
- Cuando varias instrucciones operan sobre el mismo objeto, usar `with/endwith` para mantener claridad y coherencia con Visual FoxPro.

## Componentes

- Los componentes encapsulan logica especifica como stock, valores, impuestos o especializaciones por tipo de valor.
- Un componente puede tener su propio detalle interno, por ejemplo cupones, cheques o impuestos.
- Antes de cambiar un componente, identificar las referencias inyectadas: entidad principal, entidad padre y detalle padre.

## Votacion de estados

- La posibilidad de `Nuevo`, `Modificar`, `Anular`, `Eliminar`, `Grabar` o `Cancelar` puede estar controlada por la votacion de componentes.
- Revisar la familia `votarCambioEstadoNUEVO`, `votarCambioEstadoMODIFICAR`, `votarCambioEstadoANULAR`, `votarCambioEstadoELIMINAR`, `votarCambioEstadoGRABAR` y `votarCambioEstadoCANCELAR`.
- Si una operacion no se permite, no asumir que el problema esta en la entidad principal; puede estar en un componente asociado al item o al detalle.