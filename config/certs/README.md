# Certificados públicos de backends de desarrollo

Solo certificados **públicos** (PEM). Nunca claves privadas.

| Archivo | Backend | Nombres válidos | Vence | SHA-256 |
| --- | --- | --- | --- | --- |
| `backend-public.pem` | Backend de **AWS** `https://hanoit:8000` por Tailscale (autofirmado, `CN=hanoit`) — el que usan `.env` y `api-probes` (HAR-004) | `DNS:hanoit`, `DNS:localhost`, `IP:127.0.0.1`, `IP:100.116.10.19` | 2027-12-04 | `6D:66:AD:A0:07:EB:7D:95:FB:AC:CD:A6:5A:5C:11:CF:DA:9D:2D:68:33:6F:30:0F:0D:5B:E7:AC:20:B9:E4:1B` |
| `hanoit-dev.pem` | Backend **local** `https://hanoit:8000` (autofirmado, `CN=hanoit`, emisor = sujeto) | `DNS:hanoit`, `DNS:localhost`, `IP:127.0.0.1` | 2036-04-21 | `96:9C:4F:E0:E3:EC:3B:6A:E0:97:3B:B0:EE:AA:F9:6E:DD:1B:C6:09:DA:EB:90:9E:9A:AE:73:12:3A:C1:64:CB` |

Uso: `BACKEND_CA_FILE=config/certs/backend-public.pem` en `.env` (o `hanoit-dev.pem` con un backend local) (lo cargan `server/proxy.js` y `tests/api/_client.mjs`).
La máquina del frontend debe resolver `hanoit` a la IP del backend (`/etc/hosts` o `C:\Windows\System32\drivers\etc\hosts`); para AWS, la IP Tailscale: llamar por IP u otro nombre falla la verificación de nombre, que no se desactiva. El backend de AWS no se expone a internet: solo por Tailscale. Al renovar un certificado, actualiza el archivo, su huella aquí y su vencimiento.
No usar `rootCA.crt` (CA de mkcert de otra máquina: no firmó este backend).
