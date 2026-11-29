/* Constantes e utilidades do Nean Acervo */

export const ID = "nean-acervo";

/** Tradução: t("Chave") ou t("Chave", { n: 3 }) */
export const t = (chave, dados) => dados
  ? game.i18n.format(`NEAN_ACERVO.${chave}`, dados)
  : game.i18n.localize(`NEAN_ACERVO.${chave}`);

export const EXTENSOES = {
  imagem: ["png", "jpg", "jpeg", "webp", "gif", "avif", "bmp", "svg"],
  audio: ["mp3", "ogg", "oga", "opus", "wav", "flac", "m4a", "aac"],
  video: ["mp4", "webm", "m4v", "ogv", "mov"],
  pdf: ["pdf"],
  texto: ["txt", "md", "markdown", "json", "csv", "log"]
};

/** Imagens que o módulo sabe reduzir (GIF animado e SVG vão como estão) */
export const REDUZIVEIS = ["png", "jpg", "jpeg", "webp", "bmp", "avif"];

export const ICONES = {
  pasta: "fa-solid fa-folder",
  imagem: "fa-solid fa-image",
  audio: "fa-solid fa-music",
  video: "fa-solid fa-film",
  pdf: "fa-solid fa-file-pdf",
  texto: "fa-solid fa-file-lines",
  outro: "fa-solid fa-file"
};

/** Lado maior e qualidade do WebP de cada opção */
export const QUALIDADES = {
  leve: { lado: 1280, q: 0.8 },
  boa: { lado: 2560, q: 0.9 },
  original: null
};

/** Subpasta de envio por tipo */
export const SUBPASTAS = { imagem: "imagens", audio: "sons", video: "videos", pdf: "documentos", texto: "documentos", outro: "outros" };

export const extDe = nome => {
  const n = String(nome ?? "");
  const i = n.lastIndexOf(".");
  return i > 0 ? n.slice(i + 1).toLowerCase() : "";
};
export const semExt = nome => {
  const n = String(nome ?? "");
  const i = n.lastIndexOf(".");
  return i > 0 ? n.slice(0, i) : n;
};

export function tipoDe(nome) {
  const ext = extDe(nome);
  for (const [tipo, lista] of Object.entries(EXTENSOES)) if (lista.includes(ext)) return tipo;
  return "outro";
}

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const normalizar = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Nome de arquivo seguro: sem acentos, só letras, números e hífen */
export const slug = s => normalizar(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

export function fmtTamanho(bytes) {
  if (!Number.isFinite(bytes)) return "";
  const u = ["B", "KB", "MB", "GB"];
  let v = bytes, i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v < 10 && i ? v.toFixed(1) : Math.round(v)} ${u[i]}`;
}

export const fmtData = ms => Number.isFinite(ms) ? new Date(ms).toLocaleDateString(game.i18n.lang) : "";

/** Quem pode abrir a janela do acervo */
export const podeUsar = () => game.user.isGM || (game.settings.get(ID, "jogadores") && game.user.can("FILES_UPLOAD"));

export const FP = () => foundry.applications.apps.FilePicker.implementation;
