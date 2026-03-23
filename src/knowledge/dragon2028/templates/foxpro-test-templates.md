---
id: dragon2028-foxpro-test-templates
title: "Templates de Tests FoxPro Dragon 2028"
description: "Templates para crear tests unitarios e integracion en proyectos Dragon 2028 con FxuTestCase"
tags: [dragon2028, testing, foxpro, vfp, fxutestcase, unit-test, tdd]
version: "1.0.0"
---

# Templates de Tests FoxPro Dragon 2028

## Estructura Base de un Test Dragon 2028

Los tests en Dragon 2028 usan `FxuTestCaseLegacy` (para tests heredados) y la convención propia de cada módulo.

### Template: Grupo de Tests (Tests/zTestEnt_*.prg)

```foxpro
* ============================================================
* zTestEnt_{NombreGrupo}.prg
* Tests de: {Descripción del módulo o funcionalidad}
* Módulo: Organic.{Modulo}
* Dragon 2028 — Tests nuevos
* ============================================================

Define Class zTestEnt_{NombreGrupo} as FxuTestCase of "FxuTestCaseLegacy.prg"

    * --------------------------------------------------------
    * Setup: se ejecuta antes de CADA test
    * --------------------------------------------------------
    Procedure Setup
        * Inicializar estado limpio
        This.oSubject = CreateObject('c{ClaseBajoTest}')
        This.oDatos = This.CrearDatosDePrueba()
    EndProc

    * --------------------------------------------------------
    * TearDown: se ejecuta después de CADA test
    * --------------------------------------------------------
    Procedure TearDown
        This.oSubject = null
        This.oDatos = null
    EndProc

    * --------------------------------------------------------
    * Tests — prefijo zTestU_ para unitarios
    * --------------------------------------------------------

    * @test: Nombre descriptivo del comportamiento esperado
    Procedure zTestU_Dado{Contexto}_Cuando{Accion}_Entonces{Resultado}
        * Arrange
        Local loInput
        loInput = This.CrearInput()
        
        * Act
        Local loResult
        loResult = This.oSubject.{Metodo}(loInput)
        
        * Assert
        This.AssertEquals(.T., loResult.Exito, "Debe retornar exito")
        This.AssertNotNull(loResult.Datos, "Datos no deben ser null")
    EndProc

    Procedure zTestU_Cuando{ErrorEsperado}_EntoncesLanzaExcepcion
        * Arrange
        Local loInputInvalido
        loInputInvalido = null
        
        * Act & Assert
        Local lcError
        lcError = ""
        Try
            This.oSubject.{Metodo}(loInputInvalido)
        Catch To loEx
            lcError = loEx.Message
        EndTry
        
        This.AssertNotEmpty(lcError, "Debe lanzar excepcion con input invalido")
    EndProc

    * --------------------------------------------------------
    * Helpers privados
    * --------------------------------------------------------
    Hidden Procedure CrearDatosDePrueba
        Local loData
        loData = CreateObject('Empty')
        AddProperty(loData, 'Campo1', 'valor1')
        AddProperty(loData, 'Campo2', 100)
        Return loData
    EndProc

    Hidden Procedure CrearInput
        Local loInput  
        loInput = CreateObject('c{TipoInput}')
        * configurar loInput...
        Return loInput
    EndProc

EndDefine
```

### Template: Tests de Integración (Tests/zTestI_*.prg)

```foxpro
* ============================================================
* zTestI_{NombreIntegracion}.prg
* Tests de integración: {flujo de negocio a probar}
* Dragon 2028
* ============================================================

Define Class zTestI_{NombreIntegracion} as FxuTestCase of "FxuTestCaseLegacy.prg"

    Procedure Setup
        * Setup más complejo: estado de BD, mocks de módulos
        This.PrepararBaseDatos()
        This.ConfigurarMocks()
    EndProc

    Procedure TearDown
        This.LimpiarBaseDatos()
    EndProc

    Procedure zTestI_FlujoCompleto_{NombreEscenario}
        * Arrange: estado inicial del sistema
        Local loEntidad
        loEntidad = This.CrearEntidadPrueba()
        
        * Act: ejecutar flujo completo
        Local loServicio, loResultado
        loServicio = CreateObject('c{Servicio}')
        loResultado = loServicio.{Proceso}(loEntidad)
        
        * Assert: verificar estado final
        This.AssertEquals('OK', loResultado.Estado)
        This.AssertExists('path\al\archivo\esperado.prg')
    EndProc

    Hidden Procedure PrepararBaseDatos
        * Crear tablas temporales o cargar fixtures
    EndProc

    Hidden Procedure LimpiarBaseDatos
        * Remover tablas temporales
        If Used('MiCursor')
            Use In MiCursor
        EndIf
    EndProc

EndDefine
```

---

## Tests Legacy (Tests.Legacy/)

Los tests legacy heredan de la clase base del framework FxuLegacy:

```foxpro
* ============================================================
* Tests.Legacy\zTestLegacy_{NombreGrupo}.prg
* Test heredado de Organic clásico — pendiente de migración
* ============================================================

Define Class zTestLegacy_{NombreGrupo} as FxuTestCase of "FxuTestCaseLegacy.prg"

    * Misma estructura que tests nuevos
    * Diferencia: pueden referenciar clases de múltiples módulos
    * (antes de la separación modular)
    
    Procedure zTestU_{NombreTest}
        * ... mismo patrón AAA ...
    EndProc

EndDefine
```

---

## Registro de Mocks

Cada módulo tiene un archivo de registro de mocks:

```foxpro
* Organic{Modulo}MockSetupRegistry.prg
* Registra todos los mocks disponibles para tests del módulo

Procedure Setup_{NombreServicio}Mock(toTest)
    * toTest: instancia del test que llama al setup
    Local loMock
    loMock = CreateObject('c{NombreServicio}Mock')
    toTest.RegisterMock('c{NombreServicio}', loMock)
EndProc
```

---

## Assertions Disponibles

```foxpro
This.AssertEquals(Expected, Actual, [Message])     && Igualdad
This.AssertNotEquals(Unexpected, Actual)           && Desigualdad  
This.AssertTrue(Condition, [Message])              && True
This.AssertFalse(Condition, [Message])             && False
This.AssertNull(Value, [Message])                  && Null
This.AssertNotNull(Value, [Message])               && No null
This.AssertEmpty(Value, [Message])                 && Vacío
This.AssertNotEmpty(Value, [Message])              && No vacío
This.AssertExists(FilePath, [Message])             && Archivo existe
This.Fail([Message])                               && Forzar fallo
```
