/** Lo que define /config.js antes de que arranque Angular (en la app de escritorio lo genera el backend). */
export interface EntornoGlobal {
  modo?: string;
  api?: string;
}

export function leerEntorno(): EntornoGlobal {
  return (globalThis as { LOOTLIST?: EntornoGlobal }).LOOTLIST ?? {};
}
