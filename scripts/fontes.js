/*
 * Fontes (abas) do acervo:
 * - "pasta":      pasta do computador com acesso direto (o navegador lembra entre sessões);
 * - "temporaria": pasta do computador escolhida pelo jeito comum (só nesta sessão; usado sem https);
 * - "servidor":   pasta dentro de Data no servidor do Foundry;
 * - "colados":    imagens e arquivos colados ou arrastados para a janela (só nesta sessão).
 * O caminho de cada entrada é relativo à raiz da fonte, com "/" ("" = raiz).
 */

import { FP, extDe, tipoDe, t } from "./constantes.js";
import { db } from "./db.js";

export const temAcessoDireto = () => window.isSecureContext && typeof window.showDirectoryPicker === "function";
const juntar = (...p) => p.filter(Boolean).join("/");
const pai = c => String(c).split("/").slice(0, -1).join("/");
const ultimo = c => String(c).split("/").filter(Boolean).at(-1) ?? "";
const decodificar = s => { try { return decodeURIComponent(s); } catch { return s; } };

const entradaPasta = (nome, caminho) => ({ nome, caminho, pasta: true, tipo: "pasta", ext: "" });
const entradaArquivo = (nome, caminho, extra = {}) => ({ nome, caminho, pasta: false, ext: extDe(nome), tipo: tipoDe(nome), ...extra });

class Fonte {
  constructor(dados) { Object.assign(this, dados); }
  get persistente() { return true; }
  get icone() { return "fa-solid fa-folder"; }
  /** "ok" | "pedir" (precisa de um clique para liberar) | "negado" | "perdida" */
  async estado() { return "ok"; }
  async pedirAcesso() { return this.estado(); }
  /** URL que já serve para os jogadores, sem precisar enviar (só arquivos do servidor) */
  urlDireta() { return null; }
  migalhas(caminho) {
    const partes = String(caminho ?? "").split("/").filter(Boolean);
    return [{ nome: this.nome, caminho: "" }, ...partes.map((p, i) => ({ nome: p, caminho: partes.slice(0, i + 1).join("/") }))];
  }
  /** Percorre a fonte a partir de um caminho (busca nas subpastas) */
  async *percorrer(caminho = "", sinal) {
    const fila = [caminho];
    while (fila.length) {
      if (sinal?.aborted) return;
      const c = fila.shift();
      let itens;
      try { itens = await this.listar(c, { rapido: true }); } catch { continue; }
      for (const e of itens) {
        if (sinal?.aborted) return;
        if (e.pasta) fila.push(e.caminho);
        yield e;
      }
    }
  }
  dados() { return { id: this.id, nome: this.nome, tipo: this.tipo, ordem: this.ordem }; }
}

class FontePasta extends Fonte {
  #dirs = new Map();
  get icone() { return "fa-solid fa-hard-drive"; }
  async estado() {
    try {
      const p = await this.handle.queryPermission({ mode: "read" });
      return p === "granted" ? "ok" : p === "prompt" ? "pedir" : "negado";
    } catch { return "perdida"; }
  }
  async pedirAcesso() {
    try { await this.handle.requestPermission({ mode: "read" }); } catch (e) { console.warn(e); }
    return this.estado();
  }
  async #dir(caminho) {
    if (!caminho) return this.handle;
    if (this.#dirs.has(caminho)) return this.#dirs.get(caminho);
    let d = this.handle, acc = "";
    for (const seg of caminho.split("/")) {
      acc = juntar(acc, seg);
      d = this.#dirs.get(acc) ?? await d.getDirectoryHandle(seg);
      this.#dirs.set(acc, d);
    }
    return d;
  }
  async listar(caminho = "", { rapido = false } = {}) {
    const dir = await this.#dir(caminho);
    const pastas = [], arquivos = [];
    for await (const [nome, h] of dir.entries()) {
      if (nome.startsWith(".") || nome === "desktop.ini" || nome === "Thumbs.db") continue;
      const c = juntar(caminho, nome);
      if (h.kind === "directory") pastas.push(entradaPasta(nome, c));
      else arquivos.push(entradaArquivo(nome, c, { handle: h }));
    }
    if (!rapido) {
      await Promise.all(arquivos.map(async e => {
        try { const f = await e.handle.getFile(); e.tamanho = f.size; e.data = f.lastModified; } catch { /* sem metadados */ }
      }));
    }
    return [...pastas, ...arquivos];
  }
  async arquivo(e) {
    const h = e.handle ?? await (await this.#dir(pai(e.caminho))).getFileHandle(ultimo(e.caminho));
    return h.getFile();
  }
  dados() { return { ...super.dados(), handle: this.handle }; }
}

/** Pasta escolhida pelo seletor comum (lista de arquivos em memória) ou itens colados */
class FonteMemoria extends Fonte {
  arquivos = new Map();   // caminho → File
  #filhas = new Map();    // caminho da pasta → Set de subpastas
  get persistente() { return false; }
  get icone() { return this.tipo === "colados" ? "fa-solid fa-paste" : "fa-solid fa-folder-open"; }
  adicionar(files, { relativo = true } = {}) {
    const novos = [];
    for (const f of files) {
      let partes = relativo && f.webkitRelativePath ? f.webkitRelativePath.split("/") : [f.name];
      if (partes.length > 1) partes = partes.slice(1);           // tira o nome da pasta escolhida
      let c = partes.join("/");
      if (!relativo) {                                            // colados: nome único
        let n = 1;
        while (this.arquivos.has(c)) c = `${n++}-${partes.join("/")}`;
      }
      this.arquivos.set(c, f);
      novos.push(c);
      let acc = "";
      for (const seg of partes.slice(0, -1)) {
        const p = acc;
        acc = juntar(acc, seg);
        if (!this.#filhas.has(p)) this.#filhas.set(p, new Set());
        this.#filhas.get(p).add(acc);
      }
    }
    return novos;
  }
  async listar(caminho = "") {
    const pastas = [...(this.#filhas.get(caminho) ?? [])].map(c => entradaPasta(ultimo(c), c));
    const arquivos = [];
    for (const [c, f] of this.arquivos) {
      if (pai(c) === caminho) arquivos.push(entradaArquivo(ultimo(c), c, { tamanho: f.size, data: f.lastModified }));
    }
    return [...pastas, ...arquivos];
  }
  async arquivo(e) {
    const f = this.arquivos.get(e.caminho);
    if (!f) throw new Error(t("Erro.ArquivoSumiu"));
    return f;
  }
}

/** Pasta dentro de Data no servidor do Foundry (o próprio navegador de arquivos do Foundry) */
class FonteServidor extends Fonte {
  get icone() { return "fa-solid fa-server"; }
  #absoluto(caminho) { return juntar(this.raiz, caminho); }
  async listar(caminho = "") {
    const r = await FP().browse("data", this.#absoluto(caminho));
    // caminhos do servidor podem vir codificados (%20): relativo = tira os segmentos da raiz
    const nRaiz = decodificar(this.raiz ?? "").split("/").filter(Boolean).length;
    const rel = p => decodificar(p).split("/").filter(Boolean).slice(nRaiz).join("/");
    const pastas = (r.dirs ?? []).map(d => entradaPasta(decodificar(ultimo(d)), rel(d)));
    const arquivos = (r.files ?? []).map(f => entradaArquivo(decodificar(ultimo(f)), rel(f), { url: f }));
    return [...pastas, ...arquivos];
  }
  urlDireta(e) { return e.url ?? null; }
  async arquivo(e) {
    const url = e.url ?? encodeURI(this.#absoluto(e.caminho));
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    const b = await r.blob();
    return new File([b], e.nome, { type: b.type });
  }
  dados() { return { ...super.dados(), raiz: this.raiz }; }
}

const CLASSES = { pasta: FontePasta, temporaria: FonteMemoria, colados: FonteMemoria, servidor: FonteServidor };
export const criarFonte = dados => new (CLASSES[dados.tipo] ?? FonteServidor)(dados);

/* Fontes da sessão (temporárias e colados) sobrevivem a fechar e abrir a janela */
const daSessao = [];

export async function carregarFontes() {
  const salvas = (await db.todas("fontes")).map(criarFonte);
  return [...salvas, ...daSessao].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
}

export async function guardarFonte(f) {
  if (f.persistente) await db.gravar("fontes", f.dados());
  else if (!daSessao.includes(f)) daSessao.push(f);
}

export async function removerFonte(f) {
  if (f.persistente) await db.apagar("fontes", f.id);
  const i = daSessao.indexOf(f);
  if (i >= 0) daSessao.splice(i, 1);
}

/** Aba "Colados" única da sessão */
export function fonteColados() {
  let f = daSessao.find(x => x.tipo === "colados");
  if (!f) {
    f = criarFonte({ id: "colados", nome: t("Colados"), tipo: "colados", ordem: Number.MAX_SAFE_INTEGER });
    daSessao.push(f);
  }
  return f;
}
