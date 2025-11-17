import { sb } from "./auth.js";

const slots = Array.from(document.querySelectorAll("[data-hero-slot]"));

if (!slots.length) {
} else {
  let lastKnownIds = new Set();   
  let renderedOnce = false;

  function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

 
  function applyGameToSlot(slot, game) {
    const img = slot.querySelector("img");
    if (!img) return;

    if (!game || !game.cover_url) {
      img.classList.add("opacity-0");
      img.removeAttribute("src");
      slot.dataset.gameId = "";
      return;
    }

    const newSrc = game.cover_url;
    const newAlt = game.title || "Jogo indie";

    img.classList.add("opacity-0");

    setTimeout(() => {
      img.src = newSrc;
      img.alt = newAlt;
      slot.dataset.gameId = game.id;

      img.onload = () => {
        img.classList.remove("opacity-0");
      };
    }, 80);
  }

  function initialRender(games) {
    const n = Math.min(slots.length, games.length);
    for (let i = 0; i < n; i++) {
      applyGameToSlot(slots[i], games[i]);
    }
    renderedOnce = true;
  }

  async function refreshHero() {
    try {
      const { data, error } = await sb
        .from("games")
        .select("id, title, cover_url, created_at")
        .not("cover_url", "is", null)
        .order("created_at", { ascending: false })
        .limit(24);

      if (error) {
        console.error("Erro ao carregar capas para o hero:", error);
        return;
      }

      const games = (data || []).filter(g => g.cover_url);
      const currentAllIds = new Set(games.map(g => g.id));

      if (!renderedOnce) {
        initialRender(games);
        lastKnownIds = currentAllIds;
        return;
      }

      const newOnes = games.filter(g => !lastKnownIds.has(g.id));
      lastKnownIds = currentAllIds;

      if (!newOnes.length) {
        return;
      }

      const numToSwap = Math.min(newOnes.length, slots.length);
      const gamesToUse = newOnes.slice(0, numToSwap);

      const indices = shuffle([...Array(slots.length).keys()]).slice(0, numToSwap);

      indices.forEach((slotIndex, i) => {
        const slot = slots[slotIndex];
        const game = gamesToUse[i];
        applyGameToSlot(slot, game);
      });
    } catch (e) {
      console.error("Erro inesperado no hero:", e);
    }
  }

  (async () => {
    await refreshHero();              
    setInterval(refreshHero, 10000);  
  })();
}
