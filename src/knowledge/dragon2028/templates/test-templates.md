---
id: dragon2028-test-templates
title: "Templates de Tests Dragon 2028"
description: "Guía de testing para Dragon 2028: estrategias, tipos de tests y patrones recomendados"
tags: [dragon2028, testing, tdd, bdd, unit, integration, coverage]
version: "1.0.0"
---

# Templates y Estrategias de Testing Dragon 2028

## Filosofía de Testing

En Dragon 2028, la cobertura de tests es un indicador de salud del desacoplamiento. Un módulo con buenos tests puede ser compilado y probado de forma independiente.

### Pirámide de Tests Dragon 2028
```
         [Tests E2E]           ← Pocos, en Organic.Dragonfish
        [Tests Integración]    ← Flujos entre 2-3 módulos
    [Tests Unitarios Nuevos]   ← Mayoría, por módulo
  [Tests Legacy (en migración)]← Heredados del monolito Organic
```

---

## Organización de Tests por Carpeta

| Carpeta | Tipo | Descripción |
|---|---|---|
| `Tests/` | Nuevos Dragon 2028 | Tests escritos con las convenciones y desacoplamiento del módulo |
| `Tests.Legacy/` | Heredados | Tests migrados desde Organic, pueden tener dependencias cruzadas |

---

## Estrategia por Módulo

### Organic.Core — Tests exhaustivos (base)
- 100% de cobertura esperada en clases base
- No hay dependencias externas: tests completamente puros
- Foco en: algoritmos, validaciones, transformaciones de datos

### Organic.Drawing — Tests con mocks de Core
```foxpro
* Mock de servicio Core para aislar Drawing
Define Class cCoreServicioMock as Custom
    Function ObtenerConfig()
        Local loConfig
        loConfig = CreateObject('Empty')
        AddProperty(loConfig, 'Tema', 'default')
        Return loConfig
    EndFunc
EndDefine
```

### Organic.Generator — Tests de generación
- Verificar que los archivos `.prg` generados tienen la estructura correcta
- Comparar output generado con expectativas (golden files en `Tests/fixtures/`)

### Organic.Feline / Organic.Dragonfish — Tests de integración
- Instanciar la cadena completa de módulos
- Usar mocks de `Organic.Mocks/` para aislar comportamientos costosos

---

## Template de Test con Mock

```foxpro
* Tests\zTestU_NombreServicio.prg
* Test unitario con mock de dependencia

Define Class zTestU_NombreServicio as FxuTestCase of "FxuTestCaseLegacy.prg"

    oSubject = null
    oCoreServiceMock = null

    Procedure Setup
        * Crear mock y subject
        This.oCoreServiceMock = CreateObject('cCoreServicioMock')
        This.oSubject = CreateObject('cNombreServicio')
        * Inyectar mock (dependency injection manual en VFP)
        This.oSubject.oCore = This.oCoreServiceMock
    EndProc

    Procedure zTestU_CuandoProceso_EntoncesLlamaCore
        * Arrange
        This.oCoreServiceMock.ClearCalls()
        
        * Act
        This.oSubject.Procesar()
        
        * Assert
        This.AssertEquals(1, This.oCoreServiceMock.GetCallCount('ObtenerConfig'))
    EndProc

EndDefine
```

---

## Template de Test de Generación (Generator)

```foxpro
* Tests\zTestU_GeneradorABM.prg

Define Class zTestU_GeneradorABM as FxuTestCase of "FxuTestCaseLegacy.prg"

    cTempFolder = ""

    Procedure Setup
        This.cTempFolder = GetTempPath() + "test_gen\"
        MkDir(This.cTempFolder)
    EndProc

    Procedure TearDown
        * Limpiar archivos generados
        Local laFiles[1], lnCount
        lnCount = ADir(laFiles, This.cTempFolder + "*.*")
        For Each lcFile in laFiles
            Delete File (This.cTempFolder + lcFile)
        EndFor
        RmDir(This.cTempFolder)
    EndProc

    Procedure zTestU_GenerarABM_CreaArchivosEsperados
        * Arrange
        Local loConfig
        loConfig = CreateObject('cConfigABM')
        loConfig.Entidad = "Factura"
        loConfig.Carpeta = This.cTempFolder
        
        * Act
        Local loGen
        loGen = CreateObject('cGeneradorABM')
        loGen.Generar(loConfig)
        
        * Assert
        This.AssertExists(This.cTempFolder + "cFacturaAbm.prg", "Debe crear clase ABM")
        This.AssertExists(This.cTempFolder + "fFactura.scx", "Debe crear formulario")
    EndProc

EndDefine
```

---

## Convenciones de Naming para Tests

### Nombre de método de test
```
zTest{Tipo}_{Contexto}_{Accion}_{ResultadoEsperado}

Tipos: U (Unit), I (Integration), E (E2E)

Ejemplos:
  zTestU_Factura_CalcularTotal_RetornaImporteCorrecto
  zTestU_Config_SinArchivo_UsaValoresPorDefecto
  zTestI_ProcesoVenta_FlujoCompleto_RegistraEnBD
```

---

## Ejecutar Tests con dovfp

```bash
# Ejecutar todos los tests del módulo
dovfp test Organic.Tests\Organic.Tests.vfpproj

# Solo tests nuevos (Tests/)
dovfp test --filter "zTest[UIE]_" Organic.Tests\Organic.Tests.vfpproj

# Solo tests legacy
dovfp test --filter "zTestLegacy_" Organic.Tests\Organic.Tests.vfpproj

# Con reporte JUnit (para CI/CD)
dovfp test --reporter junit --output test-results.xml Organic.Tests\Organic.Tests.vfpproj
```
