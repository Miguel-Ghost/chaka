import React, { useState } from "react";
import { api } from "./api";
import { useChaka } from "./store";
import "./demo.css";

export function DemoEntry() {
  const { authenticate, user, authExpired, state, logout } = useChaka();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [restartAgreed, setRestartAgreed] = useState(false);
  return (
    <main className="account-page" id="main-content" tabIndex={-1}>
      <a className="brand" href="#/portada">
        <img src="/icon.svg" width="43" height="35" alt="" />
        <b>Chaka</b>
      </a>
      <section className="onboarding-card">
        <p className="eyebrow">EXPLORA CHAKA · DEMOSTRACIÓN</p>
        <h1>Una primera prueba. Cero presión.</h1>
        <p>
          Elige qué quieres aprender, crea tu ruta de estudio y guarda tu
          avance. Tu espacio es individual y temporal.
        </p>
        <div className="demo-explainer">
          <strong>Antes de empezar</strong>
          <p>
            Usa un alias y archivos de ejemplo. Los datos pueden borrarse al
            reiniciarse el servicio. No hay pagos, correos reales ni evaluación
            humana en esta demo.
          </p>
        </div>
        {user && !authExpired ? (
          <a className="button primary" href="#/inicio">
            Continuar mi demostración
          </a>
        ) : (
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              setError("");
              try {
                if (user && authExpired) await logout({ discardDemo: true });
                await authenticate("demo", { name: name.trim() || "Invitado" });
                location.hash = "/preferencias";
              } catch (e) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {authExpired && (
              <div className="demo-explainer">
                <strong>Tu sesión temporal terminó.</strong>
                <p>
                  Puedes descargar el avance que quedó en este dispositivo antes
                  de abrir otra demostración.
                </p>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    const url = URL.createObjectURL(
                      new Blob([JSON.stringify(state, null, 2)], {
                        type: "application/json",
                      }),
                    );
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = "chaka-demo-avance-anterior.json";
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 3000);
                  }}
                >
                  Descargar mi avance anterior
                </button>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={restartAgreed}
                    onChange={(e) => setRestartAgreed(e.target.checked)}
                  />
                  Quiero empezar otra demo y reemplazar el avance local
                  anterior.
                </label>
              </div>
            )}
            <label>
              ¿Cómo te llamamos? <span className="subtle">Alias opcional</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={50}
                placeholder="Por ejemplo: Explorador"
                autoComplete="off"
              />
            </label>
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="button primary"
              type="submit"
              disabled={busy || (authExpired && !restartAgreed)}
            >
              {busy ? "Creando tu espacio…" : "Entrar a la demostración"}
            </button>
          </form>
        )}
      </section>
      <a className="text-link" href="#/portada">
        Volver a la portada
      </a>
    </main>
  );
}

export function DemoSettings() {
  const { state, pending, logout, tell } = useChaka();
  const [busy, setBusy] = useState(false);
  return (
    <section className="panel demo-settings">
      <p className="eyebrow">TU ESPACIO TEMPORAL</p>
      <h1>{state.profile.name}, esta es tu demostración.</h1>
      <p>
        Puedes crear rutas de estudio, marcar sesiones realizadas, explorar el
        reto de diseño y enviar un archivo de ejemplo. Cada visitante tiene su
        propio espacio.
      </p>
      <div className="demo-explainer">
        <strong>Guarda una copia de tu avance</strong>
        <p>
          Render puede reiniciar esta demo y borrar los datos. Al salir, podrás
          empezar otra prueba; este acceso no tiene contraseña para recuperar
          una sesión cerrada.
        </p>
      </div>
      <div className="demo-actions">
        <button
          className="button primary"
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(state, null, 2)], {
                type: "application/json",
              }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = "chaka-demo-avance.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 3000);
          }}
        >
          Descargar mi avance
        </button>
        <button
          className="button secondary"
          disabled={busy || pending > 0}
          onClick={async () => {
            setBusy(true);
            try {
              await logout();
              location.hash = "/portada";
            } catch (e) {
              tell(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Cerrando…" : "Salir de la demostración"}
        </button>
      </div>
      {pending > 0 && (
        <p className="form-hint">Sincroniza tus cambios antes de salir.</p>
      )}
      <a className="text-link" href="#/preferencias">
        Editar mi alias y horario
      </a>
    </section>
  );
}

export function DemoReviewButton({ submission }) {
  const { sync, tell } = useChaka();
  const [busy, setBusy] = useState(false);
  return (
    <div className="demo-review">
      <p>
        Explora una devolución de ejemplo. El texto es fijo y no evalúa el
        contenido del archivo.
      </p>
      <button
        className="button secondary"
        disabled={busy || submission.pending}
        onClick={async () => {
          setBusy(true);
          try {
            await api("/demo/review", {
              body: { submissionId: submission.id },
            });
            await sync();
            tell("Devolución de ejemplo disponible.");
          } catch (e) {
            tell(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Preparando ejemplo…" : "Ver devolución de ejemplo"}
      </button>
    </div>
  );
}
