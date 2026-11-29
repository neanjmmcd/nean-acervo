/*
 * Nean Acervo — navegue por pastas de mídia do computador ou do servidor e envie para a mesa já reduzido.
 * Por NeaN World. Uso livre; venda proibida (veja LICENSE).
 */

import { ID, podeUsar, t } from "./constantes.js";
import { JanelaAcervo } from "./janela.js";
import { abrirImagem, enviarAoChat } from "./acoes.js";
import { enviarArquivo, reduzirImagem } from "./midia.js";
import { db } from "./db.js";

const { ApplicationV2 } = foundry.applications.api;

/** Botão nas configurações do módulo: só abre a janela */
class AbrirAcervo extends ApplicationV2 {
  render() { JanelaAcervo.abrir(); return this; }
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
  game.settings.registerMenu(ID, "limparMiniaturas", {
    name: "NEAN_ACERVO.Config.limparMiniaturas.nome", label: "NEAN_ACERVO.Config.limparMiniaturas.botao",
    hint: "NEAN_ACERVO.Config.limparMiniaturas.dica", icon: "fa-solid fa-broom", type: LimparMiniaturas, restricted: false
  });

  mundo("colarNoChat", Boolean, true);
  mundo("qualidadeChat", String, "leve", {
    choices: { leve: "NEAN_ACERVO.Qualidade.leve", boa: "NEAN_ACERVO.Qualidade.boa", original: "NEAN_ACERVO.Qualidade.original" }
  });
  mundo("mostrarNome", Boolean, false);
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
  for (const img of html.querySelectorAll?.(".nean-acervo-img") ?? []) {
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
  } catch (err) {
    console.error("Nean Acervo |", err);
    ui.notifications.error(t("Erro.Geral", { msg: err.message }));
  } finally {
    if (aviso) ui.notifications.remove(aviso);
  }
}

const imagensDe = lista => [...(lista ?? [])].filter(f => f.type?.startsWith("image/"));
const naCaixaDoChat = alvo => alvo?.closest?.("#chat-message, .chat-form");

document.addEventListener("paste", ev => {
  if (!game.ready || !naCaixaDoChat(ev.target) || !game.settings.get(ID, "colarNoChat")) return;
  const files = imagensDe(ev.clipboardData?.files);
  if (!files.length) return;
  ev.preventDefault();
  ev.stopPropagation();
  postarImagens(files);
}, true);

document.addEventListener("drop", ev => {
  if (!game.ready || !naCaixaDoChat(ev.target) || !game.settings.get(ID, "colarNoChat")) return;
  const files = imagensDe(ev.dataTransfer?.files);
  if (!files.length) return;
  ev.preventDefault();
  ev.stopPropagation();
  postarImagens(files);
}, true);

Hooks.once("ready", () => {
  game.modules.get(ID).api = { abrir: () => JanelaAcervo.abrir(), reduzirImagem, enviarArquivo };
});
