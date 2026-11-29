/* Redução de imagens, miniaturas e envio para o servidor do Foundry */

import { ID, FP, QUALIDADES, REDUZIVEIS, SUBPASTAS, extDe, semExt, slug, t } from "./constantes.js";
import { db } from "./db.js";
import { converterParaOgg, vaiConverter } from "./audio.js";

/* ---------- redução ---------- */

async function decodificar(file, largura, altura) {
  try {
    if (largura) return await createImageBitmap(file, { resizeWidth: largura, resizeHeight: altura, resizeQuality: "high" });
    return await createImageBitmap(file);
  } catch {
    // Alguns formatos só abrem por <img>
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return await createImageBitmap(img, largura ? { resizeWidth: largura, resizeHeight: altura, resizeQuality: "high" } : {});
    } finally { URL.revokeObjectURL(url); }
  }
}

async function paraWebp(bmp, qualidade) {
  const cv = new OffscreenCanvas(bmp.width, bmp.height);
  cv.getContext("2d").drawImage(bmp, 0, 0);
  bmp.close?.();
  return cv.convertToBlob({ type: "image/webp", quality: qualidade });
}

/** Dimensões da imagem reduzida para a qualidade escolhida */
export function dimensoesReduzidas(w, h, qualidade) {
  const q = QUALIDADES[qualidade];
  if (!q || !w || !h) return { w, h };
  const e = Math.min(1, q.lado / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * e)), h: Math.max(1, Math.round(h * e)) };
}

/** Reduz uma imagem para WebP. Devolve o próprio arquivo se não der para reduzir ou se não compensar. */
export async function reduzirImagem(file, qualidade) {
  const q = QUALIDADES[qualidade];
  if (!q || !(REDUZIVEIS.includes(extDe(file.name)) || /^image\/(png|jpe?g|webp|bmp|avif)$/.test(file.type))) return file;
  const original = await decodificar(file);
  const { w, h } = dimensoesReduzidas(original.width, original.height, qualidade);
  const encolhe = w < original.width;
  let bmp = original;
  if (encolhe) { bmp = await createImageBitmap(original, { resizeWidth: w, resizeHeight: h, resizeQuality: "high" }); original.close?.(); }
  const blob = await paraWebp(bmp, q.q);
  if (!encolhe && blob.size >= file.size) return file;
  return new File([blob], `${semExt(file.name)}.webp`, { type: "image/webp", lastModified: file.lastModified });
}

/* ---------- miniaturas (fila com no máximo 4 ao mesmo tempo, guardadas no banco local) ---------- */

const fila = [];
let ativos = 0;
const MAX = 4;
function proximo() {
  while (ativos < MAX && fila.length) {
    const { fn, resolve } = fila.shift();
    ativos++;
    fn().then(resolve, () => resolve(null)).finally(() => { ativos--; proximo(); });
  }
}
const agendar = fn => new Promise(resolve => { fila.push({ fn, resolve }); proximo(); });
/** Esvazia a fila ao trocar de pasta (as pendentes resolvem como null) */
export function cancelarMiniaturas() { for (const p of fila.splice(0)) p.resolve(null); }

const LADO_MINI = 256;

export async function miniatura(fonte, e) {
  const chave = `${fonte.id}|${e.caminho}|${e.tamanho ?? ""}|${e.data ?? ""}`;
  const guardada = await db.ler("miniaturas", chave);
  if (guardada) return guardada;
  return agendar(async () => {
    const file = await fonte.arquivo(e);
    if (e.ext === "svg") return file;                            // vetorial: a própria imagem
    const bmp = await decodificar(file);
    const { w, h } = (() => { const s = Math.min(1, LADO_MINI / Math.max(bmp.width, bmp.height)); return { w: Math.round(bmp.width * s) || 1, h: Math.round(bmp.height * s) || 1 }; })();
    const peq = await createImageBitmap(bmp, { resizeWidth: w, resizeHeight: h, resizeQuality: "medium" });
    bmp.close?.();
    const blob = await paraWebp(peq, 0.75);
    db.gravar("miniaturas", blob, chave);
    return blob;
  });
}

/* ---------- impressão digital (para não enviar o mesmo arquivo duas vezes) ---------- */

/** FNV-1a de 64 bits (duas metades de 32): funciona também sem https, onde crypto.subtle não existe */
async function impressao(file) {
  const MB = 1024 * 1024;
  const partes = file.size <= 32 * MB ? [file] : [file.slice(0, 8 * MB), file.slice(file.size - 8 * MB)];
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ file.size;
  for (const p of partes) {
    const bytes = new Uint8Array(await p.arrayBuffer());
    for (let i = 0; i < bytes.length; i++) {
      h1 = Math.imul(h1 ^ bytes[i], 0x01000193);
      h2 = Math.imul(h2 ^ bytes[i], 0x050c5d1f);
    }
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0").slice(0, 4);
}

/* ---------- envio ---------- */

export const pastaBase = () => (game.settings.get(ID, "pastaEnvio") || `worlds/${game.world.id}/${ID}`).replace(/\/+$/, "");

const pastasProntas = new Set();
const jaNoServidor = new Map();   // pasta → Set de nomes

async function garantirPasta(dir) {
  if (pastasProntas.has(dir)) return;
  let acc = "";
  for (const seg of dir.split("/").filter(Boolean)) {
    acc = acc ? `${acc}/${seg}` : seg;
    if (pastasProntas.has(acc)) continue;
    try { await FP().browse("data", acc); }
    catch { try { await FP().createDirectory("data", acc, {}); } catch { /* já existe ou sem permissão de navegar */ } }
    pastasProntas.add(acc);
  }
}

async function existentes(dir) {
  if (!jaNoServidor.has(dir)) {
    let nomes = [];
    try { nomes = ((await FP().browse("data", dir)).files ?? []).map(f => decodeURIComponent(f.split("/").pop())); } catch { /* sem permissão de navegar */ }
    jaNoServidor.set(dir, new Set(nomes));
  }
  return jaNoServidor.get(dir);
}

/** Envia um arquivo para a pasta do módulo e devolve o caminho no servidor. Mesmo conteúdo = mesmo nome = não envia de novo. */
export async function enviarArquivo(file, { tipo = "outro", sufixo = "" } = {}) {
  if (!game.user.can("FILES_UPLOAD")) throw new Error(t("Erro.SemPermissao"));
  const dir = `${pastaBase()}/${SUBPASTAS[tipo] ?? "outros"}`;
  const nome = `${slug(semExt(file.name)) || "arquivo"}-${await impressao(file)}${sufixo}.${extDe(file.name) || "bin"}`;
  await garantirPasta(dir);
  const nomes = await existentes(dir);
  if (nomes.has(nome)) return `${dir}/${nome}`;
  const final = new File([file], nome, { type: file.type, lastModified: file.lastModified });
  const r = await FP().upload("data", dir, final, {}, { notify: false });
  if (!r?.path) throw new Error(t("Erro.Envio"));
  nomes.add(nome);
  return r.path;
}

/** Arquivo que está sendo arrastado da janela (para a cena, a ficha ou o chat) */
export const arrasto = { atual: null };

/**
 * Caminho no servidor de um arquivo da fonte, reduzido conforme a qualidade (com cache da sessão).
 * Imagens viram WebP; WAV/FLAC viram OGG Opus. Links que o navegador não deixa baixar (ex.: Google Drive
 * sem API) vão como link, sem reduzir: opcoes.semReducao recebe true nesse caso.
 */
const prontos = new Map();
export async function prepararMidia(fonte, e, qualidade, opcoes = {}) {
  const reduzImg = e.tipo === "imagem" && qualidade !== "original" && (REDUZIVEIS.includes(e.ext) || (!!e.drive && !e.ext));
  const convAudio = e.tipo === "audio" && vaiConverter(e.ext, qualidade, e.tamanho ?? 0);
  const reduz = reduzImg || convAudio;
  const direta = fonte.urlDireta(e);
  if (direta && !reduz) return direta;
  const chave = `${fonte.id}|${e.caminho}|${e.tamanho ?? ""}|${e.data ?? ""}|${reduz ? qualidade : "original"}`;
  if (prontos.has(chave)) return prontos.get(chave);
  let original;
  try { original = await fonte.arquivo(e); }
  catch (err) {
    if (direta && err.semDownload) { opcoes.semReducao = true; return direta; }
    throw err;
  }
  let file = original;
  if (reduzImg) file = await reduzirImagem(original, qualidade);
  else if (convAudio) {
    opcoes.aoStatus?.("audio");
    try { file = (await converterParaOgg(original, qualidade)) ?? original; }
    catch (err) { console.warn("Nean Acervo | conversão de áudio falhou, vai o original", err); }
    if (file.size >= original.size) file = original;
  }
  const caminho = await enviarArquivo(file, { tipo: e.tipo, sufixo: file !== original ? `-${qualidade}` : "" });
  prontos.set(chave, caminho);
  return caminho;
}
