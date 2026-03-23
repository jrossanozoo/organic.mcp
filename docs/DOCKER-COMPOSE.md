Se compila con 

```powershell
docker compose buile
```

Se levanta el servidor con 

```powershell
docker compose up -d
```

Se baja el servidor con 


```powershell
docker compose down
```

Para agregarlo como servidor global en el archivo c:\users\{usuario}\appdata\roaming\code\user\mcp.json agregar 


```json
{
	"servers": {
		"zoologic.mcp.organic": {
			"url": "http://192.168.8.75:3101/sse",
			"type": "sse"
		}
	},
	"inputs": []
}
```

Y para el workspace especifico, en .vscode\mcp.json

```json
{
	"servers": {
		"zoologic.mcp.organic": {
			"url": "http://192.168.8.75:3101/sse",
			"type": "sse"
		}
	},
	"inputs": []
}
```