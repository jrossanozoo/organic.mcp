---
title: Contexto base Dragon2028
description: Contexto operativo para asistir soluciones Dragon2028 con dovfp, FoxPro y el framework Organic.
tags: [dragon2028, dovfp, foxpro, context, organic-framework]
version: 1.0.0
---

# Contexto Dragon2028

Dragon2028 es la linea principal para asistencia y soporte.

## Objetivo de analisis

- Identificar la solucion actual por el archivo `.vfpsln`.
- Resolver sus proyectos `.vfpproj`.
- Determinar cual es el proyecto principal en `Organic.BusinessLogic`.
- Resolver `ProjectReference` y `AppReference` para encontrar las soluciones hermanas que aportan reglas base.
- Priorizar `Organic.BusinessLogic` de la solucion actual y luego `Organic.BusinessLogic` de las soluciones referenciadas.

## Reglas de lenguaje

- No asumir lambdas, method chaining ni caracteristicas modernas ausentes en Visual FoxPro.
- Los nombres de clases, objetos, funciones y propiedades deben usar ASCII.
- La indentacion debe hacerse con tabs.
- Toda funcion, procedimiento o metodo debe declarar tipo de retorno.
- Toda variable usada debe declararse al menos como `local` o `private`.
- Los parametros usan prefijo `t` mas tipo y las variables locales usan prefijo `l` mas tipo.
- Los metodos no deben superar 50 lineas ni 3 niveles de indentacion estructural.
- Las propiedades referenciadas desde `this.` o desde `with this` deben existir en el cuerpo de la clase.

## Reglas del framework

- `Organic.Core` concentra servicios y soporte base.
- `Organic.Drawing` concentra interfaz y controladores.
- `Organic.Generator` genera codigo y no es punto de extension manual.
- `Organic.Feline` concentra reglas de negocio base para productos.
- `Organic.Dragonfish` y `Organic.ZL` contienen especializaciones finales.
- Los archivos `.prg` con prefijo `din_` dentro de `generados` u `Organic.Generated` no deben modificarse ni usarse como destino de un cambio.
- Si hace falta agregar ayuda o documentacion generada, se usa `NOTE` como primera linea luego de la firma del metodo.

## Modelo de ubicacion de reglas

- Regla base comun: `Organic.Feline`.
- Regla especifica del producto: solucion final (`Organic.Dragonfish` o `Organic.ZL`).
- Servicio comun: `Organic.Core`.
- Controlador o acople UI-entidad: `Organic.Drawing`.
- Definicion generada: `Organic.Generated` de la solucion actual.

## Ciclo de vida de entidades

- Las entidades concentran la logica de negocio y sus operaciones mas importantes incluyen `Nuevo()`, `Modificar()`, `Anular()`, `Eliminar()`, `Cancelar()`, `Grabar()` y `Validar()`.
- Para reglas previas y posteriores a la persistencia o anulacion, revisar `AntesDeGrabar()`, `AntesDeAnular()`, `DespuesDeGrabar()` y `DespuesDeAnular()`.
- `CargaManual()` indica si la entidad esta en modo edicion/manual y debe usarse para distinguir calculos o validaciones interactivos de asignaciones internas.
- Si la regla debe vivir en uno de esos metodos y la especializacion `ent_...` aun no lo implementa, agregar el metodo en la clase editable llamando a `Dodefault()` y pasando todos los parametros recibidos.
- No asumir que el metodo debe tocarse en el generado: si existe solo en `din_...` o en `entidad.prg`, crear el override en la especializacion editable.

## Detalles e items

- Los nombres de los detalles vienen definidos por ADN y no deben inventarse.
- Cada detalle es una coleccion y cada item hereda de `itemactivo.prg`.
- En comprobantes como factura, propiedades como `FacturaDetalle` o `ValoresDetalle` contienen el detalle y su item actual se accede por `oItem`.
- Para bloques de calculo sobre el mismo objeto, usar `with/endwith` en lugar de repetir referencias largas, respetando el contexto real del objeto.

## Componentes y votacion

- Los componentes concentran logica de negocio especifica, por ejemplo `ComponenteStock`, `ComponenteValores` o `ComponenteImpuestos`.
- Para permitir o impedir operaciones del comprobante, revisar los metodos de votacion `votarCambioEstadoNUEVO`, `votarCambioEstadoMODIFICAR`, `votarCambioEstadoANULAR`, `votarCambioEstadoELIMINAR`, `votarCambioEstadoGRABAR` y `votarCambioEstadoCANCELAR`.
- Los componentes suelen vivir asociados a items de colecciones y pueden tener especializaciones por tipo de item, como tarjetas o cheques dentro de valores.
- Cada componente recibe referencias inyectadas a su entidad principal, la entidad padre y el detalle padre; antes de proponer cambios, identificar correctamente `oEntidad`, `oEntidadPadre` y `oDetallePadre`.
