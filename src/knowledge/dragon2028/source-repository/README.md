# Dragon 2028 — Source Repository

## Estructura de Repositorios

Los proyectos Dragon 2028 son repositorios Git independientes ubicados en la misma carpeta base.

### Repositorios del Ecosistema
```
{CarpetaBase}/
  ├── Organic.Core/          ← git init, rama main
  ├── Organic.Drawing/       ← git init, rama main
  ├── Organic.Generator/     ← git init, rama main
  ├── Organic.Feline/        ← git init, rama main
  ├── Organic.Dragonfish/    ← git init, rama main
  └── organic.mcp/           ← Este servidor MCP
```

## Convenciones de Código Fuente

### Carpeta CENTRALSS
Carpeta raíz del código fuente en `Organic.BusinessLogic/CENTRALSS/`. Todas las clases de negocio del módulo viven aquí, organizadas en subcarpetas por dominio.

### Archivos de punto de entrada
- `mainCore2028.PRG` — Inicialización del módulo
- `main{Modulo}2028.prg` — Variante por módulo

### Clases base en Core
Las clases base que todos los módulos heredan están en `Organic.Core/Organic.BusinessLogic/CENTRALSS/Nucleo/`.

## Templates de Agentes IA

Ver `github-templates/` para los templates base de `.github/` derivados de Organic.Dragonfish.
Cada proyecto puede especializar estos templates manteniendo la estructura base.
