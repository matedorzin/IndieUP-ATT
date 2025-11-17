
import { sb } from "./auth.js";

const errorBox   = document.getElementById("publicProfileError");
const avatarEl   = document.getElementById("publicAvatar");
const nameEl     = document.getElementById("publicDisplayName");
const handleEl   = document.getElementById("publicHandle");
const bioEl      = document.getElementById("publicBio");

const gamesGrid  = document.getElementById("publicGamesGrid");
const gamesEmpty = document.getElementById("publicGamesEmpty");


const friendBtn  = document.getElementById("unfriendBtn");

function getProfileIdFromUrl() {
  const params = new URLSearchParams(location.search);
  return params.get("id");
}

// ----------------------------------------------------
// Helper: configura botão no estado "Adicionar amigo"
// ----------------------------------------------------
function setAddFriendState(myId, otherId) {
  if (!friendBtn) return;

  friendBtn.className =
    "px-4 py-2 rounded-lg text-sm font-semibold border border-[var(--accent)] text-[var(--accent)] hover:bg-neutral-900";
  friendBtn.textContent = "+ Adicionar amigo";
  friendBtn.disabled = false;
  friendBtn.classList.remove("hidden");

  friendBtn.onclick = async () => {
    try {
      friendBtn.disabled = true;
      friendBtn.textContent = "Enviando...";

   
      const { data: meProfile } = await sb
        .from("profiles")
        .select("username, display_name")
        .eq("id", myId)
        .maybeSingle();

      const { error: reqErr2 } = await sb
        .from("friend_requests")
        .insert({
          sender_id: myId,
          receiver_id: otherId
        });

      if (reqErr2) {
        console.error("[friendBtn] erro ao criar friend_request:", reqErr2);
        alert("Não foi possível enviar o pedido de amizade.");
        friendBtn.disabled = false;
        friendBtn.textContent = "+ Adicionar amigo";
        return;
      }

 
      try {
        await sb.from("notifications").insert({
          user_id: otherId,
          type: "friend_request",
          payload: {
            from_user_id: myId,
            from_username: meProfile?.username || null,
            from_display_name:
              meProfile?.display_name || meProfile?.username || null,
          },
        });
      } catch (e) {
        console.warn("[friendBtn] erro ao criar notificação:", e);
      }

   
      friendBtn.className =
        "px-4 py-2 rounded-lg text-sm font-semibold border border-neutral-700 text-neutral-400 cursor-default";
      friendBtn.textContent = "Pedido enviado";
      friendBtn.disabled = true;
    } catch (e) {
      console.error("[friendBtn] exceção ao enviar pedido:", e);
      friendBtn.disabled = false;
      friendBtn.textContent = "+ Adicionar amigo";
    }
  };
}

// ----------------------------------------------------
// Configura botão de amizade conforme o estado atual
// ----------------------------------------------------
async function setupFriendButton(me, profile) {
  if (!friendBtn) return;

  // esconde por padrão
  friendBtn.classList.add("hidden");
  friendBtn.disabled = false;
  friendBtn.onclick = null;


  if (!me || me.id === profile.id) return;

  const myId    = me.id;
  const otherId = profile.id;


  const { data: fr, error: frErr } = await sb
    .from("friends")
    .select("id")
    .or(
      `and(user_id.eq.${myId},friend_id.eq.${otherId}),` +
      `and(user_id.eq.${otherId},friend_id.eq.${myId})`
    )
    .limit(1)
    .maybeSingle();

  if (frErr) {
    console.error("[friendBtn] erro ao checar friends:", frErr);
  }

  if (fr) {

    friendBtn.className =
      "px-4 py-2 rounded-lg text-sm font-semibold border border-red-500 text-red-400 hover:bg-red-500/10";
    friendBtn.textContent = "Remover amigo";
    friendBtn.classList.remove("hidden");

    friendBtn.onclick = async () => {
      const ok = confirm("Tem certeza que deseja remover este amigo?");
      if (!ok) return;

      try {
        friendBtn.disabled = true;
        friendBtn.textContent = "Removendo...";


        const { error: delErr } = await sb
          .from("friends")
          .delete()
          .or(
            `and(user_id.eq.${myId},friend_id.eq.${otherId}),` +
            `and(user_id.eq.${otherId},friend_id.eq.${myId})`
          );

        if (delErr) {
          console.error("[friendBtn] erro ao desfazer amizade:", delErr);
          alert("Não foi possível desfazer amizade agora.");
          friendBtn.disabled = false;
          friendBtn.textContent = "Remover amigo";
          return;
        }


        await sb
          .from("friend_requests")
          .delete()
          .or(
            `and(sender_id.eq.${myId},receiver_id.eq.${otherId}),` +
            `and(sender_id.eq.${otherId},receiver_id.eq.${myId})`
          );

   
        setAddFriendState(myId, otherId);
      } catch (e) {
        console.error("[friendBtn] exceção ao desfazer amizade:", e);
        friendBtn.disabled = false;
        friendBtn.textContent = "Remover amigo";
      }
    };

    return;
  }

 
  const { data: req, error: reqErr } = await sb
    .from("friend_requests")
    .select("id, sender_id, receiver_id")
    .or(
      `and(sender_id.eq.${myId},receiver_id.eq.${otherId}),` +
      `and(sender_id.eq.${otherId},receiver_id.eq.${myId})`
    )
    .limit(1)
    .maybeSingle();

  if (reqErr) {
    console.error("[friendBtn] erro ao checar friend_requests:", reqErr);
  }

  if (req) {
 
    friendBtn.className =
      "px-4 py-2 rounded-lg text-sm font-semibold border border-neutral-700 text-neutral-400 cursor-default";
    friendBtn.textContent = "Pedido de amizade pendente";
    friendBtn.disabled = true;
    friendBtn.classList.remove("hidden");
    return;
  }


  setAddFriendState(myId, otherId);
}

// ----------------------------------------------------
// Carregar perfil + jogos
// ----------------------------------------------------
async function loadProfileAndGames() {
  const profileId = getProfileIdFromUrl();

  if (!profileId) {
    errorBox?.classList.remove("hidden");
    return;
  }

  try {

    const { data: profile, error } = await sb
      .from("profiles")
      .select("id, display_name, username, discriminator, avatar_url, bio")
      .eq("id", profileId)
      .maybeSingle();

    if (error || !profile) {
      console.error("Erro ao carregar perfil público:", error);
      errorBox?.classList.remove("hidden");
      return;
    }

    avatarEl.src = profile.avatar_url || "img/default-avatar.png";
    nameEl.textContent = profile.display_name || profile.username || "Usuário";
    handleEl.textContent = profile.username
      ? `${profile.username}#${profile.discriminator ?? "0000"}`
      : "";
    bioEl.textContent = profile.bio || "";


    const { data: games, error: gameErr } = await sb
      .from("games")
      .select("id, title, short_description, cover_url, created_at")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false });

    if (gameErr) {
      console.error("Erro ao carregar jogos do usuário:", gameErr);
    }

    const list = games || [];
    if (list.length === 0) {
      gamesEmpty?.classList.remove("hidden");
    } else {
      gamesEmpty?.classList.add("hidden");
      gamesGrid.innerHTML = "";
      list.forEach(game => {
        const card = document.createElement("article");
        card.className =
          "rounded-2xl bg-neutral-900 border border-neutral-800 overflow-hidden flex flex-col";

        card.innerHTML = `
          <a href="jogo.html?id=${game.id}" class="block flex-1">
            <div class="w-full h-40 bg-neutral-900 border-b border-neutral-800 overflow-hidden">
              ${
                game.cover_url
                  ? `<img src="${game.cover_url}" class="w-full h-full object-cover">`
                  : `<div class="w-full h-full grid place-items-center text-xs text-neutral-500">Sem banner</div>`
              }
            </div>
            <div class="p-3">
              <h3 class="text-sm font-semibold line-clamp-1">${game.title}</h3>
              <p class="text-xs text-neutral-400 line-clamp-2 mt-1">
                ${game.short_description || "Sem descrição ainda."}
              </p>
            </div>
          </a>
        `;
        gamesGrid.appendChild(card);
      });
    }


    const { data: sess } = await sb.auth.getSession();
    const me = sess?.session?.user || null;

    await setupFriendButton(me, profile);

  } catch (e) {
    console.error(e);
    errorBox?.classList.remove("hidden");
  }
}

loadProfileAndGames();
