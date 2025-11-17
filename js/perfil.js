import { sb } from "./auth.js";

const myFriendCodeEl    = document.getElementById("myFriendCode");
const copyCodeBtn       = document.getElementById("copyFriendCode");
const friendCodeStatus  = document.getElementById("friendCodeStatus");

const inputCode         = document.getElementById("friendCodeInput");
const sendBtn           = document.getElementById("sendFriendRequest");
const requestStatus     = document.getElementById("friendRequestStatus");

const friendsCountEl    = document.getElementById("friendsCount");
const friendsPreview    = document.getElementById("friendsPreview");
const openFriendsBtn    = document.getElementById("openFriendsList");
const friendsPanel      = document.getElementById("friendsPanel");
const friendsListEl     = document.getElementById("friendsList");
const closeFriendsBtn   = document.getElementById("closeFriendsPanel");

const viewPublicProfileBtn = document.getElementById("viewPublicProfileBtn");

let currentProfile = null;   
let friendsCache   = []; 

// -----------------------------
// helpers
// -----------------------------
function shortText(text, max = 32) {
  if (!text) return "";
  const t = String(text).trim();
  if (t.length <= max) return t;
  return t.slice(0, max - 1) + "…";
}

function setStatus(el, msg, type = "info") {
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("text-red-400", "text-green-400");
  if (type === "error") el.classList.add("text-red-400");
  else if (type === "success") el.classList.add("text-green-400");
}

function parseFriendCode(code) {
  if (!code) return null;
  const trimmed = code.trim();
  const parts = trimmed.split("#");
  if (parts.length !== 2) return null;
  const username = parts[0].trim();
  const disc     = parts[1].trim();
  if (!username || !disc) return null;
  return { username, discriminator: disc };
}

function openFriendProfile(friendId) {
  if (!friendId) return;
  window.location.href = `perfil-publico.html?id=${encodeURIComponent(friendId)}`;
}

// -----------------------------
// Meu profile (código de amigo)
// -----------------------------
async function loadMyProfile() {
  const { data: sess } = await sb.auth.getSession();
  const user = sess?.session?.user;
  if (!user) {
    if (myFriendCodeEl) myFriendCodeEl.textContent = "Não logado";
    return;
  }

  const { data: profile, error } = await sb
    .from("profiles")
    .select("id, username, discriminator, display_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    console.error("Erro ao carregar profile:", error);
    if (myFriendCodeEl) myFriendCodeEl.textContent = "erro";
    return;
  }

  currentProfile = profile;

  const code = `${profile.username ?? "user"}#${profile.discriminator ?? "0000"}`;
  if (myFriendCodeEl) myFriendCodeEl.textContent = code;

  if (viewPublicProfileBtn) {
    viewPublicProfileBtn.classList.remove("hidden");

    viewPublicProfileBtn.href = `perfil-publico.html?id=${encodeURIComponent(profile.id)}`;

    viewPublicProfileBtn.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.href = `perfil-publico.html?id=${encodeURIComponent(profile.id)}`;
    });
  }
}

// -----------------------------
// Carregar amigos do usuário
// -----------------------------
async function loadFriends() {
  const { data: sess } = await sb.auth.getSession();
  const uid = sess?.session?.user?.id;
  if (!uid) {
    if (friendsCountEl) friendsCountEl.textContent = "0";
    if (friendsPreview) friendsPreview.innerHTML = "";
    friendsCache = [];
    return;
  }

  const { data: rows, error } = await sb
    .from("friends")
    .select("friend_id")
    .eq("user_id", uid);

  if (error) {
    console.error("Erro ao buscar amigos:", error);
    if (friendsCountEl) friendsCountEl.textContent = "0";
    friendsCache = [];
    return;
  }

  const friendIds = (rows || []).map(r => r.friend_id);
  if (friendsCountEl) friendsCountEl.textContent = String(friendIds.length);

  if (!friendIds.length) {
    if (friendsPreview) friendsPreview.innerHTML = "";
    friendsCache = [];
    return;
  }

  const { data: profiles, error: pErr } = await sb
    .from("profiles")
    .select("id, username, discriminator, display_name, avatar_url")
    .in("id", friendIds);

  if (pErr) {
    console.error("Erro ao carregar perfis de amigos:", pErr);
    friendsCache = [];
    return;
  }

  friendsCache = profiles || [];
  renderFriendsPreview();
}

// -----------------------------
// Preview de amigos (bolinhas)
// -----------------------------
function renderFriendsPreview() {
  if (!friendsPreview || !friendsCountEl) return;

  const total = friendsCache.length;
  friendsCountEl.textContent = total.toString();

  friendsPreview.innerHTML = "";

  if (total === 0) {
    const span = document.createElement("span");
    span.className = "text-xs text-neutral-400";
    span.textContent = "Você ainda não tem amigos.";
    friendsPreview.appendChild(span);
    return;
  }

  friendsCache.slice(0, 6).forEach(friend => {
    const item = document.createElement("button");
    item.type = "button";
    item.className =
      "relative group flex items-center justify-center h-12 w-12 rounded-full " +
      "bg-neutral-900 border border-neutral-800 hover:border-[var(--accent)] overflow-hidden";

    const avatar = document.createElement("img");
    avatar.src = friend.avatar_url || "img/default-avatar.png";
    avatar.alt = friend.display_name || friend.username || "amigo";
    avatar.className = "h-full w-full object-cover";

    item.appendChild(avatar);

    const tooltip = document.createElement("div");
    tooltip.className =
      "absolute bottom-full mb-2 px-2 py-1 rounded bg-black text-white text-xs " +
      "opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap";
    tooltip.textContent =
      friend.display_name || friend.username || "Usuário";

    item.appendChild(tooltip);

    item.addEventListener("click", () => openFriendProfile(friend.id));

    friendsPreview.appendChild(item);
  });
}

// -----------------------------
// Painel "Ver todos" (lista completa)
// -----------------------------
function openFriendsPanel() {
  if (!friendsPanel || !friendsListEl) return;

  friendsPanel.classList.remove("hidden");
  friendsListEl.innerHTML = "";

  if (!friendsCache.length) {
    const p = document.createElement("p");
    p.className = "text-sm text-neutral-400";
    p.textContent = "Você ainda não tem amigos adicionados.";
    friendsListEl.appendChild(p);
    return;
  }

  friendsCache.forEach(fr => {
    const row = document.createElement("button");
    row.type = "button";
    row.className =
      "w-full flex items-center gap-3 px-3 py-2 rounded-lg " +
      "hover:bg-neutral-900 border border-transparent hover:border-[var(--accent)] text-left";

    const img = document.createElement("img");
    img.src = fr.avatar_url || "img/default-avatar.png";
    img.alt = fr.display_name || fr.username || "Amigo";
    img.className = "w-9 h-9 rounded-full object-cover flex-shrink-0";

    const textBox = document.createElement("div");
    textBox.className = "flex-1 min-w-0";

    const name = document.createElement("div");
    name.className = "text-sm font-medium truncate";
    name.textContent =
      shortText(fr.display_name || fr.username || "Usuário", 32);

    const userTag = document.createElement("div");
    userTag.className = "text-xs text-neutral-400 truncate";
    userTag.textContent = fr.username
      ? `${fr.username}#${fr.discriminator ?? "0000"}`
      : "";

    textBox.appendChild(name);
    textBox.appendChild(userTag);

    row.appendChild(img);
    row.appendChild(textBox);

    row.addEventListener("click", () => openFriendProfile(fr.id));

    friendsListEl.appendChild(row);
  });
}

function closeFriendsPanelFn() {
  if (!friendsPanel) return;
  friendsPanel.classList.add("hidden");
}

openFriendsBtn?.addEventListener("click", openFriendsPanel);
closeFriendsBtn?.addEventListener("click", closeFriendsPanelFn);

// -----------------------------
// Copiar código de amigo
// -----------------------------
copyCodeBtn?.addEventListener("click", async () => {
  const text = myFriendCodeEl?.textContent?.trim();
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    setStatus(friendCodeStatus, "Código copiado para a área de transferência.", "success");
  } catch {
    setStatus(friendCodeStatus, "Não foi possível copiar. Copie manualmente.", "error");
  }
});

// -----------------------------
// Enviar pedido de amizade
// -----------------------------
sendBtn?.addEventListener("click", async () => {
  setStatus(requestStatus, "Enviando pedido de amizade...");

  const raw    = inputCode?.value || "";
  const parsed = parseFriendCode(raw);

  if (!parsed) {
    setStatus(requestStatus, "Formato inválido. Use algo como nome#0000.", "error");
    return;
  }

  const { data: sess } = await sb.auth.getSession();
  const uid = sess?.session?.user?.id;
  if (!uid) {
    setStatus(requestStatus, "Sessão expirada. Faça login novamente.", "error");
    return;
  }

  if (!currentProfile) {
    await loadMyProfile();
  }

  if (
    currentProfile &&
    parsed.username === currentProfile.username &&
    parsed.discriminator === currentProfile.discriminator
  ) {
    setStatus(requestStatus, "Você não pode enviar pedido de amizade para você mesmo.", "error");
    return;
  }

  try {
    const { data: target, error: targetErr } = await sb
      .from("profiles")
      .select("id, username, display_name")
      .eq("username", parsed.username)
      .eq("discriminator", parsed.discriminator)
      .maybeSingle();

    if (targetErr || !target) {
      setStatus(requestStatus, "Não encontrei ninguém com esse código.", "error");
      return;
    }

    const { data: alreadyFriends } = await sb
      .from("friends")
      .select("id")
      .or(
        `and(user_id.eq.${uid},friend_id.eq.${target.id}),` +
        `and(user_id.eq.${target.id},friend_id.eq.${uid})`
      )
      .limit(1)
      .maybeSingle();

    if (alreadyFriends) {
      setStatus(requestStatus, "Vocês já são amigos.", "error");
      return;
    }

    await sb
      .from("friend_requests")
      .delete()
      .or(
        `and(sender_id.eq.${uid},receiver_id.eq.${target.id}),` +
        `and(sender_id.eq.${target.id},receiver_id.eq.${uid})`
      );

    const { error: reqErr } = await sb
      .from("friend_requests")
      .insert({
        sender_id: uid,
        receiver_id: target.id
      });

    if (reqErr) {
      console.error("Erro ao criar friend_request:", reqErr);
      setStatus(requestStatus, "Não foi possível enviar o pedido.", "error");
      return;
    }

    try {
      await sb.from("notifications").insert({
        user_id: target.id,
        type: "friend_request",
        payload: {
          from_user_id: uid,
          from_username: currentProfile?.username,
          from_display_name:
            currentProfile?.display_name || currentProfile?.username,
        },
      });
    } catch (e) {
      console.warn("Erro ao criar notificação de friend_request:", e);
    }

    setStatus(requestStatus, "Pedido de amizade enviado!", "success");
    if (inputCode) inputCode.value = "";

  } catch (e) {
    console.error(e);
    setStatus(requestStatus, "Erro inesperado ao enviar pedido.", "error");
  }
});

// -----------------------------
// boot
// -----------------------------
async function initProfile() {
  await loadMyProfile();
  await loadFriends();
}

initProfile();
