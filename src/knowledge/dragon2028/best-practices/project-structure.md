---
id: dragon2028-project-structure
title: "Estructura de Proyectos Dragon 2028"
description: "Convenciones de estructura, carpetas y archivos en proyectos Dragon 2028"
tags: [dragon2028, structure, conventions, centralss, generados, tests, foxpro]
version: "1.0.0"
---

# Estructura de Proyectos Dragon 2028

## Layout de una Solución Completa

```
Organic.{Modulo}/                          ← Raíz del repositorio Git
│
├── .github/                               ← Agentes e instrucciones para IA
│   ├── AGENTS.md                          ← Índice de agentes disponibles
│   ├── copilot-instructions.md            ← Instrucciones base para Copilot
│   ├── agents/                            ← Agentes especializados
│   │   ├── developer.agent.md
│   │   ├── test-engineer.agent.md
│   │   ├── auditor.agent.md
│   │   └── refactor.agent.md
│   ├── instructions/                      ← Instrucciones de desarrollo
│   │   ├── vfp-development.instructions.md
│   │   ├── testing.instructions.md
│   │   └── dovfp-build.instructions.md
│   ├── prompts/                           ← Prompts reutilizables
│   │   ├── auditoria/
│   │   ├── dev/
│   │   ├── refactor/
│   │   └── test/
│   └── skills/                            ← Skills para workflows IA
│       ├── code-audit/
│       └── release-notes/
│
├── .azure-pipelines/                      ← Configuración CI/CD (en algunos módulos)
├── .{modulo}_vie/                         ← Vistas/histórico VFP (no editar manualmente)
├── .vscode/                               ← Configuración VS Code del módulo
│
├── Organic.{Modulo}.vfpsln                ← SOLUCIÓN dovfp (archivo raíz)
├── azure-pipelines.yml                    ← Pipeline CI/CD principal
├── Nuget.config                           ← Feeds de dependencias
│
├── Organic.BusinessLogic/                 ← 📦 PROYECTO PRINCIPAL
│   ├── Organic.{Modulo}.vfpproj           ← Proyecto dovfp
│   ├── AGENTS.md                          ← Instrucciones para agentes IA
│   ├── CENTRALSS/                         ← 🗂️ CÓDIGO FUENTE PRINCIPAL
│   │   ├── main{Modulo}2028.prg           ← Punto de entrada del módulo
│   │   ├── {Dominio}/                     ← Subcarpetas por dominio
│   │   │   └── *.prg, *.vcx
│   │   ├── Imagenes/                      ← Recursos gráficos
│   │   └── Dlls/                          ← DLLs dependientes
│   └── Scripts de build (*.ps1)
│
├── Organic.Generated/                     ← 📦 PROYECTO DE GENERADOS
│   ├── Organic.{Modulo}.Generated.vfpproj
│   ├── AGENTS.md
│   ├── ADN/                               ← Definiciones de estructura de datos
│   │   └── *.xml, *.prg                   ← Templates ADN
│   └── Generados/                         ← ⚙️ CÓDIGO GENERADO (no editar manualmente)
│       └── *.prg, *.xml
│
├── Organic.Tests/                         ← 📦 PROYECTO DE TESTS
│   ├── Organic.Tests.vfpproj
│   ├── Tests/                             ← ✅ TESTS NUEVOS (Dragon 2028)
│   │   └── *.prg
│   ├── Tests.Legacy/                      ← 🔄 TESTS HEREDADOS (migración pendiente)
│   │   └── *.prg
│   ├── clasesdeprueba/                    ← Clases auxiliares de test
│   ├── build.h                            ← Header con constantes de build
│   └── Organic{Modulo}MockSetupRegistry.prg ← Registro de mocks
│
├── Organic.Mocks/                         ← 📦 PROYECTO DE MOCKS (opcional)
│   ├── Organic.{Modulo}.Mocks.vfpproj
│   └── *.prg, *.dbf                       ← Mocks para tests Legacy
│
├── Organic.Hooks/                         ← 📦 PROYECTO DE HOOKS (opcional)
│   ├── Organic.{Modulo}.Hooks.vfpproj
│   └── *.prg                              ← Personalizaciones de listados generados
│
├── Organic.Assets/                        ← 📦 ARCHIVOS FIJOS (opcional)
│   └── *.sql, *.xml                       ← Scripts SQL, configuraciones fijas
│
└── Organic.Sample/                        ← 📦 PROYECTO DE DEMOSTRACIÓN (opcional)
    └── Organic.Sample.vfpproj
```

---

## Convenciones de Nomenclatura

### Archivos de punto de entrada
| Módulo | Archivo principal |
|---|---|
| Organic.Core | `mainCore2028.PRG` |
| Organic.Drawing | `mainCore2028.PRG` o `Organic.Drawing/mainDrawing2028.prg` |
| Organic.Generator | `main{dominio}2028.prg` |
| Organic.Feline | `main2028.prg` |
| Organic.Dragonfish | `main2028.prg` |

### Clases FoxPro
- Prefijo `c` para clases: `cNombreClase`
- Prefijo `t` para tablas/cursores en tests: `tDatos`
- Prefijo `lo` para variables objeto locales: `loServicio`
- Prefijo `go` para globales: `goParametros`

### Archivos de test
- Prefijo `zTest` para grupos: `zTestEnt_NombreModulo.prg`
- Prefijo `zTestU_` para unitarios: `zTestU_ValidarLogica`
- Prefijo `zTestI_` para integracion: `zTestI_ProcesarFactura`
- Prefijo `zTestE_` para e2e: `zTestE_FlujoCompleto`

---

## Gestión de Código Generado

El código en `Organic.Generated/Generados/` es generado automáticamente por `Organic.Generator`. **No editar manualmente**.

Para personalizar el comportamiento de los generados, usar `Organic.Hooks/`:
```
Organic.Hooks/
  └── *.prg   ← Clases que heredan/extienden los generados
```

---

## Control de Versiones (Git)

### .gitignore típico
```gitignore
# VFP compilados
*.fxp
*.exe

# Carpetas VFP runtime
*.bak
*.lck

# Build outputs  
/dist/
/build/

# VS Code local
.vscode/settings.json
```

### Rama principal: `main` o `develop`
Cada módulo tiene su propio repositorio Git, pero se recomienda que todos estén al mismo nivel en el filesystem:
```
C:\Repos\
  ├── Organic.Core\
  ├── Organic.Drawing\
  ├── Organic.Generator\
  ├── Organic.Feline\
  └── Organic.Dragonfish\
```

### Comparado con Organic clásico
| Aspecto | Organic clásico | Dragon 2028 |
|---|---|---|
| Ruta | `C:\ZOO\` (fija) | Cualquier carpeta |
| Control de versiones | Source Safe | Git |
| Historial | Centralizado | Distribuido por módulo |
| Branching | Lineal | Feature branches |
