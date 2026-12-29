// OVPanel: pinta lo que manda el servidor. El dinero llega en centavos.
(() => {
  const DIA = 864e5, FIMMA = '523347722850', ZONA = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Mexico_City';
  const $ = (q) => document.querySelector(q);
  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const $m = (c, d) => { const n = c / 100; return (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('es-MX', { minimumFractionDigits: d ?? 0, maximumFractionDigits: d ?? 0 }); };
  const $x = (c) => $m(c, c % 100 ? 2 : 0);
  const n1 = (n) => Number(n).toLocaleString('es-MX', { maximumFractionDigits: 1 });
  const suma = (a, f) => a.reduce((x, y) => x + (Number(f(y)) || 0), 0);
  const plano = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const may = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const hora = (f) => new Date(f).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', hour12: true });
  const medianoche = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const haceDias = (n, d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
  const dias = (f) => Math.round((medianoche() - medianoche(new Date(f))) / DIA);
  const cuando = (f) => { const d = dias(f); return d <= 0 ? `hoy a las ${hora(f)}` : d === 1 ? `ayer a las ${hora(f)}` : `el ${new Date(f).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}`; };
  /** «a.m.» ya trae punto. */
  const fin = (t) => t.replace(/\.$/, '') + '.';
  const llaveDia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fechaDe = (t) => { const [a, m, d] = t.split('-').map(Number); return new Date(a, m - 1, d); };

  const I = { inicio: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', cajas: '<path d="M4 10h16v10H4zM7 10V4h10v6M8 15h8"/>', mercancia: '<path d="M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9"/>', dinero: '<path d="M3 6h18v12H3zM12 9.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6zM6.5 12h.01M17.5 12h.01"/>', licencias: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9.5-4.5-1.5-8-4.5-8-9.5V6zM8.5 12l2.5 2.5 4.5-5"/>', al: '<path d="M12 4v10M12 19h.01"/>', red: '<path d="M4 4l16 16M5 11a10 10 0 014-2M15 9a10 10 0 014 2M9 15a4 4 0 016 0M12 19h.01"/>', mas: '<path d="M4 7h16M4 12h16M4 17h16"/>' };
  const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

  const ERRORES = {
    SIN_INTERNET: 'No hay internet. Revisa tu conexión e intenta otra vez.', invalid_credentials: 'El correo o la contraseña no son correctos.',
    over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.', weak_password: 'Usa una contraseña de al menos 10 letras o números.', same_password: 'Escribe una contraseña distinta a la actual.',
    LIMITE_TIENDAS: 'Tu plan ya no tiene lugar para otra tienda. Escríbele a FIMMA para agregarla.', CODIGO_VENCIDO: 'Ese código ya venció o no es correcto. Genera otro en OVPunto.', ESPERA: 'Ya mandamos uno. Espera un minuto.', FALTA_NOMBRE: 'Escribe el nombre de la tienda.', NO_EXISTE: 'Esa tienda ya no existe. Actualiza la pantalla.',
    CUENTA_SUSPENDIDA: 'Tu cuenta está suspendida. Escríbele a FIMMA para activarla.', SIN_CUENTA: 'Tu usuario todavía no tiene tiendas asignadas. Escríbele a FIMMA.',
  };
  const texto = (e) => ERRORES[e?.codigo] || 'Algo no salió bien. Intenta otra vez en un momento.';
  const wa = (t) => `https://wa.me/${FIMMA}?text=${encodeURIComponent(t)}`;

  // ---------------------------------------------------------------- Datos
  const PER = { hoy: ['Hoy', 1], sem: ['7 días', 7], mes: ['30 días', 30] };
  const S = { tab: 'inicio', t: 'todas', p: 'hoy', f: 'todo', q: '', bar: null, ver: 60 };
  let D = Nube.guardado('ovpunto_datos') || { base: null, res: {}, merc: null, alas: null };
  let fallo = null, cargando = false, instalar = null, porAgregar = null;

  function rango(p, ahora = new Date()) {
    const n = PER[p][1], desde = haceDias(n - 1, ahora), hasta = new Date(ahora.getTime() + 60000);
    const atras = p === 'hoy' ? 7 : n, m = (d, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - k, d.getHours(), d.getMinutes());
    return { p_desde: desde, p_hasta: hasta, p_previo_desde: m(desde, atras), p_previo_hasta: m(ahora, atras), p_por_hora: p === 'hoy', p_zona: ZONA };
  }
  const contra = () => (S.p === 'hoy' ? `el ${new Date().toLocaleDateString('es-MX', { weekday: 'long' })} pasado a esta hora` : `los ${PER[S.p][1]} días anteriores`);

  async function traer(conMercancia) {
    if (cargando || !Nube.correo) return;
    cargando = true;
    try {
      const p = S.p, viejaMerc = !D.merc || Date.now() - (D.mercAlas || 0) > 5 * 60000;
      const [base, res, merc] = await Promise.all([Nube.llamar('panel_tiendas'), Nube.llamar('panel_resumen', rango(p)), conMercancia || viejaMerc ? Nube.llamar('panel_mercancia') : null]);
      D.base = base; D.res[p] = { ...res, dia: llaveDia(new Date()) }; D.alas = Date.now();
      if (merc) { D.merc = merc; D.mercAlas = Date.now(); }
      fallo = null;
      if (S.t !== 'todas' && !base.tiendas.some((t) => t.id === S.t)) S.t = 'todas';
      Nube.guardar('ovpunto_datos', { ...D, merc: D.merc && D.merc.length > 1500 ? null : D.merc });
    } catch (e) {
      if (e.codigo === 'SIN_SESION') { D = { base: null, res: {}, merc: null, alas: null }; cargando = false; return entrada(); }
      fallo = e;
    }
    cargando = false;
    if (p0 !== S.p) { p0 = S.p; traer(); }
    pinta();
    if (porAgregar && D.base && !fallo) { const c = porAgregar; porAgregar = null; confirmarTienda(c, null, (t) => hojaDe('No se pudo', `<p>${esc(t)}</p>`)); }
  }
  let p0 = S.p;

  const tiendas = () => D.base?.tiendas ?? [];
  const elegidas = () => (S.t === 'todas' ? tiendas() : tiendas().filter((t) => t.id === S.t));
  const resumen = () => { const r = D.res[S.p]; return r && r.dia === llaveDia(new Date()) ? r : null; };
  const deRes = (r, t) => r.tiendas[t.id] ?? { total: 0, previo: 0, costo: 0, ventas: 0, fiado: 0, abonos: 0, serie: {}, dinero: {} };
  /** Tiendas elegidas que tienen este producto, con sus números ya con nombre. */
  const enTiendas = (p, ts) => ts.filter((t) => p.t[t.id]).map((t) => { const [ex, min, costo, precio, v7, v30, ult, alta] = p.t[t.id]; return { t, ex: +ex, min: +min, costo, precio, v7: +v7, v30: +v30, ult, alta }; });
  const lugar = (ts) => (S.t !== 'todas' ? 'en ' + ts[0].nombre : ts.length === 1 ? '' : `en las ${ts.length} tiendas`);

  const porAgotarse = (x) => x.some((e) => e.ex <= e.min && (e.ex > 0 || e.v30 > 0 || e.min > 0));
  const valor = (y) => suma(y.x, (e) => Math.max(0, e.ex) * e.costo), v30 = (y) => suma(y.x, (e) => e.v30);
  /** Con existencia y con al menos una semana de dado de alta, del que menos se vende al que más; en empate, el que más dinero tiene parado. */
  const menosVendidos = (ts) => (D.merc ?? []).map((p) => ({ p, x: enTiendas(p, ts) })).filter((y) => y.x.some((e) => e.ex > 0 && (!e.alta || Date.now() - new Date(e.alta) > 7 * DIA))).sort((a, b) => v30(a) - v30(b) || valor(b) - valor(a));

  // ---------------------------------------------------------------- Avisos
  function avisos(ts) {
    const a = [], ahora = Date.now();
    for (const t of ts) {
      if (!t.conectada) a.push({ o: 0, i: 'red', n: `Falta conectar ${t.nombre}`, x: 'Genera el código QR en su OVPunto y léelo aquí para volver a ver sus datos.', ir: 'ajustes', b: 'Conectar' });
      if (t.licencia_vence && t.licencia_tipo !== 'VITALICIA') {
        const d = -dias(fechaDe(t.licencia_vence)), que = t.licencia_tipo === 'DEMO' ? 'La prueba gratis' : 'La licencia', f = fechaDe(t.licencia_vence).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
        if (d < 0) a.push({ r: 1, o: 1, i: 'licencias', n: `${que} de ${t.nombre} venció`, x: `Venció el ${f}. Renuévala para que la tienda no deje de cobrar.`, ir: 'licencias', b: 'Ver la licencia' });
        else if (d <= 30) a.push({ r: d <= 5, o: d <= 5 ? 1 : 3, i: 'licencias', n: `${que} de ${t.nombre} vence ${d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} días`}`, x: `Vence el ${f}. Renuévala para que la tienda no deje de cobrar.`, ir: 'licencias', b: 'Ver la licencia' });
      }
      for (const c of t.cortes) if (c.diferencia <= -100 && ahora - new Date(c.cierre) < 2 * DIA) a.push({ r: 1, o: 2, i: 'al', n: `Faltaron ${$x(-c.diferencia)} en el corte de ${t.nombre}`, x: fin(`Turno de ${c.cajero}, ${cuando(c.cierre)}`), ir: 'cajas', b: 'Ver las cajas' });
      if (t.conectada && t.turnos.length && ahora - new Date(t.vista) > 20 * 60000) a.push({ o: 4, i: 'red', n: `${t.nombre} no ha mandado datos`, x: `${fin(`Lo último llegó ${cuando(t.vista)}`)} Si se fue el internet, la tienda sigue vendiendo y todo llega cuando regrese.`, ir: 'cajas', b: 'Ver las cajas' });
    }
    const agotados = [];
    for (const p of D.merc ?? []) for (const x of enTiendas(p, ts)) if (x.ex <= 0 && x.v30 > 0) agotados.push({ p, x, otra: enTiendas(p, tiendas()).filter((y) => y.t.id !== x.t.id && y.ex > Math.max(y.min * 2, 2)).sort((m, n) => n.ex - m.ex)[0] });
    agotados.sort((m, n) => n.x.v30 - m.x.v30);
    for (const { p, x, otra } of agotados.slice(0, 2)) a.push({ o: 3, i: 'al', n: `${x.t.nombre} se quedó sin ${p.n}`, x: otra ? `En ${otra.t.nombre} hay ${n1(otra.ex)}. Puedes mandarle de ahí.` : `Vendió ${n1(x.v30)} en 30 días. Toca surtir.`, prod: p.c, b: 'Ver el producto' });
    const bajos = (D.merc ?? []).filter((p) => !agotados.slice(0, 2).some((g) => g.p === p) && porAgotarse(enTiendas(p, ts)));
    if (bajos.length) a.push({ o: 5, i: 'al', n: bajos.length === 1 ? `Queda poco de ${bajos[0].n}` : `${bajos.length} productos llegaron a su mínimo`, x: bajos.length === 1 ? 'Ya llegó al mínimo que pusiste.' : bajos.slice(0, 3).map((p) => p.n).join(', ') + (bajos.length > 3 ? ' y más.' : '.'), ir: 'mercancia', f: 'falta', b: 'Ver lo que falta' });
    return a.sort((m, n) => m.o - n.o);
  }
  const verAvisos = (ts) => {
    const a = avisos(ts);
    return `<section><h2>Necesita tu atención</h2><ul class="av">${a.length ? a.map((x) => `<li class="${x.r ? 'r' : ''}">${svg(x.i)}<div><strong>${esc(x.n)}</strong><p>${esc(x.x)}</p><button class="more" ${x.prod ? `data-prod="${esc(x.prod)}"` : `data-ir="${x.ir}" data-ff="${x.f ?? ''}"`}>${x.b}</button></div></li>`).join('') : `<li class="ok">${svg('licencias')}<div><strong>Todo en orden</strong><p>Aquí verás faltantes de caja, productos agotados y licencias por vencer.</p></div></li>`}</ul></section>`;
  };

  // ---------------------------------------------------------------- Secciones
  function hero(ts, r) {
    const x = ts.map((t) => deRes(r, t)), v = suma(x, (y) => y.total), pr = suma(x, (y) => y.previo), d = pr && ts.every((t) => t.primera && new Date(t.primera) <= rango(S.p).p_previo_desde) ? Math.round((v / pr - 1) * 100) : null;
    const de = (k) => suma(x, (y) => y.serie[k]);
    let pts;
    if (S.p === 'hoy') {
      const hs = x.flatMap((y) => Object.keys(y.serie).map(Number)), a = Math.min(8, ...hs), b = Math.max(new Date().getHours(), a + 5, ...hs), h = (n) => `${n % 12 || 12} ${n % 24 < 12 ? 'am' : 'pm'}`;
      pts = Array.from({ length: b - a + 1 }, (_, i) => ({ v: de(a + i), l: i % Math.ceil((b - a + 1) / 6) ? '' : h(a + i), t: `De ${h(a + i)} a ${h(a + i + 1)}` }));
    } else {
      const n = PER[S.p][1];
      pts = Array.from({ length: n }, (_, i) => { const f = haceDias(n - 1 - i); return { v: de(llaveDia(f)), l: n === 7 ? f.toLocaleDateString('es-MX', { weekday: 'short' }) : i % 5 ? '' : f.getDate(), t: may(f.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })) }; });
    }
    const mx = Math.max(1, ...pts.map((p) => p.v)), b = S.bar != null && pts[S.bar];
    return `<section class="hero"><div class="in"><p>${b ? esc(b.t) : 'Ventas ' + esc(lugar(ts))}</p><b class="num">${$m(b ? b.v : v)}</b>
      <p>${b ? 'Toca otra vez la barra para ver el total' : d == null ? 'Aún no hay días suficientes para comparar' : d === 0 ? `Igual que ${contra()}` : `${Math.abs(d)}% ${d > 0 ? 'más' : 'menos'} que ${contra()}`}</p>
      <div class="bars">${pts.map((p, i) => `<button data-bar="${i}" aria-label="${esc(p.t)}: ${$m(p.v)}" aria-pressed="${S.bar == null || S.bar == i}"><i style="height:${(p.v / mx) * 100}%"></i></button>`).join('')}</div></div></section>
      <div class="lab" aria-hidden="true"><div class="in">${pts.map((p) => `<span>${p.l}</span>`).join('')}</div></div>`;
  }
  const kpi = (l) => `<dl class="kpi">${l.map(([v, t]) => `<div><dd class="num">${v}</dd><dt>${t}</dt></div>`).join('')}</dl>`;

  function inicio(ts) {
    const r = resumen(); if (!r) return espera();
    const x = ts.map((t) => deRes(r, t)), mx = Math.max(1, ...tiendas().map((t) => deRes(r, t).total));
    const top = r.tops.filter((p) => (S.t === 'todas' ? p.tienda === null : p.tienda === S.t));
    return hero(ts, r) + `<div class="in">${kpi([[$m(suma(x, (y) => y.total - y.costo)), 'Ganancia, antes de gastos'], [suma(x, (y) => y.ventas).toLocaleString('es-MX'), 'Ventas cobradas'], [suma(ts, (t) => t.turnos.length), 'Cajas abiertas ahora']])}
      <div class="cols">${avisoInstalar() || invitaAvisos()}${verAvisos(ts)}
      ${tiendas().length > 1 ? `<section><h2>Tus tiendas</h2><p>Toca una para ver solo sus datos</p>${tiendas().map((t) => { const v = deRes(r, t).total; return `<button class="row" data-t="${t.id}"><strong>${esc(t.nombre)}</strong><span class="num"><strong>${$m(v)}</strong></span><span class="m"><i style="width:${(v / mx) * 100}%"></i></span>${t.pendientes ? `<small>Subiendo su historia, faltan ${t.pendientes.toLocaleString('es-MX')} datos</small>` : t.conectada ? '' : '<small>Falta conectar su computadora</small>'}</button>`; }).join('')}</section>` : ''}
      <section class="wide"><h2>Lo que más se mueve</h2><p>${esc([PER[S.p][0], lugar(ts)].filter(Boolean).join(', '))}</p>${top.length ? top.slice(0, 6).map((p) => `<button class="row" data-prod="${esc(p.clave)}"><strong>${esc(p.nombre)}</strong><span class="num">${n1(p.cantidad)}</span><span class="m"><i style="width:${(p.cantidad / top[0].cantidad) * 100}%"></i></span></button>`).join('') : '<p class="vacio">Todavía no hay ventas en estas fechas.</p>'}${top.length ? '<button class="more" data-ir="mercancia" data-ff="mas">Ver los más vendidos</button>' : ''}</section>
      ${verMenos(ts, top.slice(0, 6).map((p) => p.clave))}</div></div>`;
  }

  function verMenos(ts, fuera) {
    const l = menosVendidos(ts).filter((y) => !fuera.includes(y.p.c)).slice(0, 6);
    return l.length ? `<section class="wide"><h2>Lo que menos se mueve</h2><p>Vendido en 30 días${ts.length > 1 ? ', ' + lugar(ts) : ''}</p>${l.map((y) => `<button class="row" data-prod="${esc(y.p.c)}"><strong>${esc(y.p.n)}</strong><span class="num">${v30(y) ? n1(v30(y)) : 'Nada'}</span><small>Tienes ${n1(suma(y.x, (e) => Math.max(0, e.ex)))}, que te costaron ${$m(valor(y))}</small></button>`).join('')}<button class="more" data-ir="mercancia" data-ff="menos">Ver los menos vendidos</button></section>` : '';
  }

  const cajas = (ts) => {
    const abiertas = ts.flatMap((t) => t.turnos.map((u) => ({ t, u }))), cortes = ts.flatMap((t) => t.cortes.map((c) => ({ t, c }))).sort((a, b) => new Date(b.c.cierre) - new Date(a.c.cierre)).slice(0, 30);
    return `<div class="in"><div class="cols"><section><h2>Quién está cobrando ahora</h2>${abiertas.length ? abiertas.map(({ t, u }) => { const al = Date.now() - new Date(t.vista) < 20 * 60000; return `<div class="row"><span><strong>${esc(u.cajero)}</strong> <span class="tag ${al ? 'on' : 'off'}">${al ? 'En línea' : 'Sin conexión'}</span></span><strong class="num">${$m(u.total)}</strong><small>${esc(t.nombre)}, abrió ${cuando(u.apertura)}</small><small class="num">${u.ventas} ventas</small><small>Efectivo que debe haber en caja</small><small class="num"><strong>${$x(u.esperado)}</strong></small>${al ? '' : `<small>Datos de ${cuando(t.vista)}</small>`}</div>`; }).join('') : '<p class="vacio">Ninguna caja está abierta.</p>'}</section>
      <section><h2>Últimos cortes de caja</h2><p>Lo contado contra lo que marca el sistema</p>${cortes.length ? cortes.map(({ t, c }) => `<div class="row"><strong>${esc(c.cajero)}</strong><strong class="${c.diferencia < 0 ? 'bad' : c.diferencia ? 'good' : ''}">${c.diferencia ? (c.diferencia < 0 ? 'Faltaron ' : 'Sobraron ') + $x(Math.abs(c.diferencia)) : 'Cuadró'}</strong><small>${esc(t.nombre)}, ${cuando(c.cierre)}</small></div>`).join('') : '<p class="vacio">Aquí aparecerán los cortes cuando cierren su primer turno.</p>'}</section></div></div>`;
  };

  function mercancia(ts) {
    if (!D.merc) return espera();
    const F = { todo: 'Todo', mas: 'Más vendidos', menos: 'Menos vendidos', falta: 'Por agotarse' };
    const todos = D.merc.map((p) => ({ p, x: enTiendas(p, ts) })).filter((y) => y.x.length);
    const falta = (y) => porAgotarse(y.x), lento = (y) => y.x.every((e) => !e.v30) && y.x.some((e) => e.ex > 0);
    let l = S.f === 'menos' ? menosVendidos(ts) : S.f === 'mas' ? todos.filter(v30).sort((a, b) => v30(b) - v30(a)) : todos; const q = plano(S.q);
    if (q) l = l.filter((y) => plano(y.p.n).includes(q) || y.p.c.includes(q));
    if (S.f === 'falta') l = l.filter(falta);
    const lentos = todos.filter(lento);
    return `<div class="in">${kpi([[$m(suma(todos, valor)), 'Tu mercancía, a costo'], [todos.filter(falta).length.toLocaleString('es-MX'), 'Productos por agotarse'], [$m(suma(lentos, valor)), 'Dinero parado']])}
      <div class="cols"><section class="wide"><h2>Mercancía${ts.length > 1 ? ' por tienda' : ''}</h2><p>Toca un producto para ver cómo se mueve</p>
      <div style="margin-top:12px"><input type="search" id="q" aria-label="Buscar producto" placeholder="Buscar producto" value="${esc(S.q)}"></div>
      <div class="seg" role="group" aria-label="Filtro">${Object.entries(F).map(([k, v]) => `<button data-f="${k}" aria-pressed="${S.f === k}">${v}</button>`).join('')}</div>${tabla(l, ts)}</section></div></div>`;
  }
  function tabla(l, ts) {
    if (!l.length) return `<p class="vacio">${D.merc.length ? 'No hay productos así. Prueba con otra palabra o quita el filtro.' : 'Aquí verás los productos cuando agregues una tienda.'}</p>`;
    const juntas = ts.length > 3, ex = (e) => (e ? (e.ex <= e.min ? `<mark>${n1(e.ex)}</mark>` : n1(e.ex)) : '–');
    const cab = S.f === 'mas' ? '<th>En 7 días</th><th>En 30 días</th>' : S.f === 'menos' ? '<th>En 30 días</th><th>Última venta</th>' : juntas ? '<th>Hay en total</th><th>Conviene surtir</th>' : ts.length > 1 ? ts.map((t) => `<th>${esc(t.nombre)}</th>`).join('') : '<th>Hay</th><th>Vendido en 7 días</th>';
    const fila = ({ p, x }) => {
      const de = (t) => x.find((e) => e.t.id === t.id);
      if (S.f === 'mas') return `<td class="num">${n1(suma(x, (e) => e.v7))}</td><td class="num"><strong>${n1(v30({ x }))}</strong></td>`;
      if (S.f === 'menos') { const u = x.map((e) => e.ult).filter(Boolean).sort().pop(), d = u && dias(u); return `<td class="num"><strong>${n1(v30({ x }))}</strong></td><td>${!u ? 'Nunca' : d > 60 ? 'Más de 2 meses' : d <= 0 ? 'Hoy' : d === 1 ? 'Ayer' : `Hace ${d} días`}</td>`; }
      if (juntas) return `<td class="num">${n1(suma(x, (e) => e.ex))}</td><td>${x.filter((e) => e.ex <= e.min).map((e) => esc(e.t.nombre)).join(', ') || '–'}</td>`;
      return ts.length > 1 ? ts.map((t) => `<td class="num">${ex(de(t))}</td>`).join('') : `<td class="num">${ex(x[0])}</td><td class="num">${n1(x[0].v7)}</td>`;
    };
    return `<table><thead><tr><th>Producto</th>${cab}</tr></thead><tbody>${l.slice(0, S.ver).map((y) => `<tr><td><button data-prod="${esc(y.p.c)}">${esc(y.p.n)}</button></td>${fila(y)}</tr>`).join('')}</tbody></table>${l.length > S.ver ? `<button class="more" data-mas="1">Ver más, faltan ${(l.length - S.ver).toLocaleString('es-MX')}</button>` : ''}${(S.f === 'todo' || S.f === 'falta') && !juntas ? '<p style="font-size:14px;color:var(--soft);padding-top:10px">En amarillo, lo que conviene surtir.</p>' : ''}`;
  }

  const SALIDAS = { proveedor: 'Proveedor', sueldos: 'Sueldos', servicios: 'Renta y servicios', retiro: 'Retiro del dueño', otro: 'Otro gasto', devolucion_fiado: 'Devolución de abonos' };
  /** Igual que el resumen de la caja: lo fiado entra cuando lo pagan y una devolución ya no está en las ventas. */
  function cuentas(x) {
    const otras = x.dinero['ENTRADA:otro'] || 0, g = {};
    for (const [k, v] of Object.entries(x.dinero)) { const [tipo, cat] = k.split(':'); if (tipo === 'SALIDA' && cat !== 'devolucion') { const n = SALIDAS[cat] ?? SALIDAS.otro; g[n] = (g[n] || 0) + v; } }
    return { cobradas: x.total - x.fiado, abonos: x.abonos, otras, fiado: x.fiado, entro: x.total - x.fiado + x.abonos + otras, g, salio: suma(Object.values(g), (v) => v) };
  }
  function dinero(ts) {
    const r = resumen(); if (!r) return espera();
    const c = ts.map((t) => ({ t, ...cuentas(deRes(r, t)) })), g = {};
    for (const y of c) for (const [k, v] of Object.entries(y.g)) g[k] = (g[k] || 0) + v;
    const gs = Object.entries(g).sort((a, b) => b[1] - a[1]), mx = gs[0]?.[1] || 1, en = suma(c, (y) => y.entro), sa = suma(c, (y) => y.salio), fila = (n, v, s) => `<div class="row">${s ? `<span>${n}</span>` : `<strong>${n}</strong>`}<span class="num">${$m(v)}</span></div>`;
    return `<div class="in">${kpi([[$m(en), 'Ingresos'], [$m(sa), 'Egresos'], [$m(en - sa), 'Diferencia']])}
      <div class="cols"><section><h2>En qué se fue</h2><p>Salidas de caja, ${PER[S.p][0].toLowerCase()}</p>${gs.length ? gs.map(([n, v]) => `<div class="row"><strong>${n}</strong><span class="num">${$m(v)}</span><span class="m"><i style="width:${(v / mx) * 100}%"></i></span></div>`).join('') : '<p class="vacio">No se registraron salidas en estas fechas.</p>'}</section>
      <section><h2>De dónde entró</h2><p>Lo fiado cuenta hasta que lo pagan</p>${fila('Ventas cobradas', suma(c, (y) => y.cobradas))}${fila('Abonos de fiado', suma(c, (y) => y.abonos))}${suma(c, (y) => y.otras) ? fila('Otras entradas', suma(c, (y) => y.otras)) : ''}${fila('Vendido fiado en estas fechas', suma(c, (y) => y.fiado), 1)}${fila('Total que te deben hoy', suma(ts, (t) => t.por_cobrar), 1)}</section>
      ${ts.length > 1 ? `<section class="wide"><h2>Tienda por tienda</h2><table><thead><tr><th>Tienda</th><th>Entró</th><th>Salió</th><th>Diferencia</th></tr></thead><tbody>${c.map((y) => `<tr><td><strong>${esc(y.t.nombre)}</strong></td><td class="num">${$m(y.entro)}</td><td class="num">${$m(y.salio)}</td><td class="num"><strong>${$m(y.entro - y.salio)}</strong></td></tr>`).join('')}</tbody></table></section>` : ''}</div></div>`;
  }

  const licencias = (ts) => {
    const l = ts.filter((t) => t.licencia_vence || t.licencia_tipo === 'VITALICIA').map((t) => ({ t, d: t.licencia_tipo === 'VITALICIA' ? Infinity : -dias(fechaDe(t.licencia_vence)) })).sort((a, b) => a.d - b.d), p = l.filter((x) => x.d <= 30), u = l[0];
    if (!l.length) return '<div class="in"><p class="vacio">Aquí verás la vigencia de cada tienda cuando la agregues.</p></div>';
    return `<div class="in">${kpi([[l.filter((x) => x.d >= 0).length, 'Licencias vigentes'], [p.length, 'Por vencer o vencidas'], [u.d === Infinity ? '–' : Math.max(0, u.d), 'Días para la próxima renovación']])}
      <div class="cols"><section><h2>Licencia de cada tienda</h2><p>Primero la que vence antes</p>${l.map(({ t, d }) => { const f = t.licencia_vence && fechaDe(t.licencia_vence).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }), mal = d <= 30; return `<div class="row"><span><strong>${esc(t.nombre)}</strong> <span class="tag ${mal ? 'off' : 'on'}">${d < 0 ? 'Vencida' : mal ? 'Por vencer' : 'Vigente'}</span></span><strong class="num">${d === Infinity ? 'No vence' : d < 0 ? `Hace ${-d} días` : d === 0 ? 'Hoy' : `${d} días`}</strong>${f ? `<small>${t.licencia_tipo === 'DEMO' ? 'Prueba gratis, vence' : 'Vence'} el ${f}</small><span class="m"><i style="width:${Math.max(0, Math.min(100, (d / 365) * 100))}%${mal ? ';background:#ffd84d' : ''}"></i></span>` : ''}</div>`; }).join('')}
      ${p.length ? `<p style="padding-top:16px"><a class="more" target="_blank" rel="noopener" href="${esc(wa(`Hola, quiero renovar la licencia de OVPunto de ${p.map((x) => x.t.nombre).join(', ')}.`))}">Renovar por WhatsApp con FIMMA</a></p>` : ''}</section>
      <section><h2>Cuándo te avisamos</h2><p>Aquí en Inicio y también en la caja de la tienda</p><div class="row"><strong>En el celular</strong><span>Desde 30 días antes</span></div><div class="row"><strong>En la caja</strong><span>30, 15 y 5 días antes</span></div><div class="row"><strong>Si se te pasa la fecha</strong><span>10 días más para renovar</span></div></section></div></div>`;
  };

  // ---------------------------------------------------------------- Mis tiendas y mi cuenta
  const ajustes = () => {
    const lugarLibre = tiendas().length < D.base.max_tiendas, a = D.base.avisos ?? [];
    return `<div class="in"><div class="cols"><section><h2>${tiendas().length ? 'Mis tiendas' : 'Agrega tu primera tienda'}</h2><p>${tiendas().length ? `${tiendas().length} de ${D.base.max_tiendas} de tu plan` : 'En la computadora, abre OVPunto como administrador, toca «OVPanel en mi celular» en el menú y lee aquí el código QR.'}</p>
      <p style="padding:16px 0 4px">${lugarLibre ? '<button class="b1" data-leer="">Leer código QR</button>' : `<a class="more" target="_blank" rel="noopener" href="${esc(wa('Hola, quiero agregar otra tienda a OVPanel.'))}">Agregar otra tienda con FIMMA</a>`}</p>
      ${tiendas().map((t) => `<div class="tienda"><div><strong>${esc(t.nombre)}</strong><span class="tag ${t.conectada ? 'on' : 'off'}">${t.conectada ? 'Conectada' : 'Sin conectar'}</span></div>
      <p>${t.conectada ? `${fin(`Último dato: ${cuando(t.vista)}`)}${t.version ? ` OVPunto ${esc(t.version)}.` : ''}` : 'Ya no manda datos. Lee el código QR de su computadora para volver a conectarla.'}</p>
      <div class="fila">${t.conectada ? '' : `<button class="b1" data-leer="${t.id}">Conectar</button>`}<button class="b2" data-nombre="${t.id}">Cambiar nombre</button>${t.conectada ? `<button class="b2" data-soltar="${t.id}">Desconectar</button>` : ''}</div></div>`).join('')}</section>
      <section><h2>Avisos en este celular</h2>${verActivar()}${a.length ? `<h2 style="margin-top:26px">Últimos avisos</h2>${a.slice(0, 10).map((x) => `<div class="row"><strong>${esc(x.titulo)}</strong><small class="num">${cuando(x.creado).replace(/ a las.*/, '')}</small><small style="grid-column:1/-1;text-align:left">${esc(x.cuerpo)}</small></div>`).join('')}` : ''}</section>
      <section><h2>Mi cuenta</h2><p>${esc(D.base.nombre)}, ${esc(Nube.correo)}</p><div class="fila" style="padding:14px 0"><button class="b2" data-clave="1">Cambiar contraseña</button><button class="b2" data-salir="1">Cerrar sesión</button></div></section>
      <section><h2>¿Necesitas ayuda?</h2><p><a class="more" target="_blank" rel="noopener" href="${esc(wa('Hola, necesito ayuda con OVPanel.'))}">Escríbele a FIMMA: 33 4772 2850</a></p></section></div></div>`;
  };

  // ---------------------------------------------------------------- Avisos con la app cerrada
  const puede = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let suscrito = null;
  const suscripcion = async () => (puede() ? (await navigator.serviceWorker.ready).pushManager.getSubscription() : null);
  const verActivar = () => !puede() ? `<p>${/iPhone|iPad/.test(navigator.userAgent) ? 'Primero pon OVPanel en tu pantalla de inicio: en Safari toca Compartir y luego «Agregar a inicio». Ábrela desde ahí y regresa aquí.' : 'Este navegador no puede recibir avisos. Usa Chrome en Android o Safari en iPhone.'}</p>`
    : Notification.permission === 'denied' ? '<p>Los avisos están bloqueados. Permítelos para OVPanel en los ajustes del navegador o del celular.</p>'
    : suscrito ? '<p>Activados. Te llega un aviso cuando un producto baja a su mínimo o se acaba, y antes de que venza una licencia.</p><div class="fila" style="padding:14px 0"><button class="b2" data-probar="1">Mandar uno de prueba</button><button class="b2" data-callar="1">Desactivar</button></div>'
    : '<p>Te avisamos cuando un producto baje a su mínimo o se acabe, aunque OVPanel esté cerrada.</p><div class="fila" style="padding:14px 0"><button class="b1" data-avisar="1">Activar avisos</button></div>';
  async function avisar() {
    if ((await Notification.requestPermission()) !== 'granted') return pinta();
    const b = atob(D.base.llave_avisos.replace(/-/g, '+').replace(/_/g, '/'));
    const s = (await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(b, (c) => c.charCodeAt(0)) })).toJSON();
    await Nube.llamar('panel_suscribir', { p_endpoint: s.endpoint, p_p256dh: s.keys.p256dh, p_auth: s.keys.auth });
    suscrito = true; pinta();
  }
  async function callar(quedaSesion = true) {
    const s = await suscripcion().catch(() => null); suscrito = false;
    if (!s) return;
    if (quedaSesion) await Nube.llamar('panel_desuscribir', { p_endpoint: s.endpoint }).catch(() => {});
    await s.unsubscribe().catch(() => {});
  }
  const invitaAvisos = () => (!puede() || suscrito !== false || Notification.permission !== 'default' || !D.base?.llave_avisos || Nube.guardado('ovpunto_sin_avisos') ? '' : '<section class="wide"><div class="instalar"><strong>¿Te avisamos cuando algo se esté acabando?</strong><p>Te llega al celular aunque OVPanel esté cerrada.</p><div class="fila"><button class="b1" data-avisar="1">Activar avisos</button><button class="b2" data-noavisar="1">Ahora no</button></div></div></section>');

  // ---------------------------------------------------------------- Agregar una tienda con su código QR
  const codigoDe = (t) => (String(t).toUpperCase().match(/(?:^|[=:])([A-HJ-NP-Z2-9]{4})-?([A-HJ-NP-Z2-9]{4})$/) || []).slice(1).join('') || null;
  let camara = null;
  const apagar = () => { camara?.getTracks().forEach((t) => t.stop()); camara = null; };
  const cargar = (src) => new Promise((ok, no) => { if (window.jsQR) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  async function leer(tienda) {
    const d = hojaDe(tienda ? `Conectar ${tiendas().find((t) => t.id === tienda)?.nombre}` : 'Agregar una tienda', `<div class="camara"><video playsinline muted></video><i></i></div><p id="cam">Apunta al código QR que muestra OVPunto.</p>
      <form class="amano"><label class="c">O escribe las 8 letras<input name="c" autocomplete="off" autocapitalize="characters" maxlength="9" placeholder="ABCD-2345"></label><p class="err" role="alert"></p><button class="b2">Continuar</button></form>`);
    const v = d.querySelector('video'), sigue = () => d.open && d.contains(v);
    d.querySelector('form').onsubmit = (e) => { e.preventDefault(); const c = codigoDe(e.target.c.value.trim()); c ? confirmarTienda(c, tienda, (t) => { d.querySelector('.err').textContent = t; }) : (d.querySelector('.err').textContent = 'Revisa el código: son 8 letras y números.'); };
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw 0;
      const [s] = await Promise.all([navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }), cargar('jsqr.js')]);
      if (!sigue()) return s.getTracks().forEach((t) => t.stop());
      camara = s; v.srcObject = s; await v.play();
      const l = document.createElement('canvas'), x = l.getContext('2d', { willReadFrequently: true });
      while (sigue() && camara === s) {
        if (v.videoWidth) {
          const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); l.width = v.videoWidth * k; l.height = v.videoHeight * k; x.drawImage(v, 0, 0, l.width, l.height);
          const r = window.jsQR(x.getImageData(0, 0, l.width, l.height).data, l.width, l.height, { inversionAttempts: 'dontInvert' }), c = r && codigoDe(r.data.trim());
          if (c) { apagar(); navigator.vibrate?.(60); return confirmarTienda(c, tienda, (t) => hojaDe('No se pudo', `<p>${esc(t)}</p><button class="b1" data-leer="${esc(tienda || '')}">Leer otra vez</button>`)); }
          if (r) d.querySelector('#cam').textContent = 'Ese código no es de OVPunto. Busca el que dice «OVPanel en mi celular».';
        }
        await new Promise((ok) => setTimeout(ok, 180));
      }
    } catch { if (sigue()) { d.querySelector('.camara').remove(); d.querySelector('#cam').textContent = 'No se pudo abrir la cámara. Permite su uso en el navegador o escribe el código.'; } }
  }
  async function confirmarTienda(codigo, tienda, mal) {
    let r;
    try { r = await Nube.llamar('panel_ver_codigo', { p_codigo: codigo }); } catch (e) { return mal(texto(e)); }
    apagar();
    const otras = tiendas(), cual = tienda || r.tienda, libre = otras.length < D.base.max_tiendas;
    formulario('Agregar esta caja', `${r.negocio ? `<p>Es la caja de <strong>${esc(r.negocio)}</strong>.</p>` : ''}
      ${otras.length ? `<fieldset class="op"><legend>¿Dónde la ponemos?</legend>${libre ? `<label><input type="radio" name="t" value="" ${cual ? '' : 'checked'}> Tienda nueva</label>` : ''}${otras.map((t) => `<label><input type="radio" name="t" value="${t.id}" ${cual === t.id || (!libre && !cual && t === otras[0]) ? 'checked' : ''}> ${esc(t.nombre)}${t.conectada ? '<small>Reemplaza a la computadora de ahora</small>' : ''}</label>`).join('')}</fieldset>` : ''}
      <label class="c" id="nn" ${cual || !libre ? 'hidden' : ''}>Nombre de la tienda<input name="n" maxlength="40" placeholder="Centro" value="${esc(r.negocio)}"></label>`, 'Agregar', async ({ t, n }) => {
      await Nube.llamar('panel_agregar', { p_codigo: codigo, p_tienda: t || null, p_nombre: n });
      hojaDe('Listo', '<p>En unos segundos la caja empieza a mandar sus datos. Puedes cerrar esta ventana.</p>');
      S.t = 'todas'; await traer(true); ir('inicio');
      for (const s of [5000, 8000, 15000, 30000]) { await new Promise((ok) => setTimeout(ok, s)); if (!Nube.correo) return; await traer(true); }
    });
    $('#hoja').querySelectorAll('[name=t]').forEach((x) => { x.onchange = () => { $('#nn').hidden = !!x.value; }; });
  }

  function hojaDe(titulo, cuerpo) {
    const d = $('#hoja');
    d.innerHTML = `<div><header><h2 id="ht">${esc(titulo)}</h2><button class="x" aria-label="Cerrar">×</button></header>${cuerpo}</div>`;
    if (!d.open) d.showModal();
    return d;
  }
  /** Formulario en la hoja de abajo. `hacer` recibe los valores y lanza error si algo salió mal. */
  function formulario(titulo, campos, boton, hacer) {
    const d = hojaDe(titulo, `<form style="display:grid;gap:16px">${campos}<p class="err" role="alert"></p><button class="b1">${boton}</button></form>`), f = d.querySelector('form');
    f.querySelector('input:not([type=radio])')?.focus({ preventScroll: true });
    f.onsubmit = async (e) => {
      e.preventDefault();
      const b = f.querySelector('.b1'); b.disabled = true; f.querySelector('.err').textContent = '';
      try { await hacer(Object.fromEntries(new FormData(f))); } catch (x) { if (x.codigo === 'SIN_SESION') { d.close(); return entrada(); } f.querySelector('.err').textContent = x.mensaje || texto(x); }
      b.disabled = false;
    };
  }
  const nombreTienda = (id) => { const t = tiendas().find((x) => x.id === id); formulario('Cambiar nombre', `<label class="c">Nombre de la tienda<input name="n" maxlength="40" required value="${esc(t.nombre)}"></label>`, 'Guardar', async ({ n }) => { await Nube.llamar('panel_nombre', { p_tienda: id, p_nombre: n }); $('#hoja').close(); await traer(); }); };
  const confirmar = (titulo, txt, boton, hacer) => formulario(titulo, `<p>${esc(txt)}</p>`, boton, hacer);
  const soltar = (id) => { const t = tiendas().find((x) => x.id === id); confirmar(`Desconectar ${t.nombre}`, 'Dejarás de recibir lo nuevo de esta tienda. Lo que ya mandó se conserva.', 'Desconectar', async () => { await Nube.llamar('panel_desconectar', { p_tienda: id }); $('#hoja').close(); await traer(); }); };
  const cambiarClave = () => formulario('Cambiar contraseña', '<label class="c">Contraseña nueva<input name="a" type="password" minlength="10" required autocomplete="new-password"></label><label class="c">Escríbela otra vez<input name="b" type="password" required autocomplete="new-password"></label>', 'Guardar', async ({ a, b }) => {
    if (a !== b) throw { mensaje: 'Las dos contraseñas no son iguales.' };
    await Nube.cambiarContrasena(a); hojaDe('Contraseña cambiada', '<p>La próxima vez entra con la nueva.</p>');
  });

  function producto(clave) {
    const p = (D.merc ?? []).find((x) => x.c === clave); if (!p) return hojaDe('Producto', '<p>Este producto ya no está en el inventario de tus tiendas.</p>');
    const x = enTiendas(p, tiendas()), mx = Math.max(1, ...x.map((e) => e.v7)), falta = x.filter((e) => e.ex <= e.min).sort((a, b) => b.v30 - a.v30)[0], sobra = falta && x.filter((e) => e !== falta && e.ex > Math.max(e.min * 2, 2)).sort((a, b) => b.ex - a.ex)[0];
    const pr = [...new Set(x.map((e) => e.precio))].sort((a, b) => a - b), co = [...new Set(x.map((e) => e.costo))].sort((a, b) => a - b), ran = (l) => (l.length > 1 ? `entre ${$x(l[0])} y ${$x(l.at(-1))}` : $x(l[0])), nada = x.every((e) => !e.v30) && x.some((e) => e.ex > 0);
    hojaDe(p.n, `<p style="color:var(--soft)">Se vende en ${ran(pr)}, te cuesta ${ran(co)}</p>
      ${sobra ? `<p class="tip">${esc(falta.t.nombre)} tiene ${falta.ex > 0 ? n1(falta.ex) : 'cero'}. En ${esc(sobra.t.nombre)} hay ${n1(sobra.ex)}, puedes mandarle de ahí.</p>` : nada ? `<p class="tip">No se vendió en 30 días. Tienes ${$m(suma(x, (e) => Math.max(0, e.ex) * e.costo))} parados en este producto.</p>` : ''}
      <div>${x.map((e) => `<div class="row"><strong>${esc(e.t.nombre)}</strong><span class="num">Quedan ${n1(e.ex)}</span><span class="m"><i style="width:${(e.v7 / mx) * 100}%"></i></span><small>Vendió ${n1(e.v7)} en 7 días y ${n1(e.v30)} en 30</small></div>`).join('')}</div>`);
  }

  // ---------------------------------------------------------------- Instalar en el celular
  const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  function avisoInstalar() {
    if (instalada() || Nube.guardado('ovpunto_instalar') || !matchMedia('(pointer: coarse)').matches) return '';
    const ios = /iPhone|iPad/.test(navigator.userAgent);
    if (!instalar && !ios) return '';
    return `<section class="wide"><div class="instalar"><strong>Ponla en tu pantalla de inicio</strong><p>${ios ? 'En Safari, toca Compartir y luego «Agregar a inicio». Se abre como cualquier app.' : 'Se abre como cualquier app, sin buscarla en el navegador.'}</p><div class="fila">${ios ? '' : '<button class="b1" data-instalar="1">Instalar</button>'}<button class="b2" data-luego="1">${ios ? 'Entendido' : 'Ahora no'}</button></div></div></section>`;
  }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instalar = e; pinta(); });

  // ---------------------------------------------------------------- Pintar
  const TABS = { inicio: ['Inicio', inicio], cajas: ['Cajas', cajas], mercancia: ['Mercancía', mercancia], dinero: ['Dinero', dinero], licencias: ['Licencias', licencias] };
  const espera = () => `<div class="in"><p class="carga">${fallo ? esc(texto(fallo)) + '<br><button class="more" data-otra="1">Intentar otra vez</button>' : 'Cargando…'}</p></div>`;

  function entrada(msg = '') {
    document.body.dataset.v = 'entrar';
    $('#app').innerHTML = `<main class="entrar"><form><img src="iconos/logo.png" alt="OVPunto"><h1>OVPanel</h1><p>Ventas, cajas y mercancía de todas tus tiendas.</p>
      <label class="c">Correo<input name="correo" type="email" required autocomplete="username" inputmode="email"></label><label class="c">Contraseña<input name="clave" type="password" required autocomplete="current-password"></label>
      <p class="err" role="alert">${esc(msg)}</p><button class="b1">Entrar</button><p>¿Olvidaste tu contraseña? <a target="_blank" rel="noopener" href="${esc(wa('Hola, olvidé mi contraseña de OVPanel.'))}">Escríbele a FIMMA</a></p></form></main>`;
    const f = $('.entrar form');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const b = f.querySelector('.b1'); b.disabled = true; b.textContent = 'Entrando…'; f.querySelector('.err').textContent = '';
      try { await Nube.entrar(f.correo.value, f.clave.value); fallo = null; pinta(); await traer(true); }
      catch (x) { f.querySelector('.err').textContent = texto(x); b.disabled = false; b.textContent = 'Entrar'; }
    };
  }

  function marco() {
    if (document.body.dataset.v === 'panel') return;
    document.body.dataset.v = 'panel';
    $('#app').innerHTML = `<header><div class="in"><div class="brand"><img src="iconos/logo.png" alt=""><div><h1 id="neg">OVPanel</h1><p id="hora"></p></div><button class="cta" data-ir="ajustes" aria-label="Mis tiendas y mi cuenta">${svg('mas')}</button></div><div class="chips" id="chips" role="group" aria-label="Tienda"></div><div class="per" id="per" role="group" aria-label="Periodo"></div></div></header><main id="main"></main><nav aria-label="Secciones"><div class="in" id="nav"></div></nav>`;
  }
  function pinta(arriba) {
    if (!Nube.correo) return entrada();
    marco();
    const ts = elegidas(), viejo = D.alas && Date.now() - D.alas > 3 * 60000, foco = document.activeElement?.id === 'q' ? document.activeElement.selectionStart : null, corre = $('#chips').scrollLeft;
    if (D.base) $('#neg').textContent = D.base.nombre;
    $('#hora').textContent = !D.alas ? (fallo ? '' : 'Cargando…') : (fallo?.codigo === 'SIN_INTERNET' ? 'Sin internet, datos de ' : 'Actualizado ') + cuando(D.alas);
    $('#hora').className = fallo || viejo ? 'viejo' : '';
    const varias = tiendas().length > 1;
    $('#chips').innerHTML = varias && S.tab !== 'ajustes' ? [['todas', 'Todas'], ...tiendas().map((t) => [t.id, t.nombre])].map((x) => `<button data-t="${x[0]}" aria-pressed="${S.t === x[0]}">${esc(x[1])}</button>`).join('') : '';
    $('#chips').style.display = varias && S.tab !== 'ajustes' ? '' : 'none'; $('#chips').scrollLeft = corre;
    $('#per').innerHTML = Object.entries(PER).map(([k, v]) => `<button data-p="${k}" aria-pressed="${S.p === k}">${v[0]}</button>`).join('');
    $('#per').hidden = !(S.tab === 'inicio' || S.tab === 'dinero') || !tiendas().length;
    $('#nav').innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-ir="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${svg(k)}${v[0]}</button>`).join('');
    const suspendida = ['CUENTA_SUSPENDIDA', 'SIN_CUENTA'].includes(fallo?.codigo);
    $('#main').innerHTML = !D.base || suspendida ? `${espera()}${fallo ? '<p class="carga" style="padding:0"><button class="more" data-salir="1">Cerrar sesión</button></p>' : ''}` : !tiendas().length || S.tab === 'ajustes' ? ajustes() : TABS[S.tab][1](ts);
    if (foco != null) { const q = $('#q'); q?.focus(); q?.setSelectionRange(foco, foco); }
    if (arriba) scrollTo(0, 0);
  }
  const ir = (t, f) => { S.tab = t; S.bar = null; if (f) { S.f = f; S.q = ''; } if (location.hash !== '#' + t) location.hash = t; pinta(1); };

  document.addEventListener('click', async (e) => {
    if (e.target.id === 'hoja') return e.target.close();
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (b.className === 'x') $('#hoja').close();
    else if (d.ir) ir(d.ir, d.ff);
    else if (d.t) { S.t = d.t; S.bar = null; S.ver = 60; pinta(b.classList.contains('row')); if (!b.classList.contains('row')) $(`#chips [data-t="${d.t}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    else if (d.p) { S.p = d.p; S.bar = null; pinta(); if (!cargando) p0 = S.p; traer(); }
    else if (d.f) { S.f = d.f; S.ver = 60; pinta(); }
    else if (d.bar) { S.bar = S.bar === +d.bar ? null : +d.bar; pinta(); }
    else if (d.prod) producto(d.prod);
    else if (d.mas) { S.ver += 200; pinta(); }
    else if (d.otra) { fallo = null; pinta(); traer(true); }
    else if (d.nombre) nombreTienda(d.nombre);
    else if ('leer' in d) leer(d.leer);
    else if (d.avisar) await avisar().catch((x) => hojaDe('No se pudo', `<p>${esc(x.codigo ? texto(x) : 'El celular no permitió los avisos. Intenta otra vez.')}</p>`));
    else if (d.callar) { await callar(); pinta(); }
    else if (d.probar) { b.disabled = true; hojaDe('Avisos', await Nube.llamar('panel_probar_aviso').then(() => '<p>En menos de un minuto te llega uno de prueba. Puedes cerrar OVPanel mientras.</p>', (x) => `<p>${esc(texto(x))}</p>`)); b.disabled = false; }
    else if (d.noavisar) { Nube.guardar('ovpunto_sin_avisos', 1); pinta(); }
    else if (d.soltar) soltar(d.soltar);
    else if (d.clave) cambiarClave();
    else if (d.salir) { await callar(); await Nube.salir(); D = { base: null, res: {}, merc: null, alas: null }; fallo = null; S.tab = 'inicio'; S.t = 'todas'; entrada(); }
    else if (d.instalar) { instalar?.prompt(); instalar = null; pinta(); }
    else if (d.luego) { Nube.guardar('ovpunto_instalar', 1); pinta(); }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'q') { S.q = e.target.value; S.ver = 60; pinta(); } });
  addEventListener('hashchange', () => { const t = location.hash.slice(1); if ((TABS[t] || t === 'ajustes') && t !== S.tab) { S.tab = t; S.bar = null; pinta(1); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Nube.correo && Date.now() - (D.alas || 0) > 15000) traer(); });
  addEventListener('online', () => traer());
  setInterval(() => { if (!document.hidden && !$('#hoja').open && Nube.correo) traer(); }, 60000);

  $('#hoja').addEventListener('close', apagar);
  const delEnlace = () => { const m = location.hash.match(/^#conectar=(.+)$/), c = m && codigoDe(m[1]); if (m) history.replaceState(null, '', location.pathname); return c; };
  porAgregar = delEnlace();
  addEventListener('hashchange', () => { const c = delEnlace(); if (c) { porAgregar = c; traer(); } });
  suscripcion().then((x) => { suscrito = !!x; pinta(); }).catch(() => {});
  if (TABS[location.hash.slice(1)]) S.tab = location.hash.slice(1);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  pinta(); traer(true);
})();
