/* Janela do acervo: abas de fontes, lista com miniaturas, prévia e ações */

import { ID, ICONES, QUALIDADES, esc, fmtData, fmtTamanho, normalizar, semExt, t } from "./constantes.js";
import { carregarFontes, criarFonte, fonteColados, guardarFonte, removerFonte, temAcessoDireto } from "./fontes.js";
import { cancelarMiniaturas, dimensoesReduzidas, miniatura, prepararMidia } from "./midia.js";
import {
  abrirImagem, adicionarPlaylist, criarDiario, enviarAoChat, escolherJogadores, mostrarParaTodos,
  perguntarDiario, perguntarPlaylist, tocarParaTodos
} from "./acoes.js";

const { ApplicationV2, DialogV2 } = foundry.applications.api;
const LOTE = 150;                                   // itens desenhados por vez (o resto conforme rola)
const pref = k => game.settings.get(ID, k);
const setPref = (k, v) => game.settings.set(ID, k, v);

export class JanelaAcervo extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "nean-acervo-janela",
    classes: [ID],
    window: { title: "NEAN_ACERVO.Titulo", icon: "fa-solid fa-photo-film", resizable: true },
    position: { width: Math.min(1100, window.innerWidth - 60), height: Math.min(720, window.innerHeight - 60) }
  };

  static abrir() {
    const j = foundry.applications.instances.get("nean-acervo-janela");
    if (j) { j.bringToFront(); return j; }
    return new JanelaAcervo().render({ force: true });
  }

  /* ---------- estado ---------- */
  fontes = [];
  ativa = null;
  caminho = "";
  entradas = [];
  visiveis = [];
  selecionados = new Set();       // caminhos
  ancora = null;
  busca = "";
  resultados = null;              // resultados da busca nas subpastas
  destino = { modo: "todos", usuarios: [] };
  ocupado = false;
  #caminhos = new Map();          // última pasta aberta em cada aba
  #urls = new Set();              // object URLs das miniaturas
  #urlPrevia = null;
  #seqPasta = 0;
  #seqPrevia = 0;
  #buscaCtrl = null;
  #observador = null;
  #carregado = false;

  async _prepareContext() {
    if (!this.#carregado) { this.fontes = await carregarFontes(); this.#carregado = true; }
    return {};
  }

  async _renderHTML() {
    const el = document.createElement("div");
    el.className = "na-raiz";
    const q = pref("qualidade");
    el.innerHTML = `
      <nav class="na-abas"></nav>
      <div class="na-barra">
        <div class="na-migalhas"></div>
        <div class="na-ferramentas">
          <input type="search" class="na-busca" placeholder="${t("Busca.Placeholder")}" value="${esc(this.busca)}">
          <label class="na-sub" data-tooltip="${t("Busca.SubDica")}"><input type="checkbox" ${pref("buscaSub") ? "checked" : ""}> ${t("Busca.Sub")}</label>
          <select class="na-filtro" data-tooltip="${t("Filtro.Titulo")}">
            ${["", "imagem", "audio", "video", "pdf", "texto"].map(v => `<option value="${v}" ${pref("filtro") === v ? "selected" : ""}>${t(`Filtro.${v || "todos"}`)}</option>`).join("")}
          </select>
          <select class="na-ordem" data-tooltip="${t("Ordem.Titulo")}">
            ${["nome", "data", "tamanho", "tipo"].map(v => `<option value="${v}" ${pref("ordem") === v ? "selected" : ""}>${t(`Ordem.${v}`)}</option>`).join("")}
          </select>
          <button type="button" class="na-icone na-dir" data-tooltip="${t("Ordem.Inverter")}"><i class="fa-solid ${pref("ordemInversa") ? "fa-arrow-up-wide-short" : "fa-arrow-down-short-wide"}"></i></button>
          <div class="na-vistas">
            ${[["grande", "fa-table-cells-large"], ["grade", "fa-table-cells"], ["lista", "fa-list"]].map(([v, i]) =>
              `<button type="button" class="na-icone ${pref("vista") === v ? "ativo" : ""}" data-vista="${v}" data-tooltip="${t(`Vista.${v}`)}"><i class="fa-solid ${i}"></i></button>`).join("")}
          </div>
        </div>
      </div>
      <div class="na-corpo">
        <section class="na-lista" tabindex="0"></section>
        <aside class="na-previa"></aside>
      </div>
      <footer class="na-acoes">
        <div class="na-opcoes">
          <label>${t("Qualidade.Titulo")}
            <select class="na-qualidade">
              ${Object.keys(QUALIDADES).map(v => `<option value="${v}" ${q === v ? "selected" : ""}>${t(`Qualidade.${v}`)}</option>`).join("")}
            </select>
          </label>
          <label>${t("Destino.Titulo")}
            <select class="na-destino">
              <option value="todos">${t("Destino.todos")}</option>
              <option value="mestre">${t("Destino.mestre")}</option>
              <option value="escolher">${t("Destino.escolher")}</option>
            </select>
          </label>
          <span class="na-status"></span>
        </div>
        <div class="na-botoes">
          <button type="button" data-acao="chat"><i class="fa-solid fa-comment"></i> ${t("Acao.Chat")}</button>
          <button type="button" data-acao="mostrar"><i class="fa-solid fa-eye"></i> ${t("Acao.Mostrar")}</button>
          <button type="button" data-acao="diario"><i class="fa-solid fa-book-open"></i> ${t("Acao.Diario")}</button>
          <button type="button" data-acao="tocar"><i class="fa-solid fa-play"></i> ${t("Acao.Tocar")}</button>
          <button type="button" data-acao="playlist"><i class="fa-solid fa-music"></i> ${t("Acao.Playlist")}</button>
        </div>
      </footer>`;
    return el;
  }

  _replaceHTML(result, content) { content.replaceChildren(result); }

  async _onRender(context, options) {
    await super._onRender?.(context, options);
    this.#ligar();
    this.#desenharAbas();
    this.#desenharDestino();
    if (options.isFirstRender || !this.ativa) {
      const ultima = pref("ultimaAba");
      await this.#ativar(this.fontes.find(f => f.id === ultima)?.id ?? this.fontes[0]?.id);
    } else {
      this.#desenharMigalhas();
      this.#desenharLista();
      this.#desenharPrevia();
    }
  }

  async _onClose(options) {
    this.#buscaCtrl?.abort();
    this.#observador?.disconnect();
    cancelarMiniaturas();
    this.#soltarUrls();
    if (this.#urlPrevia) URL.revokeObjectURL(this.#urlPrevia);
    return super._onClose?.(options);
  }

  /* ---------- atalhos de DOM ---------- */
  #el(sel) { return this.element.querySelector(sel); }
  #status(msg = "") { const s = this.#el(".na-status"); if (s) s.textContent = msg; }
  #soltarUrls() { for (const u of this.#urls) URL.revokeObjectURL(u); this.#urls.clear(); }
  #entrada(caminho) { return this.visiveis.find(e => e.caminho === caminho) ?? this.entradas.find(e => e.caminho === caminho); }
  #selecionadas() { return [...this.selecionados].map(c => this.#entrada(c)).filter(Boolean); }

  /* ---------- eventos ---------- */
  #ligar() {
    const raiz = this.element;
    this.#el(".na-abas").addEventListener("click", ev => this.#cliqueAbas(ev));
    this.#el(".na-abas").addEventListener("dblclick", ev => {
      const id = ev.target.closest(".na-aba")?.dataset.id;
      if (id) this.#renomear(id);
    });
    this.#el(".na-migalhas").addEventListener("click", ev => {
      const a = ev.target.closest("[data-caminho]");
      if (a) this.#abrirPasta(a.dataset.caminho, { limparBusca: true });
    });

    let espera;
    this.#el(".na-busca").addEventListener("input", ev => {
      clearTimeout(espera);
      espera = setTimeout(() => { this.busca = ev.target.value; this.#aplicarBusca(); }, 250);
    });
    this.#el(".na-sub input").addEventListener("change", async ev => { await setPref("buscaSub", ev.target.checked); this.#aplicarBusca(); });
    this.#el(".na-filtro").addEventListener("change", async ev => { await setPref("filtro", ev.target.value); this.#desenharLista(); });
    this.#el(".na-ordem").addEventListener("change", async ev => { await setPref("ordem", ev.target.value); this.#desenharLista(); });
    this.#el(".na-dir").addEventListener("click", async ev => {
      await setPref("ordemInversa", !pref("ordemInversa"));
      ev.currentTarget.querySelector("i").className = `fa-solid ${pref("ordemInversa") ? "fa-arrow-up-wide-short" : "fa-arrow-down-short-wide"}`;
      this.#desenharLista();
    });
    for (const b of raiz.querySelectorAll("[data-vista]")) b.addEventListener("click", async () => {
      await setPref("vista", b.dataset.vista);
      for (const o of raiz.querySelectorAll("[data-vista]")) o.classList.toggle("ativo", o === b);
      this.#desenharLista();
    });
    this.#el(".na-qualidade").addEventListener("change", async ev => { await setPref("qualidade", ev.target.value); this.#desenharPrevia(); });
    this.#el(".na-destino").addEventListener("change", ev => this.#mudarDestino(ev.target.value));
    for (const b of raiz.querySelectorAll("[data-acao]")) b.addEventListener("click", () => this.#executar(b.dataset.acao));

    const lista = this.#el(".na-lista");
    lista.addEventListener("click", ev => this.#cliqueLista(ev));
    lista.addEventListener("dblclick", ev => this.#duploClique(ev));
    lista.addEventListener("keydown", ev => this.#teclado(ev));

    // Colar e arrastar para a janela: imagens e arquivos vão para a aba "Colados"; pastas viram abas
    raiz.addEventListener("paste", ev => {
      const files = [...(ev.clipboardData?.files ?? [])];
      if (!files.length || ev.target.closest("input, textarea")) return;
      ev.preventDefault();
      this.#receberColados(files);
    });
    raiz.addEventListener("dragover", ev => { if (ev.dataTransfer?.types?.includes("Files")) { ev.preventDefault(); raiz.classList.add("na-soltando"); } });
    raiz.addEventListener("dragleave", ev => { if (!raiz.contains(ev.relatedTarget)) raiz.classList.remove("na-soltando"); });
    raiz.addEventListener("drop", ev => this.#soltar(ev));
  }

  /* ---------- abas ---------- */
  #desenharAbas() {
    const nav = this.#el(".na-abas");
    nav.innerHTML = this.fontes.map(f => `
      <div class="na-aba ${f === this.ativa ? "ativa" : ""}" data-id="${f.id}" data-tooltip="${esc(this.#dicaAba(f))}">
        <i class="${f.icone}"></i><span>${esc(f.nome)}</span>
        <button type="button" class="na-fechar" data-fechar="${f.id}"><i class="fa-solid fa-xmark"></i></button>
      </div>`).join("") + `
      <button type="button" class="na-mais" data-tooltip="${t("Aba.Adicionar")}"><i class="fa-solid fa-plus"></i></button>`;
  }

  #dicaAba(f) {
    if (f.tipo === "temporaria") return t("Aba.DicaTemporaria");
    if (f.tipo === "colados") return t("Aba.DicaColados");
    if (f.tipo === "servidor") return t("Aba.DicaServidor", { raiz: f.raiz || "Data" });
    return t("Aba.DicaPasta");
  }

  async #cliqueAbas(ev) {
    const fechar = ev.target.closest("[data-fechar]");
    if (fechar) { ev.stopPropagation(); return this.#fecharAba(fechar.dataset.fechar); }
    if (ev.target.closest(".na-mais")) return this.#novaAba();
    const id = ev.target.closest(".na-aba")?.dataset.id;
    if (id && id !== this.ativa?.id) this.#ativar(id);
  }

  async #ativar(id) {
    this.ativa = this.fontes.find(f => f.id === id) ?? null;
    if (this.ativa) setPref("ultimaAba", this.ativa.id);
    this.#desenharAbas();
    this.busca = "";
    const busca = this.#el(".na-busca");
    if (busca) busca.value = "";
    await this.#abrirPasta(this.#caminhos.get(id) ?? "", { limparBusca: true });
  }

  async #novaAba() {
    const direto = temAcessoDireto();
    const aviso = direto ? "" : `<p class="nean-acervo-aviso"><i class="fa-solid fa-triangle-exclamation"></i> ${t("Aba.SemAcessoDireto")}</p>`;
    const escolha = await DialogV2.wait({
      window: { title: t("Aba.Adicionar"), icon: "fa-solid fa-plus" },
      content: `<p>${t("Aba.Pergunta")}</p>${aviso}`,
      buttons: [
        { action: "pc", label: direto ? t("Aba.PC") : t("Aba.PCSessao"), icon: "fa-solid fa-hard-drive", default: true },
        { action: "servidor", label: t("Aba.Servidor"), icon: "fa-solid fa-server" }
      ]
    });
    if (escolha === "pc") return direto ? this.#adicionarPasta() : this.#adicionarTemporaria();
    if (escolha === "servidor") return this.#adicionarServidor();
  }

  async #incluir(f) {
    await guardarFonte(f);
    this.fontes.push(f);
    await this.#ativar(f.id);
  }

  async #adicionarPasta(handle) {
    try { handle ??= await window.showDirectoryPicker({ id: ID, mode: "read" }); }
    catch (e) {
      if (e?.name === "AbortError") return;
      console.warn("Nean Acervo | acesso direto falhou, usando o seletor comum", e);
      return this.#adicionarTemporaria();
    }
    const repetida = await Promise.all(this.fontes.filter(f => f.tipo === "pasta").map(f => f.handle.isSameEntry(handle).then(s => s && f)));
    const ja = repetida.find(Boolean);
    if (ja) return this.#ativar(ja.id);
    return this.#incluir(criarFonte({ id: foundry.utils.randomID(16), nome: handle.name, tipo: "pasta", handle, ordem: Date.now() }));
  }

  #adicionarTemporaria() {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.webkitdirectory = true;
    inp.multiple = true;
    inp.addEventListener("change", () => {
      const files = [...inp.files];
      if (!files.length) return;
      const nome = files[0].webkitRelativePath?.split("/")[0] || t("Aba.Pasta");
      const f = criarFonte({ id: foundry.utils.randomID(16), nome, tipo: "temporaria", ordem: Date.now() });
      f.adicionar(files);
      this.#incluir(f);
    });
    inp.click();
  }

  #adicionarServidor() {
    const FP = foundry.applications.apps.FilePicker.implementation;
    new FP({
      type: "folder",
      current: "",
      callback: caminho => {
        const limpo = String(caminho ?? "").replace(/\/+$/, "");
        const nome = limpo.split("/").filter(Boolean).at(-1) || "Data";
        this.#incluir(criarFonte({ id: foundry.utils.randomID(16), nome: decodeURIComponent(nome), tipo: "servidor", raiz: limpo, ordem: Date.now() }));
      }
    }).render(true);
  }

  async #fecharAba(id) {
    const f = this.fontes.find(x => x.id === id);
    if (!f) return;
    const ok = await DialogV2.confirm({
      window: { title: t("Aba.Fechar") },
      content: `<p>${t("Aba.FecharPergunta", { nome: esc(f.nome) })}</p>`
    });
    if (!ok) return;
    await removerFonte(f);
    this.fontes = this.fontes.filter(x => x !== f);
    this.#caminhos.delete(id);
    if (this.ativa === f) await this.#ativar(this.fontes[0]?.id);
    else this.#desenharAbas();
  }

  async #renomear(id) {
    const f = this.fontes.find(x => x.id === id);
    if (!f) return;
    const r = await DialogV2.input({
      window: { title: t("Aba.Renomear") },
      content: `<input type="text" name="nome" value="${esc(f.nome)}" autofocus>`,
      ok: { label: t("Confirmar") }
    });
    if (!r?.nome?.trim()) return;
    f.nome = r.nome.trim();
    await guardarFonte(f);
    this.#desenharAbas();
    this.#desenharMigalhas();
  }

  /* ---------- pasta e lista ---------- */
  async #abrirPasta(caminho, { limparBusca = false } = {}) {
    const lista = this.#el(".na-lista");
    const f = this.ativa;
    const seq = ++this.#seqPasta;
    this.#buscaCtrl?.abort();
    cancelarMiniaturas();
    if (limparBusca) { this.resultados = null; }
    this.selecionados.clear();
    this.#desenharPrevia();
    if (!f) {
      this.entradas = []; this.visiveis = [];
      this.#desenharMigalhas();
      lista.innerHTML = `<div class="na-vazio"><i class="fa-solid fa-folder-plus"></i><p>${t("Vazio.SemAbas")}</p>
        <button type="button" class="na-comecar"><i class="fa-solid fa-plus"></i> ${t("Aba.Adicionar")}</button></div>`;
      lista.querySelector(".na-comecar").addEventListener("click", () => this.#novaAba());
      return;
    }
    const estado = await f.estado();
    if (seq !== this.#seqPasta) return;
    if (estado !== "ok") {
      this.entradas = []; this.visiveis = [];
      this.#desenharMigalhas();
      const pedir = estado === "pedir";
      lista.innerHTML = `<div class="na-vazio"><i class="fa-solid fa-lock"></i><p>${t(pedir ? "Acesso.Pedir" : "Acesso.Perdido", { nome: esc(f.nome) })}</p>
        ${pedir ? `<button type="button" class="na-permitir"><i class="fa-solid fa-unlock"></i> ${t("Acesso.Permitir")}</button>` : ""}</div>`;
      lista.querySelector(".na-permitir")?.addEventListener("click", async () => {
        if (await f.pedirAcesso() === "ok") this.#abrirPasta(caminho);
      });
      return;
    }
    this.caminho = caminho;
    this.#caminhos.set(f.id, caminho);
    this.#desenharMigalhas();
    lista.innerHTML = `<div class="na-vazio"><i class="fa-solid fa-spinner fa-spin"></i></div>`;
    try {
      const entradas = await f.listar(caminho);
      if (seq !== this.#seqPasta) return;
      this.entradas = entradas;
    } catch (e) {
      if (seq !== this.#seqPasta) return;
      console.error(e);
      this.entradas = [];
      if (caminho) return this.#abrirPasta("", {});           // pasta sumiu: volta para a raiz
      lista.innerHTML = `<div class="na-vazio"><i class="fa-solid fa-triangle-exclamation"></i><p>${t("Erro.Listar", { msg: esc(e.message) })}</p></div>`;
      return;
    }
    if (pref("buscaSub") && normalizar(this.busca).length >= 2 && !limparBusca) return this.#aplicarBusca();
    this.#desenharLista();
  }

  #desenharMigalhas() {
    const m = this.#el(".na-migalhas");
    if (!this.ativa) { m.innerHTML = ""; return; }
    const partes = this.ativa.migalhas(this.caminho);
    const subir = partes.length > 1 ? `<button type="button" class="na-icone" data-caminho="${esc(partes.at(-2).caminho)}" data-tooltip="${t("Subir")}"><i class="fa-solid fa-arrow-turn-up"></i></button>` : "";
    m.innerHTML = subir + partes.map((p, i) => i === partes.length - 1
      ? `<span class="na-atual">${esc(p.nome)}</span>`
      : `<a data-caminho="${esc(p.caminho)}">${esc(p.nome)}</a><i class="fa-solid fa-chevron-right na-sep"></i>`).join("");
  }

  #ordenar(itens) {
    const ordem = pref("ordem"), inv = pref("ordemInversa") ? -1 : 1;
    const nome = (a, b) => a.nome.localeCompare(b.nome, game.i18n.lang, { numeric: true, sensitivity: "base" });
    const comp = {
      nome,
      data: (a, b) => (a.data ?? 0) - (b.data ?? 0) || nome(a, b),
      tamanho: (a, b) => (a.tamanho ?? 0) - (b.tamanho ?? 0) || nome(a, b),
      tipo: (a, b) => a.tipo.localeCompare(b.tipo) || a.ext.localeCompare(b.ext) || nome(a, b)
    }[ordem] ?? nome;
    return itens.sort((a, b) => (b.pasta - a.pasta) || inv * comp(a, b));
  }

  #desenharLista() {
    const lista = this.#el(".na-lista");
    if (!lista || !this.ativa) return;
    this.#observador?.disconnect();
    this.#soltarUrls();
    const filtro = pref("filtro");
    const termo = normalizar(this.busca);
    const emBusca = !!this.resultados;
    let itens = emBusca ? [...this.resultados] : [...this.entradas];
    itens = itens.filter(e => {
      if (termo && !normalizar(e.nome).includes(termo)) return false;
      if (e.pasta) return true;
      return filtro ? e.tipo === filtro : e.tipo !== "outro" || pref("mostrarOutros");
    });
    this.visiveis = this.#ordenar(itens);
    lista.className = `na-lista na-vista-${pref("vista")}`;
    lista.innerHTML = "";
    if (!this.visiveis.length) {
      lista.innerHTML = `<div class="na-vazio"><i class="fa-regular fa-folder-open"></i><p>${t(emBusca || termo ? "Vazio.Busca" : "Vazio.Pasta")}</p>
        ${this.ativa.tipo === "colados" ? `<p class="na-dica">${t("Vazio.Colados")}</p>` : ""}</div>`;
      this.#atualizarBotoes();
      return;
    }
    this.#observador = new IntersectionObserver(obs => {
      for (const o of obs) {
        if (!o.isIntersecting) continue;
        this.#observador.unobserve(o.target);
        if (o.target.classList.contains("na-mais-itens")) this.#desenharLote(lista, Number(o.target.dataset.inicio), emBusca);
        else this.#carregarMini(o.target);
      }
    }, { root: lista, rootMargin: "300px" });
    this.#desenharLote(lista, 0, emBusca);
    this.#atualizarBotoes();
  }

  #desenharLote(lista, inicio, emBusca) {
    lista.querySelector(".na-mais-itens")?.remove();
    const frag = document.createDocumentFragment();
    const fim = Math.min(inicio + LOTE, this.visiveis.length);
    for (let i = inicio; i < fim; i++) {
      const e = this.visiveis[i];
      const d = document.createElement("div");
      d.className = `na-item na-tipo-${e.tipo}${this.selecionados.has(e.caminho) ? " sel" : ""}`;
      d.dataset.caminho = e.caminho;
      d.title = e.nome;
      const onde = emBusca ? `<div class="na-onde">${esc(e.caminho.split("/").slice(0, -1).join(" / ") || "/")}</div>` : "";
      const info = e.pasta ? "" : [fmtTamanho(e.tamanho), fmtData(e.data)].filter(Boolean).join(" · ");
      d.innerHTML = `<div class="na-mini"><i class="${ICONES[e.tipo] ?? ICONES.outro}"></i></div>
        <div class="na-texto"><div class="na-nome">${esc(e.nome)}</div>${onde}${info ? `<div class="na-info">${info}</div>` : ""}</div>`;
      frag.append(d);
      if (e.tipo === "imagem") this.#observador.observe(d.querySelector(".na-mini"));
    }
    if (fim < this.visiveis.length) {
      const mais = document.createElement("div");
      mais.className = "na-mais-itens";
      mais.dataset.inicio = fim;
      mais.innerHTML = `<i class="fa-solid fa-ellipsis"></i>`;
      frag.append(mais);
      this.#observador.observe(mais);
    }
    lista.append(frag);
  }

  async #carregarMini(caixa) {
    const caminho = caixa.closest(".na-item")?.dataset.caminho;
    const e = this.#entrada(caminho);
    const fonte = this.ativa;
    if (!e || !fonte) return;
    const blob = await miniatura(fonte, e).catch(() => null);
    if (!blob || !caixa.isConnected || fonte !== this.ativa) return;
    const url = URL.createObjectURL(blob);
    this.#urls.add(url);
    caixa.innerHTML = `<img src="${url}" alt="" draggable="false">`;
  }

  /* ---------- busca ---------- */
  async #aplicarBusca() {
    const termo = normalizar(this.busca);
    this.#buscaCtrl?.abort();
    if (!pref("buscaSub") || termo.length < 2) {
      this.resultados = null;
      this.#status("");
      return this.#desenharLista();
    }
    const ctrl = this.#buscaCtrl = new AbortController();
    const achados = this.resultados = [];
    const fonte = this.ativa;
    this.#status(t("Busca.Buscando"));
    let ultimo = performance.now(), vistos = 0;
    for await (const e of fonte.percorrer(this.caminho, ctrl.signal)) {
      if (ctrl.signal.aborted) return;
      vistos++;
      if (normalizar(e.nome).includes(termo)) achados.push(e);
      if (achados.length >= 2000) break;
      if (performance.now() - ultimo > 400) {
        this.#status(t("Busca.Progresso", { n: achados.length, vistos }));
        this.#desenharLista();
        ultimo = performance.now();
      }
    }
    if (ctrl.signal.aborted) return;
    this.#status(t("Busca.Fim", { n: achados.length }));
    this.#desenharLista();
  }

  /* ---------- seleção ---------- */
  #cliqueLista(ev) {
    const item = ev.target.closest(".na-item");
    if (!item) return;
    const c = item.dataset.caminho;
    if (ev.shiftKey && this.ancora) {
      const ids = this.visiveis.map(e => e.caminho);
      const [a, b] = [ids.indexOf(this.ancora), ids.indexOf(c)].sort((x, y) => x - y);
      if (!(ev.ctrlKey || ev.metaKey)) this.selecionados.clear();
      for (const id of ids.slice(a, b + 1)) this.selecionados.add(id);
    } else if (ev.ctrlKey || ev.metaKey) {
      if (this.selecionados.has(c)) this.selecionados.delete(c); else this.selecionados.add(c);
      this.ancora = c;
    } else {
      this.selecionados.clear();
      this.selecionados.add(c);
      this.ancora = c;
    }
    for (const el of this.element.querySelectorAll(".na-item")) el.classList.toggle("sel", this.selecionados.has(el.dataset.caminho));
    this.#desenharPrevia();
    this.#atualizarBotoes();
  }

  async #duploClique(ev) {
    const e = this.#entrada(ev.target.closest(".na-item")?.dataset.caminho);
    if (!e) return;
    if (e.pasta) return this.#abrirPasta(e.caminho, { limparBusca: true });
    const src = this.#el(".na-previa-midia img, .na-previa-midia video")?.getAttribute("src");
    if (["imagem", "video"].includes(e.tipo) && src) abrirImagem(src, e.nome);
    if (e.tipo === "audio") { const a = this.#el(".na-previa audio"); if (a) a.paused ? a.play() : a.pause(); }
  }

  #teclado(ev) {
    if (ev.target.closest("input, select, textarea")) return;
    if (ev.key === "Backspace") {
      const partes = this.ativa?.migalhas(this.caminho) ?? [];
      if (partes.length > 1) { ev.preventDefault(); this.#abrirPasta(partes.at(-2).caminho, { limparBusca: true }); }
    } else if (ev.key === "Enter") {
      const [e] = this.#selecionadas();
      if (e?.pasta) { ev.preventDefault(); this.#abrirPasta(e.caminho, { limparBusca: true }); }
    } else if (ev.key === "a" && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      for (const e of this.visiveis) if (!e.pasta) this.selecionados.add(e.caminho);
      for (const el of this.element.querySelectorAll(".na-item")) el.classList.toggle("sel", this.selecionados.has(el.dataset.caminho));
      this.#desenharPrevia();
      this.#atualizarBotoes();
    }
  }

  /* ---------- prévia ---------- */
  async #desenharPrevia() {
    const p = this.#el(".na-previa");
    if (!p) return;
    const seq = ++this.#seqPrevia;
    if (this.#urlPrevia) { URL.revokeObjectURL(this.#urlPrevia); this.#urlPrevia = null; }
    const sel = this.#selecionadas().filter(e => !e.pasta);
    if (!sel.length) {
      p.innerHTML = `<div class="na-previa-vazia"><i class="fa-solid fa-photo-film"></i><p>${t("Previa.Vazia")}</p><p class="na-dica">${t("Previa.Dica")}</p></div>`;
      return;
    }
    if (sel.length > 1) {
      const cont = {};
      for (const e of sel) cont[e.tipo] = (cont[e.tipo] ?? 0) + 1;
      const total = sel.reduce((s, e) => s + (e.tamanho ?? 0), 0);
      p.innerHTML = `<div class="na-previa-vazia"><i class="fa-solid fa-layer-group"></i><p>${t("Previa.Varios", { n: sel.length })}</p>
        <ul class="na-contagem">${Object.entries(cont).map(([k, v]) => `<li><i class="${ICONES[k]}"></i> ${v}</li>`).join("")}</ul>
        ${total ? `<p class="na-dica">${fmtTamanho(total)}</p>` : ""}</div>`;
      return;
    }
    const e = sel[0];
    const fonte = this.ativa;
    p.innerHTML = `<div class="na-previa-vazia"><i class="fa-solid fa-spinner fa-spin"></i></div>`;
    let url = fonte.urlDireta(e), file = null;
    try {
      if (!url || e.tipo === "texto") {
        file = await fonte.arquivo(e);
        if (seq !== this.#seqPrevia) return;
        if (!url) url = this.#urlPrevia = URL.createObjectURL(file);
      }
    } catch (err) {
      if (seq !== this.#seqPrevia) return;
      p.innerHTML = `<div class="na-previa-vazia"><i class="fa-solid fa-triangle-exclamation"></i><p>${esc(err.message)}</p></div>`;
      return;
    }
    if (fonte.urlDireta(e)) this.#urlPrevia = null;
    const tamanho = e.tamanho ?? file?.size;
    let midia;
    switch (e.tipo) {
      case "imagem": midia = `<img src="${esc(url)}" alt="">`; break;
      case "video": midia = `<video src="${esc(url)}" controls></video>`; break;
      case "audio": midia = `<div class="na-previa-som"><i class="fa-solid fa-music"></i><audio src="${esc(url)}" controls></audio></div>`; break;
      case "pdf": midia = `<iframe src="${esc(url)}" title="PDF"></iframe>`; break;
      case "texto": {
        const txt = await (file ?? await fonte.arquivo(e)).slice(0, 512 * 1024).text();
        if (seq !== this.#seqPrevia) return;
        midia = `<pre class="na-previa-texto">${esc(txt)}</pre>`;
        break;
      }
      default: midia = `<div class="na-previa-vazia"><i class="${ICONES.outro}"></i><p>${t("Previa.SemPrevia")}</p></div>`;
    }
    p.innerHTML = `<div class="na-previa-midia">${midia}</div>
      <dl class="na-previa-info">
        <dt>${t("Info.Nome")}</dt><dd>${esc(e.nome)}</dd>
        ${tamanho ? `<dt>${t("Info.Tamanho")}</dt><dd>${fmtTamanho(tamanho)}</dd>` : ""}
        ${e.data ? `<dt>${t("Info.Data")}</dt><dd>${fmtData(e.data)}</dd>` : ""}
        ${e.tipo === "imagem" ? `<dt>${t("Info.Dimensoes")}</dt><dd class="na-dim">…</dd><dt>${t("Info.Envio")}</dt><dd class="na-envio">…</dd>` : ""}
      </dl>
      ${e.tipo === "pdf" ? `<button type="button" class="na-abrir-fora"><i class="fa-solid fa-up-right-from-square"></i> ${t("Previa.AbrirFora")}</button>` : ""}`;
    p.querySelector(".na-abrir-fora")?.addEventListener("click", () => window.open(url, "_blank"));
    const img = p.querySelector(".na-previa-midia img");
    if (img) {
      img.addEventListener("dblclick", () => abrirImagem(url, e.nome));
      const mostrar = () => {
        const w = img.naturalWidth, h = img.naturalHeight;
        p.querySelector(".na-dim").textContent = w ? `${w} × ${h}` : "";
        const q = pref("qualidade");
        const r = dimensoesReduzidas(w, h, q);
        const reduz = q !== "original" && !["gif", "svg"].includes(e.ext);
        p.querySelector(".na-envio").textContent = reduz ? `${r.w} × ${r.h} WebP (${t(`Qualidade.${q}`)})` : t("Info.EnvioOriginal");
      };
      img.complete ? mostrar() : img.addEventListener("load", mostrar, { once: true });
    }
  }

  /* ---------- destino ---------- */
  #desenharDestino() {
    const s = this.#el(".na-destino");
    s.value = this.destino.modo;
    const opt = s.querySelector('option[value="escolher"]');
    opt.textContent = this.destino.modo === "escolher" ? t("Destino.Escolhidos", { n: this.destino.usuarios.length }) : t("Destino.escolher");
  }

  async #mudarDestino(modo) {
    if (modo === "escolher") {
      const usuarios = await escolherJogadores(this.destino.usuarios);
      if (usuarios?.length) this.destino = { modo, usuarios };
    } else this.destino = { modo, usuarios: [] };
    this.#desenharDestino();
  }

  /* ---------- botões ---------- */
  #atualizarBotoes() {
    const sel = this.#selecionadas().filter(e => !e.pasta);
    const tipos = new Set(sel.map(e => e.tipo));
    const precisaEnviar = !this.ativa?.urlDireta(sel[0] ?? {}) || pref("qualidade") !== "original";
    const semUpload = !game.user.can("FILES_UPLOAD") && precisaEnviar && this.ativa?.tipo !== "servidor";
    const pode = {
      chat: sel.some(e => e.tipo !== "outro"),
      mostrar: tipos.has("imagem") || tipos.has("video"),
      diario: ["imagem", "video", "pdf", "texto"].some(x => tipos.has(x)),
      tocar: sel.length === 1 && tipos.has("audio"),
      playlist: tipos.has("audio")
    };
    for (const b of this.element.querySelectorAll(".na-botoes [data-acao]")) {
      b.disabled = this.ocupado || !pode[b.dataset.acao] || semUpload;
      b.dataset.tooltip = semUpload ? t("Erro.SemPermissao") : "";
    }
  }

  async #preparar(itens) {
    const q = pref("qualidade");
    const prontos = [];
    for (const [i, e] of itens.entries()) {
      this.#status(t("Status.Preparando", { i: i + 1, n: itens.length }));
      prontos.push({ entrada: e, url: await prepararMidia(this.ativa, e, q) });
    }
    return prontos;
  }

  async #executar(acao) {
    if (this.ocupado) return;
    const sel = this.#selecionadas().filter(e => !e.pasta);
    if (!sel.length) return;
    const fonte = this.ativa;
    this.ocupado = true;
    this.#atualizarBotoes();
    try {
      switch (acao) {
        case "chat": {
          await enviarAoChat(await this.#preparar(sel.filter(e => e.tipo !== "outro")), this.destino);
          break;
        }
        case "mostrar": {
          const e = sel.find(x => ["imagem", "video"].includes(x.tipo));
          const [{ url }] = await this.#preparar([e]);
          await mostrarParaTodos(url, e, this.destino);
          break;
        }
        case "diario": {
          const uteis = sel.filter(e => ["imagem", "video", "pdf", "texto"].includes(e.tipo));
          const padrao = uteis.length === 1 ? semExt(uteis[0].nome) : (fonte.migalhas(this.caminho).at(-1)?.nome ?? "Nean Acervo");
          const r = await perguntarDiario(padrao);
          if (!r) break;
          const itens = [];
          for (const [i, e] of uteis.entries()) {
            this.#status(t("Status.Preparando", { i: i + 1, n: uteis.length }));
            if (e.tipo === "texto") itens.push({ entrada: e, texto: await (await fonte.arquivo(e)).text() });
            else itens.push({ entrada: e, url: await prepararMidia(fonte, e, pref("qualidade")) });
          }
          await criarDiario(itens, r);
          break;
        }
        case "tocar": {
          const [{ url, entrada }] = await this.#preparar([sel[0]]);
          await tocarParaTodos(url, entrada);
          break;
        }
        case "playlist": {
          const r = await perguntarPlaylist();
          if (!r) break;
          await adicionarPlaylist(await this.#preparar(sel.filter(e => e.tipo === "audio")), r);
          break;
        }
      }
    } catch (err) {
      console.error("Nean Acervo |", err);
      ui.notifications.error(t("Erro.Geral", { msg: err.message }));
    } finally {
      this.ocupado = false;
      this.#status("");
      if (this.rendered) this.#atualizarBotoes();
    }
  }

  /* ---------- colar e soltar ---------- */
  async #receberColados(files) {
    const f = fonteColados();
    const agora = new Date().toLocaleTimeString(game.i18n.lang).replace(/\D/g, "");
    const renomeados = files.map(file => /^image\.\w+$/i.test(file.name)
      ? new File([file], `colado-${agora}.${file.name.split(".").pop()}`, { type: file.type })
      : file);
    const novos = f.adicionar(renomeados, { relativo: false });
    if (!this.fontes.includes(f)) this.fontes.push(f);
    if (this.ativa !== f) await this.#ativar(f.id);
    else await this.#abrirPasta("");
    this.selecionados = new Set(novos);
    for (const el of this.element.querySelectorAll(".na-item")) el.classList.toggle("sel", this.selecionados.has(el.dataset.caminho));
    this.#desenharPrevia();
    this.#atualizarBotoes();
  }

  async #soltar(ev) {
    const dt = ev.dataTransfer;
    if (!dt?.types?.includes("Files")) return;
    ev.preventDefault();
    this.element.classList.remove("na-soltando");
    // Os itens só valem durante o evento: pega tudo antes de qualquer await
    const pedidos = temAcessoDireto()
      ? [...dt.items].filter(i => i.kind === "file").map(i => i.getAsFileSystemHandle?.() ?? Promise.resolve(null))
      : [];
    const files = [...dt.files];
    const handles = (await Promise.all(pedidos.map(p => p.catch(() => null)))).filter(Boolean);
    const pastas = handles.filter(h => h.kind === "directory");
    for (const h of pastas) await this.#adicionarPasta(h);
    const nomesPastas = new Set(pastas.map(h => h.name));
    const soltos = files.filter(f => !nomesPastas.has(f.name) && (f.size > 0 || f.type));
    if (soltos.length) await this.#receberColados(soltos);
  }
}
