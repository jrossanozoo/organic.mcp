---
title: Contexto base Organic
description: Contexto operativo para asistir proyectos Organic monoliticos sobre Visual FoxPro.
tags: [organic, foxpro, context, monolith]
version: 1.0.0
---

# Contexto Organic

Organic es la linea monolitica del framework y comparte reglas base con Dragon2028.

## Prioridades de analisis

- Ubicar el subproyecto correcto: `Nucleo`, `Dibujante`, `Generadores`, `Felino` o producto final.
- Detectar si la regla corresponde a servicio, entidad, controlador, componente o acceso a datos.
- Revisar primero la clase especializada editable antes de tocar generado.

## Reglas base

- No usar identificadores con caracteres dependientes del idioma.
- Indentar con tabs.
- Declarar tipo de retorno y variables locales.
- No superar 50 lineas ni 3 niveles de indentacion estructural.
- Si una regla necesita comentario de ayuda generado por IA, `NOTE` va luego de la firma.

## Framework Organic

- `Nucleo` provee servicios base.
- `Dibujante` concentra interfaz y controladores.
- `Generadores` produce el esquema generado desde DBF.
- `Felino` concentra reglas de negocio base para productos finales.
- Los productos finales especializan sobre la base comun.
- Los archivos `.prg` con prefijo `din_` dentro de `generados` u `Organic.Generated` no se modifican ni se usan como destino de un cambio.

## Ciclo de vida de entidades

- Las entidades exponen operaciones base como `Nuevo()`, `Modificar()`, `Anular()`, `Eliminar()`, `Cancelar()`, `Grabar()` y `Validar()`.
- Para reglas previas y posteriores, revisar `AntesDeGrabar()`, `AntesDeAnular()`, `DespuesDeGrabar()` y `DespuesDeAnular()`.
- `CargaManual()` indica si la entidad esta en modo edicion/manual y es clave para decidir si una regla aplica durante interaccion del usuario.
- Las reglas de negocio deben vivir en la entidad editable `ent_...` dentro de esos metodos cuando corresponda.
- Si el metodo existe solo en el generado o en `entidad.prg`, se debe crear el override en la especializacion editable incluyendo `Dodefault()` con todos sus parametros.

## Detalles, items y componentes

- Los detalles de una entidad son colecciones cuyos items heredan de `itemactivo.prg`.
- Los nombres de los detalles se toman del ADN; no deben suponerse ni renombrarse al sugerir cambios.
- El item actual del detalle se accede mediante `oItem` y los bloques de calculo sobre el mismo objeto deben aprovechar `with/endwith` cuando corresponda.
- Los componentes contienen logica de negocio especifica, por ejemplo stock, valores o impuestos, y suelen asociarse a items de los detalles.
- Para permitir o bloquear operaciones del comprobante, revisar la familia de metodos `votarCambioEstado...` en los componentes involucrados.
- Los componentes reciben referencias a entidad principal, entidad padre y detalle padre; antes de cambiar reglas, identificar correctamente esas inyecciones.
