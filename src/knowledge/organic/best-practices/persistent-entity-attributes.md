---
title: Atributos persistentes de entidades en ADN y DBF
description: Como tratar atributos persistentes en Organic sin tocar generados y usando la definicion correcta.
tags: [organic, best-practices, adn, dbf, xml, entidades, atributos, persistencia]
version: 1.0.0
---

# Atributos persistentes en Organic

## Fuente de verdad

- Si se agrega un atributo persistente, la definicion correcta esta en ADN.
- En Organic tradicional la definicion suele residir en DBF.
- Si existe una migracion a XML disponible para la entidad, el cambio debe hacerse en XML.
- Si no existe XML, el servidor debe indicar que corresponde modificar las DBF de ADN.

## Impacto por tabla

- La entidad debe analizarse junto con la tabla donde persiste sus datos.
- Si varias entidades comparten la tabla, el nuevo atributo debe revisarse en todas ellas.
- La herencia de clases `ent_...` no reemplaza este paso: primero se corrige la definicion persistente, luego se regeneran las clases base.

## Regla para alta

- `alta=true` para atributos visibles o editables en el formulario.
- `alta=false` para flags internos, calculos, resultados derivados o datos que el usuario no debe editar.
- Si hay dudas funcionales, dejar constancia de la revision necesaria antes de exponer el atributo en UI.

## Restriccion de implementacion

- Nunca agregar el atributo persistente directamente sobre `din_*.prg`.
- Primero ajustar ADN/XML o DBF, luego regenerar y por ultimo especializar reglas de negocio en `ent_...` si hace falta.