import { sb } from "./auth.js";

// --------------------
// refs de elementos
// --------------------
const drawer          = document.getElementById("profileDrawer");
const backdrop        = document.getElementById("profileBackdrop");
const headerAvatarBtn = document.getElementById("headerAvatarBtn");
const headerAvatarImg = document.getElementById("headerAvatarImg");

const avatarEl        = document.getElementById("avatar");
const displayEl       = document.getElementById("displayName");
const handleEl        = document.getElementById("handle");

const avatarInput     = document.getElementById("avatarFile");
const changeAvatar    = document.getElementById("changeAvatar");
const signOutBtn      = document.getElementById("signOut");

const notifBadge      = document.getElementById("notifBadge");
const bellBtn         = document.getElementById("bellBtn");

let notifDropdown = null;

// --------------------
// helpers gaveta
// --------------------
function openDrawer() {
  if (!drawer) return;
  drawer.classList.remove("translate-x-full");
  drawer.classList.add("translate-x-0");
  if (backdrop) backdrop.classList.remove("hidden");
}
function closeDrawer() {
  if (!drawer) return;
  drawer.classList.add("translate-x-full");
  drawer.classList.remove("translate-x-0");
  if (backdrop) backdrop.classList.add("hidden");
}

// --------------------
// profile boot
// --------------------
async function ensureProfileRow() {
  const { data: sess } = await sb.auth.getSession();
  const user = sess?.session?.user;
  if (!user) return;

  const { data: prof } = await sb
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (prof) return;

  const base =
    (user.email?.split("@")[0] || "user")
      .replace(/[^a-zA-Z0-9_]/g, "")
      .slice(0, 16) || "user";

  await sb.from("profiles").insert({
    id: user.id,
    email: user.email ?? null,
    username: base,
    display_name: user.user_metadata?.full_name || base,
    avatar_url: user.user_metadata?.avatar_url || null,
  }).catch(()=>{});
}

async function loadProfileUI() {
  const { data: sess } = await sb.auth.getSession();
  const user = sess?.session?.user;

  let avatarUrl = user?.user_metadata?.avatar_url || "img/default-avatar.png";
  let display   = user?.user_metadata?.full_name || "Usuário";
  let handle    = "user#0000";

  if (user) {
    const { data } = await sb
      .from("profiles")
      .select("username, display_name, avatar_url, discriminator")
      .eq("id", user.id)
      .maybeSingle();

    if (data) {
      avatarUrl = data.avatar_url || avatarUrl;
      display   = data.display_name || data.username || display;
      handle    = `${data.username ?? "user"}#${data.discriminator ?? "0000"}`;
    }
  }

  if (headerAvatarImg) headerAvatarImg.src = avatarUrl;
  if (avatarEl)        avatarEl.src        = avatarUrl;
  if (displayEl)       displayEl.textContent = display;
  if (handleEl)        handleEl.textContent  = handle;
}

// --------------------
// Badge de notificações
// --------------------
async function loadNotifications() {
  try {
    const { data } = await sb
      .from("v_my_unread_notifications")
      .select("*")
      .maybeSingle();

    const count = data?.unread || 0;
    if (notifBadge) {
      notifBadge.textContent = String(count);
      notifBadge.classList.toggle("hidden", count === 0);
    }
  } catch (e) {
    // silencioso
    console.warn("Erro ao carregar contagem de notificações:", e);
  }
}

// --------------------
// upload avatar
// --------------------
changeAvatar?.addEventListener("click", () => avatarInput?.click());

avatarInput?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  const { data: sess } = await sb.auth.getSession();
  const uid = sess?.session?.user?.id;
  if (!uid) return;

  const ext  = file.name.split(".").pop() || "jpg";
  const path = `avatars/${uid}-${Date.now()}.${ext}`;

  const { error: upErr } = await sb.storage.from("avatars").upload(path, file, { upsert: true });
  if (upErr) { alert("Falha ao enviar avatar."); return; }

  const { data: pub } = sb.storage.from("avatars").getPublicUrl(path);
  const url = pub?.publicUrl;
  if (!url) return;

  await sb.from("profiles").update({ avatar_url: url }).eq("id", uid).catch(()=>{});
  if (headerAvatarImg) headerAvatarImg.src = url;
  if (avatarEl)        avatarEl.src        = url;
});

// --------------------
// eventos UI gerais
// --------------------
headerAvatarBtn?.addEventListener("click", (e) => { e.stopPropagation(); openDrawer(); });
backdrop?.addEventListener("click", closeDrawer);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });

signOutBtn?.addEventListener("click", async () => {
  try {
    await sb.auth.signOut();
  } finally {
    location.href = "login.html";
  }
});

// --------------------
// DROPDOWN DE NOTIFICAÇÕES
// --------------------
function createNotifDropdown() {
  const box = document.createElement("div");
  box.id = "notifDropdown";
  box.className =
    "fixed w-80 rounded-2xl border border-neutral-800 " +
    "bg-neutral-900 shadow-xl z-40 text-xs text-neutral-200";

  box.innerHTML = `
    <div class="flex items-center justify-between px-4 py-6 border-b border-neutral-100">
      <span class="font-semibold tracking-wide">NOTIFICAÇÕES</span>
      <button id="notifCloseBtn" class="text-[11px] text-neutral-400 hover:text-neutral-200">
        Fechar
      </button>
    </div>
    <div id="notifList" class="p-4 space-y-2">
      <p class="text-neutral-500 text-xs">Carregando...</p>
    </div>
  `;

  document.body.appendChild(box);

  const closeBtn = box.querySelector("#notifCloseBtn");
  closeBtn?.addEventListener("click", () => {
    box.classList.add("hidden");
  });

  return box;
}

async function loadNotifList() {
  if (!notifDropdown) return;
  const list = notifDropdown.querySelector("#notifList");
  if (!list) return;

  list.innerHTML = `<p class="text-neutral-500 text-xs">Carregando...</p>`;

  const { data: sess } = await sb.auth.getSession();
  const uid = sess?.session?.user?.id;

  if (!uid) {
    list.innerHTML = `<p class="text-neutral-500 text-xs">Faça login para ver notificações.</p>`;
    return;
  }

  try {
    const { data, error } = await sb
      .from("notifications")
      .select("id, type, payload, created_at, is_read")
      .eq("user_id", uid)
      .eq("is_read", false)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("Erro ao buscar notifications:", error);
      list.innerHTML = `<p class="text-red-400 text-xs">Erro ao carregar notificações.</p>`;
      return;
    }

    const notifs = data || [];
    if (notifs.length === 0) {
      list.innerHTML = `<p class="text-neutral-500 text-xs">Nenhuma notificação por aqui ainda.</p>`;
      return;
    }

    list.innerHTML = "";

    notifs.forEach((n) => {
      if (n.type === "friend_request") {
        const item = renderFriendRequestNotification(n);
        list.appendChild(item);
      } else {
        const item = document.createElement("div");
        item.className =
          "rounded-xl border border-neutral-800 px-3 py-2 text-xs text-neutral-300";
        item.textContent = "Nova notificação.";
        list.appendChild(item);
      }
    });
  } catch (e) {
    console.error(e);
    list.innerHTML = `<p class="text-red-400 text-xs">Erro inesperado ao carregar notificações.</p>`;
  }
}

function renderFriendRequestNotification(n) {
  const payload = n.payload || {};
  const name =
    payload.from_display_name ||
    payload.from_username ||
    "Alguém";

  const wrapper = document.createElement("div");
  wrapper.className =
    "rounded-xl border border-neutral-800 px-3 py-3 flex items-center justify-between gap-3";

  const text = document.createElement("div");
  text.className = "text-xs";
  text.textContent = `${name} enviou um pedido de amizade!`;

  const btns = document.createElement("div");
  btns.className = "flex gap-2";

  const acceptBtn = document.createElement("button");
  acceptBtn.className =
    "px-2 py-1 rounded-lg text-[11px] bg-[var(--accent)] text-black font-semibold hover:opacity-90";
  acceptBtn.textContent = "Aceitar";

  const declineBtn = document.createElement("button");
  declineBtn.className =
    "px-2 py-1 rounded-lg text-[11px] border border-neutral-700 text-neutral-300 hover:bg-neutral-900";
  declineBtn.textContent = "Recusar";

  btns.appendChild(acceptBtn);
  btns.appendChild(declineBtn);

  wrapper.appendChild(text);
  wrapper.appendChild(btns);

  acceptBtn.addEventListener("click", () =>
    handleFriendRequestNotification(n, "accept", wrapper)
  );
  declineBtn.addEventListener("click", () =>
    handleFriendRequestNotification(n, "decline", wrapper)
  );

  return wrapper;
}

async function handleFriendRequestNotification(notif, action, itemEl) {
  const payload = notif.payload || {};
  const fromId = payload.from_user_id;

  const { data: sess } = await sb.auth.getSession();
  const myId = sess?.session?.user?.id;
  if (!myId || !fromId) return;

  try {
    if (action === "accept") {
      await sb.from("friends").upsert([
        { user_id: myId,  friend_id: fromId },
        { user_id: fromId, friend_id: myId },
      ]);
    }

    await sb
      .from("friend_requests")
      .delete()
      .eq("sender_id", fromId)
      .eq("receiver_id", myId);

    await sb
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notif.id);

    itemEl?.remove();

    await loadNotifications();

    if (notifDropdown) {
      const list = notifDropdown.querySelector("#notifList");
      if (list && list.children.length === 0) {
        list.innerHTML = `<p class="text-neutral-500 text-xs">Nenhuma notificação por aqui ainda.</p>`;
      }
    }
  } catch (e) {
    console.error("Erro ao processar friend_request:", e);
  }
}

bellBtn?.addEventListener("click", async (e) => {
  e.stopPropagation();

  if (!notifDropdown) {
    notifDropdown = createNotifDropdown();
  }

  const isHidden = notifDropdown.classList.contains("hidden");

  if (isHidden) {
    notifDropdown.classList.remove("hidden");
    await loadNotifList();

    const rect = bellBtn.getBoundingClientRect();
    const dropdownWidth = 320; 

    notifDropdown.style.top  = `${rect.bottom + 8}px`;         
    notifDropdown.style.left = `${rect.right - dropdownWidth}px`; 
  } else {

    notifDropdown.classList.add("hidden");
  }
});




document.addEventListener("click", (e) => {
  if (!notifDropdown || notifDropdown.classList.contains("hidden")) return;
  if (bellBtn && bellBtn.contains(e.target)) return;
  if (notifDropdown.contains(e.target)) return;
  notifDropdown.classList.add("hidden");
});

// --------------------
// Navegação da gaveta
// --------------------
const pageMap = {
  projects: "meus-projetos.html",
  favorites: "favoritos.html",
  profile: "perfil.html",
  groups: "grupos.html",
  settings: "configuracoes.html",
  help: "ajuda.html"
};

document.querySelectorAll("#profileDrawer [data-tab]").forEach(btn => {
  btn.addEventListener("click", async () => {
    const dest = pageMap[btn.dataset.tab];
    if (!dest) return;

 
    const { data } = await sb.auth.getSession();
    if (!data?.session) {
      window.location.href = `login.html?next=${dest}`;
      return;
    }

  
    window.location.href = dest;
  });
});

const activeTab = Object.entries(pageMap)
  .find(([key, file]) => location.pathname.endsWith(file))?.[0];
if (activeTab) {
  document
    .querySelector(`#profileDrawer [data-tab="${activeTab}"]`)
    ?.classList.add("text-[var(--accent)]");
}

// --------------------
// init
// --------------------
async function init() {
  await ensureProfileRow();
  await loadProfileUI();
  await loadNotifications();
}

sb.auth.onAuthStateChange((_event, _session) => {
  init();
});

init();
window.addEventListener("focus", loadNotifications);
