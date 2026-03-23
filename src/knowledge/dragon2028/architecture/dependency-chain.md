---
id: dragon2028-dependency-chain
title: "Cadena de Dependencias Dragon 2028"
description: "Reglas de dependencia entre módulos Dragon 2028 y cómo detectar y resolver violaciones"
tags: [dragon2028, dependencies, coupling, decoupling, architecture, rules]
version: "1.0.0"
---

# Cadena de Dependencias Dragon 2028

## Regla Fundamental

La dependencia entre módulos Dragon 2028 es **unidireccional y jerárquica**:

```
Core → Drawing → Generator → Feline → Dragonfish
```

**Un módulo solo puede depender de módulos que están a su IZQUIERDA en esta cadena.**

### Tabla de dependencias permitidas

| Módulo | Puede depender de |
|---|---|
| `Organic.Core` | — (ninguno) |
| `Organic.Drawing` | `Organic.Core` |
| `Organic.Generator` | `Organic.Core`, `Organic.Drawing` |
| `Organic.Feline` | `Organic.Core`, `Organic.Drawing`, `Organic.Generator` |
| `Organic.Dragonfish` | `Organic.Core`, `Organic.Drawing`, `Organic.Generator`, `Organic.Feline` |

---

## Cómo se Definen las Dependencias en dovfp

En el archivo `.vfpproj` se declaran las referencias:

```xml
<!-- Organic.Drawing.vfpproj -->
<References>
  <Reference>
    <ProjectGuid>84b31fd4-...</ProjectGuid>
    <Name>Organic.Core</Name>
    <RelativePath>..\Organic.Core\Organic.BusinessLogic\Organic.Core.vfpproj</RelativePath>
  </Reference>
</References>
```

Las referencias circulares o hacia módulos de mayor nivel son detectadas en tiempo de build por dovfp.

---

## Señales de Violación de Dependencias

### En código VFP

```foxpro
* ⚠️ VIOLACIÓN: Drawing referenciando Generator
* Esto está en Organic.Drawing pero llama a algo de Organic.Generator
loGenerator = CreateObject('cGeneradorABM')  && cGeneradorABM vive en Generator

* ✅ CORRECTO: Abstracción en Drawing (o mover funcionalidad a Core)
loGenerator = This.oGenStrategy.Generar()   && Inverted dependency via interface
```

### En estructura de carpetas
Buscar referencias como `_Nucleo/`, `_Dibujante/`, `_Taspein/` dentro de un módulo. Estas son copias/referencias de módulos superiores que indican dependencia pendiente de resolver. Ejemplo en Organic.Feline:
```
Organic.Feline\Organic.BusinessLogic\CENTRALSS\
  ├── _Nucleo/        ← referencia heredada de Core
  ├── _Dibujante/     ← referencia heredada de Drawing
  └── _Taspein/       ← referencia heredada
```

---

## Cómo Resolver Violaciones

### Patrón 1: Mover a Core (más común)
Si una funcionalidad en `Drawing` usa algo de `Generator`:
1. Verificar si la funcionalidad es genérica → moverla a `Core`
2. Actualizar referencias en ambos módulos para usar la versión de Core

### Patrón 2: Inversión de Dependencias
Si `Drawing` necesita comportamiento de `Generator` pero no puede crear esa dependencia:
```foxpro
* En Organic.Core (o Organic.Drawing): definir interface/evento
Define Class IGeneradorStrategy as Custom
    Procedure Generar(toDatos As Object)
    EndProc
EndDefine

* En Organic.Generator: implementar
Define Class cGeneradorABM as IGeneradorStrategy
    Procedure Generar(toDatos As Object)
        * implementación real
    EndProc
EndDefine

* En Organic.Drawing: usar la abstracción (inyectada desde afuera)
Define Class cFormularioBase as Form
    oGenerador = null  && se inyecta desde Dragonfish al inicializar
    ...
EndDefine
```

### Patrón 3: Evento/Callback
Si la dependencia es para notificaciones:
```foxpro
* Drawing publica un evento, Generator (desde Dragonfish) se suscribe
* Evita que Drawing conozca a Generator
```

### Patrón 4: Eliminar referencia heredada
Para las carpetas `_Nucleo/`, `_Dibujante/` que son copias:
1. Identificar qué clases se usan de esas carpetas
2. Convertirlas en referencias reales al módulo correcto vía dovfp
3. Eliminar la copia local

---

## Auditoría de Dependencias

Para detectar violaciones en un proyecto Dragon 2028, buscar en CENTRALSS:

```powershell
# Buscar CreateObject con clases que pertenecen a módulos superiores
# Ejemplo: en Organic.Drawing buscar clases de Generator
Select-String -Path "Organic.Drawing\Organic.BusinessLogic\CENTRALSS\**\*.prg" `
  -Pattern "CreateObject\('c(Generador|Felino|Dragon)" -Recurse
```

### Checklist de dependencias limpias
- [ ] `*.vfpproj` solo referencia módulos permitidos en `<References>`
- [ ] No hay carpetas `_Nucleo/`, `_Dibujante/` (copias locales) — o están marcadas como temporales
- [ ] No hay `CreateObject()` que instancie clases de módulos superiores
- [ ] No hay includes (`#include`) de headers de módulos superiores
- [ ] Las tablas DBF compartidas están en Core o en un proyecto Assets separado
