---
title: Ciclo de vida de entidades y componentes
description: Como ubicar reglas de negocio en entidades, detalles, items y componentes dentro del framework Organic.
tags: [organic, best-practices, entidades, componentes, detalles, votacion, foxpro]
version: 1.0.0
---

# Ciclo de vida de entidades y componentes en Organic

## Metodos principales de entidad

- Las operaciones basicas mas importantes son `Nuevo()`, `Modificar()`, `Anular()`, `Eliminar()`, `Cancelar()`, `Grabar()` y `Validar()`.
- Para reglas previas y posteriores, revisar `AntesDeGrabar()`, `AntesDeAnular()`, `DespuesDeGrabar()` y `DespuesDeAnular()`.
- `CargaManual()` indica si la entidad esta en modo edicion/manual y debe considerarse cuando una regla depende de la interaccion del usuario.

## Donde implementar reglas

- Las reglas de negocio deben agregarse en la clase editable `ent_...` si el metodo ya existe ahi.
- Si el metodo solo existe en el generado o en `entidad.prg`, crear el override en la especializacion editable.
- El override debe conservar la firma y llamar a `Dodefault()` con los parametros que reciba.
- No editar el generado para agregar logica de negocio en estos metodos.

## Detalles e items

- Cada detalle es una coleccion y cada item hereda de `itemactivo.prg`.
- Los nombres de los detalles se toman del ADN.
- El item actual se opera mediante `oItem` y los bloques `with/endwith` son la forma correcta de trabajar varias asignaciones sobre el mismo objeto.

## Componentes y votacion

- Los componentes contienen reglas especializadas como stock, impuestos o valores.
- Pueden existir componentes especializados por subtipo, por ejemplo tarjeta o cheque dentro del flujo de valores.
- Las operaciones del comprobante pueden depender de la votacion de componentes por medio de `votarCambioEstadoNUEVO`, `votarCambioEstadoMODIFICAR`, `votarCambioEstadoANULAR`, `votarCambioEstadoELIMINAR`, `votarCambioEstadoGRABAR` y `votarCambioEstadoCANCELAR`.
- Antes de tocar una validacion o restriccion de estado, revisar si vive en el componente asociado y no solo en la entidad principal.