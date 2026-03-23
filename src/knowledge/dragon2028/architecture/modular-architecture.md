---
id: dragon2028-modular-architecture
title: "Arquitectura Modular Dragon 2028"
description: "Descripción de la arquitectura modular Dragon 2028: los 6 módulos, sus responsabilidades y cómo interactúan"
tags: [dragon2028, architecture, modular, vfp, dependency-injection, decoupling]
version: "1.0.0"
---

# Arquitectura Modular Dragon 2028

## Visión General

Dragon 2028 desacopla el monolito Organic en **6 módulos independientes** con dependencias controladas. Cada módulo es una solución VFP (`.vfpsln`) con sus propios proyectos internos y puede ser compilado, testeado y desplegado de forma independiente.

```
┌─────────────────────────────────────────────────────┐
│                   Organic.Dragonfish                │  ← Integración completa
│         (Core + Drawing + Generator + Feline)       │
├─────────────────────────────────────────────────────┤
│                   Organic.Feline                    │  ← Módulo de dominio complejo
│              (Core + Drawing + Generator)           │
├─────────────────────────────────────────────────────┤
│                  Organic.Generator                  │  ← Generación de código
│                    (Core + Drawing)                 │
├─────────────────────────────────────────────────────┤
│                  Organic.Drawing                    │  ← UI / Componentes visuales
│                      (Core)                         │
├─────────────────────────────────────────────────────┤
│                   Organic.Core                      │  ← Núcleo: sin dependencias
│                         ∅                           │
└─────────────────────────────────────────────────────┘
```

---

## Módulos y Responsabilidades

### Organic.Core
**Rol**: Fundamento de todos los demás módulos. No puede depender de ningún otro.

**Contiene:**
- Clases base y tipos fundamentales
- Infraestructura compartida (configuración, logging, utilidades)
- Interfaces y contratos base
- Mecanismos de inicialización (`mainCore2028.PRG`)

**Regla**: Si una funcionalidad es necesaria en más de un módulo, **pertenece a Core**.

---

### Organic.Drawing
**Rol**: Manejo de componentes visuales, formularios, controles y dibujo.

**Depende de**: Organic.Core  
**Puede usar**: Cualquier clase de Core

**Contiene:**
- Clases de formularios base (`Dibujante/`)
- Componentes visuales y controles (`ControlesVisuales/`)
- Manejo de imágenes y recursos gráficos
- Gestión de layouts y temas

---

### Organic.Generator
**Rol**: Generación automática de código y estructuras.

**Depende de**: Organic.Core, Organic.Drawing  
**Puede usar**: Clases de Core y Drawing

**Contiene:**
- Generadores de ABM (Alta, Baja, Modificación)
- Generadores de combos y listas
- Templates de generación (`ADN/`)
- Archivos generados (`Generados/`)

---

### Organic.Feline
**Rol**: Módulo de dominio especializado con lógica de negocio compleja.

**Depende de**: Organic.Core, Organic.Drawing, Organic.Generator  
**Referencia interna**: `_Nucleo/`, `_Dibujante/`, `_Taspein/` (referencias a módulos superiores)

**Contiene:**
- Lógica de negocio específica del dominio felino
- Integraciones con Drawing y Generator
- Componentes de UI especializados

---

### Organic.Dragonfish
**Rol**: Integración principal del sistema. Genera el producto final completo.

**Depende de**: Todos los módulos anteriores  
**Es el punto de entrada** de la aplicación final

**Contiene:**
- Integración de todos los módulos
- Punto de inicio y configuración global
- Hooks (carpeta `Organic.Hooks/`) para personalizar generados
- ColorYTalle para gestión de temas

---

## Gestión de Dependencias Pendientes (Side Effects de Migración)

Al migrar desde el monolito Organic, pueden existir referencias cruzadas pendientes de resolver:

### Tipos de dependencias a resolver
1. **Referencia directa prohibida**: Módulo X llama a clase de módulo Y donde Y > X en la jerarquía
2. **Referencia implícita via global**: Referencias a `goParametros` o globales que cruzan módulos
3. **DST compartidas**: Tablas DBF o VCX compartidas sin abstracción

### Estrategia de resolución
```
Si Drawing referencia algo de Generator:
  → Mover la funcionalidad a Core (si es genérica)
  → O crear una interfaz/evento en Drawing que Generator implemente (inversión de dependencia)

Si Core referencia Drawing:
  → NUNCA permitido — refactorizar moviendo la dependencia a Drawing
  → O extraer funcionalidad genérica sin UI a Core
```

---

## Estructura de Proyectos Internos

Cada solución `.vfpsln` contiene los mismos proyectos base:

| Proyecto | vfpproj | Carpeta código | Propósito |
|---|---|---|---|
| `Organic.BusinessLogic` | `Organic.{Modulo}.vfpproj` | `CENTRALSS/` | Lógica principal |
| `Organic.Generated` | `Organic.{Modulo}.Generated.vfpproj` | `Generados/`, `ADN/` | Código generado |
| `Organic.Tests` | `Organic.Tests.vfpproj` | `Tests/`, `Tests.Legacy/` | Tests |
| `Organic.Mocks` | `Organic.{Modulo}.Mocks.vfpproj` | — | Mocks para tests |

---

## CI/CD con Azure Pipelines

Cada solución incluye `azure-pipelines.yml` con:
- Build con dovfp CLI
- Ejecución de tests (Legacy y nuevos)
- Validación de dependencias entre módulos
- Scripts PowerShell de post-build (`Set-AppIconsPostBuild.ps1`, `Update-EstructuraAdnPrg.ps1`)
