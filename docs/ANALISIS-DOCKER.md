# Solución al Problema: \initializing\ infinito en MCP con Express (Docker / HTTP)

Cuando el servidor MCP se configura para ejecutarse en modo HTTP/SSE en un contenedor Docker y permite múltiples clientes, es muy frecuente que la conexión inicial del cliente (VS Code) se quede en un bucle infinito que dice \initializing\.

## 1. La Causa: \express.json()\

El SDK oficial de MCP (\@modelcontextprotocol/sdk\) utiliza la función \	ransport.handlePostMessage(req, res)\ para procesar los mensajes JSON-RPC entrantes en el endpoint \/messages\. 

Para funcionar, esta función interna **necesita leer el stream crudo (raw body text)** de la petición HTTP.

Sin embargo, si en tu servidor habilitaste el middleware de body-parsing típico de las APIs REST:
\\\	ypescript
const app = express();
app.use(express.json());  //  ESTA LÍNEA CAUSA EL ERROR
\\\

Este middleware intercepta la petición \POST\, consume por completo el stream de datos para parsearlo a un objeto JavaScript (\
eq.body\), y luego pasa el control al siguiente handler. 
Cuando finalmente el SDK de MCP intenta leer el stream, **ya está vacío**. Por lo tanto, el proceso interno se queda esperando eternamente datos que nunca llegarán, bloqueando completamente la inicialización del cliente.

## 2. La Solución (Cómo arreglarlo)

La solución es simple: **No uses \express.json()\ globalmente**, o elimínalo si no lo utilizas.

El SDK de Model Context Protocol analiza el cuerpo de la petición por su cuenta en el endpoint correspondiente. Si solo tienes los endpoints del MCP (como \/sse\, \/messages\ y \/health\), puedes eliminar la instrucción sin problemas.

### Código Incorrecto:
\\\	ypescript
const app = express();
app.use(express.json()); // BORRAR ESTA LÍNEA

// ... resto del código ...
app.post('/messages', async (req, res) => {
    // Aquí el transport se colgará
    await session.transport.handlePostMessage(req, res);
});
\\\

### Código Correcto:
\\\	ypescript
const app = express();
// No aplicar middleware global de json()

app.post('/messages', async (req, res) => {
    const sessionId = req.query.sessionId as string;
    const session = sessions.get(sessionId);
    if (!session) return res.status(404).send('Session not found');

    // Ahora pasará sin problemas porque el stream está intacto
    await session.transport.handlePostMessage(req, res);
});
\\\

---

## 3. Checklist Adicional (Si el problema persiste)

Si ya removiste \express.json()\ y aún así se queda colgado, revisa estos detalles de implementación para soporte *multi-cliente*:

1. **Rutas coincidentes en el Transport:**
   Asegúrate de que la URL del endpoint en el constructor del SSEServerTransport coincida con la forma en que los clientes van a enviar los mensajes.
   \\\	ypescript
   // Al crear la conexión en /sse
   const sseTransport = new SSEServerTransport(\/messages?sessionId=\\, res);
   \\\

2. **No te olvides de los wait:**
   Manejar la petición post usando await y cuidando los cierres.
   \\\	ypescript
   await session.transport.handlePostMessage(req, res);
   \\\

3. **Mantener instancias independientes (Sesiones asiladas):**
   Asegúrate de llevar un diccionario (\Map\) con una instancia de red \SSEServerTransport\ y un nuevo \Server\ MCP para cada conexión separada, ya que el estado se rutea por el \sessionId\.
