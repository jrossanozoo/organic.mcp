# Plan Conceptual De Implementacion Del Conocimiento MCP

## Resumen

Esta etapa debe consolidar al servidor MCP como capa de conocimiento aplicada al framework Organic sobre Visual FoxPro, con Dragon2028 como linea principal. El objetivo no es solo almacenar documentos, sino transformar ese conocimiento en tres mecanismos complementarios:

- Recursos para exponer contexto estable, navegable y reutilizable.
- Prompts para orientar asistencia contextual segun linea, workspace y tipo de tarea.
- Herramientas para analizar soluciones, validar lineamientos y devolver informacion accionable.

## Plan conceptual de implementacion

### 1. Modelo de conocimiento

El conocimiento debe estructurarse por linea de negocio y por funcion operativa:

- `context`: reglas base, prioridades de analisis, restricciones del lenguaje y del framework.
- `architecture`: organizacion de soluciones, subproyectos, dependencias y puntos de extension.
- `standards`: lineamientos de codificacion y validaciones objetivas.
- `best-practices`: criterios para ubicar reglas, distinguir generado y especializacion, y navegar workspaces.
- `templates`: esqueletos reutilizables para NOTE, tests y otras piezas repetibles.

### 2. Estrategia MCP

Cada tipo de conocimiento debe publicarse por el canal mas util:

- Recurso cuando el contenido sea estable y de consulta directa.
- Prompt cuando el contenido deba guiar razonamiento o generacion contextual.
- Herramienta cuando haga falta analizar estructura real del workspace, validar codigo o producir una salida estructurada.

### 3. Priorizacion funcional

Dragon2028 debe ser la prioridad funcional porque es la linea principal. En consecuencia:

- La deteccion por defecto debe resolver Dragon2028 primero si encuentra `.vfpsln` o `.vfpproj`.
- El MCP debe entender `ProjectReference`, `AppReference` y la navegacion entre soluciones hermanas.
- La asistencia debe priorizar `Organic.BusinessLogic` como punto de entrada a reglas de negocio.
- La validacion debe reflejar restricciones reales del lenguaje FoxPro, no un modelo moderno generico.

### 4. Modelo de gobernanza del conocimiento

El conocimiento debe evolucionar con un criterio claro:

- Reglas base compartidas entre Organic y Dragon2028 deben mantenerse consistentes.
- Diferencias de estructura o de despliegue deben documentarse por linea.
- El generado no debe recibir conocimiento que implique edicion manual.
- Cada nueva incorporacion debe identificar si corresponde a recurso, prompt o herramienta.

## Guia de implementacion

### Fase 1. Base tecnica

- Extender tipos, deteccion y busqueda para incorporar Dragon2028 como primera clase.
- Hacer dinamica la indexacion de categorias y lineas de negocio.
- Exponer recursos de conocimiento a partir del filesystem real.

### Fase 2. Conocimiento base

- Documentar lineamientos FoxPro compartidos.
- Documentar arquitectura y navegacion de workspaces Dragon2028.
- Documentar estructura monolitica Organic y reglas de especializacion.
- Agregar templates de NOTE y de tests FoxPro.

### Fase 3. Conocimiento aplicado

- Crear prompts de arquitectura, implementacion, reglas de negocio, migracion y analisis de workspace.
- Implementar analisis de workspace Dragon2028 sobre `.vfpsln` y `.vfpproj`.
- Implementar validacion heuristica de lineamientos FoxPro.

### Fase 4. Cierre operativo

- Validar compilacion TypeScript.
- Reconstruir imagen Docker.
- Levantar el servidor y comprobar health check.
- Ajustar conocimiento o handlers si la salida no es util o consistente.

## Plan de desarrollo

### Etapa 1. Fundacion

- Normalizar tipos y defaults.
- Hacer dinamico el buscador de conocimiento.
- Corregir los contextos que estaban desalineados con el framework real.

### Etapa 2. Soporte Dragon2028

- Incorporar deteccion y analisis de soluciones dovfp.
- Publicar conocimiento especifico de arquitectura modular.
- Priorizar recursos y prompts para Dragon2028.

### Etapa 3. Soporte Organic

- Reforzar contexto, arquitectura y especializacion del monolito.
- Alinear templates FoxPro con las reglas comunes.

### Etapa 4. Herramientas aplicadas

- Validacion FoxPro.
- Analisis de workspace.
- Evolucion futura hacia validaciones mas profundas sobre clases, propiedades y herencia.

### Etapa 5. Operacion y mejora continua

- Medir utilidad de recursos, prompts y herramientas.
- Incorporar nuevos documentos a partir de casos reales.
- Expandir soporte hacia definiciones XML, ADN y ayudas basadas en NOTE.
