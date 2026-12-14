import { getSesion } from "@/lib/auth";
import { notificacionesDe, type Notificacion } from "@/lib/vales";
import { BotonCampana, MenuNotificaciones } from "./notificaciones-menu";

/** Campana del topbar con los vales que la cuenta en sesión debe atender. */
export async function Notificaciones() {
  const sesion = await getSesion();
  if (!sesion) return <BotonCampana total={0} />;

  const esDireccion = sesion.direccion;
  let avisos: Notificacion[];
  try {
    avisos = await notificacionesDe(esDireccion);
  } catch {
    // Sin tablas o sin conexión: la campana no debe tirar el panel
    return <BotonCampana total={0} />;
  }

  return (
    <MenuNotificaciones
      avisos={avisos}
      vacio={
        esDireccion
          ? "No hay pedidos pendientes de autorizar."
          : "No hay pedidos por recibir ni rechazos recientes."
      }
    />
  );
}
