// js/my-projects.js
import { sb } from "./auth.js";

const grid        = document.getElementById("projectsGrid");
const emptyState  = document.getElementById("projectsEmpty");
const searchInput = document.getElementById("searchInput");
const sortSelect  = document.getElementById("sortSelect");

let currentUser   = null;
let myGames       = [];

// -------------------------
// Sessão (obrigatório)
// -------------------------
async function loadSession() {
  const { data: sess } = await sb.auth.getSession();
  currentUser = sess?.session?.user || null;

  if (!currentUser) {
    window.location.href = "login.html?next=meus-projetos.html";
  }
}

// -------------------------
// Carregar jogos do usuário + boosts
// -------------------------
async function loadMyGames() {
  if (!currentUser) return;

  // 1) jogos do usuário
  const { data: games, error: gamesErr } = await sb
    .from("games")
    .select("id, title, studio, short_description, cover_url, created_at, genres")
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (gamesErr) {
    console.error("Erro ao carregar meus projetos:", gamesErr);
    showEmpty("Erro ao carregar seus projetos.");
    return;
  }

  if (!games || games.length === 0) {
    showEmpty("Você ainda não cadastrou nenhum jogo.");
    myGames = [];
    render();
    return;
  }

  const ids = games.map(g => g.id);

  // 2) boosts desses jogos
  const { data: boostRows, error: boostsErr } = await sb
    .from("boosts")
    .select("game_id")
    .in("game_id", ids);

  const boostMap = new Map();
  if (!boostsErr && boostRows) {
    for (const row of boostRows) {
      const gid = row.game_id;
      boostMap.set(gid, (boostMap.get(gid) || 0) + 1);
    }
  } else if (boostsErr) {
    console.warn("Erro ao carregar boosts dos meus projetos:", boostsErr);
  }

  myGames = games.map(g => {
    const total = boostMap.get(g.id) || 0;
    return {
      ...g,
      total_boosts: total,
      boost_level: calcBoostLevel(total),
    };
  });

  applyFiltersAndSort();
}

function showEmpty(msg) {
  if (!emptyState) return;
  emptyState.textContent = msg;
  emptyState.classList.remove("hidden");
}

// -------------------------
// Boost level (mesma regra das outras páginas)
// -------------------------
function calcBoostLevel(total) {
  if (total >= 1000) return 1;
  if (total >= 300)  return 2;
  if (total >= 150)  return 3;
  if (total >= 50)   return 4;
  if (total >= 25)   return 5;
  return 0;
}

// -------------------------
// Filtro + ordenação
// -------------------------
function applyFiltersAndSort() {
  const term = (searchInput?.value || "").toLowerCase().trim();
  const mode = sortSelect?.value || "recentes";

  let list = [...myGames];

  if (term) {
    list = list.filter(g => {
      const title  = (g.title || "").toLowerCase();
      const studio = (g.studio || "").toLowerCase();
      const genres = (g.genres || []).join(" ").toLowerCase();
      return (
        title.includes(term) ||
        studio.includes(term) ||
        genres.includes(term)
      );
    });
  }

  list = sortGames(list, mode);
  render(list);
}

function sortGames(list, mode) {
  const arr = [...list];

  switch (mode) {
    case "mais_boost":
      arr.sort((a, b) => (b.total_boosts || 0) - (a.total_boosts || 0));
      break;

    case "menos_boost":
      arr.sort((a, b) => (a.total_boosts || 0) - (b.total_boosts || 0));
      break;

    case "recentes":
      arr.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      break;

    case "antigos":
      arr.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      break;

    case "az":
      arr.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
      break;

    case "za":
      arr.sort((a, b) => (b.title || "").localeCompare(a.title || ""));
      break;

    default:
      break;
  }

  return arr;
}

// -------------------------
// Render
// -------------------------
function render(list = myGames) {
  if (!grid) return;
  grid.innerHTML = "";

  if (!list || list.length === 0) {
    emptyState?.classList.remove("hidden");
    return;
  }
  emptyState?.classList.add("hidden");

  list.forEach(game => {
    const total = Number(game.total_boosts || 0);
    const level = Number(game.boost_level || 0);

    const levelNames = {
      0: "Standard",
      5: "Nível 5",
      4: "Nível 4",
      3: "Nível 3",
      2: "Nível 2",
      1: "Nível 1 (Premium)",
    };

    const thresholds = [
      { level: 0, min: 0,   next: 25 },
      { level: 5, min: 25,  next: 50 },
      { level: 4, min: 50,  next: 150 },
      { level: 3, min: 150, next: 300 },
      { level: 2, min: 300, next: 1000 },
      { level: 1, min: 1000, next: 1000 },
    ];
    const current = thresholds.find(t => t.level === level) || thresholds[0];

    let pct = 0;
    if (total <= current.min) {
      pct = 0;
    } else if (level === 1) {
      pct = 100;
    } else {
      const span = current.next - current.min;
      pct = Math.min(100, ((total - current.min) / span) * 100);
    }

    const levelLabel = levelNames[level] ?? "Standard";
    const short      = game.short_description || "Sem descrição ainda.";

    const card = document.createElement("article");
    card.className =
      "rounded-2xl bg-neutral-900 border border-neutral-800 overflow-hidden flex flex-col";

    const coverHtml = game.cover_url
      ? `<img src="${game.cover_url}" class="w-full h-full object-cover">`
      : `<div class="w-full h-full grid place-items-center text-xs text-neutral-500">Sem banner</div>`;

    card.innerHTML = `
      <a href="jogo.html?id=${game.id}" class="block flex-1">
        <div class="w-full h-40 bg-neutral-900 border-b border-neutral-800 overflow-hidden">
          ${coverHtml}
        </div>
        <div class="p-3">
          <h2 class="text-sm font-semibold line-clamp-1">${game.title}</h2>
          <p class="text-xs text-neutral-400 line-clamp-1">
            ${game.studio || "Indie anônimo"}
          </p>
          <p class="text-xs text-neutral-400 mt-1 h-[32px] overflow-hidden">
            ${short}
          </p>

          <div class="mt-3">
            <div class="flex items-center justify-between text-[11px] text-neutral-400 mb-1">
              <span>${levelLabel}</span>
              <span>${total} boosts</span>
            </div>
            <div class="h-1.5 rounded-full bg-neutral-800 overflow-hidden">
              <div class="h-full" style="width:${pct}%;background:var(--accent);"></div>
            </div>
          </div>
        </div>
      </a>

      <div class="px-3 pb-3 flex items-center justify-between gap-2">
        <button class="boost-btn px-3 py-1 rounded-lg border border-[var(--accent)]
                       text-[var(--accent)] text-[11px] hover:bg-neutral-950">
          Boostar
        </button>

        <button class="edit-btn px-3 py-1 rounded-lg border border-neutral-700
                       text-xs text-neutral-200 hover:bg-neutral-900">
          Editar
        </button>
      </div>
    `;

    // Boostar
    card.querySelector(".boost-btn")?.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof window.openBoostDialog === "function") {
        window.openBoostDialog(game.id);
      }
    });

    // Editar
    card.querySelector(".edit-btn")?.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      window.location.href = `editar-jogo.html?id=${encodeURIComponent(game.id)}`;
    });

    grid.appendChild(card);
  });
}

// -------------------------
// Eventos
// -------------------------
searchInput?.addEventListener("input", applyFiltersAndSort);
sortSelect?.addEventListener("change", applyFiltersAndSort);

// -------------------------
// init
// -------------------------
(async function init() {
  await loadSession();
  await loadMyGames();
})();
