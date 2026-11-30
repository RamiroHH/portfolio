# Portfolio — Ramiro Hernandez

React + TypeScript + Vite + Tailwind v4 + GSAP.

Al entrar, un enjambre de cursores gira en el centro y después "construye" la página:
cada bloque con `data-build` lo dibuja un cursor (wireframe con medidas → click → aparece).

## Correr en local
npm install
npm run dev

## Dónde tocar
- `src/content.ts` → todos los textos (ES / EN), links y stack
- `src/App.tsx` → secciones y diseño
- `src/engine/BuildEngine.ts` → la animación de los cursores
- `public/foto.jpg` → tu foto (si no está, se muestra "RH")
- `public/CV_Ramiro_Hernandez.pdf` → tu CV para el botón de descarga

Regla: no anidar elementos con `data-build` (el padre oculta al hijo).
