# Cadenza Pianos MX

Sitio web estatico de presentacion para **Cadenza Pianos MX** (`cadenzapianos.mx`).

## Estructura

- `web/` — Codigo fuente del sitio (`index.html`, `styles.css`, `app.js`), librerias locales (`vendor/`: GSAP, ScrollTrigger y Lenis) y secuencias de animacion 3D en WebP (`assets/frames/sv01/` y `sv02/`).
- `tokens/cadenza-tokens.css` — Variables CSS del sistema visual.
- `assets/logo-concepts/concepto-c-*.svg` — Logotipo oficial en SVG (claro, oscuro, monocromatico e isotipo).
- `assets/photography/edited/*.webp` — Fotografias optimizadas en blanco y negro.
- `.github/workflows/pages.yml` — Despliegue automatico a GitHub Pages publicando el sitio en la raiz `/`.

## Vista previa local

```bash
python3 -m http.server 4179
```

Abre `http://localhost:4179/web/index.html` en tu navegador.

## Despliegue en GitHub Pages

1. En **Settings** -> **Pages** -> **Build and deployment** -> **Source**, selecciona **GitHub Actions**.
2. El workflow publica automaticamente el contenido de `web/`, `tokens/` y `assets/` en la raiz del dominio con las rutas ajustadas a `./`.
3. Para conectar un dominio propio, agregalo en **Settings** -> **Pages** -> **Custom domain**, configura los registros DNS (`A` hacia las IPs oficiales de GitHub Pages y `CNAME` para `www`) y activa **Enforce HTTPS**.

## Configuracion pendiente antes de publicar

- Reemplazar `https://wa.me/?text=` en `web/app.js` por el numero oficial (`https://wa.me/52XXXXXXXXXX?text=`).
