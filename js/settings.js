const loadSB = async () => {
  const { sb } = await import("./auth.js");
  return sb;
};

function ensureDeleteModal() {
  if (document.getElementById("deleteModal")) return;

  const wrapper = document.createElement("div");
  wrapper.id = "deleteModal";
  wrapper.className = "fixed inset-0 z-[100] hidden backdrop-blur-sm";

  wrapper.innerHTML = `
    <div id="delBackdrop" class="absolute inset-0 bg-black/60"></div>

    <div class="relative mx-auto mt-24 w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 p-5">
      <h3 class="text-lg font-semibold">Excluir conta</h3>

      <p class="text-sm text-neutral-300 mt-2">
        Tem certeza que deseja excluir sua conta? Esta ação é permanente e não pode ser desfeita.
      </p>

      <div id="delStatus" class="text-sm mt-3 text-neutral-400"></div>

      <div class="mt-5 flex justify-end gap-3">
        <button id="delCancel"
                class="px-3 py-2 rounded border border-neutral-700 hover:bg-neutral-800">
          Cancelar
        </button>

        <button id="delConfirm"
                class="px-3 py-2 rounded font-semibold bg-red-600/90 hover:bg-red-600 text-white">
          Excluir conta
        </button>
      </div>
    </div>`;

  document.body.appendChild(wrapper);

  document.getElementById("delBackdrop").addEventListener("click", closeDeleteModal);
  document.getElementById("delCancel").addEventListener("click", closeDeleteModal);
  document.getElementById("delConfirm").addEventListener("click", doDeleteAccount);
}

function openDeleteModal() {
  ensureDeleteModal();
  document.getElementById("delStatus").textContent = "";
  document.getElementById("deleteModal").classList.remove("hidden");
}
function closeDeleteModal() {
  document.getElementById("deleteModal")?.classList.add("hidden");
}


function bindDeleteButton() {
  const btn = document.getElementById("deleteAccount");
  if (!btn) return;
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    openDeleteModal();
  });
}
bindDeleteButton();
document.addEventListener("DOMContentLoaded", bindDeleteButton);


async function doDeleteAccount() {
  const statusEl = document.getElementById("delStatus");
  const confirmBtn = document.getElementById("delConfirm");

  confirmBtn.disabled = true;
  confirmBtn.classList.add("opacity-60", "cursor-not-allowed");
  statusEl.textContent = "Excluindo sua conta...";

  try {
    const sb = await loadSB();

    const { data: session } = await sb.auth.getSession();
    if (!session?.session) {
      statusEl.textContent = "Faça login novamente.";
      return;
    }

    const { data, error } = await sb.functions.invoke("delete-account", {
      method: "POST",
      body: {}, 
    });

    if (error) {
      console.error(error);
      statusEl.textContent = "Não foi possível excluir sua conta.";
      return;
    }

    statusEl.textContent = "Conta excluída. Encerrando sessão...";
    await sb.auth.signOut();
    setTimeout(() => (location.href = "index.html"), 900);

  } catch (e) {
    console.error(e);
    statusEl.textContent = "Erro inesperado ao excluir a conta.";
  } finally {
    confirmBtn.disabled = false;
    confirmBtn.classList.remove("opacity-60", "cursor-not-allowed");
  }
  statusEl.textContent = "Conta excluída com sucesso. Encerrando sessão...";
  try { await sb.auth.signOut(); } catch { }
  try { localStorage.clear(); sessionStorage.clear(); } catch { }

  closeDeleteModal?.();

  location.replace("login.html");
}
