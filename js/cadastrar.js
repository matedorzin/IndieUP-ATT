import { sb } from "./auth.js";

(async () => {
  const { data } = await sb.auth.getSession();
  if (!data?.session?.user?.id) {
    alert("Faça login para cadastrar um jogo.");
    location.href = "login.html";
  }
})();

const form        = document.getElementById("gameForm");
const titleEl     = document.getElementById("title");
const studioEl    = document.getElementById("studio");
const siteEl      = document.getElementById("site_url");
const descEl      = document.getElementById("description");
const genresWrap  = document.getElementById("genresWrap");
const coverFile   = document.getElementById("coverFile");
const chooseCover = document.getElementById("chooseCover");
const clearCover  = document.getElementById("clearCover");
const coverPrev   = document.getElementById("coverPreview");
const coverEmpty  = document.getElementById("coverEmpty");
const msgEl       = document.getElementById("formMsg");
const submitBtn   = document.getElementById("submitBtn");

chooseCover?.addEventListener("click", () => coverFile.click());
clearCover?.addEventListener("click", () => {
  coverFile.value = "";
  coverPrev.classList.add("hidden");
  coverPrev.src = "";
  coverEmpty.classList.remove("hidden");
});
coverFile?.addEventListener("change", () => {
  const f = coverFile.files?.[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  coverPrev.src = url;
  coverPrev.classList.remove("hidden");
  coverEmpty.classList.add("hidden");
});

function getCheckedGenres() {
  return Array.from(genresWrap.querySelectorAll('input[type="checkbox"]:checked'))
    .map((i) => i.value)
    .slice(0, 8); 
}


form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  msgEl.textContent = "";
  submitBtn.disabled = true; submitBtn.textContent = "Publicando...";

  try {
    const { data: s } = await sb.auth.getSession();
    const uid = s?.session?.user?.id;
    if (!uid) throw new Error("Sessão expirada. Entre novamente.");

    
    if (!titleEl.value.trim() || !descEl.value.trim())
      throw new Error("Título e descrição são obrigatórios.");

    
    let cover_url = null;
    if (coverFile.files?.length) {
      const f = coverFile.files[0];
      const ext = (f.name.split(".").pop() || "jpg").toLowerCase();
      const path = `${uid}/${Date.now()}.${ext}`;

      const up = await sb.storage.from("covers").upload(path, f, { upsert: true });
      if (up.error) throw up.error;

      const { data: pub } = sb.storage.from("covers").getPublicUrl(path);
      cover_url = pub?.publicUrl ?? null;
    }

 
    const payload = {
      user_id: uid,
      title: titleEl.value.trim(),
      studio: studioEl.value.trim() || null,
      description: descEl.value.trim(),
      genres: getCheckedGenres(),
      cover_url,
      site_url: siteEl.value.trim() || null,
    };

    
    const ins = await sb.from("games").insert(payload).select("id").single();
    if (ins.error) throw ins.error;

    
    msgEl.classList.remove("text-red-400");
    msgEl.classList.add("text-green-400");
    msgEl.textContent = "✅ Jogo publicado com sucesso!";
    form.reset();
    clearCover.click();

  
    setTimeout(() => { location.href = "jogos.html"; }, 900);
  } catch (err) {
    console.error(err);
    msgEl.classList.remove("text-green-400");
    msgEl.classList.add("text-red-400");
    msgEl.textContent = "Erro: " + (err?.message || "falha ao salvar.");
  } finally {
    submitBtn.disabled = false; submitBtn.textContent = "Publicar jogo";
  }
});
