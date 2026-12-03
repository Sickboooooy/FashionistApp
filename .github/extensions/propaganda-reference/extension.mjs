import { createServer } from "node:http";
import { joinSession, createCanvas } from "@microsoft/copilot-sdk/extension";

const servers = new Map();

const examples = [
    {
        title: "Escasez y urgencia",
        category: "Ofertas",
        categoryKey: "offers",
        context: "Los mensajes de stock limitado o de una promoción que vence pronto buscan acelerar la decisión de compra.",
        techniques: ["Cuenta regresiva", "Unidades limitadas", "Aversión a perder"],
        techniqueKeys: ["scarcity", "emotion"],
        prompts: [
            "¿El plazo o la cantidad limitada son reales y se explican con claridad?",
            "¿La presión deja tiempo suficiente para comparar y decidir?",
        ],
    },
    {
        title: "Prueba social y reseñas",
        category: "Reseñas",
        categoryKey: "reviews",
        context: "Calificaciones, testimonios, cifras de ventas y mensajes como “el favorito de todos” usan la conducta de otras personas para reducir dudas.",
        techniques: ["Testimonios", "Popularidad", "Selección de reseñas"],
        techniqueKeys: ["social", "emotion"],
        prompts: [
            "¿Las reseñas son verificables y representan a distintos tipos de clientes?",
            "¿Se explica si el testimonio fue pagado, incentivado o seleccionado?",
        ],
    },
    {
        title: "Autoridad y avales",
        category: "Recomendaciones",
        categoryKey: "endorsements",
        context: "La opinión de especialistas, celebridades o creadores puede transferir confianza y prestigio a un producto o servicio.",
        techniques: ["Experiencia", "Aval de terceros", "Asociación de marca"],
        techniqueKeys: ["authority", "social"],
        prompts: [
            "¿La persona tiene experiencia pertinente para hacer esa recomendación?",
            "¿Se revela cualquier relación comercial o incentivo?",
        ],
    },
    {
        title: "Anclaje de precios y paquetes",
        category: "Precios",
        categoryKey: "pricing",
        context: "Un precio de referencia, un paquete o una opción intermedia puede hacer que otra oferta parezca más conveniente por comparación.",
        techniques: ["Precio tachado", "Comparación", "Efecto señuelo"],
        techniqueKeys: ["pricing", "framing"],
        prompts: [
            "¿El precio de referencia corresponde a un precio anterior real?",
            "¿Se muestran claramente el costo total, las renovaciones y las condiciones?",
        ],
    },
    {
        title: "Beneficio emocional e identidad",
        category: "Marca",
        categoryKey: "branding",
        context: "La publicidad puede asociar una compra con aspiraciones, pertenencia, bienestar o una imagen deseada de uno mismo.",
        techniques: ["Aspiración", "Pertenencia", "Narrativa emocional"],
        techniqueKeys: ["emotion", "identity"],
        prompts: [
            "¿Qué beneficio es comprobable y cuál es una promesa emocional?",
            "¿La historia representa el uso típico del producto o un caso excepcional?",
        ],
    },
    {
        title: "Muestras y pruebas gratuitas",
        category: "Pruebas",
        categoryKey: "trials",
        context: "Una muestra, regalo o periodo de prueba reduce la barrera inicial y puede crear una expectativa de reciprocidad.",
        techniques: ["Prueba sin costo", "Regalo", "Reciprocidad"],
        techniqueKeys: ["reciprocity", "pricing"],
        prompts: [
            "¿Qué datos de pago o compromiso se solicitan para comenzar?",
            "¿Se explican la fecha de cobro, la renovación y cómo cancelar?",
        ],
    },
];

const framework = {
    title: "Guía para analizar la persuasión comercial",
    steps: [
        { name: "La promesa", prompt: "¿Qué beneficio se afirma y qué evidencia lo respalda?" },
        { name: "La audiencia", prompt: "¿A quién se dirige y qué necesidad, deseo o preocupación activa?" },
        { name: "El diseño", prompt: "¿Qué destacan la imagen, el precio, el texto y la llamada a la acción?" },
        { name: "La presión", prompt: "¿Hay urgencia, escasez, costos recurrentes o condiciones poco visibles?" },
        { name: "La decisión", prompt: "¿Se puede comparar, verificar la oferta y rechazarla o cancelarla fácilmente?" },
    ],
    distinction: "Persuadir no es necesariamente engañar. Evalúa la veracidad, la transparencia de las condiciones y la libertad real para decidir.",
};

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;",
    })[character]);
}

function renderCard(example) {
    const searchText = [
        example.title,
        example.category,
        example.context,
        ...example.techniques,
        ...example.prompts,
    ].join(" ").toLowerCase();

    return `<article class="case-card" data-category="${escapeHtml(example.categoryKey)}" data-techniques="${escapeHtml(example.techniqueKeys.join(" "))}" data-search="${escapeHtml(searchText)}">
      <div class="card-heading">
        <span class="period">${escapeHtml(example.category)}</span>
        <span class="card-mark" aria-hidden="true"></span>
      </div>
      <h3>${escapeHtml(example.title)}</h3>
      <p class="context">${escapeHtml(example.context)}</p>
      <div class="tags" aria-label="Recursos de persuasión">
        ${example.techniques.map((technique) => `<span class="tag">${escapeHtml(technique)}</span>`).join("")}
      </div>
      <details>
        <summary>Preguntas para analizar</summary>
        <ul>${example.prompts.map((prompt) => `<li>${escapeHtml(prompt)}</li>`).join("")}</ul>
      </details>
    </article>`;
}

function renderHtml() {
    return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>Persuasión en ventas — referencia y análisis</title>
    <style>
      :root {
        --status-bar-color: var(--background-color-default, #f7f8fa);
        --canvas-bg: var(--background-color-default, #f7f8fa);
        --surface: var(--background-color-default, #ffffff);
        --text: var(--text-color-default, #1f2328);
        --muted: var(--text-color-muted, #59636e);
        --border: var(--border-color-default, #d1d9e0);
        --accent: var(--true-color-blue, #0969da);
        --focus: var(--color-focus-outline, #0969da);
        color: var(--text);
        background: var(--canvas-bg);
        font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        color: var(--text);
        background: var(--canvas-bg);
        font-size: 15px;
        line-height: 1.55;
      }
      button, input, select { font: inherit; }
      .page { width: min(1120px, 100%); margin: 0 auto; padding: 34px 28px 56px; }
      .eyebrow {
        margin: 0 0 10px;
        color: var(--accent);
        font-size: 12px;
        font-weight: 700;
        letter-spacing: .1em;
        text-transform: uppercase;
      }
      h1, h2, h3, p { margin-top: 0; }
      h1 {
        max-width: 760px;
        margin-bottom: 12px;
        font-family: var(--font-sans-display, var(--font-sans, sans-serif));
        font-size: clamp(30px, 5vw, 46px);
        line-height: 1.12;
        letter-spacing: -.035em;
      }
      .intro { max-width: 740px; margin-bottom: 26px; color: var(--muted); font-size: 17px; }
      .callout {
        display: grid;
        grid-template-columns: 1fr;
        max-width: 880px;
        margin: 0 0 32px;
        padding: 16px 18px;
        border: 1px solid var(--border);
        border-left: 4px solid var(--accent);
        border-radius: 8px;
        background: var(--surface);
      }
      .callout p { margin: 0; }
      .callout strong { display: block; margin-bottom: 3px; }
      .toolbar {
        display: grid;
        grid-template-columns: minmax(220px, 1fr) repeat(2, minmax(150px, 210px)) auto;
        align-items: end;
        gap: 12px;
        margin-bottom: 14px;
      }
      .field label {
        display: block;
        margin-bottom: 6px;
        font-size: 13px;
        font-weight: 600;
      }
      .field input, .field select, .reset {
        width: 100%;
        min-height: 44px;
        padding: 9px 12px;
        border: 1px solid var(--border);
        border-radius: 6px;
        color: var(--text);
        background: var(--surface);
      }
      .reset { width: auto; cursor: pointer; font-weight: 600; }
      .field input:focus-visible, .field select:focus-visible, .reset:focus-visible, summary:focus-visible {
        outline: 3px solid var(--focus);
        outline-offset: 2px;
      }
      .results-line { display: flex; justify-content: space-between; gap: 12px; margin: 0 0 14px; color: var(--muted); font-size: 13px; }
      .case-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
      .case-card {
        min-width: 0;
        padding: 20px;
        border: 1px solid var(--border);
        border-radius: 9px;
        background: var(--surface);
      }
      .card-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
      .period { color: var(--muted); font-size: 12px; font-weight: 700; letter-spacing: .04em; }
      .card-mark { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); }
      h3 { margin-bottom: 8px; font-size: 19px; line-height: 1.3; }
      .context { margin-bottom: 14px; color: var(--muted); }
      .tags { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 14px; }
      .tag {
        padding: 3px 9px;
        border: 1px solid var(--border);
        border-radius: 999px;
        color: var(--text);
        font-size: 12px;
        line-height: 1.5;
      }
      details { border-top: 1px solid var(--border); padding-top: 11px; }
      summary { width: fit-content; color: var(--accent); cursor: pointer; font-weight: 600; }
      details ul { margin: 10px 0 2px; padding-left: 20px; color: var(--muted); }
      details li + li { margin-top: 6px; }
      .empty-state {
        grid-column: 1 / -1;
        padding: 30px 20px;
        border: 1px dashed var(--border);
        border-radius: 9px;
        color: var(--muted);
        text-align: center;
      }
      .method { margin-top: 34px; padding-top: 22px; border-top: 1px solid var(--border); }
      .method h2 { margin-bottom: 8px; font-size: 21px; }
      .method-intro { max-width: 720px; margin-bottom: 16px; color: var(--muted); }
      .steps { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
      .step { padding: 13px; border: 1px solid var(--border); border-radius: 7px; background: var(--surface); }
      .step-number { display: block; margin-bottom: 7px; color: var(--accent); font-size: 12px; font-weight: 700; }
      .step strong { display: block; margin-bottom: 5px; font-size: 13px; }
      .step span:last-child { color: var(--muted); font-size: 12px; }
      .footer-note { margin: 18px 0 0; color: var(--muted); font-size: 13px; }
      [hidden] { display: none !important; }
      @media (max-width: 820px) {
        .toolbar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .case-grid { grid-template-columns: 1fr; }
        .steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .step:last-child { grid-column: 1 / -1; }
      }
      @media (max-width: 520px) {
        .page { padding: 24px 16px 40px; }
        .toolbar { grid-template-columns: 1fr; }
        .reset { width: 100%; }
        .steps { grid-template-columns: 1fr; }
        .step:last-child { grid-column: auto; }
        .results-line { align-items: flex-start; flex-direction: column; }
      }
      @media (prefers-reduced-motion: no-preference) {
        .case-card, .reset { transition: border-color 160ms ease, background-color 160ms ease; }
        .case-card:hover { border-color: var(--accent); }
        .reset:hover { border-color: var(--accent); }
      }
    </style>
  </head>
  <body>
    <main class="page">
      <header>
        <p class="eyebrow">Alfabetización comercial · guía visual</p>
        <h1>Cómo se construye la persuasión en ventas</h1>
        <p class="intro">Reconoce recursos habituales en promociones, reseñas y publicidad comercial. Cada ejemplo ofrece preguntas para analizar la oferta, comprobar sus afirmaciones y decidir con criterio.</p>
      </header>

      <aside class="callout" aria-label="Nota sobre persuasión comercial">
        <p><strong>Persuasión no significa automáticamente engaño.</strong> Aquí el objetivo es reconocer y analizar recursos de venta, no crear campañas engañosas. Revisa quién hace la afirmación, qué evidencia la respalda y qué condiciones acompañan la oferta.</p>
      </aside>

      <section aria-labelledby="references-title">
        <div class="toolbar" role="search">
          <div class="field">
            <label for="search">Buscar en los ejemplos</label>
            <input id="search" type="search" placeholder="Prueba “precio” o “reseñas”" autocomplete="off" />
          </div>
          <div class="field">
            <label for="category">Tipo de recurso</label>
            <select id="category">
              <option value="">Todas las categorías</option>
              <option value="offers">Ofertas</option>
              <option value="reviews">Reseñas</option>
              <option value="endorsements">Recomendaciones</option>
              <option value="pricing">Precios</option>
              <option value="branding">Marca</option>
              <option value="trials">Pruebas gratuitas</option>
            </select>
          </div>
          <div class="field">
            <label for="technique">Recurso persuasivo</label>
            <select id="technique">
              <option value="">Todos los recursos</option>
              <option value="scarcity">Escasez y urgencia</option>
              <option value="social">Prueba social</option>
              <option value="authority">Autoridad y avales</option>
              <option value="pricing">Anclaje de precios</option>
              <option value="framing">Comparación de opciones</option>
              <option value="emotion">Apelación emocional</option>
              <option value="identity">Identidad y pertenencia</option>
              <option value="reciprocity">Reciprocidad</option>
            </select>
          </div>
          <button class="reset" id="reset" type="button">Limpiar filtros</button>
        </div>
        <div class="results-line">
          <h2 id="references-title" style="margin:0;font-size:15px">Recursos de venta</h2>
          <span id="result-count" aria-live="polite"></span>
        </div>
        <div class="case-grid" id="case-grid">
          ${examples.map(renderCard).join("")}
          <p class="empty-state" id="empty-state" hidden>No hay ejemplos con esos filtros. Prueba otro término o limpia los filtros.</p>
        </div>
      </section>

      <section class="method" aria-labelledby="method-title">
        <p class="eyebrow">Método práctico</p>
        <h2 id="method-title">Cinco preguntas antes de comprar</h2>
        <p class="method-intro">Analiza la promesa, las condiciones y las señales visuales. Separa lo que la publicidad afirma de lo que puedes comprobar.</p>
        <ol class="steps">
          ${framework.steps.map((step, index) => `<li class="step"><span class="step-number">0${index + 1}</span><strong>${escapeHtml(step.name)}</strong><span>${escapeHtml(step.prompt)}</span></li>`).join("")}
        </ol>
        <p class="footer-note">${escapeHtml(framework.distinction)}</p>
      </section>
    </main>
    <script>
      const search = document.querySelector("#search");
      const category = document.querySelector("#category");
      const technique = document.querySelector("#technique");
      const cards = [...document.querySelectorAll(".case-card")];
      const count = document.querySelector("#result-count");
      const emptyState = document.querySelector("#empty-state");

      function applyFilters() {
        const query = search.value.trim().toLowerCase();
        let visible = 0;
        for (const card of cards) {
          const matches = card.dataset.search.includes(query)
            && (!category.value || card.dataset.category === category.value)
            && (!technique.value || card.dataset.techniques.split(" ").includes(technique.value));
          card.hidden = !matches;
          if (matches) visible += 1;
        }
        count.textContent = visible + (visible === 1 ? " ejemplo" : " ejemplos");
        emptyState.hidden = visible !== 0;
      }

      search.addEventListener("input", applyFilters);
      category.addEventListener("change", applyFilters);
      technique.addEventListener("change", applyFilters);
      document.querySelector("#reset").addEventListener("click", () => {
        search.value = "";
        category.value = "";
        technique.value = "";
        applyFilters();
        search.focus();
      });
      applyFilters();
    </script>
  </body>
</html>`;
}

async function startServer() {
    const server = createServer((req, res) => {
        const pathname = new URL(req.url ?? "/", "http://127.0.0.1").pathname;
        if (req.method !== "GET" || pathname !== "/") {
            res.writeHead(404);
            res.end("Not found");
            return;
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(renderHtml());
    });

    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string") {
        throw new Error("Canvas server did not receive a TCP address");
    }
    return { server, url: `http://127.0.0.1:${address.port}/` };
}

await joinSession({
    canvases: { definitions: [
        createCanvas({
            id: "propaganda-reference",
            displayName: "Persuasión en ventas",
            description: "Guía visual en español para reconocer y analizar recursos de persuasión en ventas y publicidad comercial.",
            actions: [
                {
                    name: "get_analysis_framework",
                    description: "Devuelve la guía de cinco preguntas para analizar una oferta o anuncio comercial.",
                    handler: () => framework,
                },
                {
                    name: "search_examples",
                    description: "Busca ejemplos educativos de recursos de persuasión comercial por palabra clave.",
                    inputSchema: {
                        type: "object",
                        properties: { query: { type: "string", maxLength: 200 } },
                        required: ["query"],
                        additionalProperties: false,
                    },
                    handler: ({ input }) => {
                        const query = input.query.trim().toLowerCase();
                        return examples.filter((example) => [
                            example.title,
                            example.category,
                            example.context,
                            ...example.techniques,
                            ...example.prompts,
                        ].join(" ").toLowerCase().includes(query));
                    },
                },
            ],
            open: async (ctx) => {
                let entry = servers.get(ctx.instanceId);
                if (!entry) {
                    entry = await startServer();
                    servers.set(ctx.instanceId, entry);
                }
                return { title: "Persuasión en ventas", url: entry.url };
            },
            onClose: async (ctx) => {
                const entry = servers.get(ctx.instanceId);
                if (entry) {
                    servers.delete(ctx.instanceId);
                    await new Promise((resolve, reject) => {
                        entry.server.close((error) => error ? reject(error) : resolve());
                    });
                }
            },
        }),
    ] },
});
