/* Configuração do Google Drive (só o mestre): chave de API guardada só neste navegador */

import { ID, esc, t } from "./constantes.js";
import { chaveGoogle, testarChave } from "./driveapi.js";
import { pastaDrive } from "./links.js";

const { ApplicationV2 } = foundry.applications.api;

export class JanelaDrive extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "nean-acervo-drive",
    classes: [ID, "nean-acervo-drive"],
    window: { title: "NEAN_ACERVO.Drive.Titulo", icon: "fa-brands fa-google-drive", resizable: true },
    position: { width: 520, height: "auto" }
  };

  static abrir() {
    const j = foundry.applications.instances.get("nean-acervo-drive");
    if (j) { j.bringToFront(); return j; }
    return new JanelaDrive().render({ force: true });
  }

  async _renderHTML() {
    const el = document.createElement("div");
    el.className = "nad-raiz";
    el.innerHTML = `
      <p>${t("Drive.Explica")}</p>
      <ol class="nad-passos">
        <li>${t("Drive.Passo1")}</li>
        <li>${t("Drive.Passo2")}</li>
        <li>${t("Drive.Passo3")}</li>
        <li>${t("Drive.Passo4")}</li>
        <li>${t("Drive.Passo5")}</li>
      </ol>
      <div class="form-group">
        <label>${t("Drive.Chave")}</label>
        <div class="nad-linha">
          <input type="password" name="chave" value="${esc(chaveGoogle())}" autocomplete="off" spellcheck="false" placeholder="AIza…">
          <button type="button" class="nad-ver" data-tooltip="${t("Drive.Mostrar")}"><i class="fa-solid fa-eye"></i></button>
        </div>
      </div>
      <div class="form-group">
        <label>${t("Drive.PastaTeste")}</label>
        <input type="text" name="pasta" placeholder="https://drive.google.com/drive/folders/…">
      </div>
      <p class="nad-resultado"></p>
      <p class="hint">${t("Drive.Privacidade")}</p>
      <footer class="nad-botoes">
        <button type="button" data-acao="testar"><i class="fa-solid fa-vial"></i> ${t("Drive.Testar")}</button>
        <button type="button" data-acao="apagar"><i class="fa-solid fa-trash"></i> ${t("Drive.Apagar")}</button>
        <button type="button" data-acao="salvar"><i class="fa-solid fa-floppy-disk"></i> ${t("Drive.Salvar")}</button>
      </footer>`;
    return el;
  }

  _replaceHTML(result, content) { content.replaceChildren(result); }

  _onRender() {
    const el = this.element;
    const campo = el.querySelector('[name="chave"]');
    const res = el.querySelector(".nad-resultado");
    const mostrar = (ok, msg) => { res.className = `nad-resultado ${ok ? "ok" : "erro"}`; res.innerHTML = msg; };
    el.querySelector(".nad-ver").addEventListener("click", () => { campo.type = campo.type === "password" ? "text" : "password"; });
    el.querySelector('[data-acao="testar"]').addEventListener("click", async () => {
      const link = el.querySelector('[name="pasta"]').value.trim();
      const p = link ? pastaDrive(link) : null;
      if (link && !p) return mostrar(false, t("Aviso.LinkPastaInvalido"));
      mostrar(true, `<i class="fa-solid fa-spinner fa-spin"></i> ${t("Drive.Testando")}`);
      try {
        const r = await testarChave(campo.value.trim(), p?.id, p?.chave);
        mostrar(true, `<i class="fa-solid fa-circle-check"></i> ${r.nome ? t("Drive.OkPasta", { nome: esc(r.nome) }) : t("Drive.Ok")}`);
      } catch (e) {
        mostrar(false, `<i class="fa-solid fa-circle-xmark"></i> ${esc(e.message)}`);
      }
    });
    el.querySelector('[data-acao="salvar"]').addEventListener("click", async () => {
      await game.settings.set(ID, "chaveGoogle", campo.value.trim());
      ui.notifications.info(t(campo.value.trim() ? "Drive.Salva" : "Drive.Apagada"));
      this.#atualizarAcervo();
      this.close();
    });
    el.querySelector('[data-acao="apagar"]').addEventListener("click", async () => {
      campo.value = "";
      await game.settings.set(ID, "chaveGoogle", "");
      ui.notifications.info(t("Drive.Apagada"));
      this.#atualizarAcervo();
    });
  }

  /** Abas do Drive passam a listar (ou voltam ao modo sem chave) */
  #atualizarAcervo() {
    const j = foundry.applications.instances.get("nean-acervo-janela");
    if (!j) return;
    for (const f of j.fontes ?? []) if (f.tipo === "links") f.erroApi = null;
    j.recarregar();
  }
}
