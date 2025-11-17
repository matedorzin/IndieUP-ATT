import { sb } from "./auth.js";

const grid = document.getElementById("gamesGrid");
const emptyState = document.getElementById("gamesEmpty");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");

let allGames = [];
let currentUser = null;
let favoriteIds = new Set();

// -------------------------
// Sessão atual
// -------------------------
async function loadSession() {
  const { data: sess } = await sb.auth.getSession();
  currentUser = sess?.session?.user || null;
}

// -------------------------
// Favoritos do usuário
// -------------------------
async function loadFavorites() {
  if (!currentUser) {
    favoriteIds = new Set();
    return;
  }

  const { data, error } = await sb
    .from("favorites")
    .select("game_id")
    .eq("user_id", currentUser.id);

  if (error) {
    console.error("Erro ao carregar favoritos:", error);
    favoriteIds = new Set();
    return;
  }

  favoriteIds = new Set((data || []).map(r => r.game_id));
}

// -------------------------
// Carregar jogos
// -------------------------
async function loadGames() {
  try {
    // 1) Jogos
    const { data: games, error: gamesErr } = await sb
      .from("games")
      .select("id, title, studio, short_description, cover_url, created_at, genres")
      .order("created_at", { ascending: false });

    if (gamesErr) {
      console.error("Erro ao carregar jogos:", gamesErr);
      if (emptyState) {
        emptyState.classList.remove("hidden");
        emptyState.textContent = "Erro ao carregar jogos.";
      }
      return;
    }

    const { data: boostsRows, error: boostsErr } = await sb
      .from("boosts")
      .select("game_id");

    const boostMap = new Map();
    if (!boostsErr && boostsRows) {
      for (const row of boostsRows) {
        const gid = row.game_id;
        boostMap.set(gid, (boostMap.get(gid) || 0) + 1);
      }
    } else if (boostsErr) {
      console.warn("Erro ao carregar boosts (vou usar 0 pra todos):", boostsErr);
    }

    allGames = (games || []).map(g => {
      const total = boostMap.get(g.id) || 0;
      return {
        ...g,
        total_boosts: total,
        boost_level: calcBoostLevel(total),
      };
    });

    applyFiltersAndSort();
  } catch (e) {
    console.error("Erro inesperado ao carregar jogos:", e);
    if (emptyState) {
      emptyState.classList.remove("hidden");
      emptyState.textContent = "Erro inesperado ao carregar jogos.";
    }
  }
}

// -------------------------
// Regra de níveis de boost
// -------------------------
function calcBoostLevel(total) {
  if (total >= 1000) return 1;  // Premium
  if (total >= 300) return 2;
  if (total >= 150) return 3;
  if (total >= 50) return 4;
  if (total >= 25) return 5;
  return 0; // Standard
}

// -------------------------
// Filtrar
// -------------------------
function applyFiltersAndSort() {
  if (!grid) return;

  const term = (searchInput?.value || "").toLowerCase().trim();
  const mode = sortSelect?.value || "relevantes";

  let filtered = [...allGames];

  if (term) {
    filtered = filtered.filter(g => {
      const title = (g.title || "").toLowerCase();
      const studio = (g.studio || "").toLowerCase();
      const genres = (g.genres || []).join(" ").toLowerCase();
      return (
        title.includes(term) ||
        studio.includes(term) ||
        genres.includes(term)
      );
    });
  }

  filtered = sortGames(filtered, mode);

  renderGames(filtered);
}

// -------------------------
// Ordenação
// -------------------------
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

    case "favoritos":
      arr.sort((a, b) => {
        const af = favoriteIds.has(a.id) ? 1 : 0;
        const bf = favoriteIds.has(b.id) ? 1 : 0;
        if (bf !== af) return bf - af;
        return (b.total_boosts || 0) - (a.total_boosts || 0);
      });
      break;

    case "relevantes":
    default:
      break;
  }

  return arr;
}

// -------------------------
// Render
// -------------------------
function renderGames(list) {
  if (!grid) return;
  grid.innerHTML = "";

  if (!list || list.length === 0) {
    emptyState?.classList.remove("hidden");
    return;
  }
  emptyState?.classList.add("hidden");

  list.forEach(game => {
    const isFav = favoriteIds.has(game.id);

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
      { level: 0, min: 0, next: 25 },
      { level: 5, min: 25, next: 50 },
      { level: 4, min: 50, next: 150 },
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
    const short = game.short_description || "Sem descrição ainda.";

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
          <!-- descrição com altura fixa pra não empurrar a barra -->
          <p class="text-xs text-neutral-400 mt-1 h-[32px] overflow-hidden">
            ${short}
          </p>

          <!-- Barra de boost -->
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
        <button class="boost-btn px-2 py-1 rounded-lg border border-[var(--accent)]
                       text-[var(--accent)] text-[10px] hover:bg-neutral-950">
          Boostar
        </button>

        <button class="fav-btn h-8 w-8 rounded-full border text-sm grid place-items-center
                       ${isFav ? "bg-[var(--accent)] text-black border-[var(--accent)]" : ""}">
          <span>${isFav ? "★" : "☆"}</span>
        </button>
      </div>
    `;

    card.querySelector(".boost-btn")?.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof window.openBoostDialog === "function") {
        window.openBoostDialog(game.id);
      }
    });

    card.querySelector(".fav-btn")?.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      toggleFavorite(game.id);
    });

    grid.appendChild(card);
  });
}

// -------------------------
// Favoritar / desfavoritar
// -------------------------
async function toggleFavorite(gameId) {
  if (!currentUser) {
    window.location.href = "login.html?next=jogos.html";
    return;
  }

  const isFav = favoriteIds.has(gameId);

  try {
    if (isFav) {
      const { error } = await sb
        .from("favorites")
        .delete()
        .eq("user_id", currentUser.id)
        .eq("game_id", gameId);

      if (error) {
        console.error("Erro ao remover favorito:", error);
        return;
      }
      favoriteIds.delete(gameId);
    } else {
      const { error } = await sb
        .from("favorites")
        .upsert({ user_id: currentUser.id, game_id: gameId });

      if (error) {
        console.error("Erro ao adicionar favorito:", error);
        return;
      }
      favoriteIds.add(gameId);
    }

    applyFiltersAndSort();
  } catch (e) {
    console.error("Erro inesperado no favorito:", e);
  }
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
  await loadFavorites();
  await loadGames();
})();
