// Sesión y llamadas al servidor.
const Nube = (() => {
  const LLAVE = 'ovpunto_sesion';
  const guardado = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const guardar = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin espacio */ } };
  let sesion = guardado(LLAVE), renovando = null;

  class Falla extends Error { constructor(codigo) { super(codigo); this.codigo = codigo; } }

  async function pedir(ruta, cuerpo, { metodo = 'POST', token } = {}) {
    let r;
    try {
      r = await fetch(window.PANEL.url + ruta, {
        method: metodo, cache: 'no-store', signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json', apikey: window.PANEL.llave, ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify(cuerpo ?? {}),
      });
    } catch { throw new Falla('SIN_INTERNET'); }
    const j = r.status === 204 ? null : await r.json().catch(() => null);
    if (!r.ok) { const f = new Falla(String(j?.error_code || j?.message || r.status)); f.estado = r.status; throw f; }
    return j;
  }
  const abrir = (j) => { sesion = { token: j.access_token, renovar: j.refresh_token, vence: Date.now() + j.expires_in * 1000, correo: j.user?.email ?? sesion?.correo }; guardar(LLAVE, sesion); };

  async function token() {
    if (!sesion) throw new Falla('SIN_SESION');
    if (sesion.vence - Date.now() > 60000) return sesion.token;
    renovando ??= pedir('/auth/v1/token?grant_type=refresh_token', { refresh_token: sesion.renovar }).then(abrir)
      .catch((e) => { if (e.codigo === 'SIN_INTERNET' || e.estado >= 500 || e.estado === 429) throw e; cerrar(); throw new Falla('SIN_SESION'); })
      .finally(() => { renovando = null; });
    await renovando;
    return sesion.token;
  }
  function cerrar() { sesion = null; try { for (const k of Object.keys(localStorage)) if (k.startsWith('ovpunto_') && k !== 'ovpunto_instalar') localStorage.removeItem(k); } catch { /* nada */ } }

  return {
    Falla, guardado, guardar,
    get correo() { return sesion?.correo ?? null; },
    async entrar(correo, contrasena) { abrir(await pedir('/auth/v1/token?grant_type=password', { email: correo.trim(), password: contrasena })); },
    async salir() { const t = sesion?.token; cerrar(); if (t) await pedir('/auth/v1/logout?scope=local', {}, { token: t }).catch(() => {}); },
    async cambiarContrasena(nueva) { await pedir('/auth/v1/user', { password: nueva }, { metodo: 'PUT', token: await token() }); },
    async llamar(funcion, datos) {
      try { return await pedir('/rest/v1/rpc/' + funcion, datos, { token: await token() }); }
      catch (e) { if (e.estado === 401) { cerrar(); throw new Falla('SIN_SESION'); } throw e; }
    },
  };
})();
