"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { CAMPO } from "@/components/ui/estilos";
import type { InsumoCargo } from "@/lib/cuentas-formato";

const MAXIMO_RESULTADOS = 60;

/** Minúsculas y sin acentos, para buscar "jeringa" y encontrar "JERINGA". */
function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/** Texto con que queda escrito un producto elegido. */
export function etiquetaProducto(p: InsumoCargo) {
  return `${p.codigo} · ${p.nombre}`;
}

/**
 * Campo con lupa para buscar un producto del inventario por nombre, código
 * o categoría (cada palabra por separado, sin importar acentos). Muestra la
 * existencia de cada uno; se elige con clic o con las flechas y Enter.
 *
 * Con `libre`, lo que se escriba sin elegir de la lista se acepta tal cual
 * (para pedir algo que no está en el inventario).
 */
export function BuscadorProducto({
  productos,
  texto,
  onTexto,
  elegido,
  onElegir,
  nombresZona = {},
  libre = false,
  name,
  required = false,
  autoFocus = false,
  placeholder = "Busca por nombre o código",
  etiqueta,
}: {
  productos: InsumoCargo[];
  texto: string;
  onTexto: (texto: string) => void;
  elegido: InsumoCargo | undefined;
  onElegir: (producto: InsumoCargo) => void;
  nombresZona?: Record<string, string>;
  libre?: boolean;
  /** Nombre del campo de texto en el formulario */
  name?: string;
  required?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  /** Para lectores de pantalla, si el campo no tiene <label> */
  etiqueta?: string;
}) {
  const idLista = useId();
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const [posicion, setPosicion] = useState<{ top: number; left: number; width: number } | null>(
    null,
  );

  const indice = useMemo(
    () =>
      productos.map((p) => ({
        p,
        clave: normalizar(`${p.codigo} ${p.nombre} ${p.categoria}`),
      })),
    [productos],
  );

  // Con un producto ya elegido, al abrir se ve toda la lista.
  const consulta = elegido && texto === etiquetaProducto(elegido) ? "" : texto;
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  const todos = palabras.length
    ? indice.filter(({ clave }) => palabras.every((w) => clave.includes(w))).map(({ p }) => p)
    : productos;
  const resultados = todos.slice(0, MAXIMO_RESULTADOS);
  const visible = abierto && posicion !== null;

  // La lista flota sobre la página (position: fixed) para que no la recorten
  // las tablas con scroll ni el diálogo.
  useLayoutEffect(() => {
    if (!abierto) return;
    const colocar = () => {
      const r = campo.current?.getBoundingClientRect();
      if (r) setPosicion({ top: r.bottom + 4, left: r.left, width: Math.max(r.width, 320) });
    };
    colocar();
    window.addEventListener("resize", colocar);
    window.addEventListener("scroll", colocar, true);
    return () => {
      window.removeEventListener("resize", colocar);
      window.removeEventListener("scroll", colocar, true);
    };
  }, [abierto]);

  function elegir(p: InsumoCargo) {
    // Primero el texto: quien lo escucha suele olvidar el producto elegido.
    onTexto(etiquetaProducto(p));
    onElegir(p);
    setAbierto(false);
  }

  function mover(delta: number) {
    if (!resultados.length) return;
    const siguiente = (activo + delta + resultados.length) % resultados.length;
    setActivo(siguiente);
    lista.current
      ?.querySelector<HTMLElement>(`[data-indice="${siguiente}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }

  return (
    <div className="relative">
      <Icon
        name="search"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[20px] text-on-surface-variant"
      />
      <input
        ref={campo}
        name={name}
        type="text"
        role="combobox"
        aria-expanded={visible}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={visible && resultados[activo] ? `${idLista}-${activo}` : undefined}
        aria-label={etiqueta}
        required={required}
        autoFocus={autoFocus}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={texto}
        onChange={(e) => {
          onTexto(e.target.value);
          setActivo(0);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onClick={() => setAbierto(true)}
        // Se cierra después del clic en un resultado (que usa onMouseDown).
        onBlur={() => setAbierto(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!abierto) setAbierto(true);
            else mover(1);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            mover(-1);
          } else if (e.key === "Enter" && visible && resultados[activo]) {
            e.preventDefault();
            elegir(resultados[activo]);
          } else if (e.key === "Escape" && abierto) {
            // Que no cierre el diálogo donde esté el buscador
            e.preventDefault();
            e.stopPropagation();
            setAbierto(false);
          }
        }}
        className={`${CAMPO} pl-10`}
      />

      {visible ? (
        <ul
          ref={lista}
          id={idLista}
          role="listbox"
          style={{ top: posicion.top, left: posicion.left, width: posicion.width }}
          className="fixed z-50 max-h-80 overflow-y-auto rounded-md border border-outline-variant/60 bg-surface-container-lowest py-1 shadow-lg"
        >
          {resultados.length === 0 ? (
            <li className="px-3 py-2.5 text-body-sm text-on-surface-variant">
              {libre
                ? "No está en el inventario: se pedirá con el nombre que escribiste."
                : "Ningún producto coincide."}
            </li>
          ) : (
            resultados.map((p, i) => {
              const sinExistencia = p.existencia <= 0;
              return (
                <li
                  key={p.id}
                  id={`${idLista}-${i}`}
                  data-indice={i}
                  role="option"
                  aria-selected={i === activo}
                  // onMouseDown: ocurre antes del blur del campo
                  onMouseDown={(e) => {
                    e.preventDefault();
                    elegir(p);
                  }}
                  // Si el buscador está dentro de un <label>, que el clic no
                  // vuelva a abrir la lista.
                  onClick={(e) => e.preventDefault()}
                  onMouseEnter={() => setActivo(i)}
                  className={`flex cursor-pointer items-start justify-between gap-3 px-3 py-2 ${
                    i === activo ? "bg-surface-container-high" : ""
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-body-md text-on-surface">{p.nombre}</span>
                    <span className="block text-body-sm text-on-surface-variant">
                      {p.codigo} · {p.categoria} ·{" "}
                      {p.zona_slug ? (nombresZona[p.zona_slug] ?? p.zona_slug) : "Almacén general"}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-body-sm tabular-nums ${
                      sinExistencia ? "text-error" : "text-on-surface-variant"
                    }`}
                  >
                    {sinExistencia ? "Agotado" : `${p.existencia} ${p.unidad}`}
                  </span>
                </li>
              );
            })
          )}
          {todos.length > MAXIMO_RESULTADOS ? (
            <li className="px-3 py-2 text-body-sm text-on-surface-variant">
              {todos.length - MAXIMO_RESULTADOS} más: escribe más para afinar la búsqueda.
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
