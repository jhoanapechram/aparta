---
name: auditoria-produccion
description: Audita el sitio de Aparta ya desplegado (Railway) antes de grabar o entregar: modo real, variables, webhooks, SSE, volumen, vista previa y prueba guiada con $1 de Pey. Úsalo después de cada despliegue y antes de la entrega del hackathon.
---

# Auditoría de producción

Adaptado de `skills/production-audit` y `skills/canary-watch` de Everything Claude Code (MIT).
Solo comprobaciones pasivas o con el dinero mínimo ($1). Nunca imprimas llaves ni secretos.
Si no tienes acceso a la URL desde aquí (el sandbox puede estar bloqueado por la red), da a la persona los comandos
para correrlos en su compu y pídele el resultado. No supongas que pasaron.

Define `URL=https://<dominio>` (sin diagonal final).

## 1. Configuración (logs de Railway al arrancar)

- Debe decir `[aparta] modo REAL (Pey) (PEY_MOCK=0)`. Si dice SIMULADO en el sitio público: **detener todo**.
- No debe haber líneas `[aparta] ⚠` (faltan PEY_API_KEY, PEY_WEBHOOK_SECRET o APP_URL apunta a localhost).
- `DATABASE_PATH=/data/aparta.db` con un volumen montado en `/data`.

## 2. Superficie pública

```bash
curl -s $URL/api/salud                                                        # "modo":"real", sin avisos
curl -s -o /dev/null -w '%{http_code}\n' $URL/                               # 200
curl -s -X POST $URL/api/dev/simulate -H 'Content-Type: application/json' -d '{"holdId":1}' -w ' %{http_code}\n'   # 403
curl -s -X POST $URL/api/webhooks/pey -H 'Content-Type: application/json' -d '{}' -w ' %{http_code}\n'            # 401 (firma inválida)
curl -s $URL/api/events | grep -c admin                                       # 0
curl -sI $URL/opengraph-image | head -3                                       # 200 image/png
curl -sI $URL/icon.svg | head -3                                              # 200
```

Con un evento real `ID`:
```bash
curl -s $URL/api/events/$ID | grep -E '"phoneTail":"[0-9]' && echo "ALERTA: celulares en vista pública"
curl -sN --max-time 5 $URL/api/events/$ID/stream | head -c 300                 # debe llegar "data:" (SSE vivo)
curl -sI $URL/e/$ID/opengraph-image | head -3
```

Abre `$URL/e/$ID` en el celular por datos móviles (no Wi-Fi) y comparte el enlace por WhatsApp para ver la vista previa.

## 3. Persistencia

Haz un redeploy en Railway y confirma que los eventos siguen ahí. Si desaparecen, el volumen no está bien montado.

## 4. Prueba guiada con dinero real ($1)

En Pey: webhook registrado en `$URL/api/webhooks/pey` con los eventos `codi.qr.payment_received` y `codi.pn.payment_received`.

1. Crear evento de $1, 1 lugar, 7 min para pagar.
2. Inscribirse con un celular real: ¿llegó el cobro CoDi al banco? (si no, anotar el error del Panel y pagar con QR).
3. Pagar: el boleto se sella solo, el Panel muestra "Pagado" y la confirmación en segundos.
4. Segundo celular en la fila; el primero cede su lugar → el segundo recibe su cobro → paga → aparece el reembolso "por devolver".
5. Descargar el CSV y revisar que el `transaction_id` coincide con el portal de Pey.
6. Revisar en los logs que el webhook trae `datePaid` y que no hubo `processing_failed`.

## 5. Reporte

```
AUDITORÍA: LISTO PARA GRABAR | BLOQUEADO
Modo real:        OK | FALLA
Superficie:       OK | hallazgos
SSE / OG / ícono: OK | falla
Persistencia:     OK | no verificado
Pago real $1:     OK | falla en el paso N | no verificado
Acciones:         …
```
