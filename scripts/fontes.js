/*
 * Fontes (abas) do acervo:
 * - "pasta":      pasta do computador com acesso direto (o navegador lembra entre sessões);
 * - "temporaria": pasta do computador escolhida pelo jeito comum (só nesta sessão; usado sem https);
 * - "servidor":   pasta dentro de Data no servidor do Foundry;
 * - "colados":    imagens e arquivos colados ou arrastados para a janela (só nesta sessão);
 * - "links":      links de arquivos (Google Drive, Dropbox, links diretos), com a pasta do Drive embutida;
 * - "favoritos" e "recentes": abas fixas, montadas a partir das outras.
 * O caminho de cada entrada é relativo à raiz da fonte, com "/" ("" = raiz).
 */

import { FP, extDe, tipoDe, t } from "./constantes.js";
import { db } from "./db.js";
import { analisarLink, descobrirTipo, drive, urlDoItem } from "./links.js";
import { listarPasta, temChave, urlsArquivo } from "./driveapi.js";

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
  /** Abas fixas (Favoritos, Recentes) não fecham nem se configuram */
  get fixa() { return false; }
  get icone() { return this.iconeEscolhido || this.iconePadrao; }
  get iconePadrao() { return "fa-solid fa-folder"; }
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
  dados() { return { id: this.id, nome: this.nome, tipo: this.tipo, ordem: this.ordem, cor: this.cor, iconeEscolhido: this.iconeEscolhido }; }
}

class FontePasta extends Fonte {
  #dirs = new Map();
  get iconePadrao() { return "fa-solid fa-hard-drive"; }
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
  get iconePadrao() { return this.tipo === "colados" ? "fa-solid fa-paste" : "fa-solid fa-folder-open"; }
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
  get iconePadrao() { return "fa-solid fa-server"; }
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

/**
 * Links de arquivos e pastas do Google Drive.
 * - Com chave de API e pasta: lista a pasta de verdade (subpastas, prévia, busca), como uma pasta do computador.
 *   Os caminhos são os IDs das pastas ("" = pasta da aba; "id1/id2" = subpastas).
 * - Sem chave (ou se o Google recusar): pasta embutida do Google + "Meus links" montados à mão.
 */
class FonteLinks extends Fonte {
  #chaves = new Map();   // id da pasta → resourceKey
  #nomes = new Map();    // id da pasta → nome
  /** Erro da API nesta sessão: a aba usa o modo sem chave até tentar de novo */
  erroApi = null;
  get iconePadrao() { return this.pasta ? "fa-brands fa-google-drive" : "fa-solid fa-link"; }
  get modoApi() { return !!this.pasta && temChave() && !this.erroApi; }
  migalhas(caminho) {
    if (!this.modoApi) return super.migalhas(caminho);
    const ids = String(caminho ?? "").split("/").filter(Boolean);
    return [{ nome: this.nome, caminho: "" }, ...ids.map((id, i) => ({ nome: this.#nomes.get(id) ?? id, caminho: ids.slice(0, i + 1).join("/") }))];
  }
  async #listarApi(caminho) {
    if (this.pastaChave) this.#chaves.set(this.pasta, this.pastaChave);
    const id = String(caminho ?? "").split("/").filter(Boolean).at(-1) ?? this.pasta;
    const { pastas, arquivos } = await listarPasta(id, this.#chaves);
    for (const p of pastas) { this.#nomes.set(p.id, p.nome); if (p.chave) this.#chaves.set(p.id, p.chave); }
    return [
      ...pastas.map(p => ({ nome: p.nome, caminho: juntar(caminho, p.id), pasta: true, tipo: "pasta", ext: "" })),
      ...arquivos.map(a => ({
        nome: a.nome, caminho: juntar(caminho, a.id), pasta: false, tipo: a.tipo, ext: a.ext,
        tamanho: a.tamanho, data: a.data, drive: a.id, chave: a.chave, ...urlsArquivo(a)
      }))
    ];
  }
  /** Pasta do Drive mostrada embutida: a da aba ou uma subpasta aberta com duplo clique */
  urlPasta(sub) {
    const p = sub ?? (this.pasta ? { id: this.pasta, chave: this.pastaChave } : null);
    return p ? drive.pasta(p.id, p.chave) : null;
  }
  async listar(caminho = "") {
    if (this.modoApi) return this.#listarApi(caminho);
    return (this.itens ?? []).map(i => i.tipo === "pasta"
      ? { nome: i.nome, caminho: i.id, pasta: true, tipo: "pasta", ext: "", pastaDrive: i.pastaDrive, chave: i.chave, data: i.quando }
      : {
        nome: i.nome, caminho: i.id, pasta: false, tipo: i.tipo === "?" ? "outro" : i.tipo, ext: i.ext ?? extDe(i.nome),
        url: urlDoItem(i), drive: i.drive, chave: i.chave, data: i.quando
      });
  }
  urlDireta(e) { return e.url ?? null; }
  async arquivo(e) {
    let r;
    try { r = await fetch(e.url); }
    catch { throw Object.assign(new Error(t("Erro.SemDownload")), { semDownload: true }); }
    if (!r.ok) throw Object.assign(new Error(`${r.status} ${r.statusText}`), { semDownload: true });
    // Arquivo grande do Drive devolve uma página de aviso em vez do arquivo
    if (/text\/html/.test(r.headers.get("content-type") ?? "") && e.tipo !== "texto") {
      throw Object.assign(new Error(t("Erro.SemDownload")), { semDownload: true });
    }
    const b = await r.blob();
    return new File([b], e.nome, { type: b.type });
  }
  /** links = [{ url, titulo }]; devolve os ids adicionados */
  async adicionar(links) {
    this.itens ??= [];
    const novos = [];
    for (const { url, titulo } of links) {
      const item = analisarLink(url, titulo);
      if (!item) continue;
      const ja = this.itens.find(i => i.id === item.id);
      if (ja) {
        if (titulo && ja.nome.startsWith("drive-")) Object.assign(ja, { nome: item.nome, tipo: item.tipo, ext: item.ext });
        novos.push(ja.id);
        continue;
      }
      item.quando = Date.now();
      this.itens.push(item);
      novos.push(item.id);
    }
    // tipo desconhecido (link sem nome de arquivo): testa no navegador
    await Promise.all(this.itens.filter(i => i.tipo === "?").map(async i => { i.tipo = await descobrirTipo(i); }));
    await guardarFonte(this);
    return novos;
  }
  async remover(ids) {
    this.itens = (this.itens ?? []).filter(i => !ids.includes(i.id));
    await guardarFonte(this);
  }
  dados() { return { ...super.dados(), pasta: this.pasta, pastaChave: this.pastaChave, itens: this.itens ?? [] }; }
}

/* ---------- favoritos e recentes ---------- */

const chaveFav = (fonteId, caminho) => `${fonteId}|${caminho}`;
let favoritos = null;   // Map chave → registro

export async function carregarFavoritos() {
  favoritos ??= new Map((await db.todas("favoritos")).map(f => [f.chave, f]));
  return favoritos;
}
export const ehFavorito = (fonte, e) => !!favoritos?.has(fonte?.tipo === "favoritos" ? e.caminho : chaveFav(fonte?.id, e.caminho));

export async function alternarFavorito(fonte, e) {
  await carregarFavoritos();
  const chave = fonte.tipo === "favoritos" ? e.caminho : chaveFav(fonte.id, e.caminho);
  if (favoritos.has(chave)) { favoritos.delete(chave); await db.apagar("favoritos", chave); return false; }
  const reg = {
    chave, fonteId: fonte.id, fonteNome: fonte.nome, caminho: e.caminho, nome: e.nome, tipo: e.tipo, ext: e.ext,
    url: e.url ?? null, drive: e.drive ?? null, quando: Date.now()
  };
  favoritos.set(chave, reg);
  await db.gravar("favoritos", reg);
  return true;
}

class FonteFavoritos extends Fonte {
  get persistente() { return false; }
  get fixa() { return true; }
  get iconePadrao() { return "fa-solid fa-star"; }
  /** resolver(id) → fonte de origem; definido pela janela */
  resolver = () => null;
  async listar() {
    await carregarFavoritos();
    return [...favoritos.values()].map(f => ({
      nome: f.nome, caminho: f.chave, pasta: false, tipo: f.tipo, ext: f.ext, url: f.url ?? undefined, drive: f.drive ?? undefined,
      data: f.quando, origem: f.fonteId, caminhoOrigem: f.caminho, fonteNome: f.fonteNome
    }));
  }
  #origem(e) {
    const f = this.resolver(e.origem);
    if (!f) throw new Error(t("Erro.FonteFechada", { nome: e.fonteNome ?? "?" }));
    return f;
  }
  urlDireta(e) {
    try { return this.#origem(e).urlDireta({ ...e, caminho: e.caminhoOrigem }); } catch { return e.url ?? null; }
  }
  async arquivo(e) {
    const f = this.#origem(e);
    if (await f.estado() !== "ok") throw new Error(t("Erro.FonteSemAcesso", { nome: f.nome }));
    return f.arquivo({ ...e, caminho: e.caminhoOrigem, handle: undefined });
  }
}

const MAX_RECENTES = 300;

/** Guarda o que foi enviado (já está no servidor: dá para mandar de novo sem a fonte original) */
export async function registrarRecentes(itens) {
  for (const { url, entrada: e } of itens) {
    if (!url) continue;
    await db.gravar("recentes", { url, nome: e.nome, tipo: e.tipo, ext: e.ext ?? extDe(e.nome), quando: Date.now() });
  }
  const todos = await db.todas("recentes");
  if (todos.length > MAX_RECENTES) {
    for (const r of todos.sort((a, b) => b.quando - a.quando).slice(MAX_RECENTES)) await db.apagar("recentes", r.url);
  }
}

class FonteRecentes extends Fonte {
  get persistente() { return false; }
  get fixa() { return true; }
  get iconePadrao() { return "fa-solid fa-clock-rotate-left"; }
  /** Sempre do mais novo para o mais antigo */
  get ordemFixa() { return { ordem: "data", inversa: true }; }
  async listar() {
    return (await db.todas("recentes")).map(r => ({ nome: r.nome, caminho: r.url, url: r.url, pasta: false, tipo: r.tipo, ext: r.ext, data: r.quando }));
  }
  urlDireta(e) { return e.url; }
  async arquivo(e) {
    const r = await fetch(e.url);
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    const b = await r.blob();
    return new File([b], e.nome, { type: b.type });
  }
  async remover(urls) { for (const u of urls) await db.apagar("recentes", u); }
}

const CLASSES = { pasta: FontePasta, temporaria: FonteMemoria, colados: FonteMemoria, servidor: FonteServidor, links: FonteLinks };
export const criarFonte = dados => new (CLASSES[dados.tipo] ?? FonteServidor)(dados);

/* Fontes da sessão (temporárias e colados) sobrevivem a fechar e abrir a janela */
const daSessao = [];

const fixas = [];
export async function carregarFontes() {
  if (!fixas.length) fixas.push(
    new FonteFavoritos({ id: "favoritos", nome: t("Favoritos"), tipo: "favoritos" }),
    new FonteRecentes({ id: "recentes", nome: t("Recentes"), tipo: "recentes" })
  );
  await carregarFavoritos();
  const salvas = (await db.todas("fontes")).map(criarFonte);
  return [...fixas, ...[...salvas, ...daSessao].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))];
}

export async function guardarFonte(f) {
  if (f.fixa) return;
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
