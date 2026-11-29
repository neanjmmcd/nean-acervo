/* Manual do Nean Acervo dentro do Foundry (português ou inglês, conforme o idioma do jogo) */

import { ID } from "./constantes.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class ManualAcervo extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "nean-acervo-manual",
    classes: [ID, "nean-acervo-manual-janela"],
    window: { title: "NEAN_ACERVO.Manual.Titulo", icon: "fa-solid fa-book-open", resizable: true },
    position: { width: 760, height: Math.min(860, window.innerHeight - 80) }
  };
  static PARTS = { main: { template: `modules/${ID}/templates/manual.hbs`, scrollable: [".nam-manual"] } };

  static abrir(secao) {
    const aberta = foundry.applications.instances.get("nean-acervo-manual");
    if (aberta) { aberta.bringToFront(); aberta.irPara(secao); return aberta; }
    const m = new ManualAcervo();
    m._secao = secao;
    return m.render({ force: true });
  }

  async _prepareContext() {
    return { pt: String(game.i18n.lang).startsWith("pt"), img: `modules/${ID}/manual`, gm: game.user.isGM };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    // Figura sem imagem (print ainda não colocado): some, sem quebrar o texto
    for (const img of this.element.querySelectorAll(".nam-manual figure img")) {
      img.addEventListener("error", () => img.closest("figure")?.remove(), { once: true });
    }
    // Índice clicável
    for (const a of this.element.querySelectorAll("[data-ir]")) {
      a.addEventListener("click", ev => { ev.preventDefault(); this.irPara(a.dataset.ir); });
    }
    if (this._secao) { this.irPara(this._secao); this._secao = null; }
  }

  irPara(secao) {
    if (!secao) return;
    this.element?.querySelector(`#nam-${secao}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}
