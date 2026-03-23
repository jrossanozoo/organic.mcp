---
id: dragon2028-dovfp-cli
title: "dovfp CLI — Comandos y Flujo de Build"
description: "Referencia del CLI dovfp para proyectos Dragon 2028: creación, build, tests y gestión de dependencias"
tags: [dragon2028, dovfp, cli, build, vfpproj, vfpsln, compilation]
version: "1.0.0"
---

# dovfp CLI — Herramienta de Build Dragon 2028

## Qué es dovfp

`dovfp` es el CLI propio de Dragon 2028 que gestiona proyectos Visual FoxPro con la misma experiencia que `dotnet` para .NET. Reemplaza la gestión manual de proyectos VFP con una herramienta estructurada.

---

## Archivos de Proyecto

### `.vfpsln` — Solution File
Define el conjunto de proyectos que conforman una solución Dragon 2028.

```xml
<Solution Version="1.0">
  <CreatedDate>2026-01-06T19:12:57Z</CreatedDate>
  <StartupProject>Organic.Dragonfish</StartupProject>
  <Projects>
    <Project Guid="876df615-...">
      <RelativePath>Organic.Generated\Organic.Dragonfish.Generated.vfpproj</RelativePath>
    </Project>
    <Project Guid="52b0219a-...">
      <RelativePath>Organic.BusinessLogic\Organic.Dragonfish.vfpproj</RelativePath>
    </Project>
    <Project Guid="22c8b754-...">
      <RelativePath>Organic.Tests\Organic.Tests.vfpproj</RelativePath>
    </Project>
    <!-- ... más proyectos ... -->
  </Projects>
</Solution>
```

### `.vfpproj` — Project File
Define los archivos fuente, referencias y configuración de build de un proyecto.

```xml
<Project Version="1.0">
  <Name>Organic.Dragonfish</Name>
  <References>
    <!-- Dependencias de módulos anteriores en la cadena -->
    <Reference>
      <Name>Organic.Core</Name>
      <RelativePath>..\Organic.Core\Organic.BusinessLogic\Organic.Core.vfpproj</RelativePath>
    </Reference>
  </References>
  <Compile>
    <Include>CENTRALSS\**\*.prg</Include>
    <Include>CENTRALSS\**\*.vcx</Include>
  </Compile>
</Project>
```

---

## Comandos Básicos

```bash
# Crear nueva solución
dovfp new solution Organic.NuevoModulo

# Crear nuevo proyecto dentro de una solución
dovfp new project Organic.NuevoModulo.BusinessLogic

# Agregar referencia a otro proyecto
dovfp add reference --project Organic.Drawing.vfpproj --target ..\Organic.Core\Organic.BusinessLogic\Organic.Core.vfpproj

# Compilar solución completa
dovfp build Organic.Dragonfish.vfpsln

# Compilar solo un proyecto
dovfp build Organic.BusinessLogic\Organic.Dragonfish.vfpproj

# Ejecutar tests
dovfp test Organic.Tests\Organic.Tests.vfpproj

# Ejecutar tests con reporte
dovfp test --reporter xml Organic.Tests\Organic.Tests.vfpproj

# Limpiar artefactos de build
dovfp clean
```

---

## Flujo de Build Completo

### Orden de compilación (respeta cadena de dependencias)
```
1. Organic.Core       → compilar primero (sin dependencias)
2. Organic.Drawing    → depende de Core
3. Organic.Generator  → depende de Core + Drawing
4. Organic.Feline     → depende de Core + Drawing + Generator
5. Organic.Dragonfish → depende de todos
```

dovfp resuelve este orden automáticamente al construir la solución completa.

### Scripts de PostBuild

Cada proyecto puede tener scripts PowerShell de post-build:

```powershell
# Set-AppIconsPostBuild.ps1 — configura iconos en ejecutable generado
# Generate-BuildH.ps1 — genera header build.h con información de versión
# Update-EstructuraAdnPrg.ps1 — actualiza estructura ADN después de generar
# Validate-VersionsPostBuild.ps1 — valida versiones consistentes entre proyectos
```

Estos se ejecutan automáticamente al compilar con dovfp o CI/CD.

---

## Configuración de Azure Pipelines

El archivo `azure-pipelines.yml` en cada solución:

```yaml
# Ejemplo estructura azure-pipelines.yml de Dragon 2028
trigger:
  branches:
    include: [main, develop]

pool:
  vmImage: 'windows-latest'

steps:
- task: PowerShell@2
  displayName: 'Restore dovfp dependencies'
  inputs:
    script: 'dovfp restore'

- task: PowerShell@2
  displayName: 'Build solution'
  inputs:
    script: 'dovfp build $(solutionName).vfpsln --configuration Release'

- task: PowerShell@2
  displayName: 'Run tests'
  inputs:
    script: 'dovfp test Organic.Tests\Organic.Tests.vfpproj --reporter junit'

- task: PublishTestResults@2
  inputs:
    testResultsFormat: 'JUnit'
    testResultsFiles: '**/test-results.xml'
```

---

## Nuget.config para FoxPro

Cada solución tiene un `Nuget.config` que referencia el feed privado de Zoo Logic para dependencias VFP compartidas (análogo a paquetes NuGet pero para VFP).

---

## Troubleshooting Común

| Error | Causa probable | Solución |
|---|---|---|
| `Circular reference detected` | Módulo A depende de B y B de A | Verificar `<References>` en `.vfpproj` y mover funcionalidad a Core |
| `Class not found: cNombreClase` | Clase en módulo superior no referenciado | Agregar referencia al módulo correcto vía `dovfp add reference` |
| `Build order conflict` | Dependencia faltante en `.vfpsln` | Verificar que todos los proyectos están declarados en la solución |
| `PostBuild script failed` | Permisos o ruta incorrecta | Ejecutar `Set-ExecutionPolicy RemoteSigned` y verificar paths |
