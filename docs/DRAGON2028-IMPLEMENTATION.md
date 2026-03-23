# Dragon 2028 — Implementación en organic.mcp

**Fecha:** Marzo 2026  
**Versión MCP resultante:** 1.0.0 → 2.0.0

---

## Contexto

El servidor MCP `organic.mcp` provee herramientas y base de conocimiento para el desarrollo de productos Zoo Logic. Originalmente soportaba dos líneas de desarrollo: **Organic** y **Lince**. Este documento describe la incorporación de **Dragon 2028** como tercera línea.

### ¿Qué es Dragon 2028?

Dragon 2028 es la migración del proyecto Organic clásico a una arquitectura VFP modular y desacoplada.

| Aspecto | Organic clásico | Dragon 2028 |
|---|---|---|
| Ruta | `C:\ZOO` (fija) | Cualquier carpeta |
| Control de versiones | Source Safe | **Git** |
| Arquitectura | Monolítica | **Modular** |
| Archivos de proyecto | Ninguno | `.vfpsln` / `.vfpproj` |
| CLI | Ninguno | **dovfp** |

### Las 6 soluciones que conforman Dragon 2028

```
Organic.Core → Organic.Drawing → Organic.Generator → Organic.Feline → Organic.Dragonfish
```

Todas ellas se encuentran en el mismo directorio que`organic.mcp` (`../{NombreModulo}`).

Regla fundamental: cada módulo **solo puede depender de módulos a su izquierda** en la cadena anterior.

---

## Plan Original

### Fase 1 — Extensión del sistema de tipos
- Agregar `'dragon2028'` a `BusinessLine`
- Agregar `projectModule?: string` a `ProjectContext`

### Fase 2 — Detección de Dragon 2028
- Reglas de detección con pesos altos (400–500) para señales exclusivas de Dragon 2028
- Detección del módulo específico desde la ruta del proyecto

### Fase 3 — Base de conocimiento Dragon 2028
- Crear `src/knowledge/dragon2028/` con contexto, arquitectura, best-practices, templates

### Fase 4 — Actualizar handlers
- `prompts.ts`: agregar prompt base Dragon 2028 con cadena de dependencias
- `resources.ts`: agregar `dragon2028` a business lines, exponer templates `.github`
- `tools.ts`: actualizar enums + nueva herramienta `get-github-template`

### Fase 5 — Docker HTTP/SSE
- Modo HTTP/SSE condicional en `server.ts` (`TRANSPORT=http`)
- `Dockerfile` actualizado con health check real
- Nuevo `docker-compose.yml` con volumen de knowledge

### Fase 6 — Package.json y documentación operativa
- Scripts Docker Compose
- Knowledge item con instrucciones de operación del container

---

## Ejecución — Archivos Modificados / Creados

### Archivos modificados

| Archivo | Cambios |
|---|---|
| [src/types/index.ts](src/types/index.ts) | `BusinessLine` extendido a `'organic' \| 'lince' \| 'dragon2028'`; `projectModule?: string` en `ProjectContext` |
| [src/utils/context-detector.ts](src/utils/context-detector.ts) | 3 nuevas reglas de detección (pesos 200–400); `detectContext()` inicializa `dragon2028` en scores y detecta módulo; `detectFromEnvironment()` acepta `dragon2028`; método `detectDragon2028Module()`; `getDefaultContext()` incluye Dragon 2028 |
| [src/handlers/prompts.ts](src/handlers/prompts.ts) | Entrada `dragon2028` en `basePrompts` con prompt completo (cadena de deps, convenciones, diferencias vs Organic); `buildProjectSection()` muestra `projectModule` y dependencias; métodos helper `getDragon2028AllowedDeps()` / `getDragon2028ForbiddenDeps()`; `getAvailablePrompts()` lista Dragon 2028 |
| [src/handlers/resources.ts](src/handlers/resources.ts) | `businessLines` incluye `dragon2028`; nuevos URIs `templates://dragon2028/github-agents/{Module}` y `templates://dragon2028/github-instructions`; `parseResourceUri()` y `getResource()` manejan los nuevos tipos; métodos `getGithubAgentsResource()` y `getGithubInstructionsResource()`; descripción del comparison actualizada |
| [src/handlers/tools.ts](src/handlers/tools.ts) | 11 enums de `businessLine` actualizados a `['organic', 'lince', 'dragon2028']`; nueva herramienta `get-github-template`; `getDetectionRecommendations()` incluye Dragon 2028; implementación `getGithubTemplate()` |
| [src/server.ts](src/server.ts) | Import de `SSEServerTransport` y `express`; campo `activeHttpTransport`; `start()` selecciona modo StdIO vs HTTP según `TRANSPORT`; método `startHttpServer()` con rutas `/sse`, `/messages`, `/health` |
| [Dockerfile](Dockerfile) | `ENV TRANSPORT=http`; dependencias de producción incluyen express; heath check real vía `wget`; comentarios actualizados |
| [package.json](package.json) | Dependencia `express ^4.18.0`; devDependency `@types/express ^4.17.21`; scripts `docker:compose-up`, `docker:compose-down`, `docker:compose-rebuild`, `docker:logs` |

### Archivos creados

#### Knowledge base Dragon 2028

| Archivo | Contenido |
|---|---|
| `src/knowledge/dragon2028/context/dragon2028-context.md` | Qué es Dragon 2028, diferencias con Organic, tabla de módulos, estructura de solución |
| `src/knowledge/dragon2028/context/docker-ops.md` | **Instrucciones de operación Docker**: build inicial, actualizar knowledge, rebuild completo, exponer en red, variables de entorno, troubleshooting |
| `src/knowledge/dragon2028/architecture/modular-architecture.md` | Los 6 módulos y sus responsabilidades, diagrama de capas, proyectos internos de cada solución |
| `src/knowledge/dragon2028/architecture/dependency-chain.md` | Regla de dependencias, tabla de deps permitidas, señales de violación, estrategias de resolución (mover a Core, inversión de deps, eventos), checklist de auditoría |
| `src/knowledge/dragon2028/best-practices/dovfp-cli.md` | CLI dovfp: comandos, archivos `.vfpsln`/`.vfpproj`, flujo de build, scripts PowerShell, Azure Pipelines, troubleshooting |
| `src/knowledge/dragon2028/best-practices/project-structure.md` | Layout completo de una solución, convenciones de nomenclatura, gestión del código generado, control de versiones Git |
| `src/knowledge/dragon2028/templates/foxpro-test-templates.md` | Templates de test FoxPro con FxuTestCase: unitarios, integración, legacy, assertions disponibles |
| `src/knowledge/dragon2028/templates/test-templates.md` | Estrategia de testing por módulo, pirámide de tests, templates con mocks, naming conventions, comandos dovfp |
| `src/knowledge/dragon2028/source-repository/README.md` | Navegación del ecosistema de repos Dragon 2028 |
| `src/knowledge/dragon2028/source-repository/github-templates/base-agents.md` | Templates canónicos para `.github/agents/` (developer, test-engineer, auditor, refactor) derivados de Organic.Dragonfish |
| `src/knowledge/dragon2028/source-repository/github-templates/base-instructions.md` | Templates para `.github/instructions/` y `copilot-instructions.md` |

#### Infraestructura Docker

| Archivo | Contenido |
|---|---|
| [docker-compose.yml](docker-compose.yml) | Servicio `mcp-organic`, puerto 3000, volumen `./src/knowledge`, restart `unless-stopped`, health check |

---

## Decisiones de Diseño

### Detección de Dragon 2028
Dragon 2028 se detecta con pesos superiores a Organic y Lince (max 500 vs 120) porque sus señales son **exclusivas**:
- Archivos `.vfpsln` no existen en ningún otro contexto VFP
- Nombres de carpeta `Organic.Core`, `Organic.Drawing`, etc. son inequívocos
- La detección por nombre de ruta (`detectDragon2028Module`) no requiere analizar contenido y es O(1)

### Estrategia `.github` — Hub-spoke
El MCP almacena los templates canónicos derivados de **Organic.Dragonfish** (el módulo más completo). Cada proyecto mantiene su `.github/` propio con especialización:
- VS Code carga instrucciones **por workspace** — un `.github` central rompería la asociación módulo-instrucción
- Cada módulo tiene restricciones de dependencia distintas (Core no puede depender de nada, Dragonfish puede depender de todo)
- La herramienta `get-github-template` permite sincronizar desde el MCP cuando hay cambios

### Transporte HTTP/SSE
- `TRANSPORT=stdio` (sin variable): comportamiento original, sin romper configuraciones existentes de VS Code
- `TRANSPORT=http` (Docker): Express con SSE permite múltiples clientes simultáneos en red
- Una sola instancia Docker sirve a todos los equipos del equipo

### Acceso a repos hermanos
El MCP **no** monta los repos hermanos en Docker. La herramienta `detect-business-line` puede analizar rutas locales (`../Organic.Core`) cuando se usa en desarrollo local; en Docker solo sirve el knowledge base.

---

## Herramientas Nuevas / Actualizadas

| Herramienta | Cambio |
|---|---|
| `detect-business-line` | Ahora puede devolver `dragon2028` + `projectModule` |
| `get-context-prompt` | Prompt Dragon 2028 con cadena de deps y módulo activo |
| `search-knowledge` | Busca en `src/knowledge/dragon2028/` |
| `get-best-practices` | Incluye best-practices Dragon 2028 |
| `get-architectural-patterns` | Incluye arquitectura modular Dragon 2028 |
| `get-github-template` *(nueva)* | Template base de `.github/agents/` e `.github/instructions/` por módulo |
| Todos los demás | Enum `businessLine` actualizado a `['organic', 'lince', 'dragon2028']` |

---

## Recursos MCP Nuevos

```
knowledge://dragon2028/architecture          → Patrones arquitectónicos
knowledge://dragon2028/best-practices        → Mejores prácticas (dovfp, estructura)
knowledge://dragon2028/index                 → Índice completo
knowledge://dragon2028/statistics            → Estadísticas del knowledge base
templates://dragon2028/test-templates        → Templates de test FoxPro
templates://dragon2028/github-agents/{Mod}   → Template de agentes por módulo
templates://dragon2028/github-instructions   → Template de instructions
```

---

## Verificación Post-Implementación

```bash
# Compilación TypeScript → exitosa (0 errores)
npm run build

# Detección Dragon 2028 (desarrollo local)
# Herramienta: detect-business-line
# Argumento:   projectPath = "C:\Users\jrossano\Repositorios\Organic.Core"
# Resultado esperado: businessLine=dragon2028, projectModule=Organic.Core

# Levantar en Docker
npm run build
docker compose up -d
curl http://localhost:3000/health
# Resultado esperado: {"status":"ok","server":"zoocode-mcp-organic",...}
```

---

## Ciclo de Actualización del MCP

| Cambio | Comando |
|---|---|
| Solo archivos `.md` en knowledge | `docker compose restart mcp-organic` |
| Código TypeScript (`.ts`) | `npm run build` → `docker compose restart mcp-organic` |
| Nuevas dependencias npm | `npm install` → `npm run build` → `npm run docker:compose-rebuild` |

> Las instrucciones completas de operación Docker están disponibles como knowledge item consultable:  
> `search-knowledge(businessLine='dragon2028', query='docker operaciones build')`
