---
title: Plantillas FoxPro de tests para Dragon2028
description: Esqueletos de pruebas FoxPro para soluciones Dragon2028 sin tocar codigo generado.
tags: [dragon2028, foxpro, tests, templates]
version: 1.0.0
---

# Plantillas de tests FoxPro

## Grupo de test

```foxpro
Define Class zTestEnt_Comprobante as FxuTestCase Of FxuTestCase.prg

	#IF .F.
	Local this as zTestEnt_Comprobante of zTestEnt_Comprobante.prg
	#ENDIF

	loSistemaPrueba = .Null.

	Function Setup() as Void
	NOTE Configura el entorno minimo para probar la especializacion editable ;
		sin tocar codigo din_
		This.loSistemaPrueba = CreateObject( 'Empty' )
	EndFunc

	Function TearDown() as Void
	NOTE Libera el entorno usado por la prueba ;
		dejando el caso aislado para la siguiente ejecucion
		This.loSistemaPrueba = .Null.
	EndFunc

EndDefine
```

## Metodo de prueba

```foxpro
Function zTestU_ValidarTotal() as Void
NOTE Valida una regla unitaria de negocio ;
	sobre la clase especializada correspondiente
	* Arrange
	* Act
	* Assert
EndFunc
```
