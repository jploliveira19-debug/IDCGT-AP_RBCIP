/*
 * Fluxo do participante — IDCGT-AP | RBCIP
 * ------------------------------------------------------------
 * 1. Mostra TCLE e Aviso de Privacidade (com download dos PDFs).
 * 2. Só abre o questionário depois do aceite; a recusa encerra.
 * 3. Nenhuma pergunta é obrigatória. Q27–Q34 só aparecem se Q08 = 1 (Sim).
 * 4. Envia UMA linha para a planilha (via Apps Script) e espera a confirmação.
 * 5. Confirmada a gravação, oferece a devolutiva opcional (se o administrador
 *    aprovou a versão atual do modelo). A devolutiva é gerada aqui no navegador.
 *
 * Privacidade: as respostas ficam apenas na memória desta aba (variável
 * `respostas`). Não usamos cookies, localStorage, sessionStorage nem
 * identificadores. Nenhum dado é enviado antes do botão "Enviar respostas".
 */
(function () {
  "use strict";

  var CFG = window.CONFIG;
  var Q = window.QUESTIONARIO;
  var FB = window.FEEDBACK;

  var itens = {};
  Q.itens.forEach(function (it) { itens[it.codigo] = it; });
  var CODIGOS = Q.itens.map(function (it) { return it.codigo; });

  var INSTRUCOES = {
    "Perfil": "Todas as questões são facultativas. As informações de perfil são coletadas por faixas e usadas apenas de forma agregada.",
    "Competências transversais": "Indique com que frequência cada afirmação descreve a sua atuação profissional.",
    "Práticas organizacionais": "Indique em que medida cada prática é observada na RBCIP. Se não souber ou se não se aplicar, marque “Não sei/não se aplica”.",
    "Competências gerenciais": "Este bloco aparece porque você indicou ter responsabilidade pela coordenação de pessoas, equipes ou projetos. Indique com que frequência cada afirmação descreve a sua atuação.",
    "Questões abertas": "Respostas facultativas. Não mencione nomes, projetos sigilosos ou fatos capazes de identificar você ou terceiros."
  };

  /* ---------------- Estado (somente em memória) ---------------- */
  var respostas = {};
  var etapaAtual = 0;
  var enviado = false;
  var feedbackLiberado = false;

  /* ---------------- Utilitários ---------------- */
  function $(id) { return document.getElementById(id); }

  function mostrarTela(id) {
    document.querySelectorAll(".tela").forEach(function (t) { t.hidden = (t.id !== id); });
    window.scrollTo(0, 0);
    var h = document.querySelector("#" + id + " h1");
    if (h) h.focus({ preventScroll: true });
  }

  function el(tag, attrs, filhos) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "texto") n.textContent = attrs[k];
      else if (k === "classe") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (filhos || []).forEach(function (f) { if (f) n.appendChild(f); });
    return n;
  }

  function gerencialAtivo() { return respostas.Q08 === "1"; }

  function itemVisivel(cod) {
    var c = itens[cod].condicao;
    if (!c) return true;
    return Object.keys(c).every(function (k) { return respostas[k] === c[k]; });
  }

  function limparGerenciais() {
    FB.ITENS_GERENCIAIS.forEach(function (c) { delete respostas[c]; });
  }

  function apagarTudo() {
    respostas = {};
    $("perguntas").textContent = "";
    $("conteudo-feedback").textContent = "";
  }

  /* ---------------- Etapas ---------------- */
  function etapas() {
    var lista = Q.blocos.filter(function (b) {
      return b.itens.some(itemVisivel);
    }).map(function (b) { return { tipo: "bloco", nome: b.nome, itens: b.itens.filter(itemVisivel) }; });
    lista.push({ tipo: "envio", nome: "Revisão e envio" });
    return lista;
  }

  /* ---------------- Consentimento ---------------- */
  function iniciarConsentimento() {
    $("link-pdf-tcle").href = CFG.PDF_TCLE;
    $("link-pdf-aviso").href = CFG.PDF_AVISO;

    $("form-consentimento").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var marcado = document.querySelector('input[name="consentimento"]:checked');
      if (!marcado) { $("erro-consentimento").hidden = false; return; }
      $("erro-consentimento").hidden = true;
      if (marcado.value === "sim") {
        etapaAtual = 0;
        renderizarEtapa();
        mostrarTela("tela-questionario");
        $("titulo-etapa").focus();
      } else {
        apagarTudo();
        registrarRecusa();
        mostrarTela("tela-recusa");
      }
    });
  }

  /* ---------------- Renderização das perguntas ---------------- */
  function criarPergunta(cod) {
    var it = itens[cod];
    var idBase = "q-" + cod;

    if (it.formato === "texto") {
      var wrap = el("div", { classe: "pergunta pergunta-texto" });
      var lbl = el("label", { for: idBase }, [
        el("span", { classe: "codigo", texto: cod }),
        document.createTextNode(" " + it.texto)
      ]);
      var ta = el("textarea", { id: idBase, rows: "4", maxlength: "4000", "aria-describedby": idBase + "-dica" });
      ta.value = respostas[cod] || "";
      ta.addEventListener("input", function () {
        if (ta.value.trim() === "") delete respostas[cod]; else respostas[cod] = ta.value;
      });
      wrap.appendChild(lbl);
      wrap.appendChild(ta);
      wrap.appendChild(el("p", { id: idBase + "-dica", classe: "dica", texto: "Facultativa. Evite nomes ou detalhes que identifiquem pessoas ou projetos." }));
      return wrap;
    }

    var fs = el("fieldset", { classe: "pergunta pergunta-" + it.formato });
    fs.appendChild(el("legend", {}, [
      el("span", { classe: "codigo", texto: cod }),
      document.createTextNode(" " + it.texto)
    ]));
    var grupo = el("div", { classe: "opcoes opcoes-" + it.formato });

    it.opcoes.forEach(function (op) {
      var id = idBase + "-" + op.valor.replace(/[^a-z0-9]/gi, "_").slice(0, 40);
      var input = el("input", { type: "radio", name: idBase, id: id, value: op.valor });
      if (respostas[cod] === op.valor) input.checked = true;
      input.addEventListener("change", function () {
        respostas[cod] = op.valor;
        if (cod === "Q08" && op.valor !== "1") limparGerenciais();
        atualizarContador();
      });
      var classes = "opcao";
      if (it.formato === "escala_nsa" && op.valor === "9") classes += " opcao-nsa";
      var label = el("label", { for: id, classe: classes }, [
        input,
        el("span", { classe: "opcao-rotulo" }, [
          it.formato !== "categorica" ? el("span", { classe: "opcao-num", texto: op.valor === "9" ? "NSA" : op.valor }) : null,
          el("span", { classe: "opcao-texto", texto: op.rotulo })
        ])
      ]);
      grupo.appendChild(label);
    });
    fs.appendChild(grupo);

    var limpar = el("button", { type: "button", classe: "link-limpar", texto: "Limpar resposta" });
    limpar.addEventListener("click", function () {
      delete respostas[cod];
      if (cod === "Q08") limparGerenciais();
      fs.querySelectorAll("input").forEach(function (i) { i.checked = false; });
      atualizarContador();
    });
    fs.appendChild(limpar);
    return fs;
  }

  function contarRespondidas() {
    return CODIGOS.filter(function (c) {
      return itemVisivel(c) && respostas[c] !== undefined && respostas[c] !== "";
    }).length;
  }
  function contarVisiveis() { return CODIGOS.filter(itemVisivel).length; }

  function atualizarContador() {
    var lista = etapas();
    var total = lista.length;
    $("contador-etapa").textContent = "Etapa " + (etapaAtual + 1) + " de " + total + " · " +
      contarRespondidas() + " de " + contarVisiveis() + " questões respondidas (nenhuma é obrigatória)";
    $("barra-progresso").style.width = Math.round(((etapaAtual + 1) / total) * 100) + "%";
  }

  function renderizarEtapa() {
    var lista = etapas();
    if (etapaAtual >= lista.length) etapaAtual = lista.length - 1;
    var etapa = lista[etapaAtual];
    var cont = $("perguntas");
    cont.textContent = "";

    $("titulo-etapa").textContent = etapa.nome;

    if (etapa.tipo === "bloco") {
      $("instrucao-etapa").textContent = INSTRUCOES[etapa.nome] || "";
      etapa.itens.forEach(function (cod) { cont.appendChild(criarPergunta(cod)); });
      $("btn-avancar").textContent = "Avançar →";
      $("btn-avancar").className = "botao botao-primario";
    } else {
      $("instrucao-etapa").textContent = "";
      var resp = contarRespondidas(), vis = contarVisiveis();
      cont.appendChild(el("div", { classe: "caixa-envio" }, [
        el("p", { texto: "Você respondeu " + resp + " de " + vis + " questões. Questões sem resposta serão registradas em branco." }),
        el("p", { texto: "Se quiser revisar alguma resposta, use o botão Voltar." }),
        el("div", { classe: "aviso aviso-alerta" }, [
          el("p", { texto: "Depois do envio, não será possível localizar e excluir sua resposta, porque o banco não contém nenhum identificador individual. Se preferir não participar, basta fechar esta página agora — nada será enviado." })
        ]),
        el("p", { id: "erro-envio", classe: "mensagem-erro", role: "alert", hidden: "" })
      ]));
      $("btn-avancar").textContent = "Enviar respostas";
      $("btn-avancar").className = "botao botao-enviar";
    }
    $("btn-voltar").style.visibility = (etapaAtual === 0) ? "hidden" : "visible";
    atualizarContador();
  }

  function navegar(delta) {
    etapaAtual += delta;
    if (etapaAtual < 0) etapaAtual = 0;
    renderizarEtapa();
    window.scrollTo(0, 0);
    $("titulo-etapa").focus({ preventScroll: true });
  }

  /* ---------------- Envio ---------------- */
  function montarPayload() {
    var dados = {};
    CODIGOS.forEach(function (c) {
      var v = respostas[c];
      dados[c] = (v === undefined || v === null || !itemVisivel(c)) ? "" : String(v);
    });
    if (!gerencialAtivo()) FB.ITENS_GERENCIAIS.forEach(function (c) { dados[c] = ""; });
    return { acao: "registrar", concluido: "1", respostas: dados };
  }

  function mostrarErroEnvio(msg) {
    var e = $("erro-envio");
    if (e) { e.textContent = msg; e.hidden = false; e.focus && e.focus(); }
  }

  function enviar() {
    if (enviado) return;
    var url = (CFG.ENDPOINT_URL || "").trim();
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(url)) {
      mostrarErroEnvio("O endereço de envio ainda não foi configurado (js/config.js). Avise a equipe da pesquisa.");
      return;
    }

    var botao = $("btn-avancar");
    botao.disabled = true; $("btn-voltar").disabled = true;
    $("status-envio").hidden = false;

    var controle = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (controle) controle.abort(); }, CFG.TIMEOUT_ENVIO_MS || 25000);

    fetch(url, {
      method: "POST",
      // text/plain evita a requisição "preflight" de CORS, que o Apps Script não atende.
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(montarPayload()),
      redirect: "follow",
      credentials: "omit",          // não envia cookies de uma eventual sessão Google
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: controle ? controle.signal : undefined
    })
      .then(function (r) { return r.text(); })
      .then(function (texto) {
        var resp;
        try { resp = JSON.parse(texto); } catch (e) { throw new Error("resposta-invalida"); }
        if (!resp || resp.ok !== true) throw new Error(resp && resp.erro ? resp.erro : "falha");
        enviado = true;
        feedbackLiberado = !!(resp.feedback && resp.feedback.impressao === FB.IMPRESSAO);
        posEnvio();
      })
      .catch(function (err) {
        var msg = (err && err.name === "AbortError")
          ? "O servidor demorou para responder e a gravação não foi confirmada. Verifique sua conexão e tente enviar novamente."
          : "Não foi possível confirmar a gravação das respostas" +
            (err && err.message && !/^(falha|resposta-invalida|Failed to fetch|NetworkError.*|Load failed)$/.test(err.message) ? " (" + err.message + ")" : "") +
            ". Suas respostas continuam nesta tela; tente enviar novamente.";
        mostrarErroEnvio(msg);
        botao.disabled = false; $("btn-voltar").disabled = false;
      })
      .then(function () {
        clearTimeout(timer);
        $("status-envio").hidden = true;
      });
  }

  /* ---------------- Registro anônimo da recusa ----------------
   * Envia só {acao:"registrarRecusa"}: nenhuma resposta, data, hora ou identificador.
   * O Apps Script grava uma linha com o valor 1 na aba Registro_Recusas.
   * Não bloqueia a tela: se falhar, a recusa simplesmente não é contada. */
  var recusaRegistrada = false;
  function registrarRecusa() {
    if (recusaRegistrada) return;
    recusaRegistrada = true;
    var url = (CFG.ENDPOINT_URL || "").trim();
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(url)) return;
    try {
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ acao: "registrarRecusa" }),
        redirect: "follow",
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        keepalive: true            // conclui o envio mesmo que a pessoa feche a página
      }).catch(function () { /* sem nova tentativa */ });
    } catch (e) { /* idem */ }
  }

  /* ---------------- Pós-envio e devolutiva ---------------- */
  function posEnvio() {
    $("perguntas").textContent = "";       // remove o formulário da página
    mostrarTela("tela-sucesso");
    if (feedbackLiberado) {
      $("oferta-feedback").hidden = false;
      $("sem-feedback").hidden = true;
    } else {
      apagarTudo();
      $("oferta-feedback").hidden = true;
      $("sem-feedback").hidden = false;
    }
  }

  function iniciarFeedback() {
    $("btn-ver-feedback").addEventListener("click", function () {
      var resultado = FB.gerar(respostas);
      FB.renderizar(resultado, $("conteudo-feedback"));
      mostrarTela("tela-feedback");
    });
    $("btn-recusar-feedback").addEventListener("click", function () {
      apagarTudo();
      mostrarTela("tela-fim");
    });
    // PDF: usa a impressão do próprio navegador ("Salvar como PDF").
    // Nada é enviado; o arquivo é gerado e salvo só no dispositivo do participante.
    $("btn-pdf-feedback").addEventListener("click", function () {
      $("data-feedback").textContent = new Date().toLocaleDateString("pt-BR");
      var tituloOriginal = document.title;
      document.title = "Devolutiva_IDCGT-AP_RBCIP";          // vira o nome sugerido do arquivo
      var restaurar = function () {
        document.title = tituloOriginal;
        window.removeEventListener("afterprint", restaurar);
      };
      window.addEventListener("afterprint", restaurar);
      window.print();
      setTimeout(restaurar, 1000);                           // garantia para navegadores sem afterprint
    });
    $("btn-encerrar-feedback").addEventListener("click", function () {
      apagarTudo();
      mostrarTela("tela-fim");
    });
  }

  /* ---------------- Início ---------------- */
  document.addEventListener("DOMContentLoaded", function () {
    iniciarConsentimento();
    iniciarFeedback();
    $("btn-voltar").addEventListener("click", function () { navegar(-1); });
    $("btn-avancar").addEventListener("click", function () {
      var lista = etapas();
      if (lista[etapaAtual].tipo === "envio") enviar(); else navegar(1);
    });
  });
})();
