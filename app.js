let state = {
  operator: "Cristian",
  operators: [...DEFAULT_OPERATORS],
  materials: [],
  recipes: [],
  batches: [],
  auditLogs: [],
  archivedLots: [],
  barcodeMap: {},
  lastLotSeqByDate: {},
  updatedAt: new Date().toISOString()
};

let activeCloudRowId = "main";
let currentRecipeRows = [];
let scanTargetContext = null;
let codeReader = null;
let activeStream = null;
let lastCloudError = "";
let pendingPhotoDataUrl = "";
let pendingLinkMatId = "";
let pendingLinkEan = "";
let currentTourStep = 0;
let ddtParsedItems = [];

const TOUR_STEPS = [
  {
    badge: "Passo 1 di 6 • Operatore & Ricetta",
    title: "1. Scegli chi sei e il dolce da produrre",
    desc: "Tocca il tuo nome (Cristian, Hansser o Michele), poi scegli la ricetta dal menu (es. Pan di Spagna Bianco). Il Lotto Finale si genera in automatico.",
    mockup: `<div style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;">
      <div style="display:flex;gap:6px;margin-bottom:8px;">
        <span style="flex:1;text-align:center;padding:6px;border-radius:8px;border:2px solid #b45309;background:#fef3c7;font-weight:700;font-size:12px;">👨‍🍳 Cristian</span>
        <span style="flex:1;text-align:center;padding:6px;border-radius:8px;border:1px solid #cbd5e1;font-size:12px;">Hansser</span>
        <span style="flex:1;text-align:center;padding:6px;border-radius:8px;border:1px solid #cbd5e1;font-size:12px;">Michele</span>
      </div>
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px;font-size:12px;font-weight:700;">🍰 PAN DI SPAGNA BIANCO</div>
      <div style="margin-top:6px;font-size:12px;color:#0369a1;font-family:monospace;font-weight:700;">Lotto Finale: 131226-01</div>
    </div>`
  },
  {
    badge: "Passo 2 di 6 • Multi-Lotto & Marche",
    title: "2. Scegli Lotto e Marca dal menu verde",
    desc: "Se in laboratorio ci sono 2 sacchi con lotti diversi o due marche diverse (es. Molino Pasini e Caputo), scegli dal menu verde quale lotto usi oggi.",
    mockup: `<div style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:10px;">
      <div style="font-weight:700;font-size:13px;">Farina Tipo "00" Torta <span style="background:#dcfce7;color:#166534;font-size:10px;padding:2px 6px;border-radius:6px;">2 Lotti / Marche</span></div>
      <div style="margin-top:6px;background:#f0fdf4;border:1.5px solid #15803d;border-radius:6px;padding:6px 8px;font-size:11px;font-weight:700;color:#14532d;">
        ▼ Lotto: 310727 — Molino Pasini (Scad. 31/07/2027)
      </div>
    </div>`
  },
  {
    badge: "Passo 3 di 6 • Carico DDT da Foto",
    title: "3. Carica un'intera Bolla/DDT con una Foto",
    desc: "In 'Lotti Ingresso', scatta una foto alla bolla del fornitore: l'app legge fornitore, prodotti, lotti e scadenze e li carica tutti insieme!",
    mockup: `<div style="background:#f0f9ff;border:1.5px solid #0369a1;border-radius:10px;padding:10px;text-align:center;">
      <div style="font-size:24px;">📄📸</div>
      <div style="font-weight:700;font-size:12px;color:#075985;margin-top:4px;">DDT Agrovo / Saima / Pasini</div>
      <div style="font-size:11px;color:#0c4a6e;margin-top:2px;">Estrazione automatica multi-riga in 1 clic</div>
    </div>`
  },
  {
    badge: "Passo 4 di 6 • Semilavorati Interni",
    title: "4. Richiama Crema, Frolla o Pan di Spagna",
    desc: "Quando farcisci una torta o prepari pasticcini, premi '+ Semilavorato Interno' per collegare il lotto della crema o base prodotta in precedenza.",
    mockup: `<div style="background:#f5f3ff;border-left:4px solid #6d28d9;border-radius:10px;padding:10px;">
      <div style="font-weight:700;font-size:12px;color:#5b21b6;">🍰 CREMA PASTICCERA [SEMILAVORATO]</div>
      <div style="font-size:11px;font-family:monospace;color:#0369a1;margin-top:4px;">Lotto Interno: 121226-01 (Prod. 12/12/2026)</div>
    </div>`
  },
  {
    badge: "Passo 5 di 6 • PDF 1 Pagina & Etichette",
    title: "5. Scarica il PDF A4 o Stampa l'Etichetta",
    desc: "Premi 'Registra & Scarica File PDF' per avere subito la scheda HACCP pulita su 1 pagina (pronta per WhatsApp) oppure stampa l'etichetta 62×29 mm.",
    mockup: `<div style="background:#fff;border:1px solid #374151;border-radius:8px;padding:10px;display:flex;justify-content:space-between;align-items:center;">
      <div style="font-size:11px;"><strong>SCHEDA RINTRACCIABILITÀ</strong><br/>1 Pagina A4 • Tabella Pulita</div>
      <div style="background:#f1f5f9;border:1px solid #111827;padding:4px 8px;font-weight:900;font-size:14px;">131226-01</div>
    </div>`
  },
  {
    badge: "Passo 6 di 6 • Report Mensili & Annuali",
    title: "6. Report Mensili & Annuali per ASL e Sede",
    desc: "Nella scheda 'Registro ASL' puoi scaricare in qualsiasi momento il riepilogo PDF di tutto il mese o dell'intero anno, oppure l'archivio Excel.",
    mockup: `<div style="background:#f0f9ff;border:1px solid #0369a1;border-radius:10px;padding:10px;text-align:center;">
      <div style="font-weight:700;font-size:12px;color:#075985;">📄 Report Mensile PDF • 📚 Report Annuale PDF</div>
      <div style="font-size:11px;color:#0c4a6e;margin-top:4px;">Sincronizzato su tutti i dispositivi del laboratorio</div>
    </div>`
  }
];

function getLocalTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateIT(isoDate) {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function tryNextLogoFallback(imgEl) {
  const idx = parseInt(imgEl.dataset.logoIdx || "0", 10) + 1;
  if (idx < LOGO_CANDIDATES.length) {
    imgEl.dataset.logoIdx = String(idx);
    imgEl.src = LOGO_CANDIDATES[idx];
  } else {
    imgEl.style.display = "none";
  }
}

function initLogos() {
  const img = document.getElementById("appHeaderLogo");
  if (img) {
    img.dataset.logoIdx = "0";
    img.src = LOGO_CANDIDATES[0];
  }
}

function normalizeMaterialStructure(mat) {
  if (!Array.isArray(mat.lots)) {
    mat.lots = [];
    if (mat.lot && mat.lot !== "DA SCANSIONARE") {
      mat.lots.push({
        lotId: "lot_" + Math.random().toString(36).slice(2, 8),
        lot: mat.lot,
        brand: mat.brand || "-",
        code: mat.code || "-",
        exp: mat.exp || "-",
        photo: mat.photo || "",
        addedAt: new Date().toISOString()
      });
    }
  } else {
    mat.lots.forEach(l => {
      if (!l.brand) l.brand = mat.brand || "-";
      if (!l.code) l.code = mat.code || "-";
    });
  }
  syncPrimaryMaterialFields(mat);
  return mat;
}

function syncPrimaryMaterialFields(mat) {
  if (mat.lots && mat.lots.length > 0) {
    const latest = mat.lots[mat.lots.length - 1];
    mat.lot = latest.lot;
    mat.brand = latest.brand || mat.brand || "-";
    mat.code = latest.code || mat.code || "-";
    mat.exp = latest.exp || "-";
    if (latest.photo) mat.photo = latest.photo;
  } else {
    mat.lot = "DA SCANSIONARE";
    mat.exp = "-";
  }
}

function addAuditLog(action, details) {
  if (!Array.isArray(state.auditLogs)) state.auditLogs = [];
  state.auditLogs.unshift({
    id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
    timestamp: new Date().toISOString(),
    operator: state.operator || "Cristian",
    action,
    details
  });
  if (state.auditLogs.length > 350) state.auditLogs.length = 350;
}

function setCloudBadge(mode, text) {
  const el = document.getElementById("cloudSyncBadge");
  if (!el) return;
  el.className = "sync-pill " + (mode || "");
  el.textContent = text;
}

function showLastCloudError() {
  if (lastCloudError) {
    alert("Dettaglio sincronizzazione Cloud:\n" + lastCloudError);
  } else {
    alert(`✅ Sincronizzazione Cloud attiva (ID: ${activeCloudRowId})! Tutti gli operatori vedono gli stessi dati in tempo reale.`);
  }
}

function ensureBaselineCatalog() {
  const existingMatIds = new Set((state.materials || []).map(m => m.id));
  DEFAULT_MATERIALS.forEach(defMat => {
    if (!existingMatIds.has(defMat.id)) {
      state.materials.push(normalizeMaterialStructure(JSON.parse(JSON.stringify(defMat))));
    }
  });
  state.materials.forEach(m => normalizeMaterialStructure(m));

  const existingRecIds = new Set((state.recipes || []).map(r => r.id));
  DEFAULT_RECIPES.forEach(defRec => {
    if (!existingRecIds.has(defRec.id)) {
      state.recipes.push(JSON.parse(JSON.stringify(defRec)));
    }
  });

  if (!Array.isArray(state.batches)) state.batches = [];
  if (!Array.isArray(state.auditLogs)) state.auditLogs = [];
  if (!Array.isArray(state.archivedLots)) state.archivedLots = [];
  if (!state.barcodeMap || typeof state.barcodeMap !== "object") state.barcodeMap = {};
  if (!state.lastLotSeqByDate || typeof state.lastLotSeqByDate !== "object") state.lastLotSeqByDate = {};
}

async function loadStateFromCloud() {
  setCloudBadge("syncing", "☁️ Sincronizzo...");
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/haccp_sync?select=id,data,updated_at&order=updated_at.desc&limit=5`,
      {
        method: "GET",
        cache: "no-store",
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
          "Cache-Control": "no-cache",
          "Pragma": "no-cache"
        }
      }
    );
    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(`HTTP ${res.status}: ${errTxt}`);
    }
    const rows = await res.json();
    const validRow = (rows || []).find(r => r && r.data && Object.keys(r.data).length > 0);
    if (validRow) {
      activeCloudRowId = validRow.id || "main";
      const cloudData = validRow.data;
      const savedOp
