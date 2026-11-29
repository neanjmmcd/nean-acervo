/* O que fazer com os arquivos: chat, mostrar para todos, diário, playlist */

import { ID, ICONES, esc, semExt, t } from "./constantes.js";

const { DialogV2 } = foundry.applications.api;
const mostrarNome = () => game.settings.get(ID, "mostrarNome");

/* ---------- destinatários ---------- */

/** destino = { modo: "todos" | "mestre" | "escolher", usuarios: [ids] } */
export function destinatarios(destino) {
  if (destino?.modo === "mestre") return game.users.filter(u => u.isGM).map(u => u.id);
  if (destino?.modo === "escolher") return [...new Set([...(destino.usuarios ?? []), game.user.id])];
  return [];
}

export async function escolherJogadores(atuais = []) {
  const outros = game.users.filter(u => u.id !== game.user.id);
  if (!outros.length) { ui.notifications.warn(t("Aviso.SemJogadores")); return null; }
  const linhas = outros.map(u => `<label class="nean-acervo-usuario"><input type="checkbox" name="${u.id}" ${atuais.includes(u.id) ? "checked" : ""}>
    <span class="nean-acervo-cor" style="background:${esc(u.color?.css ?? u.color)}"></span>${esc(u.name)}${u.active ? "" : ` <em>(${t("Offline")})</em>`}</label>`).join("");
  const r = await DialogV2.input({
    window: { title: t("Destino.Escolher"), icon: "fa-solid fa-users" },
    content: `<div class="nean-acervo-usuarios">${linhas}</div>`,
    ok: { label: t("Confirmar"), icon: "fa-solid fa-check" }
  });
  if (!r) return null;
  return Object.entries(r).filter(([, v]) => v).map(([k]) => k);
}

/* ---------- chat ---------- */

export function htmlMidia(url, e) {
  const nome = esc(e.nome);
  const legenda = mostrarNome() ? `<figcaption>${nome}</figcaption>` : "";
  const src = esc(url);
  switch (e.tipo) {
    case "imagem":
      return `<figure class="nean-acervo-figura"><img class="nean-acervo-img" src="${src}" alt="" data-titulo="${mostrarNome() ? nome : ""}">${legenda}</figure>`;
    case "video":
      return `<figure class="nean-acervo-figura"><video class="nean-acervo-video" src="${src}" controls></video>${legenda}</figure>`;
    case "audio":
      return `<figure class="nean-acervo-figura nean-acervo-som"><audio src="${src}" controls></audio>${legenda}</figure>`;
    default:
      return `<a class="nean-acervo-arquivo" href="${src}" target="_blank" rel="noopener"><i class="${ICONES[e.tipo] ?? ICONES.outro}"></i> ${nome}</a>`;
  }
}

/** itens = [{ url, entrada }]; manda até 12 por mensagem */
export async function enviarAoChat(itens, destino) {
  const whisper = destinatarios(destino);
  for (let i = 0; i < itens.length; i += 12) {
    const grupo = itens.slice(i, i + 12);
    const varias = grupo.filter(x => x.entrada.tipo === "imagem").length > 1;
    await ChatMessage.implementation.create({
      content: `<div class="nean-acervo-msg${varias ? " nean-acervo-grade" : ""}">${grupo.map(x => htmlMidia(x.url, x.entrada)).join("")}</div>`,
      whisper,
      speaker: { alias: game.user.name }
    });
  }
}

/** Abre a imagem grande (clique numa imagem do chat) */
export function abrirImagem(src, titulo = "") {
  const ImagePopout = foundry.applications.apps.ImagePopout;
  return new ImagePopout({ src, window: { title: titulo }, showTitle: !!titulo }).render({ force: true });
}

/* ---------- mostrar para todos ---------- */

export async function mostrarParaTodos(url, e, destino) {
  const ImagePopout = foundry.applications.apps.ImagePopout;
  const titulo = mostrarNome() ? semExt(e.nome) : "";
  const ip = new ImagePopout({ src: url, window: { title: titulo }, showTitle: !!titulo });
  await ip.render({ force: true });
  const users = destino?.modo === "todos" ? undefined : destinatarios(destino).filter(id => id !== game.user.id);
  if (users && !users.length) return ui.notifications.warn(t("Aviso.NinguemEscolhido"));
  ip.shareImage({ users, title: titulo });
}

/* ---------- diário ---------- */

async function pastaDoModulo(tipo) {
  const nome = "Nean Acervo";
  return game.folders.find(f => f.type === tipo && f.name === nome)
    ?? await Folder.implementation.create({ name: nome, type: tipo });
}

/** Pergunta: diário novo (com nome) ou um que já existe */
export async function perguntarDiario(nomePadrao) {
  const diarios = game.journal.filter(j => j.isOwner).sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
  const opcoes = [`<option value="">${t("Diario.Novo")}</option>`, ...diarios.map(j => `<option value="${j.id}">${esc(j.name)}</option>`)].join("");
  return DialogV2.input({
    window: { title: t("Diario.Titulo"), icon: "fa-solid fa-book-open" },
    content: `<div class="form-group"><label>${t("Diario.Onde")}</label><select name="diario">${opcoes}</select></div>
      <div class="form-group"><label>${t("Diario.Nome")}</label><input type="text" name="nome" value="${esc(nomePadrao)}"></div>
      <p class="hint">${t("Diario.Dica")}</p>`,
    ok: { label: t("Diario.Criar"), icon: "fa-solid fa-book-open" }
  });
}

/** itens = [{ url?, entrada, texto? }] */
export async function criarDiario(itens, { diario, nome }) {
  const paginas = [];
  for (const { url, entrada: e, texto } of itens) {
    const name = semExt(e.nome);
    if (e.tipo === "imagem") paginas.push({ name, type: "image", src: url });
    else if (e.tipo === "video") paginas.push({ name, type: "video", src: url });
    else if (e.tipo === "pdf") paginas.push({ name, type: "pdf", src: url });
    else if (e.tipo === "texto") {
      const md = ["md", "markdown"].includes(e.ext) && globalThis.showdown;
      const content = md ? new showdown.Converter().makeHtml(texto) : `<pre>${esc(texto)}</pre>`;
      paginas.push({ name, type: "text", text: { content } });
    }
  }
  if (!paginas.length) return null;
  let j = diario ? game.journal.get(diario) : null;
  if (j) await j.createEmbeddedDocuments("JournalEntryPage", paginas);
  else {
    const folder = await pastaDoModulo("JournalEntry");
    j = await JournalEntry.implementation.create({ name: nome || paginas[0].name, folder: folder.id, pages: paginas });
  }
  j?.sheet?.render(true);
  return j;
}

/* ---------- playlist ---------- */

async function playlistPadrao() {
  const nome = "Nean Acervo";
  return game.playlists.find(p => p.name === nome)
    ?? await Playlist.implementation.create({ name: nome, mode: CONST.PLAYLIST_MODES.DISABLED, channel: "music" });
}

async function somNaPlaylist(playlist, url, e) {
  return playlist.sounds.find(s => s.path === url)
    ?? (await playlist.createEmbeddedDocuments("PlaylistSound", [{ name: semExt(e.nome), path: url, volume: 0.8 }]))[0];
}

/** Toca para todos pela playlist "Nean Acervo" (dá para parar na barra de playlists) */
export async function tocarParaTodos(url, e) {
  const p = await playlistPadrao();
  const som = await somNaPlaylist(p, url, e);
  for (const s of p.sounds) if (s.playing && s.id !== som.id) await s.update({ playing: false });
  await p.playSound(som);
}

export async function perguntarPlaylist() {
  const lista = game.playlists.filter(p => p.isOwner).sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
  const opcoes = [`<option value="">${t("Playlist.Nova")}</option>`, ...lista.map(p => `<option value="${p.id}">${esc(p.name)}</option>`)].join("");
  return DialogV2.input({
    window: { title: t("Playlist.Titulo"), icon: "fa-solid fa-music" },
    content: `<div class="form-group"><label>${t("Playlist.Onde")}</label><select name="playlist">${opcoes}</select></div>
      <div class="form-group"><label>${t("Playlist.Nome")}</label><input type="text" name="nome" value="Nean Acervo"></div>`,
    ok: { label: t("Playlist.Adicionar"), icon: "fa-solid fa-plus" }
  });
}

export async function adicionarPlaylist(itens, { playlist, nome }) {
  let p = playlist ? game.playlists.get(playlist) : game.playlists.find(x => x.name === (nome || "Nean Acervo"));
  p ??= await Playlist.implementation.create({ name: nome || "Nean Acervo", mode: CONST.PLAYLIST_MODES.SEQUENTIAL, channel: "music" });
  for (const { url, entrada } of itens) await somNaPlaylist(p, url, entrada);
  ui.notifications.info(t("Playlist.Pronto", { n: itens.length, nome: p.name }));
  return p;
}
