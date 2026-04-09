---
title: Codigo generado y especializacion en Organic
description: Como extender entidades y reglas sin modificar generado en el monolito Organic.
tags: [organic, best-practices, generated-code, specialization]
version: 1.0.0
---

# Codigo generado y especializacion

- El generado vive en la carpeta `generados` de cada subproyecto.
- La clase editable de negocio usa prefijo `ent_`.
- Si la regla es comun a varios productos, ubicarla en `Felino`.
- Si la regla es propia de un producto final, especializarla en el producto correspondiente.
- Ejemplo de base comun: `define class ent_usuario as din_entidadusuario of din_entidadusuario.prg`.
- Ejemplo de especializacion final: `define class entColorYTalle_usuario as ent_usuario of ent_usuario.prg`.
- Si una regla corresponde a `Nuevo`, `Modificar`, `Anular`, `Eliminar`, `Validar`, `AntesDeGrabar`, `AntesDeAnular`, `DespuesDeGrabar` o `DespuesDeAnular`, debe agregarse en la clase editable `ent_...`.
- Si el metodo solo existe en `din_...` o en `entidad.prg`, crear el override en la clase editable llamando a `Dodefault()` con los parametros originales.
