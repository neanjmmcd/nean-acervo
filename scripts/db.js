/* Banco local do navegador (IndexedDB): abas salvas e miniaturas. Fica só neste computador. */

const NOME = "nean-acervo";
const VERSAO = 1;
let conexao = null;

function abrir() {
  conexao ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NOME, VERSAO);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains("fontes")) d.createObjectStore("fontes", { keyPath: "id" });
      if (!d.objectStoreNames.contains("miniaturas")) d.createObjectStore("miniaturas");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return conexao;
}

async function operar(loja, modo, fn) {
  const d = await abrir();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(loja, modo);
    const req = fn(tx.objectStore(loja));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Todas as operações falham em silêncio (janela privada, armazenamento bloqueado…) */
const seguro = (p, padrao) => p.catch(e => { console.warn("Nean Acervo | banco local indisponível", e); return padrao; });

export const db = {
  todas: loja => seguro(operar(loja, "readonly", s => s.getAll()), []),
  ler: (loja, chave) => seguro(operar(loja, "readonly", s => s.get(chave)), undefined),
  gravar: (loja, valor, chave) => seguro(operar(loja, "readwrite", s => chave === undefined ? s.put(valor) : s.put(valor, chave)), undefined),
  apagar: (loja, chave) => seguro(operar(loja, "readwrite", s => s.delete(chave)), undefined),
  limpar: loja => seguro(operar(loja, "readwrite", s => s.clear()), undefined)
};
