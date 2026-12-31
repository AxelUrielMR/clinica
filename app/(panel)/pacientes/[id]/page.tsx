import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DarAlta, Trasladar } from "@/components/cuentas/acciones-paciente";
import { PendientesCuenta } from "@/components/cuentas/pendientes-cuenta";
import { RegistrarCargo } from "@/components/cuentas/registrar-cargo";
import { TablaCuenta, Totales } from "@/components/cuentas/tabla-cuenta";
import { PageHeader } from "@/components/layout/page-header";
import { ButtonLink } from "@/components/ui/button";
import { CARD } from "@/components/ui/estilos";
import { StatusBadge } from "@/components/ui/status-badge";
import { requerirSesion, yaSeTraslado } from "@/lib/auth";
import {
  estanciasPorCobrar,
  insumosParaCargo,
  insumosSinCargar,
  leerMovimientos,
  listarCirugias,
  listarTarifas,
} from "@/lib/cuentas";
import {
  ESTADO_CIRUGIA,
  calcularCuenta,
  dinero,
  formatoDuracion,
  formatoFechaHora,
  horasACobrar,
  minutosEntre,
  marcaActual,
} from "@/lib/cuentas-formato";
import { leerPaciente } from "@/lib/pacientes";
import { ESTADO_PACIENTE, formatoFechaCorta } from "@/lib/pacientes-formato";
import { formatoFecha, formatoHora } from "@/lib/vales-formato";
import { listarZonas } from "@/lib/zonas";

export const metadata: Metadata = { title: "Expediente del paciente" };

type Props = { params: Promise<{ id: string }> };

export default function ExpedientePage({ params }: Props) {
  return (
    <Suspense
      fallback={<p className="text-body-md text-on-surface-variant">Cargando expediente…</p>}
    >
      <Expediente params={params} />
    </Suspense>
  );
}

async function Expediente({ params }: Props) {
  const sesion = await requerirSesion();
  const { id: idTexto } = await params;
  const id = Number(idTexto);
  if (!/^\d+$/.test(idTexto) || !Number.isSafeInteger(id)) notFound();

  let datos, sinCargar;
  try {
    datos = await Promise.all([
      leerPaciente(id),
      leerMovimientos(id),
      listarZonas(),
      listarCirugias({ paciente: id }),
      insumosParaCargo(),
      listarTarifas(),
      estanciasPorCobrar(id),
    ]);
    sinCargar = await insumosSinCargar(id, datos[1].cargos);
  } catch (error) {
    return (
      <p role="alert" className={`${CARD} p-6 text-body-md text-error`}>
        No se pudo cargar el expediente. {(error as Error).message}
      </p>
    );
  }
  const [paciente, { estancias, cargos }, zonas, cirugias, insumos, tarifas, porCobrar] =
    datos;
  // RLS: tampoco existe si nunca estuvo en la zona de la cuenta
  if (!paciente) notFound();

  const ahora = marcaActual();
  const nombresZona = Object.fromEntries(zonas.map((z) => [z.slug, z.nombre_corto]));
  const cuenta = calcularCuenta(estancias, cargos);
  const estado = ESTADO_PACIENTE[paciente.estado];
  const conAlta = paciente.estado === "alta";
  // Registro de una zona anterior: solo lectura y, por RLS, solo lo de ahí
  const trasladado = yaSeTraslado(sesion, paciente);
  const zonaPropia = sesion.zona ? (nombresZona[sesion.zona] ?? sesion.zona) : "";

  // Tarifas de las zonas donde ha estado, y horas que lleva (o llevó) en cada una
  const zonasVisitadas = new Set(estancias.map((e) => e.zona_slug));
  const horasSugeridas: Record<string, number> = {};
  for (const e of estancias) {
    horasSugeridas[e.zona_slug] = horasACobrar(minutosEntre(e.entrada, e.salida, ahora));
  }
  const puedeCargar = !trasladado && (!conAlta || sesion.direccion);
  const puedeProgramar =
    !trasladado && !conAlta && (sesion.direccion || sesion.zona === "quirofano");

  return (
    <>
      <PageHeader
        breadcrumbs={[
          { label: "Inicio", href: "/" },
          { label: "Pacientes", href: "/pacientes" },
          { label: paciente.nombre },
        ]}
        title={paciente.nombre}
        titleAddon={<StatusBadge tone={estado.tone}>{estado.label}</StatusBadge>}
        actions={
          <>
            {trasladado ? null : (
              <ButtonLink href={`/pacientes/${id}/editar`} variant="secondary" icon="edit">
                Editar
              </ButtonLink>
            )}
            {conAlta || trasladado ? null : (
              <>
                <Trasladar
                  pacienteId={id}
                  zonaActual={paciente.zona_slug}
                  zonas={zonas.map((z) => ({ slug: z.slug, nombre: z.nombre }))}
                />
                <DarAlta pacienteId={id} nombre={paciente.nombre} nombresZona={nombresZona} />
              </>
            )}
            <ButtonLink href={`/pacientes/${id}/cuenta`} variant="secondary" icon="receipt_long">
              {trasladado ? "Imprimir consumo" : conAlta ? "Cuenta final" : "Ver cuenta"}
            </ButtonLink>
            {puedeCargar ? (
              <RegistrarCargo
                pacienteId={id}
                insumos={insumos}
                stockDeZona={!sesion.direccion}
                tarifas={tarifas.filter((t) => zonasVisitadas.has(t.zona_slug))}
                nombresZona={nombresZona}
                horasSugeridas={horasSugeridas}
              />
            ) : null}
          </>
        }
      />

      {trasladado ? (
        <p className={`${CARD} p-4 text-body-md text-on-surface-variant`}>
          {conAlta
            ? "Este paciente ya fue dado de alta."
            : `Este paciente se trasladó a ${nombresZona[paciente.zona_slug] ?? "otra zona"}.`}{" "}
          Aquí queda el registro de su paso por {zonaPropia} y lo que se gastó ahí. Es solo de
          consulta.
        </p>
      ) : null}

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className={`${CARD} flex flex-col gap-4 p-5`}>
          <div>
            <span className="font-mono text-mono-sm text-outline">
              {paciente.expediente || "Sin número de expediente"}
            </span>
            <p className="text-body-sm text-on-surface-variant">
              {[`${paciente.edad} años`, paciente.sexo, paciente.tipo_sangre]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-body-sm">
            <div>
              <dt className="text-label-md text-on-surface-variant">Zona actual</dt>
              <dd className="text-on-surface">
                {conAlta ? "Alta" : (nombresZona[paciente.zona_slug] ?? "—")}
              </dd>
            </div>
            <div>
              <dt className="text-label-md text-on-surface-variant">Médico a cargo</dt>
              <dd className="text-on-surface">{paciente.medico || "—"}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-label-md text-on-surface-variant">Ingreso</dt>
              <dd className="text-on-surface tabular-nums">
                {formatoFechaCorta(paciente.ingreso)} a las {formatoHora(paciente.hora_ingreso)}
              </dd>
            </div>
          </dl>
          {paciente.notas ? (
            <div className="flex flex-col gap-1.5">
              <h2 className="text-label-lg text-on-surface">Notas médicas</h2>
              <p className="rounded-md bg-surface-container-low p-3 text-body-sm whitespace-pre-line text-on-surface-variant">
                {paciente.notas}
              </p>
            </div>
          ) : null}
        </div>

        <div className={`${CARD} flex flex-col gap-3 p-5`}>
          <h2 className="text-title-lg text-on-surface">
            {trasladado ? `Estancia en ${zonaPropia}` : "Recorrido por zonas"}
          </h2>
          {estancias.length > 0 ? (
            <ol className="flex flex-col divide-y divide-outline-variant/40">
              {cuenta.grupos.map(({ estancia, totales }) => (
                <li
                  key={estancia.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <div>
                    <p className="text-body-md font-medium text-on-surface">
                      {nombresZona[estancia.zona_slug] ?? estancia.zona_slug}
                      {estancia.salida ? null : (
                        <span className="ml-2 align-middle">
                          <StatusBadge compact tone="info">
                            Aquí ahora
                          </StatusBadge>
                        </span>
                      )}
                    </p>
                    <p className="text-body-sm text-on-surface-variant tabular-nums">
                      Entró {formatoFechaHora(estancia.entrada)}
                      {estancia.salida ? ` · salió ${formatoFechaHora(estancia.salida)}` : ""} ·{" "}
                      {formatoDuracion(minutosEntre(estancia.entrada, estancia.salida, ahora))}
                    </p>
                  </div>
                  <span className="text-label-lg text-on-surface tabular-nums">
                    {dinero.format(totales.total)}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-body-md text-on-surface-variant">Sin estancias registradas.</p>
          )}
        </div>
      </section>

      {trasladado && cirugias.length === 0 ? null : (
        <section aria-labelledby="cirugias" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="cirugias" className="text-title-lg text-on-surface">
              Cirugías
            </h2>
            {puedeProgramar ? (
              <ButtonLink href={`/cirugias/nueva?paciente=${id}`} variant="secondary" icon="add">
                Programar cirugía
              </ButtonLink>
            ) : null}
          </div>
          {cirugias.length > 0 ? (
            <ul className={`${CARD} divide-y divide-outline-variant/40`}>
              {cirugias.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/cirugias/${c.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-surface-container-low/60"
                  >
                    <span>
                      <span className="block text-body-md font-medium text-on-surface">
                        {c.procedimiento}
                      </span>
                      <span className="text-body-sm text-on-surface-variant">
                        {formatoFecha(c.fecha)}
                        {c.inicio
                          ? ` · ${formatoDuracion(minutosEntre(c.inicio, c.fin, ahora))} de tiempo quirúrgico`
                          : c.hora
                            ? ` · ${formatoHora(c.hora)} hrs`
                            : ""}
                      </span>
                    </span>
                    <StatusBadge compact tone={ESTADO_CIRUGIA[c.estado].tone}>
                      {ESTADO_CIRUGIA[c.estado].label}
                    </StatusBadge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`${CARD} p-5 text-body-md text-on-surface-variant`}>Sin cirugías.</p>
          )}
        </section>
      )}

      <section aria-labelledby="cuenta" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="cuenta" className="text-title-lg text-on-surface">
              {trasladado ? `Lo que se gastó en ${zonaPropia}` : "Cuenta por zona"}
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              El material lleva IVA (16 %); los medicamentos no, por ley.
            </p>
          </div>
        </div>
        <PendientesCuenta
          pacienteId={id}
          conAlta={conAlta}
          esDireccion={sesion.direccion}
          estancias={porCobrar}
          // La zona anterior ya no puede registrar cargos
          sinCargar={trasladado ? [] : sinCargar}
          nombresZona={nombresZona}
        />
        <TablaCuenta
          cuenta={cuenta}
          nombresZona={nombresZona}
          zonasEditables={
            trasladado ? null : sesion.direccion ? "todas" : sesion.zona ? [sesion.zona] : []
          }
          ahora={ahora}
        />
        {cargos.length > 0 ? (
          <div className={`${CARD} flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between`}>
            <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-body-sm tabular-nums">
              {cuenta.porCategoria.map((fila) => (
                <div key={fila.categoria} className="contents">
                  <dt className="text-on-surface-variant">{fila.categoria}</dt>
                  <dd className="text-right text-on-surface">{dinero.format(fila.subtotal)}</dd>
                </div>
              ))}
            </dl>
            <Totales totales={cuenta.totales} />
          </div>
        ) : null}
      </section>
    </>
  );
}
