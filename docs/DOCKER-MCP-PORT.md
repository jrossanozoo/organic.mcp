# Docker MCP Port Guide

## Objetivo

Esta guía explica cómo:
- compilar el servidor MCP
- generar la imagen Docker
- levantar el contenedor
- cambiar el puerto sin modificar el código fuente

La solución actual soporta dos modos:
- `stdio`: para uso local integrado
- `http`: para exponer el servidor MCP por red usando HTTP/SSE

## Requisitos

- Node.js 18 o superior
- Docker Desktop o Docker Engine con Compose v2
- Dependencias del proyecto instaladas

## 1. Instalar dependencias

```powershell
npm install
```

Esto también genera o actualiza `package-lock.json`, que es necesario para que el `Dockerfile` pueda ejecutar `npm ci` correctamente.

## 2. Compilar el proyecto

```powershell
npm run build
```

Esto genera los archivos compilados en `dist/`.

## 3. Generar la imagen Docker

```powershell
npm run docker:build
```

Equivale a:

```powershell
docker build -t zoologic-mcp-organic .
```

## 4. Levantar el contenedor en modo HTTP/SSE

### Opción recomendada: Docker Compose

```powershell
docker compose up -d --build
```

Esto:
- construye la imagen
- levanta el contenedor
- expone el puerto configurado
- arranca el servidor MCP en modo HTTP/SSE

### Opción directa: Docker Run

```powershell
npm run docker:run
```

Equivale a:

```powershell
docker run -e TRANSPORT=http -e PORT=3101 -p 3101:3101 zoologic-mcp-organic
```

## 5. Verificar que el servidor esté funcionando

```powershell
Invoke-WebRequest -Uri http://localhost:3101/health -UseBasicParsing
```

Si todo está bien, debe devolver un JSON similar a este:

```json
{
  "status": "ok",
  "server": "zoocode-mcp-organic",
  "version": "1.0.0",
  "transport": "http/sse"
}
```

## 6. Cómo cambiar el puerto sin tocar el código

## Regla general

El puerto no debe modificarse en `src/server.ts`.

La implementación actual ya evita el hardcodeo leyendo el puerto desde la variable de entorno `PORT`.

### Dónde se usa `PORT`

- `src/server.ts`: el servidor lee `process.env.PORT`
- `Dockerfile`: define un valor por defecto
- `docker-compose.yml`: publica y propaga el mismo puerto

## Cambiar el puerto con Docker Compose

Por ejemplo, para usar el puerto `8090`:

```powershell
$env:PORT=8090
docker compose up -d --build
```

O en una sola línea:

```powershell
$env:PORT=8090 ; docker compose up -d --build
```

Con eso, automáticamente:
- el proceso Node escucha en `8090`
- Docker publica `8090:8090`
- el `healthcheck` consulta `http://localhost:8090/health`

## Cambiar el puerto con Docker Run

```powershell
docker run -e TRANSPORT=http -e PORT=8090 -p 8090:8090 zoologic-mcp-organic
```

## 7. Configuración del cliente MCP

Si el servidor está en la máquina `192.168.8.75` y usa el puerto `3101`, la URL SSE del cliente es:

```json
{
  "servers": {
    "zoologic.mcp.organic": {
      "type": "sse",
      "url": "http://192.168.8.75:3101/sse"
    }
  }
}
```

Si cambiás el puerto, solo actualizás la URL del cliente. Por ejemplo, para `8090`:

```json
{
  "servers": {
    "zoologic.mcp.organic": {
      "type": "sse",
      "url": "http://192.168.8.75:8090/sse"
    }
  }
}
```

## 8. Logs del contenedor

Para ver los logs:

```powershell
docker logs mcp-organic-server --tail 100
```

O en seguimiento continuo:

```powershell
docker logs -f mcp-organic-server
```

## 9. Detener el servicio

Con Docker Compose:

```powershell
docker compose down
```

Con Docker Run:

```powershell
docker stop mcp-organic-server
```

## 10. Recomendaciones importantes

### No agregar `express.json()` globalmente

No debe agregarse `app.use(express.json())` antes del endpoint `/messages`.

El SDK de MCP necesita leer el cuerpo crudo del request. Si `express.json()` consume el body antes, el cliente puede quedar en un ciclo infinito de `initializing`.

### Usar siempre el mismo puerto en todos los puntos

Cuando cambies el puerto, debés mantener consistencia entre:
- variable de entorno `PORT`
- mapeo de puertos Docker
- URL del cliente MCP

La solución actual ya reduce ese riesgo porque Compose usa la misma variable `PORT` para todo.

## 11. Flujo recomendado completo

```powershell
npm install
npm run build
docker compose up -d --build
Invoke-WebRequest -Uri http://localhost:3101/health -UseBasicParsing
```

## 12. Flujo recomendado con puerto personalizado

```powershell
npm install
npm run build
$env:PORT=8090
docker compose up -d --build
Invoke-WebRequest -Uri http://localhost:8090/health -UseBasicParsing
```
