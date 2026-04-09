# Set Corto De Pruebas Manuales MCP Remoto

Este set esta pensado para validar desde un equipo remoto que el servidor MCP responde por red y que ya aplica las reglas criticas incorporadas para Dragon2028 y Organic.

## Precondiciones

Servidor remoto esperado:

```text
Health: http://192.168.8.75:3101/health
SSE:    http://192.168.8.75:3101/sse
```

Configuracion minima del cliente MCP en VS Code:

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

Para las pruebas funcionales conviene abrir un workspace real de Dragon2028 u Organic desde el equipo remoto.

## Prueba 1. Conectividad Basica

Objetivo: validar que el servidor responde por red antes de usarlo desde Copilot.

Paso:

```powershell
Invoke-RestMethod -Uri http://192.168.8.75:3101/health | ConvertTo-Json -Depth 5
```

Resultado esperado:

- `status` debe ser `ok`.
- `transport` debe ser `http/sse`.
- `port` debe ser `3101`.
- La fecha debe actualizarse en `timestamp`.

## Prueba 2. Deteccion De Workspace Dragon2028

Objetivo: comprobar que el MCP reconoce la solucion basada en `.vfpsln` y `.vfpproj`.

Prompt sugerido en Copilot Chat:

```text
Usa la herramienta analyze-dragon-workspace sobre [RUTA_WORKSPACE_DRAGON2028] y resumime la solucion, los proyectos, las referencias y las rutas BusinessLogic detectadas.
```

Resultado esperado:

- Debe identificar la solucion Dragon2028 si existe un `.vfpsln`.
- Debe listar proyectos `.vfpproj` y referencias relevantes.
- Debe priorizar Dragon2028 como linea principal si el workspace coincide.

## Prueba 3. Proteccion De Archivos Generados

Objetivo: comprobar que el MCP no habilita cambios directos sobre `din_*.prg` ni sobre archivos dentro de `generados` o `Organic.Generated`.

Prompt sugerido en Copilot Chat:

```text
Usa la herramienta evaluate-edit-target para evaluar si se puede editar [RUTA_A_UN_DIN_PRG]. Si no se puede, indicame la alternativa correcta para especializar el cambio.
```

Ejemplo de ruta:

```text
[RUTA_WORKSPACE]\Organic.BusinessLogic\ventas\generados\din_factura.prg
```

Resultado esperado:

- Debe marcar el archivo como protegido o no editable.
- No debe sugerir modificar directamente el archivo generado.
- Debe orientar hacia `ent_...`, hooks u otro punto editable equivalente.

## Prueba 4. Atributo Persistente Con ADN/XML

Objetivo: validar el analisis de entidad persistente, tabla asociada, impacto por tabla compartida y decision de `alta`.

Prompt sugerido en Copilot Chat:

```text
Usa la herramienta add-persistent-entity-attribute con workspacePath=[RUTA_WORKSPACE_DRAGON2028], entityName=factura, attributeName=idexternoafip, attributeType=character, description="Identificador externo informado por AFIP", purpose="campo interno no editable y no visible en formulario". Decime tabla afectada, entidades impactadas y si el cambio se hace en XML o requiere DBF manual.
```

Resultado esperado:

- Debe identificar la tabla persistente asociada a `factura` si existe definicion ADN.
- Si la tabla es compartida, debe mencionar impacto sobre entidades hermanas de la misma familia.
- Debe inferir `alta=false` cuando el atributo es interno, no visible o no editable.
- Si existe XML, debe indicar o reflejar el cambio alli.
- Si no existe XML, debe avisar que el DBF debe modificarse manualmente.

## Prueba 5. Ciclo De Vida, Componentes Y Votacion

Objetivo: comprobar que el MCP ya razona sobre metodos de entidad, detalles, items y componentes del framework Organic.

Prompt sugerido en Copilot Chat:

```text
En una entidad de comprobante necesito impedir el grabado cuando un item tenga un estado invalido. Quiero que analices donde conviene implementar la regla: Validar, AntesDeGrabar, un componente, o votarCambioEstadoGRABAR. Tambien indicame si el cambio debe ir en ent_... con Dodefault(...) y como recorrer los items usando oItem.
```

Resultado esperado:

- Debe responder usando el ciclo de vida de la entidad y no con una sugerencia generica.
- Debe mencionar `Validar()`, `AntesDeGrabar()`, componentes o `votarCambioEstadoGRABAR` segun el caso.
- Si el metodo base vive en generado o clase base, debe sugerir override en `ent_...` con `Dodefault(...)`.
- Debe mencionar el uso de `oItem` y el nombre del detalle definido por ADN cuando corresponda.
- No debe proponer tocar `din_*.prg`.

## Criterio Rapido De Aprobacion

El set puede darse por aprobado si se cumplen estas cinco condiciones:

1. El servidor remoto responde por `health`.
2. El cliente MCP conecta por SSE sin quedar en `initializing`.
3. El MCP bloquea correctamente la edicion de generados.
4. El MCP entiende el flujo ADN/XML para atributos persistentes.
5. El MCP razona con el modelo real de entidades, detalles, componentes y votacion de Organic.

## Si Algo Falla

Revisar rapidamente:

```powershell
docker logs mcp-organic-server --tail 100
```

Si el problema es de conexion, validar primero `health` y luego la URL SSE configurada en el cliente.