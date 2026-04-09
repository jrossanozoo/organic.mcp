# Plan De Ejecucion Para Implementar Conocimiento MCP

## Objetivo

Extender este servidor MCP para que brinde asistencia operativa sobre Dragon2028, Organic y Lince, con prioridad funcional para Dragon2028 y con conocimiento aplicado al framework Organic sobre Visual FoxPro.

## Restricciones obligatorias

- No asumir caracteristicas modernas inexistentes en Visual FoxPro.
- No proponer edicion de archivos generados `din_*.prg`.
- Priorizar `Organic.BusinessLogic` para reglas de negocio y usar soluciones hermanas solo cuando la dependencia lo requiera.
- Mantener Dragon2028 como linea principal por defecto.

## Instrucciones de ejecucion

### 1. Revisar la base actual

- Inspeccionar tipos, handlers, utilidades y carpeta `src/knowledge`.
- Confirmar que la deteccion y la indexacion soportan lineas de negocio dinamicas.
- Identificar contenido desalineado con el framework real.

### 2. Consolidar el modelo base

- Incorporar Dragon2028 como `businessLine` de primera clase.
- Ajustar el default del servidor, de `mcp-config.json` y de Docker.
- Hacer dinamica la indexacion de categorias y lineas de negocio.

### 3. Incorporar conocimiento inicial

- Agregar contexto, arquitectura, estandares, buenas practicas y templates para Dragon2028.
- Corregir el contexto Organic para alinearlo con Nucleo, Dibujante, Generadores, Felino y productos finales.
- Alinear templates FoxPro con las reglas de NOTE, tabs, tipos de retorno y generado no editable.

### 4. Completar la interfaz MCP

- Exponer recursos dinamicos por linea y categoria.
- Agregar prompts de analisis de workspace, implementacion, reglas de negocio y migracion.
- Incorporar herramientas para analizar workspaces Dragon2028 y validar lineamientos FoxPro.

### 5. Validar operacion tecnica

- Ejecutar compilacion TypeScript.
- Corregir errores de compilacion o tipado.
- Reconstruir la imagen Docker.
- Levantar el servidor y verificar `/health`.

## Entregables esperados

- Codigo fuente actualizado del servidor MCP.
- Carpeta `src/knowledge` extendida con Dragon2028 y Organic alineados al framework real.
- Un documento con plan conceptual, resumen, guia de implementacion y plan de desarrollo.
- Este plan de ejecucion listo para reutilizarse como prompt operativo.
- Imagen Docker regenerada y contenedor levantado.

## Criterios de aceptacion

- `detect-business-line` reconoce Dragon2028 cuando hay `.vfpsln` o `.vfpproj`.
- Existe una herramienta para analizar workspaces Dragon2028.
- Existe una herramienta para validar lineamientos FoxPro.
- Los prompts priorizan Dragon2028 y no promueven lambdas ni method chaining para FoxPro.
- Los recursos exponen contexto, categorias, templates y estadisticas para las lineas disponibles.
- La compilacion pasa y el contenedor queda operativo.
