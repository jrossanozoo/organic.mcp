---
title: Estandares FoxPro y framework para Dragon2028
description: Reglas de codificacion y extension para Visual FoxPro en Dragon2028.
tags: [dragon2028, foxpro, standards, framework]
version: 1.0.0
---

# Estandares FoxPro Dragon2028

## Naming y tipos

- Identificadores en ASCII, sin enies ni vocales acentuadas.
- Parametros: `t` + tipo (`tc`, `tl`, `td`, `tn`, `to`, `tx`).
- Variables locales: `l` + tipo (`lc`, `ll`, `ld`, `ln`, `lo`, `lx`).
- Variable local de retorno:
  - `llRetorno` para `Boolean`
  - `lcRetorno` para `String`
  - `lnRetorno` para `Number`
  - `loRetorno` para `Object`

## Estructura de metodos

- Todo metodo declara tipo de retorno; si no retorna valor, usar `Void`.
- Todo metodo queda por debajo de 50 lineas.
- Maximo 3 niveles de indentacion estructural.
- Si un `if` supera 3 condiciones, refactorizar a `do case / endcase`.
- El cuerpo de `define class / enddefine`, `function / endfunc` y `procedure / endproc` se indenta de forma consistente con tabs.

## Restricciones de lenguaje

- No usar lambdas (`function()` o equivalentes).
- No usar method chaining como `this.ObtenerA().ObtenerB()`.
- No asumir APIs modernas; proponer solo construcciones compatibles con Visual FoxPro.

## Reglas de extension

- No editar archivos `.prg` con prefijo `din_` dentro de `generados` u `Organic.Generated`.
- Extender comportamiento en clases especializadas (`ent_...`) o hooks cuando corresponda.
- Si un metodo necesita ayuda o documentacion generada por IA, `NOTE` va en la primera linea luego de la firma.
- Las propiedades usadas desde `this.` o `with this` deben declararse en el cuerpo de la clase.
