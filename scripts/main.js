/*
 * Nean Acervo — navegue por pastas de mídia do computador ou do servidor e envie para a mesa já reduzido.
 * Por NeaN World. Uso livre; venda proibida (veja LICENSE).
 */

import { ID, podeUsar, t } from "./constantes.js";
import { JanelaAcervo } from "./janela.js";
import { abrirImagem, enviarAoChat } from "./acoes.js";
import { arrasto, enviarArquivo, prepararMidia, reduzirImagem } from "./midia.js";
import { criarFonte, registrarRecentes } from "./fontes.js";
import { analisarLink, descobrirTipo, linksDoEvento, urlDoItem } from "./links.js";
import { db } from "./db.js";
import { JanelaDrive } from "./configdrive.js";
import { ManualAcervo } from "./manual.js";
import { converterParaOgg } from "./audio.js";

const { ApplicationV2 } = foundry.applications.api;

/** Botão nas configurações do módulo: só abre a janela */
class AbrirAcervo extends ApplicationV2 {
  render() { JanelaAcervo.abrir(); return this; }
}

/** Botão nas configurações: manual (todos) */
class AbrirManual extends ApplicationV2 {
  render() { ManualAcervo.abrir(); return this; }
}

/** Botão nas configurações (só o mestre): chave do Google Drive */
class AbrirDrive extends ApplicationV2 {
  render() { JanelaDrive.abrir(); return this; }
}

/** Botão nas configurações: apaga as miniaturas guardadas neste computador */
class LimparMiniaturas extends ApplicationV2 {
  render() {
    db.limpar("miniaturas").then(() => ui.notifications.info(t("Config.limparMiniaturas.Pronto")));
    return this;
  }
}

Hooks.once("init", () => {
  const mundo = (chave, type, padrao, extra = {}) => game.settings.register(ID, chave, {
    name: `NEAN_ACERVO.Config.${chave}.nome`, hint: `NEAN_ACERVO.Config.${chave}.dica`,
    scope: "world", config: true, type, default: padrao, ...extra
  });
  const cliente = (chave, type, padrao) => game.settings.register(ID, chave, { scope: "client", config: false, type, default: padrao });

  game.settings.registerMenu(ID, "abrir", {
    name: "NEAN_ACERVO.Config.abrir.nome", label: "NEAN_ACERVO.Config.abrir.botao", hint: "NEAN_ACERVO.Config.abrir.dica",
    icon: "fa-solid fa-photo-film", type: AbrirAcervo, restricted: false
  });
  game.settings.registerMenu(ID, "manual", {
    name: "NEAN_ACERVO.Config.manual.nome", label: "NEAN_ACERVO.Config.manual.botao", hint: "NEAN_ACERVO.Config.manual.dica",
    icon: "fa-solid fa-book-open", type: AbrirManual, restricted: false
  });
  game.settings.registerMenu(ID, "drive", {
    name: "NEAN_ACERVO.Config.drive.nome", label: "NEAN_ACERVO.Config.drive.botao", hint: "NEAN_ACERVO.Config.drive.dica",
    icon: "fa-brands fa-google-drive", type: AbrirDrive, restricted: true
  });
  game.settings.registerMenu(ID, "limparMiniaturas", {
    name: "NEAN_ACERVO.Config.limparMiniaturas.nome", label: "NEAN_ACERVO.Config.limparMiniaturas.botao",
    hint: "NEAN_ACERVO.Config.limparMiniaturas.dica", icon: "fa-solid fa-broom", type: LimparMiniaturas, restricted: false
  });

  mundo("colarNoChat", Boolean, true);
  mundo("qualidadeChat", String, "leve", {
    choices: { leve: "NEAN_ACERVO.Qualidade.leve", boa: "NEAN_ACERVO.Qualidade.boa", original: "NEAN_ACERVO.Qualidade.original" }
  });
  mundo("mostrarNome", Boolean, false);
  mundo("imagensClicaveis", Boolean, true);
  mundo("jogadores", Boolean, false);
  mundo("pastaEnvio", String, "");
  game.settings.register(ID, "mostrarOutros", {
    name: "NEAN_ACERVO.Config.mostrarOutros.nome", hint: "NEAN_ACERVO.Config.mostrarOutros.dica",
    scope: "client", config: true, type: Boolean, default: false
  });

  cliente("vista", String, "grade");
  cliente("ordem", String, "nome");
  cliente("ordemInversa", Boolean, false);
  cliente("filtro", String, "");
  cliente("buscaSub", Boolean, false);
  cliente("qualidade", String, "leve");
  cliente("ultimaAba", String, "");
  // Chave do Google Drive: só neste navegador (as configurações do mundo podem ser lidas por todos)
  cliente("chaveGoogle", String, "");

  game.keybindings.register(ID, "abrir", {
    name: "NEAN_ACERVO.Atalho", editable: [],
    onDown: () => { if (podeUsar()) JanelaAcervo.abrir(); return true; }
  });
});

/* Botão na barra de controles da cena (grupo dos tokens) */
Hooks.on("getSceneControlButtons", controls => {
  const tok = controls.tokens;
  if (!tok || !podeUsar()) return;
  tok.tools[ID] = {
    name: ID,
    title: "NEAN_ACERVO.Titulo",
    icon: "fa-solid fa-photo-film",
    order: Object.keys(tok.tools).length,
    button: true,
    visible: true,
    onChange: () => JanelaAcervo.abrir()
  };
});

/* Botão no topo da aba Diários */
Hooks.on("renderJournalDirectory", (_app, html) => {
  if (!podeUsar()) return;
  const el = html instanceof HTMLElement ? html : html?.[0];
  const alvo = el?.querySelector(".header-actions");
  if (!alvo || alvo.querySelector(".nean-acervo-abrir")) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "nean-acervo-abrir";
  b.innerHTML = `<i class="fa-solid fa-photo-film"></i> ${t("Titulo")}`;
  b.addEventListener("click", () => JanelaAcervo.abrir());
  alvo.append(b);
});

/* Imagens do chat: clique abre grande */
Hooks.on("renderChatMessageHTML", (_msg, html) => {
  const todas = game.settings.get(ID, "imagensClicaveis");
  const seletor = todas ? ".nean-acervo-img, .message-content img" : ".nean-acervo-img";
  for (const img of html.querySelectorAll?.(seletor) ?? []) {
    if (img.closest("a, button") || img.dataset.neanAcervo) continue;
    img.dataset.neanAcervo = "1";
    img.classList.add("nean-acervo-clicavel");
    img.addEventListener("click", ev => {
      ev.preventDefault();
      abrirImagem(img.getAttribute("src"), img.dataset.titulo || "");
    });
  }
});

/* Colar ou arrastar imagem direto na caixa do chat: reduz, envia e posta */
async function postarImagens(files) {
  if (!game.user.can("FILES_UPLOAD")) return ui.notifications.warn(t("Erro.SemPermissao"));
  const q = game.settings.get(ID, "qualidadeChat");
  const aviso = ui.notifications.info(t("Status.EnviandoChat", { n: files.length }), { permanent: true });
  try {
    const itens = [];
    for (const original of files) {
      const reduzida = await reduzirImagem(original, q);
      const url = await enviarArquivo(reduzida, { tipo: "imagem", sufixo: reduzida !== original ? `-${q}` : "" });
      itens.push({ url, entrada: { nome: original.name, tipo: "imagem" } });
    }
    await enviarAoChat(itens, { modo: "todos" });
    registrarRecentes(itens);
  } catch (err) {
    console.error("Nean Acervo |", err);
    ui.notifications.error(t("Erro.Geral", { msg: err.message }));
  } finally {
    if (aviso) ui.notifications.remove(aviso);
  }
}

/* ---------- arrastar da janela do acervo ---------- */

/** Prepara o arquivo arrastado (reduz/converte/envia) e devolve { url, entrada } ou null */
async function prepararArrastado() {
  const a = arrasto.atual;
  if (!a) return null;
  a.emUso = true;
  const aviso = ui.notifications.info(t("Status.Preparando", { i: 1, n: 1 }), { permanent: true });
  try {
    const url = await prepararMidia(a.fonte, a.entrada, a.qualidade);
    const pronto = { url, entrada: a.entrada };
    if (a.fonte.tipo !== "recentes") registrarRecentes([pronto]);
    return pronto;
  } catch (err) {
    console.error("Nean Acervo |", err);
    ui.notifications.error(t("Erro.Geral", { msg: err.message }));
    return null;
  } finally {
    ui.notifications.remove(aviso);
    if (arrasto.atual === a) arrasto.atual = null;
  }
}

/* Na cena: imagem ou vídeo vira tile; som vira som ambiente */
Hooks.on("dropCanvasData", (canvas, data, event) => {
  if (data?.type !== "NeanAcervo") return;
  (async () => {
    const pronto = await prepararArrastado();
    if (!pronto) return;
    const { url, entrada } = pronto;
    if (entrada.tipo === "imagem" || entrada.tipo === "video") {
      return canvas.tiles._onDropData(event, { type: "Tile", texture: { src: url }, x: data.x, y: data.y });
    }
    if (entrada.tipo === "audio") {
      const cls = foundry.utils.getDocumentClass("AmbientSound");
      return cls.create({ path: url, x: data.x, y: data.y, radius: (canvas.dimensions.distance ?? 5) * 6, volume: 0.8 }, { parent: canvas.scene });
    }
    ui.notifications.warn(t("Aviso.SoltarCena"));
  })();
  return false;
});

/* Na ficha de ator ou de item: a imagem vira o retrato */
async function trocarImagem(doc) {
  if (arrasto.atual?.entrada?.tipo !== "imagem") { ui.notifications.warn(t("Aviso.SoltarFicha")); return; }
  const pronto = await prepararArrastado();
  if (pronto) await doc.update({ img: pronto.url });
}
Hooks.on("dropActorSheetData", (actor, _sheet, data) => {
  if (data?.type !== "NeanAcervo") return;
  trocarImagem(actor);
  return false;
});
Hooks.on("dropItemSheetData", (item, _sheet, data) => {
  if (data?.type !== "NeanAcervo") return;
  trocarImagem(item);
  return false;
});

/** Links de mídia (Drive, imagens, sons) soltos na caixa do chat: baixa, reduz, envia e posta */
function linksDeMidia(dt) {
  const brutos = linksDoEvento(dt);
  const links = brutos.map(l => ({ ...l, item: analisarLink(l.url, l.titulo) }))
    .filter(l => l.item && ["imagem", "video", "audio"].includes(l.item.tipo));
  if (brutos.length) console.info("Nean Acervo | soltou/colou no chat:", { tipos: [...(dt?.types ?? [])], links: brutos, reconhecidos: links.map(l => `${l.item.tipo}: ${l.item.nome}`) });
  return links;
}
async function postarLinks(links) {
  if (!game.user.can("FILES_UPLOAD")) return ui.notifications.warn(t("Erro.SemPermissao"));
  const fonte = criarFonte({ id: "chat-links", nome: "Links", tipo: "links", itens: [] });   // não fica salva
  const q = game.settings.get(ID, "qualidadeChat");
  const aviso = ui.notifications.info(t("Status.EnviandoChat", { n: links.length }), { permanent: true });
  try {
    const itens = [];
    for (const { item } of links) {
      if (item.tipo === "?") item.tipo = await descobrirTipo(item);
      if (!["imagem", "video", "audio"].includes(item.tipo)) continue;
      const e = { nome: item.nome, caminho: item.id, tipo: item.tipo, ext: item.ext, url: urlDoItem(item), drive: item.drive, chave: item.chave };
      itens.push({ url: await prepararMidia(fonte, e, q), entrada: e });
    }
    if (itens.length) { await enviarAoChat(itens, { modo: "todos" }); registrarRecentes(itens); }
    else ui.notifications.warn(t("Aviso.NadaReconhecido"));
  } catch (err) {
    console.error("Nean Acervo |", err);
    ui.notifications.error(t("Erro.Geral", { msg: err.message }));
  } finally {
    ui.notifications.remove(aviso);
  }
}

const imagensDe = lista => [...(lista ?? [])].filter(f => f.type?.startsWith("image/"));
const naCaixaDoChat = alvo => alvo?.closest?.("#chat-message, .chat-form");

document.addEventListener("paste", ev => {
  if (!game.ready || !naCaixaDoChat(ev.target) || !game.settings.get(ID, "colarNoChat")) return;
  const files = imagensDe(ev.clipboardData?.files);
  if (!files.length) {
    const links = linksDeMidia(ev.clipboardData);
    if (!links.length) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (links.length > 12) return ui.notifications.warn(t("Aviso.MuitosLinksChat", { n: links.length }));
    postarLinks(links);
    return;
  }
  ev.preventDefault();
  ev.stopPropagation();
  postarImagens(files);
}, true);

document.addEventListener("drop", ev => {
  if (!game.ready || !naCaixaDoChat(ev.target)) return;
  // Arrastado da janela do acervo: vai para o chat como pelo botão
  if (arrasto.atual) {
    ev.preventDefault();
    ev.stopPropagation();
    prepararArrastado().then(pronto => pronto && enviarAoChat([pronto], { modo: "todos" }));
    return;
  }
  if (!game.settings.get(ID, "colarNoChat")) return;
  const files = imagensDe(ev.dataTransfer?.files);
  if (!files.length) {
    const links = linksDeMidia(ev.dataTransfer);
    if (!links.length) return;
    ev.preventDefault();
    ev.stopPropagation();
    postarLinks(links);
    return;
  }
  ev.preventDefault();
  ev.stopPropagation();
  postarImagens(files);
}, true);

Hooks.once("ready", () => {
  game.modules.get(ID).api = { abrir: () => JanelaAcervo.abrir(), manual: secao => ManualAcervo.abrir(secao), reduzirImagem, converterParaOgg, enviarArquivo };
});
