---
id: dragon2028-docker-ops
title: "Operaciones Docker — organic.mcp"
description: "Instrucciones para construir, actualizar y operar el servidor MCP como container Docker en red"
tags: [docker, mcp, deployment, http, sse, network, build, update]
version: "1.0.0"
---

# Operaciones Docker — organic.mcp

## Arquitectura

El servidor MCP puede funcionar en dos modos:
- **StdIO** (defecto local): VS Code se conecta directamente al proceso
- **HTTP/SSE** (Docker/red): el container expone el MCP vía HTTP para toda la red

---

## Comandos Docker Compose

### Primera vez / Build inicial
```bash
# Desde la carpeta raíz del MCP (organic.mcp/)

# 1. Compilar TypeScript
npm run build

# 2. Construir imagen Docker
docker compose build

# 3. Levantar el container
docker compose up -d

# 4. Verificar que funciona
curl http://localhost:3000/health
```

### Actualizar solo el knowledge base (sin rebuild)
El knowledge base está montado como volumen — se actualiza en tiempo real sin rebuild:
```bash
# Agregar/editar archivos en src/knowledge/
# El cambio es visible inmediatamente (el cache MCP expira en 5 min o al reiniciar)

# Para forzar recarga del cache:
docker compose restart mcp-organic
```

### Actualizar código TypeScript (rebuild necesario)
```bash
# 1. Compilar nuevos cambios
npm run build

# OR: reconstruir imagen completa (si se agregaron dependencias npm)
npm run docker:compose-rebuild
# Equivale a: docker compose down && docker compose build --no-cache && docker compose up -d
```

### Comandos individuales
```bash
# Compilar imagen
npm run docker:build
# Equivale a: docker build -t zoocode-mcp-organic .

# Levantar con compose
npm run docker:compose-up

# Bajar
npm run docker:compose-down

# Rebuild completo
npm run docker:compose-rebuild

# Ver logs en tiempo real
npm run docker:logs
```

---

## Exponer en Red Local

### Verificar que el container está corriendo
```bash
docker compose ps
# o
docker ps --filter name=mcp-organic
```

### Obtener IP de la máquina host
```powershell
# Windows
ipconfig | findstr "IPv4"
```

### URL de acceso desde otros equipos
```
http://{IP-HOST}:3000/sse      ← SSE endpoint para MCP
http://{IP-HOST}:3000/health   ← Health check
```

---

## Configurar VS Code en otros equipos de la red

Para conectarse al MCP desde VS Code en otro equipo, agregar en `.vscode/mcp.json` o `settings.json`:

```json
{
  "mcp": {
    "servers": {
      "zoocode-organic": {
        "type": "sse",
        "url": "http://{IP-HOST}:3000/sse"
      }
    }
  }
}
```

---

## Ciclo de Actualización Típico

```
Desarrollo local:
  1. Editar src/knowledge/*.md  → visible de inmediato (cache 5 min)
  2. Editar src/**/*.ts         → npm run build → docker compose restart
  3. Agregar npm dependencies   → npm install → npm run build → npm run docker:compose-rebuild

Deploy red:
  1. git push → CI genera imagen → pull en server
  2. docker compose pull && docker compose up -d
```

---

## Variables de Entorno

| Variable | Default | Descripción |
|---|---|---|
| `TRANSPORT` | `http` (en Docker) / `stdio` (local) | Modo de transporte |
| `PORT` | `3000` | Puerto HTTP |
| `KNOWLEDGE_BASE_PATH` | `./src/knowledge` | Ruta base del knowledge |
| `DEFAULT_BUSINESS_LINE` | `organic` | BL por defecto sin contexto |
| `LOG_LEVEL` | `info` | Nivel de logging |
| `NODE_ENV` | `production` (Docker) | Entorno Node |

---

## Troubleshooting

| Síntoma | Causa | Solución |
|---|---|---|
| `curl: connection refused` | Container no iniciado o puerto incorrecto | `docker compose ps`, verificar puerto 3000 |
| Health devuelve error | Container iniciando (start_period 10s) | Esperar 10-15 seg e intentar de nuevo |
| Knowledge no actualiza | Cache activo (TTL 5 min) | `docker compose restart mcp-organic` |
| Build falla en TypeScript | Errores de compilación | `npm run build` local para ver errores detallados |
| `SSE session not active` | Cliente conectó a /messages sin /sse activo | Conectar primero a /sse, luego enviar a /messages |
