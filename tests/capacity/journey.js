import http from "k6/http";
import { check, sleep } from "k6";
import { SharedArray } from "k6/data";
import { Counter } from "k6/metrics";
const errors = {};
for (const code of [0, 400, 401, 403, 409, 429, 500, 502, 503, 504])
  errors[code] = new Counter("errors_status_" + code);
const unavailableApi = new Counter("errors_503_api"),
  unavailableProxy = new Counter("errors_503_proxy");
function observe(response) {
  if (response.status !== 200) {
    errors[response.status]?.add(1);
    if (response.status === 503) {
      if (response.body?.includes("REQUEST_LIMIT")) unavailableApi.add(1);
      else unavailableProxy.add(1);
    }
  }
  return response;
}
const users = new SharedArray(
  "users",
  () => JSON.parse(open("/fixtures/accounts.json")).users,
);
const target = Number(__ENV.CAPACITY_VUS || 100);
if (target < 1 || target > 1000)
  throw new Error(
    "Esta prueba local admite entre 1 y 1000 usuarios virtuales.",
  );
export const options = {
  stages: [
    { duration: "15s", target: Math.ceil(target / 4) },
    { duration: "30s", target: Math.ceil(target / 2) },
    { duration: "30s", target },
    { duration: "30s", target },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate==0"],
    http_req_duration: ["p(95)<1000"],
    checks: ["rate==1"],
  },
  discardResponseBodies: true,
};
let csrf;
export default function () {
  const user = users[(__VU - 1) % users.length],
    params = { headers: { Cookie: user.cookie }, responseType: "text" };
  const state = observe(http.get(__ENV.BASE_URL + "/api/state", params));
  check(state, {
    "estado correcto": (r) =>
      r.status === 200 && JSON.parse(r.body).ownerId === user.id,
  });
  if (__ITER % 3 === 0) {
    if (!csrf) {
      const token = observe(
        http.get(__ENV.BASE_URL + "/api/auth/csrf", params),
      );
      if (token.status === 200) csrf = JSON.parse(token.body).token;
    }
    if (csrf) {
      const id = "capacity-" + __VU + "-" + __ITER + "-" + Date.now();
      const update = observe(
        http.post(
          __ENV.BASE_URL + "/api/sync",
          JSON.stringify({
            ownerId: user.id,
            actions: [
              {
                id,
                type: "energy",
                payload: { energy: "medium", minutes: 15 },
              },
            ],
          }),
          {
            headers: {
              Cookie: user.cookie,
              "Content-Type": "application/json",
              "X-CSRF-TOKEN": csrf,
            },
            responseType: "text",
          },
        ),
      );
      check(update, {
        "avance guardado": (r) =>
          r.status === 200 && JSON.parse(r.body).accepted.includes(id),
      });
    }
  }
  if (__ITER % 5 === 0) {
    const file = observe(
      http.get(__ENV.BASE_URL + "/api/submissions/" + user.id + "/file", {
        headers: { Cookie: user.cookie },
        responseType: "text",
      }),
    );
    check(file, { "archivo privado disponible": (r) => r.status === 200 });
  }
  sleep(1 + Math.random());
}
