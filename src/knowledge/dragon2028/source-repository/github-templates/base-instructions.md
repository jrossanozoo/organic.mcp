---
id: dragon2028-github-base-instructions
title: "Templates Base de Instructions .github — Dragon 2028"
description: "Templates canónicos de instructions y copilot-instructions para proyectos Dragon 2028"
tags: [dragon2028, github, instructions, copilot, vfp-development, testing, dovfp]
version: "1.0.0"
---

# Templates Base de Instructions — Dragon 2028

Templates para los archivos `.github/instructions/` y `.github/copilot-instructions.md`.
Basados en Organic.Dragonfish. Cada proyecto reemplaza los marcadores `{...}`.

---

## copilot-instructions.md

```markdown
# GitHub Copilot — {Organic.Modulo}

Proyecto Dragon 2028 — Visual FoxPro modular con dovfp CLI.

## Módulo Actual
**{Organic.Modulo}** — {descripción del módulo}

## Dependencias del Módulo
- ✅ Puede usar: {Organic.Core} [, Organic.Drawing, ...]
- ❌ NO puede usar: {módulos superiores}

## Convenciones Esenciales

### Nombres de archivos y clases
- Clases FoxPro: prefijo `c` → `cNombreClase.prg`
- Tests unitarios: `zTestU_{Contexto}_{Accion}.prg` en `Organic.Tests/Tests/`
- Tests legacy: `zTestLegacy_{Nombre}.prg` en `Organic.Tests/Tests.Legacy/`

### Código fuente
- Ubicación: `Organic.BusinessLogic/CENTRALSS/`
- Nunca crear archivos fuera de CENTRALSS (excepto tests y generados)
- Código generado: `Organic.Generated/Generados/` — NO editar manualmente

### Build
- Compilar con: `dovfp build {Organic.Modulo}.BusinessLogic/{Organic.Modulo}.vfpproj`
- Tests con: `dovfp test Organic.Tests/Organic.Tests.vfpproj`

## Regla #1: Cadena de Dependencias
Antes de usar cualquier clase, verificar que pertenece a un módulo igual o inferior en:
`Core → Drawing → Generator → Feline → Dragonfish`

## Agentes Disponibles
Ver `.github/AGENTS.md` para el catálogo de agentes especializados.
```

---

## vfp-development.instructions.md

```markdown
---
applyTo: "**/*.prg, **/*.vcx, **/*.scx"
---

# Instrucciones de Desarrollo VFP Dragon 2028

## Estructura de Clases

```foxpro
* Estructura base Dragon 2028
Define Class cNombreClase as {ClaseBase} of "{Modulo}Base.prg"
    
    * Propiedades tipadas
    cPropiedad1 = ""
    nPropiedad2 = 0
    lPropiedad3 = .F.
    oPropiedad4 = null
    
    Function Init
        * Inicializar con valores base
        DoDefault()
        This.ConfigurarInicial()
    EndFunc
    
    Hidden Function ConfigurarInicial
        * Configuración dependiente del módulo
    EndFunc
    
    * Métodos públicos
    Function NombreMetodo(toParam1 As Object, tcParam2 As String)
        Local loResult
        * ... implementación ...
        Return loResult
    EndFunc
    
EndDefine
```

## Manejo de Errores

```foxpro
Function ProcesarConManejo()
    Try
        * operación riesgosa
        This.OperacionRiesgosa()
    Catch To loEx
        * Log descriptivo con contexto
        This.LogError("ProcesarConManejo", loEx.Message, loEx.LineNo)
        * Re-lanzar si es crítico, retornar error si es recuperable
        Return This.CrearResultadoError(loEx.Message)
    EndTry
EndFunc
```

## Prohibiciones Estrictas
- ❌ `USE path\absoluto\archivo.dbf` — usar rutas relativas o referencias
- ❌ `C:\ZOO\` — no rutas de Organic clásico
- ❌ `CreateObject('cClase')` sin verificar que la clase es de un módulo permitido
- ❌ Variables globales sin prefijo `go`
```

---

## testing.instructions.md

```markdown
---
applyTo: "Organic.Tests/**/*.prg"
---

# Instrucciones de Testing Dragon 2028

## Patrón Obligatorio: Arrange-Act-Assert

```foxpro
Procedure zTestU_{Nombre}
    * Arrange — preparar datos y estado
    Local loInput
    loInput = This.CrearInputValido()
    
    * Act — ejecutar el comportamiento bajo test
    Local loResult
    loResult = This.oSubject.{Metodo}(loInput)
    
    * Assert — verificar resultado esperado
    This.AssertEquals(ExpectedValue, loResult.Valor, "Mensaje descriptivo del assert")
EndProc
```

## Independencia de Tests
- Cada test debe poder ejecutarse en cualquier orden
- Setup() limpia TODO el estado antes de cada test
- TearDown() restaura recursos (archivos, tablas, etc.)
- Sin dependencias entre métodos de test

## Tests con Módulos Dependientes
Usar mocks del registro del módulo:
```foxpro
Procedure Setup
    * Cargar mocks de dependencias
    OrganicCoreMockSetupRegistry.Setup_ConfiguracionMock(This)
    * Instanciar subject con dependencias mockeadas
    This.oSubject = CreateObject('c{ClaseBajoTest}')
    This.oSubject.oConfig = This.GetMock('cConfiguracion')
EndProc
```
```

---

## dovfp-build.instructions.md

```markdown
---
applyTo: "**/*.vfpproj, **/*.vfpsln, **/azure-pipelines.yml"
---

# Instrucciones dovfp Build — Dragon 2028

## Comandos Esenciales

```bash
# Build del módulo actual
dovfp build Organic.BusinessLogic/{Modulo}.vfpproj

# Build de solución completa (respeta orden de dependencias)
dovfp build {Modulo}.vfpsln

# Ejecutar tests
dovfp test Organic.Tests/Organic.Tests.vfpproj

# Limpiar y rebuild
dovfp clean ; dovfp build {Modulo}.vfpsln
```

## Verificación de Dependencias

Antes de agregar una referencia nueva al `.vfpproj`, verificar:
1. El módulo target está en la cadena permitida
2. El GUID del proyecto target coincide con el `.vfpsln` del módulo source
3. La RelativePath es correcta (usar rutas relativas `..\..\`)

## Scripts PowerShell de Build

Los scripts de build están versionados en el repo y se ejecutan automáticamente:
- `Generate-BuildH.ps1` — genera `build.h` con versión y timestamp
- `Set-AppIconsPostBuild.ps1` — configura icono del ejecutable
- `Update-EstructuraAdnPrg.ps1` — sincroniza estructura ADN después de generar
```
