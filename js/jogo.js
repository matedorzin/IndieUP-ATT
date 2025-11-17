// ===============================
// COMENTÁRIOS – jogo.html
// ===============================
import { sb } from "./auth.js";

const commentInput   = document.getElementById("commentText");
const countLabel     = document.getElementById("commentWordCount");
const commentError   = document.getElementById("commentError");
const submitBtn      = document.getElementById("commentSubmit");
const commentsList   = document.getElementById("commentsList");

const CHAR_LIMIT = 400;

let commentsCurrentGameId  = null;
let commentsCurrentUserId  = null;
let commentsGameOwnerId    = null;

// -----------------------
// helpers
// -----------------------
function countChars(text) {
  return text.length;
}

function resolveGameIdFromUrl() {
  const params = new URLSearchParams(location.search);
  return params.get("id");
}

function updateCounter() {
  if (!commentInput || !countLabel) return;

  const text  = commentInput.value;
  const chars = countChars(text);

  countLabel.textContent = `${chars} / ${CHAR_LIMIT} caracteres`;

  if (chars <= CHAR_LIMIT) {
    countLabel.classList.remove("text-red-400");
    commentError.textContent = "";
  } else {
    countLabel.classList.add("text-red-400");
    commentError.textContent =
      `Você ultrapassou o limite de ${CHAR_LIMIT} caracteres.`;
  }
}

// -----------------------
// contador em tempo real
// -----------------------
function attachCharCounter() {
  if (!commentInput || !countLabel) {
    console.log("[comments] textarea ou label não encontrados");
    return;
  }

  commentInput.addEventListener("input", updateCounter);
  updateCounter();
}

// -----------------------
// ENVIAR COMENTÁRIO
// -----------------------
async function sendComment() {
  if (!commentInput || !submitBtn) return;

  const text  = commentInput.value.trim();
  const chars = countChars(text);

  commentError.textContent = "";

  if (!text.length) {
    commentError.textContent = "O comentário não pode estar vazio.";
    return;
  }

  if (chars > CHAR_LIMIT) {
    commentError.textContent =
      `Você ultrapassou o limite de ${CHAR_LIMIT} caracteres.`;
    return;
  }

  if (!commentsCurrentUserId) {
    commentError.textContent = "Você precisa estar logado para comentar.";
    return;
  }

  if (!commentsCurrentGameId) {
    console.warn("[comments] currentGameId vazio");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Enviando...";

  const { error } = await sb
    .from("comments")
    .insert({
      user_id: commentsCurrentUserId,
      game_id: commentsCurrentGameId,
      content: text,
    });

  if (error) {
    console.error("[comments] erro ao inserir:", error);
    commentError.textContent = "Erro ao enviar comentário.";
    submitBtn.disabled = false;
    submitBtn.textContent = "Enviar comentário";
    return;
  }

  commentInput.value = "";
  updateCounter();
  commentError.textContent = "";
  submitBtn.disabled = false;
  submitBtn.textContent = "Enviar comentário";

  await loadComments();
}

// -----------------------
// APAGAR COMENTÁRIO
// só autor do comentário OU dono do jogo
// -----------------------
async function deleteComment(commentId) {
  if (!commentId || !commentsCurrentUserId) return;

  try {
    const { data: comment, error: cErr } = await sb
      .from("comments")
      .select("id, user_id")
      .eq("id", commentId)
      .maybeSingle();

    if (cErr || !comment) {
      console.error("[comments] erro ao buscar comentário p/ deletar:", cErr);
      return;
    }

    const isAuthor    = comment.user_id === commentsCurrentUserId;
    const isGameOwner = commentsGameOwnerId && commentsGameOwnerId === commentsCurrentUserId;

    if (!isAuthor && !isGameOwner) {
      alert("Você não tem permissão para apagar este comentário.");
      return;
    }

    const ok = confirm("Deseja realmente apagar este comentário?");
    if (!ok) return;

    const { error: delErr } = await sb
      .from("comments")
      .delete()
      .eq("id", commentId);

    if (delErr) {
      console.error("[comments] erro ao deletar comentário:", delErr);
      alert("Não foi possível apagar o comentário agora.");
      return;
    }

    await loadComments();
  } catch (e) {
    console.error("[comments] exceção ao deletar:", e);
  }
}

// -----------------------
// CARREGAR COMENTÁRIOS
// -----------------------
async function loadComments() {
  if (!commentsList || !commentsCurrentGameId) return;

  const { data: comments, error } = await sb
    .from("comments")
    .select("id, content, created_at, user_id")
    .eq("game_id", commentsCurrentGameId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[comments] erro ao carregar comentários:", error);
    return;
  }

  commentsList.innerHTML = "";

  if (!comments || comments.length === 0) {
    const empty = document.createElement("p");
    empty.className = "text-sm text-neutral-500";
    empty.textContent = "Nenhum comentário ainda. Seja o primeiro!";
    commentsList.appendChild(empty);
    return;
  }

  const userIds = [...new Set(comments.map(c => c.user_id).filter(Boolean))];

  let profileMap = {};
  if (userIds.length > 0) {
    const { data: profs, error: pErr } = await sb
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .in("id", userIds);

    if (pErr) {
      console.error("[comments] erro ao carregar perfis:", pErr);
    } else {
      profileMap = Object.fromEntries(
        (profs || []).map(p => [p.id, p])
      );
    }
  }

  comments.forEach((row) => {
    const author      = profileMap[row.user_id] || {};
    const displayName = author.display_name || author.username || "Usuário";
    const handle      = author.username ? `@${author.username}` : "";
    const avatarUrl   = author.avatar_url || "img/default-avatar.png";
    const date        = new Date(row.created_at).toLocaleDateString("pt-BR");

    const canDelete =
      commentsCurrentUserId &&
      (row.user_id === commentsCurrentUserId || commentsGameOwnerId === commentsCurrentUserId);

    const wrapper = document.createElement("div");
    wrapper.className = "flex gap-3";

    const avatarLink = document.createElement("a");
    avatarLink.href = `perfil-publico.html?id=${encodeURIComponent(row.user_id)}`;
    avatarLink.className =
      "w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-neutral-700 hover:ring-2 hover:ring-[var(--accent)]";

    const avatarImg = document.createElement("img");
    avatarImg.src = avatarUrl;
    avatarImg.alt = displayName;
    avatarImg.className = "w-full h-full object-cover";

    avatarLink.appendChild(avatarImg);

    const contentBox = document.createElement("div");
    contentBox.className = "flex-1 min-w-0";

    const headerRow = document.createElement("div");
    headerRow.className = "flex items-center gap-2 text-sm";

    const nameLink = document.createElement("a");
    nameLink.href = `perfil-publico.html?id=${encodeURIComponent(row.user_id)}`;
    nameLink.className = "font-semibold truncate hover:text-[var(--accent)]";
    nameLink.textContent = displayName;

    const meta = document.createElement("span");
    meta.className = "text-xs text-neutral-500 truncate";
    meta.textContent = handle ? `${handle} · ${date}` : date;

    headerRow.appendChild(nameLink);
    headerRow.appendChild(meta);

    if (canDelete) {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className =
        "ml-auto text-xs text-red-400 hover:text-red-300 underline";
      delBtn.textContent = "Apagar";
      delBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        deleteComment(row.id);
      });

      headerRow.appendChild(delBtn);
    }

    const textP = document.createElement("p");
    textP.className =
      "mt-1 text-sm text-neutral-200 whitespace-pre-line break-words";
    textP.textContent = row.content;

    contentBox.appendChild(headerRow);
    contentBox.appendChild(textP);

    wrapper.appendChild(avatarLink);
    wrapper.appendChild(contentBox);

    commentsList.appendChild(wrapper);
  });
}

// -----------------------
// init
// -----------------------
async function initComments() {
  if (!commentInput || !commentsList) {
    console.log("[comments] elementos não encontrados – provavelmente não é jogo.html");
    return;
  }

  commentsCurrentGameId = resolveGameIdFromUrl();
  console.log("[comments] currentGameId:", commentsCurrentGameId);

  if (!commentsCurrentGameId) {
    console.warn("[comments] jogo.html sem ?id= na URL");
    return;
  }

  const { data: sess } = await sb.auth.getSession();
  commentsCurrentUserId = sess?.session?.user?.id || null;

  const { data: game, error: gErr } = await sb
    .from("games")
    .select("id, user_id")
    .eq("id", commentsCurrentGameId)
    .maybeSingle();

  if (gErr) {
    console.error("[comments] erro ao buscar game owner:", gErr);
  } else if (game) {
    commentsGameOwnerId = game.user_id;
  }

  attachCharCounter();

  if (submitBtn) {
    submitBtn.addEventListener("click", (e) => {
      e.preventDefault();
      sendComment();
    });
  }

  await loadComments();
}

initComments();
