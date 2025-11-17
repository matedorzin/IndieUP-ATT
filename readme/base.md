<!doctype html>
<html lang="pt-br">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>IndieUP • Página Interna</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="icon" href="img/favicon.png">
  <style>
    :root { --accent:#2db902; }
    .accent { color: var(--accent); }
    .btn { background: var(--accent); color:#0b0b0b; font-weight:600; border-radius:0.75rem; }
    .btn-outline { border:1px solid var(--accent); color:var(--accent); border-radius:0.75rem; }
  </style>
</head>

<body class="bg-neutral-950 text-neutral-100 min-h-screen flex flex-col">

<!-- HEADER PADRÃO -->
<header class="sticky top-0 z-50 backdrop-blur bg-neutral-950/70 border-b border-neutral-800">
  <nav class="max-w-6xl mx-auto flex items-center justify-between p-4">
    <a href="index.html" class="text-2xl font-extrabold"><span class="accent">indie</span>UP</a>

    <ul class="flex gap-6 text-sm items-center">
      <li><a id="menuHome" href="index.html" class="hover:text-neutral-300">Início</a></li>
      <li><a id="menuJogos" href="jogos.html" class="hover:text-neutral-300">Jogos</a></li>
      <li><a id="menuSobre" href="sobre.html" class="hover:text-neutral-300">Sobre</a></li>
      <li><a id="menuMyProjects" href="meus-projetos.html" class="hover:text-neutral-300">Meus Projetos</a></li>
      <li>
        <a href="cadastrar.html"
           class="px-3 py-2 rounded-lg border border-[var(--accent)] text-[var(--accent)] hover:bg-neutral-900 inline-flex items-center gap-2">
          <span>＋</span><span>Cadastrar meu Jogo</span>
        </a>
      </li>
    </ul>

    <div class="flex items-center gap-3 whitespace-nowrap h-9">
      <button id="addCoinsBtn" type="button" title="Adicionar IndieCoins"
              class="inline-flex items-center gap-2 h-9 pl-2 pr-3 rounded-lg border
                     border-[var(--accent)] text-[var(--accent)] hover:bg-neutral-900 transition">
        <span aria-hidden="true">🪙</span>
        <span id="coins" class="text-sm font-semibold leading-none">–</span>
        <span aria-hidden="true" class="text-sm font-semibold leading-none">＋</span>
      </button>

      <button id="bellBtn" type="button"
              class="relative h-9 w-9 grid place-items-center rounded-full border border-neutral-700 shrink-0 hover:bg-neutral-900">
        <span>🔔</span>
        <span id="notifBadge"
              class="absolute -top-1 -right-1 min-w-[1.25rem] h-5 px-1 grid place-items-center text-xs
                     rounded-full bg-red-500 text-white hidden">0</span>
      </button>

      <button id="headerAvatarBtn" type="button"
              class="h-9 w-9 rounded-full overflow-hidden border border-neutral-700 shrink-0 hover:ring-2 hover:ring-[var(--accent)]">
        <img id="headerAvatarImg" src="img/default-avatar.png" alt="perfil"
             class="w-full h-full object-cover">
      </button>
    </div>
  </nav>
</header>

<main class="max-w-6xl mx-auto flex-1 px-4 py-12">
  <h1 class="text-3xl font-bold mb-6 accent">Título da Página</h1>
  <p class="text-neutral-300">
    Este é o conteúdo padrão. Substitua pelo conteúdo específico de cada página.
  </p>
</main>

<!-- FOOTER -->
<footer class="border-t border-neutral-800 mt-16">
  <div class="max-w-6xl mx-auto p-6 text-sm text-neutral-400">
    © <span id="year"></span> IndieUP — Todos os direitos reservados.
  </div>
</footer>

<div id="profileBackdrop" class="fixed inset-0 bg-black/50 hidden z-40 transition-opacity duration-300"></div>

<aside id="profileDrawer"
       class="fixed top-0 right-0 h-full w-[320px] max-w-[86vw]
              bg-neutral-900 border-l border-neutral-800
              transform translate-x-full transition-transform duration-300
              z-50">
  <div class="p-4 border-b border-neutral-800 flex items-center gap-3">
    <img id="avatar" src="img/default-avatar.png" alt="avatar"
         class="w-12 h-12 rounded-full bg-neutral-800 object-cover">
    <div class="text-sm">
      <div id="displayName" class="font-semibold">Usuário</div>
      <div id="handle" class="text-neutral-400">@user#0000</div>
    </div>
    <input id="avatarFile" type="file" accept="image/*" class="hidden">
    <button id="changeAvatar" class="ml-auto text-xs underline">Trocar foto</button>
  </div>

  <nav class="p-2 text-sm">
    <button class="w-full text-left px-3 py-2 rounded hover:bg-neutral-800" data-tab="projects">Meus Projetos</button>
    <button class="w-full text-left px-3 py-2 rounded hover:bg-neutral-800" data-tab="favorites">Favoritos</button>
    <button class="w-full text-left px-3 py-2 rounded hover:bg-neutral-800" data-tab="profile">Perfil</button>
    <button class="w-full text-left px-3 py-2 rounded hover:bg-neutral-800" data-tab="groups">Grupos</button>
    <button class="w-full text-left px-3 py-2 rounded hover:bg-neutral-800" data-tab="settings">Configurações</button>
    <button class="w-full text-left px-3 py-2 rounded hover:bg-neutral-800" data-tab="help">Ajuda</button>
    <button id="signOut" class="w-full text-left px-3 py-2 rounded hover:bg-neutral-800 text-red-400">Sign out</button>
  </nav>

  <div id="drawerContent" class="p-4 text-sm border-t border-neutral-800 h-[55%] overflow-y-auto"></div>
</aside>

<!-- SCRIPTS PADRÃO -->
<script type="module">
  import { setupAuthHeader } from "./js/auth.js";
  import "./js/app.js";
  import "./js/profile.js";

  setupAuthHeader();
  document.getElementById("year")?.append(new Date().getFullYear());

  const here = location.pathname.split("/").pop();
  document.querySelectorAll("header a[href]").forEach(a => {
    if (a.getAttribute("href") === here) a.classList.add("accent");
  });
</script>
</body>
</html>
