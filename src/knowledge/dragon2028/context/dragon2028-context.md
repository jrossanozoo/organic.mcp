---
id: dragon2028-context
title: "Contexto Dragon 2028"
description: "Contexto completo de la línea de desarrollo Dragon 2028: migración de Organic a arquitectura VFP modular con dovfp CLI"
tags: [dragon2028, vfp, visual-foxpro, modular, dovfp, migration, organic]
version: "1.0.0"
---

# Dragon 2028 — Contexto de Desarrollo

## ¿Qué es Dragon 2028?

**Dragon 2028** es la migración del proyecto Organic a una arquitectura **VFP modular y desacoplada**. Usa Visual FoxPro como lenguaje pero adopta una estructura similar a un proyecto .NET moderno con un CLI propio: **dovfp**.

| Aspecto | Organic (clásico) | Dragon 2028 |
|---|---|---|
| Ruta fija | `C:\ZOO` | Cualquier carpeta (recomendado: todas las soluciones al mismo nivel) |
| Control de versiones | Source Safe | **Git** |
| Arquitectura | **Monolítica** | **Modular y desacoplada** |
| Archivos de proyecto | Ninguno (VFP nativo) | `.vfpsln` (solución), `.vfpproj` (proyecto) |
| CLI | Ninguno | **dovfp** |
| Dependencias cruzadas | Permitidas | **Controladas / prohibidas entre módulos no relacionados** |

---

## Las 6 Soluciones de Dragon 2028

Todas conforman Dragon 2028. Estando en cualquiera de ellas, el contexto es `dragon2028`.

| Módulo | Descripción | Dependencias permitidas |
|---|---|---|
| **Organic.Core** | Núcleo base, sin dependencias externas | — (ninguna) |
| **Organic.Drawing** | Componentes de dibujo/UI | Core |
| **Organic.Generator** | Generación de código | Core, Drawing |
| **Organic.Feline** | Módulo felino/dominio | Core, Drawing, Generator |
| **Organic.Dragonfish** | Integración principal | Core, Drawing, Generator, Feline |

> **Nota adicional**: `Organic.ZL` puede existir como módulo auxiliar para utilidades de Zoo Logic.

### Cadena de dependencias
```
Organic.Core
    ↓
Organic.Drawing
    ↓
Organic.Generator
    ↓
Organic.Feline
    ↓
Organic.Dragonfish
```

Ningún módulo puede depender de uno superior en esta jerarquía. Esta es la regla fundamental de desacoplamiento.

---

## Estructura de cada Solución

### Proyectos Base (presentes en todas las soluciones)
```
Organic.{Modulo}.vfpsln          ← Archivo de solución dovfp
├── Organic.BusinessLogic/        ← Lógica de negocio principal
│   ├── Organic.{Modulo}.vfpproj ← Proyecto dovfp
│   ├── CENTRALSS/               ← Carpeta raíz del código fuente
│   │   ├── main{Modulo}2028.prg ← Punto de entrada
│   │   └── ... (PRGs de lógica)
│   └── AGENTS.md                ← Instrucciones para agentes de IA
├── Organic.Generated/            ← Código generado automáticamente
│   ├── Organic.{Modulo}.Generated.vfpproj
│   ├── Generados/               ← Archivos .prg generados
│   └── ADN/                     ← Definiciones de estructura de datos
├── Organic.Tests/                ← Tests del módulo
│   ├── Organic.Tests.vfpproj
│   ├── Tests/                   ← Tests nuevos (estilo Dragon 2028)
│   └── Tests.Legacy/            ← Tests heredados de Organic clásico
```

### Proyectos Opcionales (según necesidades del módulo)
```
├── Organic.Mocks/               ← Mocks para tests Legacy (generados)
├── Organic.Hooks/               ← Personalizaciones de generados (listados)
├── Organic.Assets/              ← Archivos fijos (scripts SQL, recursos)
├── Organic.Script/              ← Scripts de automatización
└── Organic.Sample/              ← Proyecto de demostración/startup
```

---

## dovfp CLI — Herramienta de Build

El CLI `dovfp` es el equivalente a `dotnet` para proyectos VFP Dragon 2028.

### Operaciones principales
- Crear soluciones (`.vfpsln`) y proyectos (`.vfpproj`)
- Compilar y ejecutar proyectos
- Gestionar referencias entre proyectos (reemplaza Nuget para VFP)
- Ejecutar tests con el framework FxuTestCase
- Generar código mediante templates

---

## Convenciones de Código

### Punto de entrada
- `Organic.Core` → `mainCore2028.PRG`
- `Organic.Drawing` → `Organic.Drawing`: `mainCore2028.PRG` o `mainDrawing2028.prg`
- Otros módulos → `main{NombreModulo}2028.prg`

### Estructura CENTRALSS
- Carpeta raíz del código fuente en `Organic.BusinessLogic`
- Contiene subcarpetas organizadas por dominio
- Cada clase en su propio `.prg` siguiendo convenciones FoxPro

### Tests
- **Nuevos** (carpeta `Tests/`): Patrón moderno Dragon 2028
- **Legacy** (carpeta `Tests.Legacy/`): Heredados de Organic clásico, en proceso de migración
- Registro de mocks: `Organic{Modulo}MockSetupRegistry.prg`

---

## Integración con Agentes de IA

Cada solución tiene `.github/` con:
- `agents/` — Agentes especializados (developer, test-engineer, auditor, refactor)
- `instructions/` — Instrucciones de desarrollo VFP, testing, dovfp build
- `prompts/` — Prompts para auditoría, desarrollo, refactor, tests
- `skills/` — Skills de auditoría de código, release notes

El MCP provee templates base derivados de Organic.Dragonfish. Cada proyecto puede especializarlos.
