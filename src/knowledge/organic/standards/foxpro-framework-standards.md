---
title: Estandares FoxPro y framework para Organic
description: Reglas de codificacion y extension del framework Organic monolitico.
tags: [organic, foxpro, standards, framework]
version: 1.0.0
---

# Estandares FoxPro Organic

- Identificadores en ASCII.
- Tabs para indentacion.
- Tipo de retorno obligatorio en cada funcion, procedimiento o metodo.
- Variable local de retorno segun el tipo de dato.
- Parametros con prefijo `t` y variables locales con prefijo `l`.
- Maximo 50 lineas por metodo.
- Maximo 3 niveles de indentacion estructural.
- Si un `if` supera 3 condiciones, refactorizar a `do case`.
- No tocar archivos `.prg` con prefijo `din_` dentro de `generados` u `Organic.Generated`.
- Las reglas propias van en clases especializadas `ent_...`.
