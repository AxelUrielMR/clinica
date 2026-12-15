/** Minúsculas y sin acentos, para buscar "jeringa" y encontrar "JERINGA". */
export function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/**
 * Si `texto` contiene cada palabra de `consulta` (sin importar orden,
 * mayúsculas ni acentos). Una consulta vacía coincide con todo.
 */
export function coincide(texto: string, consulta: string) {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const clave = normalizar(texto);
  return palabras.every((w) => clave.includes(w));
}
