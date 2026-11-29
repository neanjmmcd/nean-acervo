/*
 * Conversão de WAV/FLAC para OGG (Opus) no próprio navegador, sem programa externo:
 * decodifica com a Web Audio API (já em 48 kHz), codifica com o AudioEncoder (WebCodecs)
 * e monta o arquivo .ogg aqui mesmo. MP3, OGG e M4A vão como estão (recodificar só piora).
 * O WebCodecs só existe com https ou localhost; sem ele, o áudio vai original.
 */

import { semExt } from "./constantes.js";

export const CONVERTIVEIS = ["wav", "flac"];
export const KBPS = { leve: 96, boa: 160 };
const TAXA = 48000;
const PRE_SKIP = 312;                         // atraso padrão do codificador Opus a 48 kHz
const LIMITE = 400 * 1024 * 1024;             // acima disso, vai original (memória)

export const podeConverter = () => typeof AudioEncoder === "function" && typeof AudioData === "function" && typeof OfflineAudioContext === "function";

export const vaiConverter = (ext, qualidade, tamanho = 0) =>
  CONVERTIVEIS.includes(ext) && !!KBPS[qualidade] && podeConverter() && tamanho <= LIMITE;

/** Converte; devolve null se o navegador não souber */
export async function converterParaOgg(file, qualidade, aoProgredir) {
  const kbps = KBPS[qualidade];
  if (!kbps || !podeConverter()) return null;
  const ctx = new OfflineAudioContext(1, 1, TAXA);
  const audio = await ctx.decodeAudioData(await file.arrayBuffer());
  const canais = Math.min(2, audio.numberOfChannels);
  const config = { codec: "opus", sampleRate: TAXA, numberOfChannels: canais, bitrate: kbps * 1000 };
  if (!(await AudioEncoder.isConfigSupported(config)).supported) return null;

  const pacotes = [];
  let erro = null;
  const enc = new AudioEncoder({
    output: chunk => { const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); pacotes.push(d); },
    error: e => { erro = e; }
  });
  enc.configure(config);
  const dados = Array.from({ length: canais }, (_, c) => audio.getChannelData(c));
  const BLOCO = TAXA;                          // 1 segundo por vez
  for (let i = 0; i < audio.length; i += BLOCO) {
    if (erro) break;
    const n = Math.min(BLOCO, audio.length - i);
    const plano = new Float32Array(n * canais);
    for (let c = 0; c < canais; c++) plano.set(dados[c].subarray(i, i + n), c * n);
    const quadro = new AudioData({ format: "f32-planar", sampleRate: TAXA, numberOfFrames: n, numberOfChannels: canais, timestamp: Math.round(i * 1e6 / TAXA), data: plano });
    enc.encode(quadro);
    quadro.close();
    if (enc.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 0));
    aoProgredir?.(i / audio.length);
  }
  await enc.flush();
  enc.close();
  if (erro) throw erro;
  return new File([montarOgg(pacotes, canais, audio.length)], `${semExt(file.name)}.ogg`, { type: "audio/ogg" });
}

/* ---------- contêiner Ogg ---------- */

const TABELA = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
    t[i] = r >>> 0;
  }
  return t;
})();
function crc(bytes) {
  let c = 0;
  for (let i = 0; i < bytes.length; i++) c = ((c << 8) ^ TABELA[((c >>> 24) ^ bytes[i]) & 0xff]) >>> 0;
  return c;
}

function pagina(pacotes, { granulo, serie, seq, flags }) {
  const seg = [];
  for (const p of pacotes) {
    for (let n = p.length; ; n -= 255) { if (n >= 255) seg.push(255); else { seg.push(n); break; } }
  }
  const corpo = pacotes.reduce((s, p) => s + p.length, 0);
  const b = new Uint8Array(27 + seg.length + corpo);
  const v = new DataView(b.buffer);
  b.set([0x4f, 0x67, 0x67, 0x53], 0);          // "OggS"
  b[4] = 0; b[5] = flags;
  v.setBigUint64(6, BigInt(granulo), true);
  v.setUint32(14, serie, true);
  v.setUint32(18, seq, true);
  b[26] = seg.length;
  b.set(seg, 27);
  let o = 27 + seg.length;
  for (const p of pacotes) { b.set(p, o); o += p.length; }
  v.setUint32(22, crc(b), true);
  return b;
}

function montarOgg(pacotes, canais, amostras) {
  const serie = (Math.random() * 0xffffffff) >>> 0;
  const txt = s => new TextEncoder().encode(s);
  const head = new Uint8Array(19);
  const hv = new DataView(head.buffer);
  head.set(txt("OpusHead"), 0);
  head[8] = 1; head[9] = canais;
  hv.setUint16(10, PRE_SKIP, true);
  hv.setUint32(12, TAXA, true);
  hv.setInt16(16, 0, true);
  head[18] = 0;
  const vendor = txt("Nean Acervo");
  const tags = new Uint8Array(8 + 4 + vendor.length + 4);
  const tv = new DataView(tags.buffer);
  tags.set(txt("OpusTags"), 0);
  tv.setUint32(8, vendor.length, true);
  tags.set(vendor, 12);
  tv.setUint32(12 + vendor.length, 0, true);

  const paginas = [pagina([head], { granulo: 0, serie, seq: 0, flags: 0x02 }), pagina([tags], { granulo: 0, serie, seq: 1, flags: 0 })];
  let seq = 2, feitos = 0, grupo = [], segs = 0;
  const POR_PACOTE = 960;                       // quadros de 20 ms
  const fechar = ultimo => {
    const granulo = ultimo ? PRE_SKIP + amostras : PRE_SKIP + Math.min(feitos * POR_PACOTE, amostras);
    paginas.push(pagina(grupo, { granulo, serie, seq: seq++, flags: ultimo ? 0x04 : 0 }));
    grupo = []; segs = 0;
  };
  for (let i = 0; i < pacotes.length; i++) {
    const p = pacotes[i];
    const n = Math.floor(p.length / 255) + 1;
    if (segs + n > 255 || grupo.length >= 50) fechar(false);
    grupo.push(p); segs += n; feitos++;
  }
  fechar(true);
  return new Blob(paginas, { type: "audio/ogg" });
}
