/*
 * Links de arquivos (sem API): Google Drive, Dropbox e links diretos.
 * Sem chave de API não dá para listar uma pasta do Drive; o módulo mostra a pasta numa janela embutida
 * do próprio Google (embeddedfolderview) e você arrasta ou cola os links dos arquivos.
 */

import { extDe, tipoDe } from "./constantes.js";

const ID_DRIVE = /^[\w-]{20,}$/;

/*
 * Pastas e arquivos antigos do Drive (ID começando com "0B") só abrem com o "resourcekey" do link:
 * sem ele o Google responde 401. Por isso o módulo guarda { id, chave } e repete a chave nos endereços.
 * Testado: a listagem da pasta não tem CORS (o navegador não pode ler), mas os downloads
 * (drive.usercontent.google.com e lh3.googleusercontent.com) têm, então dá para reduzir e enviar.
 */

/** Pasta do Drive a partir de um link: { id, chave } ou null */
export function pastaDrive(texto) {
  try {
    const u = new URL(String(texto).trim());
    if (!/(^|\.)drive\.google\.com$/.test(u.hostname)) return null;
    const m = u.pathname.match(/\/folders\/([\w-]+)/);
    const id = m?.[1] ?? (u.pathname.includes("embeddedfolderview") ? u.searchParams.get("id") : null);
    return id ? { id, chave: u.searchParams.get("resourcekey") || null } : null;
  } catch { return null; }
}

/** Arquivo do Drive a partir de um link: { id, chave, google } ou null (google = Documento/Planilha do Google) */
export function arquivoDrive(texto) {
  try {
    const u = new URL(String(texto).trim());
    if (!/(^|\.)(drive|docs)\.google\.com$|(^|\.)drive\.usercontent\.google\.com$|^lh\d\.googleusercontent\.com$/.test(u.hostname)) return null;
    if (u.pathname.includes("/folders/")) return null;
    const m = u.pathname.match(/\/(?:file\/d|d)\/([\w-]+)/);
    const id = m?.[1] ?? u.searchParams.get("id");
    if (!id || !ID_DRIVE.test(id)) return null;
    return { id, chave: u.searchParams.get("resourcekey") || null, google: /docs\.google\.com$/.test(u.hostname) };
  } catch { return null; }
}

const rk = chave => chave ? `&resourcekey=${encodeURIComponent(chave)}` : "";

/** Endereços do Drive para cada uso */
export const drive = {
  imagem: (id, chave) => chave ? drive.baixar(id, chave) : `https://lh3.googleusercontent.com/d/${id}`,
  baixar: (id, chave) => `https://drive.usercontent.google.com/download?id=${id}&export=download${rk(chave)}`,
  embutir: (id, chave) => `https://drive.google.com/file/d/${id}/preview${chave ? `?resourcekey=${encodeURIComponent(chave)}` : ""}`,
  pasta: (id, chave) => `https://drive.google.com/embeddedfolderview?id=${id}${rk(chave)}#grid`,
  abrirPasta: (id, chave) => `https://drive.google.com/drive/folders/${id}${chave ? `?resourcekey=${encodeURIComponent(chave)}` : ""}`
};

function nomeDoLink(u) {
  const ultimo = u.pathname.split("/").filter(Boolean).at(-1) ?? "";
  try { return decodeURIComponent(ultimo); } catch { return ultimo; }
}

/** Transforma um link em item da aba de links. titulo = texto do link, quando vier (arrastado de uma página). */
export function analisarLink(texto, titulo = "") {
  let u;
  try { u = new URL(String(texto).trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const nome = String(titulo ?? "").trim().replace(/\s+/g, " ");

  const pasta = pastaDrive(u.href);
  if (pasta) return { id: `pasta-${pasta.id}`, pastaDrive: pasta.id, chave: pasta.chave, nome: nome || `pasta-${pasta.id}`, tipo: "pasta", ext: "" };

  const arq = arquivoDrive(u.href);
  if (arq) {
    const n = nome && nome.length < 200 ? nome : "";
    // Documentos e planilhas do Google não são arquivos de mídia
    const tipo = arq.google ? "outro" : (n ? tipoDe(n) : "?");
    return { id: `drive-${arq.id}`, drive: arq.id, chave: arq.chave, nome: n || `drive-${arq.id}`, tipo, ext: extDe(n), url: arq.google ? u.href : drive.baixar(arq.id, arq.chave) };
  }

  // Dropbox: link de compartilhamento → link direto
  if (/(^|\.)dropbox\.com$/.test(u.hostname)) {
    u.hostname = "dl.dropboxusercontent.com";
    u.searchParams.delete("dl");
  }
  const n = nome && extDe(nome) ? nome : nomeDoLink(u) || u.hostname;
  return { id: `url-${u.href}`, nome: n, tipo: tipoDe(n) === "outro" ? "?" : tipoDe(n), ext: extDe(n), url: u.href };
}

/** Links e títulos de um evento de arrastar ou colar (uri-list, html com <a>, texto) */
export function linksDoEvento(dt) {
  const achados = new Map();
  const html = dt.getData?.("text/html");
  if (html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    for (const a of doc.querySelectorAll("a[href]")) achados.set(a.href, a.textContent?.trim() || a.title || "");
  }
  const lista = dt.getData?.("text/uri-list") || dt.getData?.("text/plain") || "";
  for (const l of lista.split(/\r?\n/)) {
    const s = l.trim();
    if (s && !s.startsWith("#") && /^https?:\/\//i.test(s) && !achados.has(s)) achados.set(s, "");
  }
  return [...achados].map(([url, titulo]) => ({ url, titulo }));
}

/** Descobre o tipo de um link sem extensão: tenta abrir como imagem, depois como som e como vídeo */
export async function descobrirTipo(item) {
  const tenta = (el, evOk, src) => new Promise(resolve => {
    const fim = ok => { clearTimeout(tempo); el.removeAttribute("src"); el.load?.(); resolve(ok); };
    const tempo = setTimeout(() => fim(false), 8000);
    el.addEventListener(evOk, () => fim(true), { once: true });
    el.addEventListener("error", () => fim(false), { once: true });
    el.preload = "metadata";
    el.src = src;
  });
  const img = item.drive ? drive.imagem(item.drive, item.chave) : item.url;
  if (await tenta(new Image(), "load", img)) return "imagem";
  if (await tenta(document.createElement("video"), "loadedmetadata", item.url)) {
    // <video> também abre áudio: sem largura é som
    const v = document.createElement("video");
    const ehVideo = await new Promise(r => {
      v.preload = "metadata";
      v.addEventListener("loadedmetadata", () => r(v.videoWidth > 0), { once: true });
      v.addEventListener("error", () => r(false), { once: true });
      v.src = item.url;
      setTimeout(() => r(false), 8000);
    });
    v.removeAttribute("src");
    return ehVideo ? "video" : "audio";
  }
  return "outro";
}

/** Endereço para mostrar/enviar conforme o tipo (o Drive tem um endereço próprio para imagens) */
export function urlDoItem(item) {
  if (item.drive && item.tipo === "imagem") return drive.imagem(item.drive, item.chave);
  return item.url;
}
