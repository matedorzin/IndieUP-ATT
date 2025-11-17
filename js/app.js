import { sb } from "./auth.js";

// ====================
// UTIL
// ====================
const fmtBRL = (cents) =>
  (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

const THRESHOLDS = {
  5: 25,
  4: 50,
  3: 150,
  2: 300,
  1: 1000,
};

function calcProgress(total) {
  if (!total || total <= 0) return 0;
  if (total >= THRESHOLDS[1]) return 100;

  let next = THRESHOLDS[5];
  if (total > THRESHOLDS[5] && total <= THRESHOLDS[4]) {
    next = THRESHOLDS[4];
    total -= THRESHOLDS[5];
  } else if (total > THRESHOLDS[4] && total <= THRESHOLDS[3]) {
    next = THRESHOLDS[3];
    total -= THRESHOLDS[4];
  } else if (total > THRESHOLDS[3] && total <= THRESHOLDS[2]) {
    next = THRESHOLDS[2];
    total -= THRESHOLDS[3];
  } else if (total > THRESHOLDS[2]) {
    next = THRESHOLDS[1];
    total -= THRESHOLDS[2];
  }

  return Math.max(5, Math.min(100, Math.round((total / next) * 100)));
}

// ====================
// SALDO (IndieCoins)
// ====================
async function loadCoins() {
  try {
    const { data, error } = await sb
      .from("v_my_balance")
      .select("*")
      .maybeSingle();

    if (error) {
      console.error("Saldo:", error);
      return;
    }

    const coins = data?.credits ?? 0;
    document.querySelectorAll("#coins, #settingsCoins").forEach((el) => {
      if (!el) return;
      el.textContent = coins > 0 ? coins : "–";
    });
  } catch (e) {
    console.error("Saldo (catch):", e);
  }
}

loadCoins();
window.addEventListener("focus", loadCoins);

// ====================
// CARD DE JOGO
// ====================

export function card(g) {
  const imgUrl =
    g.cover_url || g.banner_url || g.image_url || "img/placeholder-game.png";

  const totalBoosts = g.total_boosts ?? 0;
  const level = g.boost_level ?? 0;

  const progress = calcProgress(totalBoosts);

  const levelLabel =
    level > 0 ? `Nível ${level}` : "Standard";

  return `
  <article class="rounded-2xl bg-neutral-900 p-3 border border-neutral-800 flex flex-col">
    <a href="jogo.html?id=${g.id}">
      <img src="${imgUrl}" alt="${g.title}"
           class="w-full h-40 object-cover rounded-xl bg-neutral-800">
    </a>

    <div class="mt-3 flex-1 flex flex-col">
      <div>
        <h3 class="font-semibold line-clamp-1">${g.title}</h3>
        ${g.studio ? `<p class="text-sm text-neutral-400">${g.studio}</p>` : ""}
      </div>

      ${
        (g.genres && g.genres.length)
          ? `
      <div class="mt-3 flex gap-2 flex-wrap">
        ${g.genres
          .slice(0, 3)
          .map(
            (t) =>
              `<span class="text-xs px-2 py-1 rounded bg-neutral-800">${t}</span>`
          )
          .join("")}
      </div>`
          : ""
      }

      <!-- barra de boost -->
      <div class="mt-4">
        <div class="flex items-center justify-between text-xs text-neutral-400 mb-1">
          <span>${levelLabel}</span>
          <span>${totalBoosts} boosts</span>
        </div>
        <div class="h-2 w-full rounded-full bg-neutral-800 overflow-hidden">
          <div class="h-full rounded-full"
               style="
                 width:${progress}%;
                 background:linear-gradient(90deg,#22c55e,#a3e635);
               ">
          </div>
        </div>
      </div>

      <div class="mt-4 flex items-center justify-between">
        <a class="text-sm underline" href="jogo.html?id=${g.id}">
          Ver mais
        </a>
        <button class="boost-btn text-xs px-2 py-1 rounded bg-[var(--accent)] text-black"
                data-game="${g.id}">
          Impulsionar
        </button>
      </div>
    </div>
  </article>`;
}

// ====================
// CARREGAR DESTAQUES (index)
// ====================
async function renderDestaques() {
  const grid = document.getElementById("grid-destaques");
  if (!grid) return;

  const placeholder = document.getElementById("destaques-placeholder");
  if (placeholder) placeholder.textContent = "Carregando destaques...";

  try {
    const { data, error } = await sb
      .from("v_boosted_games")
      .select("*")
      .order("boost_level", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(6);

    if (error) {
      console.error("Destaques:", error);
      grid.innerHTML =
        '<p class="col-span-full text-sm text-red-400">Erro ao carregar jogos.</p>';
      return;
    }

    if (!data || !data.length) {
      grid.innerHTML =
        '<p class="col-span-full text-sm text-neutral-400">Ainda não há jogos cadastrados.</p>';
      return;
    }

    grid.innerHTML = data.map(card).join("");

    grid.querySelectorAll(".boost-btn").forEach((btn) => {
      btn.addEventListener("click", () =>
        openBoostDialog(btn.dataset.game)
      );
    });
  } catch (e) {
    console.error("Destaques (catch):", e);
    grid.innerHTML =
      '<p class="col-span-full text-sm text-red-400">Erro ao carregar jogos.</p>';
  }
}

renderDestaques();

// ====================
// LISTA DE JOGOS (jogos.html)
// ====================
async function renderListaJogos() {
  const grid = document.getElementById("grid-jogos");
  if (!grid) return;

  grid.innerHTML =
    '<p class="col-span-full text-sm text-neutral-400">Carregando jogos...</p>';

  try {
    const { data, error } = await sb
      .from("v_boosted_games")
      .select("*")
      .order("boost_level", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Jogos:", error);
      grid.innerHTML =
        '<p class="col-span-full text-sm text-red-400">Erro ao carregar jogos.</p>';
      return;
    }

    if (!data || !data.length) {
      grid.innerHTML =
        '<p class="col-span-full text-sm text-neutral-400">Nenhum jogo cadastrado ainda.</p>';
      return;
    }

    grid.innerHTML = data.map(card).join("");

    grid.querySelectorAll(".boost-btn").forEach((btn) => {
      btn.addEventListener("click", () =>
        openBoostDialog(btn.dataset.game)
      );
    });
  } catch (e) {
    console.error("Jogos (catch):", e);
    grid.innerHTML =
      '<p class="col-span-full text-sm text-red-400">Erro ao carregar jogos.</p>';
  }
}

renderListaJogos();

// ====================
// BOOST (dialog + RPC)
// ====================
function openBoostDialog(gameId) {
  const wrap = document.createElement("div");
  wrap.className =
    "fixed inset-0 flex items-center justify-center bg-black/60 z-50";
  wrap.innerHTML = `
    <div class="bg-neutral-900 p-6 rounded-2xl border border-neutral-700 max-w-sm w-full">
      <h2 class="text-lg font-semibold mb-3">Impulsionar jogo</h2>
      <label class="block text-sm mb-1">Quantidade de IndieCoins</label>
      <input id="boostAmount" type="number" min="25" step="25" value="50"
             class="w-full p-2 mb-3 rounded bg-neutral-950 border border-neutral-800" />
      <label class="block text-sm mb-1">Duração do boost</label>
      <select id="boostHours" class="w-full p-2 mb-4 rounded bg-neutral-950 border border-neutral-800">
        <option value="12">12 horas</option>
        <option value="24" selected>24 horas</option>
        <option value="48">48 horas</option>
      </select>
      <div class="flex justify-end gap-3">
        <button id="cancelBoost" class="px-3 py-2 text-sm border border-neutral-700 rounded">
          Cancelar
        </button>
        <button id="confirmBoost"
                class="px-3 py-2 text-sm rounded font-semibold"
                style="background:var(--accent);color:#0b0b0b">
          Confirmar
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(wrap);

  wrap.querySelector("#cancelBoost").addEventListener("click", () =>
    wrap.remove()
  );

  wrap.querySelector("#confirmBoost").addEventListener("click", async () => {
    const amount = Number(
      wrap.querySelector("#boostAmount").value || "0"
    );
    const hours = Number(
      wrap.querySelector("#boostHours").value || "24"
    );
    await boostGame(gameId, amount, hours);
    wrap.remove();
  });
}
if (typeof window !== "undefined") {
  window.openBoostDialog = openBoostDialog;
}

async function boostGame(gameId, amount, hours) {
  if (!amount || amount < 25) {
    alert("Mínimo de 25 IndieCoins por boost.");
    return;
  }

  const { data: s } = await sb.auth.getSession();
  const uid = s?.session?.user?.id;
  if (!uid) {
    alert("Faça login para impulsionar jogos.");
    return;
  }

  const { error } = await sb.rpc("create_boost", {
    p_user_id: uid,
    p_game_id: gameId,
    p_amount: amount,
    p_hours: hours,
  });

  if (error) {
    console.error("Boost error:", error);
    alert("Erro ao criar boost: " + error.message);
    return;
  }

  alert("✅ Boost criado!");
  await loadCoins();
  renderDestaques();
  renderListaJogos();
}

// ====================
// CHECKOUT (comprar IndieCoins)
// ====================
const PACKS = [
  { coins: 50, baseCents: 2590, discountCents: 0 },
  { coins: 100, baseCents: 5180, discountCents: 190 },
  { coins: 180, baseCents: 9324, discountCents: 490 },
  { coins: 260, baseCents: 13468, discountCents: 790 },
  { coins: 340, baseCents: 17612, discountCents: 1090 },
  { coins: 500, baseCents: 25900, discountCents: 1390 },
];

let selectedPack = null;

function renderPacks() {
  const grid = document.getElementById("packsGrid");
  if (!grid) return;
  grid.innerHTML = "";
  PACKS.forEach((p, idx) => {
    const finalCents = p.baseCents - p.discountCents;
    const el = document.createElement("button");
    el.className =
      "pack card relative w-full rounded-xl border border-neutral-800 bg-neutral-950 hover:bg-neutral-900 transition p-4 text-left";
    el.innerHTML = `
      <div class="text-lg font-semibold">${p.coins} IndieCoins</div>
      <div class="text-sm text-neutral-400 mt-1">${fmtBRL(finalCents)}</div>
      ${
        p.discountCents > 0
          ? `<div class="mt-2 text-xs text-green-400">Economize ${fmtBRL(
              p.discountCents
            )}</div>`
          : ""
      }
    `;
    el.addEventListener("click", () => selectPack(idx, el));
    grid.appendChild(el);
  });
}

function selectPack(idx, el) {
  selectedPack = idx;
  document
    .querySelectorAll("#packsGrid .pack")
    .forEach((n) => n.classList.remove("ring-2", "ring-[var(--accent)]"));
  el.classList.add("ring-2", "ring-[var(--accent)]");
  const btn = document.getElementById("confirmCheckout");
  if (btn) btn.disabled = false;
}

function openCheckout() {
  const modal = document.getElementById("checkoutModal");
  if (!modal) return;
  selectedPack = null;
  const btn = document.getElementById("confirmCheckout");
  if (btn) btn.disabled = true;
  renderPacks();
  modal.classList.remove("hidden");
}

function closeCheckout() {
  const modal = document.getElementById("checkoutModal");
  if (!modal) return;
  modal.classList.add("hidden");
}

document
  .getElementById("addCoinsBtn")
  ?.addEventListener("click", openCheckout);
document
  .getElementById("cancelCheckout")
  ?.addEventListener("click", closeCheckout);
document
  .getElementById("closeCheckout")
  ?.addEventListener("click", closeCheckout);

document
  .getElementById("confirmCheckout")
  ?.addEventListener("click", async () => {
    if (selectedPack == null) return;
    const pack = PACKS[selectedPack];
    const finalCents = pack.baseCents - pack.discountCents;

    const { data: s } = await sb.auth.getSession();
    const uid = s?.session?.user?.id;
    if (!uid) {
      alert("Faça login para comprar IndieCoins.");
      return;
    }

    const pay = await sb
      .from("payments")
      .insert({
        user_id: uid,
        type: "boost_credits",
        amount_cents: finalCents,
        currency: "BRL",
        provider: "manual",
        status: "paid",
        metadata: { coins: pack.coins, simulated: true },
      })
      .select()
      .single();

    if (pay.error) {
      console.error("Payment error:", pay.error);
      alert("Erro ao registrar pagamento.");
      return;
    }

    const add = await sb.rpc("credits_add", {
      p_user_id: uid,
      p_amount: pack.coins,
    });
    if (add.error) {
      console.error("Credits error:", add.error);
      alert("Erro ao adicionar saldo: " + add.error.message);
      return;
    }

    closeCheckout();
    await loadCoins();
    alert(`✅ Adicionado ${pack.coins} IndieCoins!`);
  });
