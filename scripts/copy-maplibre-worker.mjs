/**
 * Copia el worker de MapLibre a /public.
 *
 * Turbopack no resuelve el worker empaquetado de maplibre-gl, así que lo
 * servimos como archivo estático. Este script mantiene la copia sincronizada
 * con la versión instalada de maplibre-gl.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const source = resolve("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs");
const target = resolve("public/maplibre/maplibre-gl-worker.mjs");

mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
console.log(`MapLibre worker copiado a ${target}`);
