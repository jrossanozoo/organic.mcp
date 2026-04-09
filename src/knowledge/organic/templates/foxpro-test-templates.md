---
title: Plantillas FoxPro de tests para Organic
description: Plantillas basicas de pruebas FoxPro alineadas con el framework Organic monolitico.
tags: [organic, foxpro, tests, templates]
version: 1.0.0
---

# Plantillas de tests FoxPro

## Grupo de test

```foxpro
Define Class zTestEnt_Factura as FxuTestCase Of FxuTestCase.prg

	#IF .F.
	Local this as zTestEnt_Factura of zTestEnt_Factura.prg
	#ENDIF

	Function Setup() as Void
	NOTE Configura el entorno minimo para probar la regla especializada ;
		en el subproyecto Organic correspondiente
		Dodefault()
	EndFunc

	Function TearDown() as Void
	NOTE Libera el entorno de prueba y deja la ejecucion aislada ;
		para el siguiente caso
		Dodefault()
	EndFunc

EndDefine
```

## Metodo de prueba

```foxpro
Function zTestU_ValidarTotalFactura() as Void
NOTE Valida una regla puntual de negocio ;
	sobre la clase editable y no sobre el codigo generado
	* Arrange
	* Act
	* Assert
EndFunc
```
