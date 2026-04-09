# Evaluación HTTP/SSE del servidor MCP

## Resumen

La causa más probable de que el cliente quede en un ciclo de `initializing` no está en Docker ni en el firewall, sino en que el código actual del repositorio no implementa un servidor MCP accesible por HTTP/SSE. En su estado actual, el proceso arranca únicamente con `StdioServerTransport`, por lo que puede ejecutarse dentro de un contenedor pero no atender clientes MCP remotos desde la red.

## Hallazgos

### 1. Bloqueante: el contenedor no expone un servidor MCP por HTTP/SSE

En la implementación actual el servidor importa y usa únicamente `StdioServerTransport`, y en `start()` conecta directamente esa instancia.

Evidencias:
- `src/server.ts`: import de `StdioServerTransport`
- `src/server.ts`: `const transport = new StdioServerTransport();`
- `src/server.ts`: `await this.server.connect(transport);`

No hay:
- `SSEServerTransport`
- `express`
- endpoint `/sse`
- endpoint `/messages`
- endpoint `/health`

Consecuencia:
- El cliente de VS Code intenta inicializar contra un endpoint HTTP/SSE.
- El contenedor no levanta ningún listener HTTP real para completar ese handshake.
- El cliente queda repitiendo `initializing`.

### 2. Bloqueante: el healthcheck del contenedor es un falso positivo

El `HEALTHCHECK` actual solo ejecuta:

```dockerfile
CMD node -e "console.log('Health check passed')" || exit 1
```

Eso significa que Docker considera sano al contenedor aunque:
- no exista ningún puerto escuchando
- no haya endpoints HTTP disponibles
- el servidor MCP no pueda atender clientes de red

Consecuencia:
- El despliegue aparenta estar bien.
- El contenedor figura como healthy.
- Pero funcionalmente el servicio MCP remoto sigue roto.

### 3. Alta: la configuración de puertos está desalineada

En el código versionado actual:
- `src/server.ts` fija el puerto en `3000`
- `Dockerfile` expone `3000`
- `package.json` usa `docker run -p 3000:3000`

Esto además no está alineado con las pruebas recientes en puertos `3100`, `3101` o `8090`.

Consecuencia:
- Hay riesgo de diagnosticar sobre un puerto mientras el código sigue configurado con otro.
- El comportamiento real depende de cambios locales no reflejados en el estado actual del repositorio.

### 4. Alta: no existe soporte multi-cliente en el estado actual del repo

El requisito era permitir acceso simultáneo desde varios equipos de la red.

Pero el código actual no implementa:
- transporte HTTP/SSE
- sesiones aisladas por cliente
- un `Map` de conexiones por `sessionId`
- enrutamiento de `POST /messages` hacia la sesión correcta

Consecuencia:
- En el estado actual del árbol, el soporte multiusuario no existe todavía.

### 5. Media: el estado expuesto por el servidor está desactualizado

`getServerInfo()` sigue reportando solo:

```ts
businessLines: ['organic', 'lince']
```

Esto no explica el problema de inicialización, pero indica que el código actual no está alineado con otras ampliaciones que se venían trabajando.

## Conclusión

La causa raíz más probable del problema es que el repositorio actual volvió a una versión donde el servidor MCP solo funciona por `stdio`.

Con este estado:
- el contenedor puede arrancar
- Docker puede mostrarlo como healthy
- pero no existe servicio MCP por red
- y por eso VS Code remoto queda en `initializing`

## Recomendaciones

### Cambios necesarios

1. Reintroducir transporte HTTP/SSE real en `src/server.ts`
   - usar `express`
   - usar `SSEServerTransport`
   - exponer `/sse`
   - exponer `/messages`
   - exponer `/health`

2. Hacer que el puerto venga de `process.env.PORT`

3. Reemplazar el `HEALTHCHECK` por una llamada real a `/health`

4. Implementar sesiones aisladas por cliente
   - por ejemplo con `Map<sessionId, { server, transport }>`
   - una instancia MCP por conexión SSE

### Riesgo adicional a revisar

Si en una versión futura se usa `express.json()` globalmente antes del endpoint MCP de mensajes, eso también puede romper la inicialización, porque consume el body del request antes de que el SDK de MCP lo procese. No parece ser el problema del estado actual del repositorio, pero sí es un punto crítico a validar cuando se reconstruya la solución HTTP/SSE.

## Estado recomendado

Para que esta solución cumpla el objetivo original, el servidor debe quedar así:
- ejecutable dentro de Docker
- accesible por HTTP/SSE desde la red
- configurable por `PORT`
- con healthcheck real
- con soporte simultáneo para múltiples clientes VS Code
