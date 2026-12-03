/*
 * Configuração da aplicação IDCGT-AP | RBCIP
 * ------------------------------------------------------------
 * Este é o ÚNICO arquivo que precisa ser editado na implantação.
 */
window.CONFIG = {
  // URL do Web App do Google Apps Script (termina em /exec).
  // Veja o passo a passo no README.md.
  ENDPOINT_URL: "https://script.google.com/macros/s/AKfycbyHmZxVtWtwxHqv6FePlC9eV71PvDReTRJoZZtRcMUZMXZFOvkah7XTGR3uwWpyXb0oyQ/exec",

  // Número e data do parecer ético favorável.
  // Enquanto estiver vazio, o site mostra o aviso "[INSERIR NÚMERO E DATA ANTES DA PUBLICAÇÃO]".
  PARECER: "",

  // Tempo máximo (ms) para aguardar a confirmação da gravação.
  TIMEOUT_ENVIO_MS: 25000,

  // Caminhos dos PDFs oferecidos para download.
  PDF_TCLE: "docs/TCLE_IDCGT_AP_RBCIP.pdf",
  PDF_AVISO: "docs/Aviso_Privacidade_IDCGT_AP_RBCIP.pdf"
};
