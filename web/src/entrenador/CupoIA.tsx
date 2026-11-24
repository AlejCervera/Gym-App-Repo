import { useEffect, useState } from "react";
import { leerCupo, type Cupo } from "../api/entrenador";

/** «Te quedan 3 consultas al entrenador hoy» (Fase 9i2). `version` cambia tras cada consulta. */
export function CupoIA({ version = 0, onCupo }: { version?: number; onCupo?: (c: Cupo) => void }) {
  const [cupo, setCupo] = useState<Cupo | null>(null);
  useEffect(() => {
    let vigente = true;
    leerCupo()
      .then((c) => {
        if (!vigente) return;
        setCupo(c);
        onCupo?.(c);
      })
      .catch(() => {}); // si no se sabe, no se dice nada
    return () => {
      vigente = false;
    };
    // onCupo solo informa: no hace falta volver a pedir el cupo si cambia
  }, [version]);
  if (!cupo) return null;
  return (
    <p className="cupo-ia" role="status">
      {cupo.restantes === 0
        ? "Hoy ya no quedan consultas al entrenador. Vuelve mañana."
        : `Te quedan ${cupo.restantes} ${cupo.restantes === 1 ? "consulta" : "consultas"} al entrenador hoy.`}
    </p>
  );
}
