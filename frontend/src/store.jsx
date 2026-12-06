import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { initialState, applyAction, guidedReply } from "./domain";
import { api, resetCsrf } from "./api";
const Context = createContext();
let databasePromise;
const channel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("chaka-v2")
    : null;
function database() {
  if (!databasePromise)
    databasePromise = new Promise((resolve, reject) => {
      const r = indexedDB.open("chaka-v2", 2);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains("kv"))
          r.result.createObjectStore("kv");
        if (!r.result.objectStoreNames.contains("actions")) {
          const a = r.result.createObjectStore("actions", { keyPath: "id" });
          a.createIndex("ownerId", "ownerId");
        }
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  return databasePromise;
}
export async function readCached(key) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const r = db.transaction("kv").objectStore("kv").get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function writeCached(key, value) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(value, key);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}
async function queued(ownerId) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const r = db
      .transaction("actions")
      .objectStore("actions")
      .index("ownerId")
      .getAll(ownerId);
    r.onsuccess = () =>
      resolve(r.result.sort((a, b) => a.order - b.order).map((r) => r.action));
    r.onerror = () => reject(r.error);
  });
}
async function append(ownerId, action) {
  const db = await database();
  return new Promise((resolve, reject) => {
    let failure;
    const tx = db.transaction(["kv", "actions"], "readwrite"),
      kv = tx.objectStore("kv");
    const who = kv.get("user");
    who.onsuccess = () => {
      if (who.result?.id !== ownerId) {
        failure = new Error(
          "La cuenta cambió en otra pestaña. Actualiza antes de guardar.",
        );
        tx.abort();
        return;
      }
      const counter = kv.get("sequence");
      counter.onsuccess = () => {
        const order = (counter.result || 0) + 1;
        kv.put(order, "sequence");
        tx.objectStore("actions").add({
          id: action.id,
          ownerId,
          order,
          action,
        });
      };
    };
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(failure || tx.error);
  });
}
async function acknowledge(ownerId, state, accepted = []) {
  if (state.ownerId !== ownerId) {
    const e = new Error(
      "La sesión pertenece a otra cuenta. Conservamos tus cambios locales.",
    );
    e.status = 401;
    throw e;
  }
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["kv", "actions"], "readwrite"),
      kv = tx.objectStore("kv"),
      base = kv.get("base:" + ownerId);
    base.onsuccess = () => {
      if (!base.result || (state.revision || 0) >= (base.result.revision || 0))
        kv.put(state, "base:" + ownerId);
      for (const id of accepted) tx.objectStore("actions").delete(id);
    };
    tx.oncomplete = () => {
      channel?.postMessage({ type: "workspace", ownerId });
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}
async function clearAll() {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["kv", "actions"], "readwrite");
    tx.objectStore("kv").clear();
    tx.objectStore("actions").clear();
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}
export function Store({ children }) {
  const [state, setState] = useState(initialState()),
    [user, setUser] = useState(null),
    [ready, setReady] = useState(false),
    [pending, setPending] = useState(0),
    [online, setOnline] = useState(navigator.onLine),
    [syncing, setSyncing] = useState(false),
    [notice, setNotice] = useState(""),
    [syncError, setSyncError] = useState(""),
    [authExpired, setAuthExpired] = useState(false),
    [config, setConfig] = useState({ billingEnabled: false, aiEnabled: false });
  const ref = useRef({
    user: null,
    state: initialState(),
    queue: [],
    syncing: false,
    blocked: false,
  });
  const tell = (message) => setNotice(message);
  async function loadLocal() {
    const x = ref.current;
    if (!x.user) return;
    const id = x.user.id;
    const [base, queue] = await Promise.all([
      readCached("base:" + id),
      queued(id),
    ]);
    if (ref.current.user?.id !== id) return;
    x.queue = queue;
    x.state = queue.reduce(applyAction, base || initialState(x.user.name));
    setUser(x.user);
    setState(x.state);
    setPending(queue.length);
  }
  function expired(message) {
    ref.current.blocked = true;
    setAuthExpired(true);
    setSyncError(
      message ||
        "Tu sesión terminó. Inicia sesión de nuevo para enviar los cambios de esta cuenta.",
    );
  }
  async function sync() {
    const x = ref.current;
    if (
      x.syncing ||
      x.blocked ||
      x.deleting ||
      !x.user ||
      !navigator.onLine ||
      (x.backoffUntil || 0) > Date.now()
    )
      return;
    x.syncing = true;
    setSyncing(true);
    try {
      await loadLocal();
      while (x.queue.length) {
        const result = await api("/sync", {
          body: { ownerId: x.user.id, actions: [x.queue[0]] },
        });
        await acknowledge(x.user.id, result.state, result.accepted);
        await loadLocal();
      }
      await acknowledge(x.user.id, await api("/state"));
      await loadLocal();
      setOnline(true);
      setSyncError("");
    } catch (e) {
      if (e.retryAfterMs) x.backoffUntil = Date.now() + e.retryAfterMs;
      if (e.status === 401 || e.code === "ACCOUNT_CHANGED") expired(e.message);
      else if (e.code === "EMAIL_UNVERIFIED")
        setSyncError(
          "Verifica tu correo para enviar el entregable. El archivo sigue en este dispositivo.",
        );
      else {
        setSyncError(e.message || "No se pudo conectar.");
        if (!e.status) setOnline(false);
      }
    } finally {
      x.syncing = false;
      setSyncing(false);
    }
  }
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const cachedUser = await readCached("user");
        if (cachedUser) {
          ref.current.user = cachedUser;
          await loadLocal();
        }
        const cachedConfig = await readCached("config");
        if (cachedConfig) setConfig(cachedConfig);
        await api("/config")
          .then(async (c) => {
            if (alive) setConfig(c);
            await writeCached("config", c);
          })
          .catch(() => {});
        if (navigator.onLine) {
          try {
            const who = await api("/auth/me");
            if (
              cachedUser &&
              cachedUser.id !== who.id &&
              (await queued(cachedUser.id)).length
            ) {
              expired(
                "La sesión pertenece a otra cuenta. Tus cambios locales se conservan: entra con la cuenta que los creó.",
              );
            } else {
              ref.current.user = who;
              await writeCached("user", who);
              await acknowledge(who.id, await api("/state"));
              await loadLocal();
            }
          } catch (e) {
            if (e.status === 401) {
              if (cachedUser) expired();
            } else {
              setOnline(false);
              setSyncError(
                "No pudimos conectar. Puedes consultar tu avance local.",
              );
            }
          }
        }
      } catch {
        tell(
          "No pudimos abrir el almacenamiento del navegador. Habilita el almacenamiento local para guardar tu avance.",
        );
      } finally {
        if (alive) setReady(true);
        sync();
      }
    })();
    const on = () => {
        setOnline(true);
        sync();
      },
      off = () => setOnline(false),
      peer = async (e) => {
        if (
          e.data.type === "workspace" &&
          e.data.ownerId === ref.current.user?.id
        )
          await loadLocal();
        if (e.data.type === "identity") {
          const latest = await readCached("user");
          if (!latest || latest.id !== ref.current.user?.id) {
            expired(
              "La sesión cambió en otra pestaña. Actualiza o inicia sesión nuevamente.",
            );
          }
        }
      };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    channel?.addEventListener("message", peer);
    let timer;
    const schedule = () => {
      timer = setTimeout(
        async () => {
          try {
            await sync();
          } finally {
            if (alive) schedule();
          }
        },
        (document.hidden ? 120000 : 30000) + Math.random() * 5000,
      );
    };
    const visible = () => {
      if (!document.hidden) sync();
    };
    document.addEventListener("visibilitychange", visible);
    schedule();
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      channel?.removeEventListener("message", peer);
    };
  }, []);
  async function authenticate(mode, values) {
    const x = ref.current;
    if (
      x.user &&
      (await queued(x.user.id)).length &&
      x.user.email.toLowerCase() !== values.email.trim().toLowerCase()
    )
      throw new Error(
        "Tienes cambios pendientes de otra cuenta. Descarga tu avance y sincroniza antes de cambiar de cuenta.",
      );
    while (x.syncing) await new Promise((r) => setTimeout(r, 50));
    const account = await api("/auth/" + mode, { body: values });
    resetCsrf();
    if (
      x.user &&
      x.user.id !== account.id &&
      (await queued(x.user.id)).length
    ) {
      expired();
      throw new Error(
        "Hay cambios de otra cuenta pendientes. Conservamos esos cambios: vuelve a entrar con esa cuenta.",
      );
    }
    ref.current = {
      user: account,
      state: initialState(account.name),
      queue: [],
      syncing: false,
      blocked: false,
    };
    await writeCached("user", account);
    await acknowledge(account.id, await api("/state"));
    await loadLocal();
    setAuthExpired(false);
    setSyncError("");
    channel?.postMessage({ type: "identity" });
    sync();
    return account;
  }
  async function refreshUser() {
    const account = await api("/auth/me");
    if (account.id !== ref.current.user?.id) {
      expired();
      return;
    }
    ref.current.user = account;
    ref.current.blocked = false;
    setAuthExpired(false);
    await writeCached("user", account);
    setUser(account);
    await sync();
  }
  async function commit(type, payload = {}) {
    const x = ref.current;
    if (!x.user || x.deleting)
      throw new Error(
        "Inicia sesión y espera a que termine la operación actual.",
      );
    const action = {
      id: crypto.randomUUID(),
      type,
      payload,
      createdAt: new Date().toISOString(),
    };
    await append(x.user.id, action);
    await loadLocal();
    channel?.postMessage({ type: "workspace", ownerId: x.user.id });
    sync();
    return ref.current.state;
  }
  async function logout() {
    const x = ref.current;
    if (!navigator.onLine)
      throw new Error("Conéctate para cerrar también la sesión del servidor.");
    if ((await queued(x.user.id)).length)
      throw new Error("Sincroniza tus cambios antes de cerrar sesión.");
    x.deleting = true;
    try {
      while (x.syncing) await new Promise((r) => setTimeout(r, 50));
      await api("/auth/logout", { body: {} });
      await clearAll();
      ref.current = {
        user: null,
        state: initialState(),
        queue: [],
        syncing: false,
        blocked: false,
      };
      setUser(null);
      setState(initialState());
      setPending(0);
      setAuthExpired(false);
      setSyncError("");
      resetCsrf();
      channel?.postMessage({ type: "identity" });
    } finally {
      x.deleting = false;
    }
  }
  async function deleteAccount(password) {
    const x = ref.current;
    if (!navigator.onLine || x.blocked)
      throw new Error("Inicia sesión y conéctate para borrar la cuenta.");
    x.deleting = true;
    try {
      while (x.syncing) await new Promise((r) => setTimeout(r, 50));
      await api("/account", { method: "DELETE", body: { password } });
      await clearAll();
      ref.current = {
        user: null,
        state: initialState(),
        queue: [],
        syncing: false,
        blocked: false,
      };
      setUser(null);
      setState(initialState());
      setPending(0);
      setAuthExpired(false);
      setSyncError("");
      resetCsrf();
      channel?.postMessage({ type: "identity" });
    } finally {
      x.deleting = false;
    }
  }
  async function fileUrl(sub) {
    const action = (await queued(ref.current.user.id)).find(
      (a) => a.type === "submission" && a.payload.id === sub.id,
    );
    if (action)
      return (
        "data:" + action.payload.mime + ";base64," + action.payload.fileData
      );
    return URL.createObjectURL(
      await api("/submissions/" + sub.id + "/file", { binary: true }),
    );
  }
  async function practice(text, posture, aiConsent = false) {
    if (!navigator.onLine || ref.current.blocked)
      return { ...guidedReply(text, posture), offline: true };
    return api("/practice", { body: { text, posture, aiConsent } });
  }
  async function discardAction(id) {
    const x = ref.current;
    const remote = await api("/state");
    await acknowledge(x.user.id, remote, [id]);
    await loadLocal();
    sync();
  }
  return (
    <Context.Provider
      value={{
        state,
        user,
        ready,
        pending,
        online,
        syncing,
        notice,
        tell,
        commit,
        sync,
        syncError,
        authExpired,
        config,
        authenticate,
        refreshUser,
        logout,
        deleteAccount,
        fileUrl,
        practice,
        discardAction,
        queue: ref.current.queue,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useChaka = () => useContext(Context);
