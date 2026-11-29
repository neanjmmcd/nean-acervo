/*
 * Google Drive com chave de API (opcional): lista pastas compartilhadas como "qualquer pessoa com o link".
 * A chave fica só no navegador do mestre (configuração de cliente), nunca no mundo.
 * Sem chave, ou se o Google recusar, a aba do Drive volta para a pasta embutida (modo sem chave).
 */

import { ID, extDe, t, tipoDe } from "./constantes.js";
import { drive } from "./links.js";

const API = "https://www.googleapis.com/drive/v3/files";
const PASTA = "application/vnd.google-apps.folder";
const CAMPOS = "nextPageToken,files(id,name,mimeType,size,modifiedTime,resourceKey,shortcutDetails)";

export const chaveGoogle = () => String(game.settings.get(ID, "chaveGoogle") ?? "").trim();
export const temChave = () => !!chaveGoogle();

/** Erro da API com um motivo que a janela sabe explicar */
class ErroDrive extends Error {
  constructor(motivo, detalhe) { super(t(`Drive.Erro.${motivo}`) + (detalhe ? ` (${detalhe})` : "")); this.motivo = motivo; }
}

function motivoDoErro(status, corpo) {
  const razoes = (corpo?.error?.errors ?? []).map(e => e.reason).concat(corpo?.error?.details?.map(d => d.reason) ?? []);
  const msg = corpo?.error?.message ?? "";
  if (razoes.includes("API_KEY_INVALID") || /API key not valid/i.test(msg)) return "ChaveInvalida";
  if (razoes.some(r => /accessNotConfigured|SERVICE_DISABLED/.test(r)) || /has not been used|is disabled/i.test(msg)) return "ApiDesligada";
  if (razoes.some(r => /API_KEY_HTTP_REFERRER_BLOCKED|API_KEY_SERVICE_BLOCKED|referer/i.test(r)) || /referer|referrer/i.test(msg)) return "ChaveRestrita";
  if (status === 404) return "PastaNaoAchada";
  if (status === 403 && razoes.some(r => /rateLimit|userRateLimit|quota/i.test(r))) return "Limite";
  if (status === 403) return "SemPermissao";
  return "Outro";
}

/**
 * Lista uma pasta. chaves = Map id → resourceKey (pastas antigas precisam dela no cabeçalho).
 * Devolve { pastas: [{id, nome, chave}], arquivos: [{id, nome, tipo, ext, tamanho, data, chave}] }.
 */
export async function listarPasta(id, chaves = new Map(), chave = chaveGoogle()) {
  if (!chave) throw new ErroDrive("SemChave");
  const pastas = [], arquivos = [];
  let pagina = "";
  do {
    const q = `'${id}' in parents and trashed = false`;
    const url = `${API}?q=${encodeURIComponent(q)}&fields=${encodeURIComponent(CAMPOS)}&pageSize=1000&orderBy=folder,name`
      + `&supportsAllDrives=true&includeItemsFromAllDrives=true&key=${encodeURIComponent(chave)}${pagina ? `&pageToken=${encodeURIComponent(pagina)}` : ""}`;
    const cab = {};
    const rks = [...chaves].filter(([, v]) => v).map(([k, v]) => `${k}/${v}`);
    if (rks.length) cab["X-Goog-Drive-Resource-Keys"] = rks.slice(-50).join(",");
    let r;
    try { r = await fetch(url, { headers: cab }); }
    catch (e) { throw new ErroDrive("Rede", e.message); }
    const corpo = await r.json().catch(() => null);
    if (!r.ok) throw new ErroDrive(motivoDoErro(r.status, corpo), corpo?.error?.message);
    for (const f of corpo.files ?? []) {
      // Atalho para outra pasta/arquivo: usa o destino
      const alvoId = f.shortcutDetails?.targetId ?? f.id;
      const mime = f.shortcutDetails?.targetMimeType ?? f.mimeType;
      if (mime === PASTA) { pastas.push({ id: alvoId, nome: f.name, chave: f.resourceKey ?? null }); continue; }
      const google = mime.startsWith("application/vnd.google-apps.");
      arquivos.push({
        id: alvoId, nome: f.name, ext: extDe(f.name), chave: f.resourceKey ?? null,
        tipo: google ? "outro" : tipoPorMime(mime, f.name),
        tamanho: f.size ? Number(f.size) : undefined,
        data: f.modifiedTime ? Date.parse(f.modifiedTime) : undefined
      });
    }
    pagina = corpo.nextPageToken ?? "";
  } while (pagina);
  return { pastas, arquivos };
}

function tipoPorMime(mime, nome) {
  const porNome = tipoDe(nome);
  if (porNome !== "outro") return porNome;
  if (mime.startsWith("image/")) return "imagem";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("text/")) return "texto";
  return "outro";
}

/** Nome e chave de uma pasta (para o nome da aba e as migalhas) */
export async function infoPasta(id, chaveRecurso, chave = chaveGoogle()) {
  const url = `${API}/${encodeURIComponent(id)}?fields=id,name,mimeType,resourceKey&supportsAllDrives=true&key=${encodeURIComponent(chave)}`;
  const cab = chaveRecurso ? { "X-Goog-Drive-Resource-Keys": `${id}/${chaveRecurso}` } : {};
  let r;
  try { r = await fetch(url, { headers: cab }); }
  catch (e) { throw new ErroDrive("Rede", e.message); }
  const corpo = await r.json().catch(() => null);
  if (!r.ok) throw new ErroDrive(motivoDoErro(r.status, corpo), corpo?.error?.message);
  if (corpo.mimeType !== PASTA) throw new ErroDrive("NaoEPasta");
  return { id: corpo.id, nome: corpo.name };
}

/** Endereços de um arquivo listado pela API */
export const urlsArquivo = a => ({
  url: a.tipo === "imagem" ? drive.imagem(a.id, a.chave) : drive.baixar(a.id, a.chave),
  miniatura: a.tipo === "imagem" && !a.chave ? `https://lh3.googleusercontent.com/d/${a.id}=w320` : null
});

/**
 * Testa a chave. Com link de pasta, lê o nome dela; sem link, pede um arquivo que não existe:
 * chave boa responde "não encontrado" (404), chave ruim responde com o motivo.
 */
export async function testarChave(chave, idPasta, chaveRecurso) {
  if (!chave) throw new ErroDrive("SemChave");
  if (idPasta) return infoPasta(idPasta, chaveRecurso, chave);
  let r;
  try { r = await fetch(`${API}/nean-acervo-teste?fields=id&key=${encodeURIComponent(chave)}`); }
  catch (e) { throw new ErroDrive("Rede", e.message); }
  if (r.status === 404) return { ok: true };
  const corpo = await r.json().catch(() => null);
  const motivo = motivoDoErro(r.status, corpo);
  if (motivo === "PastaNaoAchada") return { ok: true };
  throw new ErroDrive(motivo, corpo?.error?.message);
}
