const contenedorph = document.querySelector(".mainGraphicPrincipal");
const margin = { top: contenedorph.clientHeight / 1.8, right: 30, bottom: 50, left: 50 };

const controls = document.querySelector(".controls");
if (controls) controls.style.top = (margin.top - 50) + "px";

let width       = contenedorph.clientWidth;
let height      = contenedorph.clientHeight;
let innerWidth  = width  - margin.left - margin.right;
let innerHeight = height - margin.top  - margin.bottom;

const svg = d3.select(".mainGraphicPrincipal")
  .append("svg").attr("width", width).attr("height", height);
const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
const tooltip = d3.select("body").append("div").attr("class", "tooltip-d3");

function getPhColor(ph) {
  if (ph < 6.5) return "#E74C3C";
  if (ph <= 7.5) return "#2ECC71";
  return "#3498DB";
}

const x = d3.scaleBand().padding(0.35);
const y = d3.scaleLinear().domain([0, 14]);
const xAxis = g.append("g").attr("transform", `translate(0,${innerHeight})`);
const yAxis = g.append("g");

let medidorActual   = null;
let rangoActual     = 'dias';
let intervalo       = null;
let datosAnteriores = [];
let ultimaAlerta    = null;

// ── Sidebar ───────────────────────────────────────────────────────
async function cargarMedidores() {
  try {
    const res  = await fetch('/api/medidores/');
    const json = await res.json();
    const cont = document.querySelector('.sidebarMain');
    cont.innerHTML = '';
    json.medidores.forEach(m => {
      const div = document.createElement('div');
      div.className  = 'meterSelect';
      div.dataset.id = m.id;
      div.innerHTML  = `
        <img src="/static/rainDropLogo.png" style="height:22px;margin-left:25px;">
        <p style="color:#358595;">${m.nombre}</p>
      `;
      div.addEventListener('click', () => seleccionarMedidor(m.id, m.nombre));
      cont.appendChild(div);
    });
    if (json.medidores.length > 0 && !medidorActual) {
      seleccionarMedidor(json.medidores[0].id, json.medidores[0].nombre);
    } else if (json.medidores.length === 0) {
      cont.innerHTML = `<p style="text-align:center;margin-top:30px;color:#aaa;font-size:13px;">Sin medidores aún</p>`;
    }
  } catch(e) { console.error('Error cargando medidores:', e); }
}

function seleccionarMedidor(id, nombre) {
  medidorActual   = id;
  datosAnteriores = [];
  document.querySelector('.meterName input').value = nombre;
  actualizarGrafica();
  document.querySelectorAll('.meterSelect').forEach(el => {
    el.style.backgroundColor = el.dataset.id == id ? 'rgba(53,133,149,0.1)' : '';
  });
  if (intervalo) clearInterval(intervalo);
  intervalo = setInterval(() => {
    actualizarGrafica();
    verificarNuevasAlertas();
  }, 5000);
}

// ── Gráfica ───────────────────────────────────────────────────────
async function actualizarGrafica() {
  if (!medidorActual) return;
  try {
    const res  = await fetch(`/api/lecturas/?medidor=${medidorActual}&rango=${rangoActual}`);
    const json = await res.json();
    draw(json.data);
    actualizarPanelSecundario(json.data);
  } catch(e) { console.error('Error fetch lecturas:', e); }
}

function actualizarPanelSecundario(data) {
  const panel = document.querySelector('.mainGraphicSecundary');
  if (!data || data.length === 0) {
    panel.innerHTML = `
      <div style="padding:20px;text-align:center;margin-top:40px;">
        <p style="color:#aaa;font-size:13px;">Sin lecturas aún</p>
        <p style="color:#ccc;font-size:11px;margin-top:8px;">Esperando datos del sensor...</p>
      </div>`;
    return;
  }
  const ultimo   = data[data.length - 1].value;
  const promedio = (data.reduce((a, b) => a + b.value, 0) / data.length).toFixed(2);
  const color    = getPhColor(ultimo);
  const estado   = ultimo < 6.5 ? 'Ácido' : ultimo <= 7.5 ? 'Neutro' : 'Básico';
  panel.innerHTML = `
    <div style="padding:20px;display:flex;flex-direction:column;gap:16px;height:100%;justify-content:center;">
      <div style="text-align:center;">
        <p style="font-size:13px;color:#888;margin-bottom:6px;">pH actual</p>
        <p style="font-size:52px;font-weight:700;color:${color};line-height:1;">${ultimo.toFixed(2)}</p>
        <p style="font-size:14px;color:${color};margin-top:4px;">${estado}</p>
      </div>
      <hr style="border:none;border-top:1px solid #ddd;">
      <div style="text-align:center;">
        <p style="font-size:13px;color:#888;margin-bottom:4px;">Promedio periodo</p>
        <p style="font-size:28px;font-weight:600;color:#358595;">${promedio}</p>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">
        <span style="background:#E74C3C22;color:#E74C3C;padding:4px 10px;border-radius:8px;font-size:12px;text-align:center;">Ácido &lt; 6.5</span>
        <span style="background:#2ECC7122;color:#2ECC71;padding:4px 10px;border-radius:8px;font-size:12px;text-align:center;">Neutro 6.5–7.5</span>
        <span style="background:#3498DB22;color:#3498DB;padding:4px 10px;border-radius:8px;font-size:12px;text-align:center;">Básico &gt; 7.5</span>
      </div>
    </div>
  `;
}

function drawBars(data) {
  g.selectAll(".bar")
    .data(data).enter().append("rect")
    .attr("class", "bar")
    .attr("x", d => x(d.label))
    .attr("y", innerHeight)
    .attr("width", x.bandwidth())
    .attr("height", 0)
    .attr("rx", 10)
    .attr("fill", d => getPhColor(d.value))
    .on("mouseover", (event, d) => {
      tooltip.style("opacity", 1)
             .html(`<strong>${d.label}</strong><br>pH: <b>${d.value}</b>`);
    })
    .on("mousemove", event => {
      tooltip.style("left", (event.pageX + 15) + "px")
             .style("top",  (event.pageY - 40) + "px");
    })
    .on("mouseout", () => tooltip.style("opacity", 0))
    .transition().duration(900)
    .attr("y", d => y(d.value))
    .attr("height", d => innerHeight - y(d.value));
}

function draw(data) {
  if (!data || data.length === 0) {
    g.selectAll(".bar,.line,.dot,.area").remove();
    datosAnteriores = [];
    return;
  }
  const mismosDatos = JSON.stringify(data) === JSON.stringify(datosAnteriores);
  if (mismosDatos) return;
  datosAnteriores = data;
  x.domain(data.map(d => d.label)).range([0, innerWidth]);
  y.range([innerHeight, 0]);
  xAxis.transition().duration(500).call(d3.axisBottom(x));
  yAxis.transition().duration(500).call(d3.axisLeft(y));
  g.selectAll(".bar,.line,.dot,.area").remove();
  drawBars(data);
}

// ── Tabs ──────────────────────────────────────────────────────────
window.switchTab = (tab) => {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`.tab[onclick="switchTab('${tab}')"]`).classList.add('active');
  if (tab === 'grafica') {
    document.getElementById('vistaGrafica').style.display = 'flex';
    document.getElementById('vistaAlertas').style.display = 'none';
  } else {
    document.getElementById('vistaGrafica').style.display = 'none';
    document.getElementById('vistaAlertas').style.display = 'flex'; // flex no block
    cargarAlertas();
  }
};

// ── Alertas ───────────────────────────────────────────────────────
const CONFIG_ALERTA = {
  lluvia_leve:       { icono: '🌧', color: '#3498DB22', borde: '#3498DB' },
  lluvia_fuerte:     { icono: '⛈', color: '#E74C3C22', borde: '#E74C3C' },
  fans_off:          { icono: '❄', color: '#BDC3C722', borde: '#95A5A6' },
  fans_on:           { icono: '💨', color: '#2ECC7122', borde: '#2ECC71' },
  compuerta_cerrada: { icono: '🔒', color: '#E67E2222', borde: '#E67E22' },
  compuerta_abierta: { icono: '🔓', color: '#2ECC7122', borde: '#2ECC71' },
  ph_alto:           { icono: '⬆', color: '#3498DB22', borde: '#3498DB' },
  ph_bajo:           { icono: '⬇', color: '#E74C3C22', borde: '#E74C3C' },
};

async function cargarAlertas() {
  if (!medidorActual) return;
  const lista = document.getElementById('listaAlertas');
  lista.innerHTML = '<p style="text-align:center;color:#aaa;margin-top:20px;">Cargando...</p>';
  try {
    const res  = await fetch(`/api/alertas/?medidor=${medidorActual}`);
    const json = await res.json();
    if (json.alertas.length === 0) {
      lista.innerHTML = '<p style="text-align:center;color:#aaa;margin-top:30px;">Sin alertas hoy</p>';
      return;
    }
    lista.innerHTML = '';
    let fechaActual = '';
    json.alertas.forEach(a => {
      if (a.fecha !== fechaActual) {
        fechaActual = a.fecha;
        const sep = document.createElement('p');
        sep.style.cssText = 'font-size:12px;color:#aaa;margin:8px 0 4px;font-weight:600;';
        sep.textContent   = a.fecha;
        lista.appendChild(sep);
      }
      const cfg  = CONFIG_ALERTA[a.tipo] || { icono: 'ℹ', color: '#eee', borde: '#ccc' };
      const card = document.createElement('div');
      card.className = 'alertaCard';
      card.style.borderLeft = `4px solid ${cfg.borde}`;
      card.innerHTML = `
        <div class="alertaIcono" style="background:${cfg.color};">${cfg.icono}</div>
        <div class="alertaTexto">
          <p>${a.mensaje}</p>
          <span>${a.tipo.replace(/_/g, ' ')}</span>
        </div>
        <div class="alertaHora">${a.timestamp}</div>
      `;
      lista.appendChild(card);
    });
  } catch(e) {
    lista.innerHTML = '<p style="text-align:center;color:#E74C3C;">Error cargando alertas</p>';
  }
}

window.limpiarAlertas = async () => {
  if (!medidorActual) return;
  const confirmar = confirm('¿Eliminar todas las alertas de este medidor?');
  if (!confirmar) return;
  try {
    await fetch('/api/alertas/limpiar/', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({medidor: medidorActual})
    });
    cargarAlertas();
  } catch(e) { console.error('Error:', e); }
};

async function verificarNuevasAlertas() {
  if (!medidorActual) return;
  try {
    const res  = await fetch(`/api/alertas/?medidor=${medidorActual}`);
    const json = await res.json();
    if (json.alertas.length === 0) return;
    const primera = json.alertas[0].timestamp;
    if (primera !== ultimaAlerta) {
      ultimaAlerta = primera;
      mostrarNotificacion(json.alertas[0]);
    }
  } catch(e) {}
}

function mostrarNotificacion(alerta) {
  const cfg  = CONFIG_ALERTA[alerta.tipo] || { icono: 'ℹ', borde: '#358595' };
  const noti = document.getElementById('notificacion');
  noti.style.borderLeft = `4px solid ${cfg.borde}`;
  noti.innerHTML = `
    <span style="font-size:22px;">${cfg.icono}</span>
    <div>
      <p style="font-weight:600;margin:0;font-size:13px;">${alerta.mensaje}</p>
      <p style="margin:0;font-size:11px;color:#aaa;">${alerta.timestamp}</p>
    </div>
  `;
  noti.classList.add('visible');
  setTimeout(() => noti.classList.remove('visible'), 4000);
}

// ── Dropdown ──────────────────────────────────────────────────────
window.toggleDropdown = () => {
  const d = document.getElementById("dropdown");
  d.style.display = d.style.display === "flex" ? "none" : "flex";
};

window.setData = (rango) => {
  rangoActual     = rango;
  datosAnteriores = [];
  actualizarGrafica();
  document.getElementById("dropdown").style.display = "none";
};

// ── Renombrar ─────────────────────────────────────────────────────
document.querySelector('.meterName input').addEventListener('change', async function() {
  if (!medidorActual) return;
  const nuevoNombre = this.value.trim();
  if (!nuevoNombre) return;
  await fetch(`/api/medidor/${medidorActual}/renombrar/`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({nombre: nuevoNombre})
  });
  cargarMedidores();
});

// ── Init ──────────────────────────────────────────────────────────
cargarMedidores();