---
title: Atributos persistentes de entidades en ADN XML
description: Como agregar atributos persistentes en Dragon2028 usando ADN XML, con analisis de tabla compartida y alta.
tags: [dragon2028, best-practices, adn, xml, entidades, atributos, persistencia]
version: 1.0.0
---

# Atributos persistentes en Dragon2028

## Fuente de verdad

- Si se agrega un atributo que debe persistir en base de datos, la fuente correcta es ADN dentro de `Organic.Generated`.
- Si existe la definicion XML correspondiente, el cambio debe hacerse en XML.
- Si todavia no existe XML para esa definicion, el servidor debe indicar que el programador debe modificar las DBF de ADN.
- No se agrega el atributo persistente directamente en `din_*.prg`.

## Tabla de persistencia e impacto

- Antes de agregar el atributo, identificar la tabla donde persiste la entidad.
- Si la tabla corresponde uno a uno con la entidad, el impacto suele ser directo.
- Si varias entidades comparten la misma tabla, el atributo debe agregarse en todas las entidades afectadas.
- Caso conocido: `comprobantev` puede impactar entidades como `factura`, `nota de credito`, `nota de debito`, `factura fiscal` y `factura electronica`.

## Regla para alta

- `alta=true` cuando el atributo debe mostrarse en formulario o debe poder ser editado por el usuario.
- `alta=false` cuando el atributo es interno, un flag de control, un valor auxiliar o el resultado de un calculo.
- Si el analisis funcional no es concluyente, es preferible dejar `alta=false` y marcar la necesidad de revision humana.

## Implementacion esperada

- Buscar la entidad en ADN/XML.
- Detectar la tabla de persistencia.
- Expandir el impacto a entidades hermanas cuando la tabla sea compartida.
- Insertar el atributo en XML solo si la estructura fue identificada con confianza suficiente.
- Si no hay XML correspondiente, devolver una instruccion explicita para modificar DBF y regenerar.