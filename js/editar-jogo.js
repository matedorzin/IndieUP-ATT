
import { sb } from "./auth.js";

function getGameIdFromUrl() {
  const params = new URLSearchParams(location.search);
  return params.get("id");
}


const statusEl     = document.getElementById("editStatus");
const form         = document.getElementById("editGameForm");
const titleInput   = document.getElementById("title");
const studioInput  = document.getElementById("studio");
const shortInput   = document.getElementById("shortDesc");
const descInput    = document.getElementById("description");
const siteInput    = document.getElementById("siteUrl");
const ytInput      = document.getElementById("youtubeUrl");
const coverFile    = document.getElementById("coverFile");
const coverPreview = document.getElementById("coverPreview");
const btnVoltar    = document.getElementById("btnVoltar");
const btnDelete    = document.getElementById("btnDeleteGame");


const MAX_GENRES   = 6;
const genrePills   = Array.from(document.querySelectorAll(".genre-pill"));
const genresCountEl= document.getElementById("genresCount");

let currentGame   = null;
let currentUserId = null;


function showError(msg) {
  if (!statusEl) return;
  statusEl.textContent = msg;
  statusEl.classList.remove("text-green-400");
  statusEl.classList.add("text-red-400");
}

function showOk(msg) {
  if (!statusEl) return;
  statusEl.textContent = msg;
  statusEl.classList.remove("text-red-400");
  statusEl.classList.add("text-green-400");
}


function getSelectedGenres() {
  const checks = Array.from(document.querySelectorAll(".genre-check"));
  const selected = checks.filter(c => c.checked);
  const values = selected.map(c => c.value || c.dataset.genre || c.closest(".genre-pill")?.textContent.trim());

  if (genresCountEl) {
    genresCountEl.textContent = `${values.length} / ${MAX_GENRES} selecionados`;
  }

  return values;
}


function syncGenrePillFromCheckbox(checkbox) {
  const pill = checkbox.closest(".genre-pill");
  if (!pill) return;
  pill.classList.toggle("selected", checkbox.checked);
}


function setupGenrePills() {
  const checks = Array.from(document.querySelectorAll(".genre-check"));

  checks.forEach(chk => {
    const pill = chk.closest(".genre-pill");
    if (!pill) return;

    pill.addEventListener("click", (e) => {
      e.preventDefault();


      chk.checked = !chk.checked;


      const current = getSelectedGenres();
      if (current.length > MAX_GENRES) {
        chk.checked = false;
      }


      syncGenrePillFromCheckbox(chk);
      getSelectedGenres(); 
    });
  });


  getSelectedGenres();
}


function applyGameGenres(genresArray) {
  const set = new Set(genresArray || []);
  const checks = Array.from(document.querySelectorAll(".genre-check"));
  checks.forEach(chk => {
    const val = chk.value || chk.dataset.genre || chk.closest(".genre-pill")?.textContent.trim();
    chk.checked = set.has(val);
    syncGenrePillFromCheckbox(chk);
  });
  getSelectedGenres();
}


async function loadGame() {
  const gameId = getGameIdFromUrl();
  if (!gameId) {
    showError("ID do jogo não informado.");
    form?.classList.add("opacity-50", "pointer-events-none");
    return;
  }


  const { data: sess } = await sb.auth.getSession();
  currentUserId = sess?.session?.user?.id;
  if (!currentUserId) {
    showError("Faça login para editar um jogo.");
    form?.classList.add("opacity-50", "pointer-events-none");
    return;
  }

  const { data, error } = await sb
    .from("games")
    .select("*")
    .eq("id", gameId)
    .maybeSingle();

  if (error || !data) {
    console.error(error);
    showError("Erro ao carregar jogo.");
    form?.classList.add("opacity-50", "pointer-events-none");
    return;
  }

  currentGame = data;

  if (data.user_id !== currentUserId) {
    showError("Você não tem permissão para editar este jogo.");
    form?.classList.add("opacity-50", "pointer-events-none");
    return;
  }

  if (titleInput)  titleInput.value  = data.title ?? "";
  if (studioInput) studioInput.value = data.studio ?? "";
  if (shortInput)  shortInput.value  = data.short_description ?? "";
  if (descInput)   descInput.value   = data.description ?? "";
  if (siteInput)   siteInput.value   = data.site_url ?? "";
  if (ytInput)     ytInput.value     = data.youtube_url ?? "";
  if (coverPreview) coverPreview.src = data.cover_url || "img/default-cover.png";

  applyGameGenres(Array.isArray(data.genres) ? data.genres : []);

  if (btnVoltar) {
    btnVoltar.href = `jogo.html?id=${encodeURIComponent(gameId)}`;
  }
}

coverFile?.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file || !coverPreview) return;
  const reader = new FileReader();
  reader.onload = () => { coverPreview.src = reader.result; };
  reader.readAsDataURL(file);
});

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentGame || !currentUserId) return;

  showOk("Salvando...");

  const gameId = currentGame.id;

  const selectedGenres = getSelectedGenres();

  let update = {
    title:   titleInput?.value.trim()  || "",
    studio:  studioInput?.value.trim() || null,
    short_description: shortInput?.value.trim() || null,
    description:       descInput?.value.trim()  || null,
    site_url:   siteInput?.value.trim() || null,
    youtube_url: ytInput?.value.trim() || null,
    genres: selectedGenres,
  };

  const file = coverFile?.files?.[0];
  if (file) {
    const ext  = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `covers/${gameId}-${Date.now()}.${ext}`;

    const { error: upErr } = await sb.storage
      .from("covers")
      .upload(path, file, { upsert: true });

    if (upErr) {
      console.error(upErr);
      showError("Falha ao enviar a capa. Tente novamente.");
      return;
    }

    const { data: pub } = sb.storage.from("covers").getPublicUrl(path);
    update.cover_url = pub.publicUrl;
  }

  const { error } = await sb
    .from("games")
    .update(update)
    .eq("id", gameId);

  if (error) {
    console.error(error);
    showError("Erro ao salvar alterações: " + error.message);
    return;
  }

  showOk("Jogo atualizado com sucesso!");
  setTimeout(() => {
    location.href = `jogo.html?id=${encodeURIComponent(gameId)}`;
  }, 900);
});

async function handleDeleteGame() {
  if (!currentGame || !currentUserId) {
    showError("Não foi possível identificar o jogo ou o usuário.");
    return;
  }
  if (currentGame.user_id !== currentUserId) {
    showError("Você não é o dono deste jogo.");
    return;
  }

  const first = confirm("Tem certeza que deseja excluir este projeto?");
  if (!first) return;

  const second = prompt(
    'Digite DELETAR para apagar o projeto para sempre de toda existência (sim, ele some mesmo).'
  );
  if (second !== "DELETAR") {
    showError("Texto incorreto. Nada foi apagado.");
    return;
  }

  showOk("Removendo jogo...");

  const { error } = await sb
    .from("games")
    .delete()
    .eq("id", currentGame.id);

  if (error) {
    console.error(error);
    showError("Erro ao excluir projeto: " + error.message);
    return;
  }

  showOk("Projeto excluído com sucesso!");
  setTimeout(() => {
    location.href = "meus-projetos.html";
  }, 900);
}

btnDelete?.addEventListener("click", (e) => {
  e.preventDefault();
  handleDeleteGame();
});

setupGenrePills();
await loadGame();
