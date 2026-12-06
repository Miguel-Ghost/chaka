import React, { useEffect, useState } from "react";
export class AppBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.error("Chaka interface error:", error.name);
  }
  render() {
    if (this.state.failed)
      return (
        <main className="fatal-error">
          <h1>Tu espacio necesita recargarse.</h1>
          <p>
            Los avances guardados permanecen en este dispositivo. Recarga para
            volver a abrir Chaka.
          </p>
          <button className="button" onClick={() => location.reload()}>
            Recargar Chaka
          </button>
        </main>
      );
    return this.props.children;
  }
}
export function PwaUpdates() {
  const [worker, setWorker] = useState(null);
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    let disposed = false;
    const install = async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", {
          updateViaCache: "none",
        });
        if (reg.waiting && !disposed) setWorker(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const next = reg.installing;
          next?.addEventListener("statechange", () => {
            if (
              next.state === "installed" &&
              navigator.serviceWorker.controller &&
              !disposed
            )
              setWorker(next);
          });
        });
      } catch {
        /* La app online sigue disponible. */
      }
    };
    install();
    return () => {
      disposed = true;
    };
  }, []);
  return worker ? (
    <aside className="update-banner" role="status">
      <span>
        Hay una versión nueva. Guarda lo que estés editando antes de recargar.
      </span>
      <button
        onClick={() => {
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            () => location.reload(),
            { once: true },
          );
          worker.postMessage({ type: "SKIP_WAITING" });
        }}
      >
        Actualizar
      </button>
      <button aria-label="Actualizar más tarde" onClick={() => setWorker(null)}>
        Después
      </button>
    </aside>
  ) : null;
}
