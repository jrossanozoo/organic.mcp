---
title: Subproyectos del monolito Organic
description: Ubicacion de responsabilidades y reglas de extension en el monolito Organic.
tags: [organic, architecture, monolith, foxpro]
version: 1.0.0
---

# Subproyectos Organic

- `Nucleo`: servicios base y soporte transversal.
- `Dibujante`: interfaz, formularios y presentacion.
- `Generadores`: generacion de codigo desde definiciones DBF.
- `Felino`: reglas de negocio base para productos finales.
- Productos finales: especializaciones especificas como ColorYTalle o ZL.

## Reglas de extension

- Una entidad de negocio no debe ubicarse en `Nucleo` ni `Dibujante`.
- Las reglas reutilizables por varios productos deben ubicarse en `Felino`.
- La especializacion especifica del producto debe heredar desde la base comun.
- Los archivos `din_*.prg` no se modifican.
