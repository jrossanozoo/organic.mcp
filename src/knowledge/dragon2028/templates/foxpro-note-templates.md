---
title: Plantillas NOTE para FoxPro
description: Ejemplos de NOTE multilinea para metodos y funciones en Dragon2028.
tags: [dragon2028, foxpro, note, templates]
version: 1.0.0
---

# Plantillas NOTE

## Funcion de consulta

```foxpro
Function ObtenerNombreCompleto( tnCodigo as Number ) as String
NOTE Obtiene el nombre completo del usuario asociado al codigo recibido ;
	sobre la fuente de datos disponible en la entidad actual
	local lcRetorno as String
	return lcRetorno
EndFunc
```

## Metodo setter con regla

```foxpro
Function Setear_SituacionFiscal( txVal as Variant ) as Void
NOTE Ajusta la situacion fiscal y ejecuta recalculos relacionados ;
	solo cuando la entidad este en carga manual
	Dodefault( txVal )
EndFunc
```

## Metodo de validacion

```foxpro
Function Validar() as Boolean
NOTE Valida la entidad antes de persistir datos ;
	combinando la validacion heredada y las reglas propias
	local llRetorno as Boolean
	llRetorno = Dodefault()
	return llRetorno
EndFunc
```
