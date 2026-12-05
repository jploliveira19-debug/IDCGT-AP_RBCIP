/*
 * Área do administrador — teste e aprovação da devolutiva (IDCGT-AP | RBCIP)
 * ------------------------------------------------------------
 * - Usa SOMENTE respostas fictícias; nada é gravado na planilha de respostas.
 * - Roda testes automáticos das regras R01, R12, R25, R26 e R27.
 * - Exige que todos os cenários obrigatórios sejam abertos e conferidos.
 * - A aprovação grava no Apps Script apenas: impressão digital, versão e data
 *   da aprovação (Propriedades do Script). A chave de administração é digitada
 *   a cada uso e não fica salva no navegador.
 */
(function () {
  "use strict";

  var CFG = window.CONFIG, FB = window.FEEDBACK, Q = window.QUESTIONARIO;
  var itens = {};
  Q.itens.forEach(function (it) { itens[it.codigo] = it; });

  var TRANSV = FB.ITENS_TRANSVERSAIS, GER = FB.ITENS_GERENCIAIS;
  var PRATICAS = ["Q19", "Q20", "Q21", "Q22", "Q23", "Q24", "Q25", "Q26"];
  var PERFIL = ["Q01", "Q02", "Q03", "Q04", "Q05", "Q06", "Q07"];
  var ABERTAS = ["Q35", "Q36", "Q37", "Q38", "Q39"];

  function $(id) { return document.getElementById(id); }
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
  function preencher(codigos, valores) {
    var o = {};
    codigos.forEach(function (c, i) { o[c] = valores[i % valores.length]; });
    return o;
  }
  function juntar() {
    var o = {};
    Array.prototype.forEach.call(arguments, function (a) { Object.keys(a).forEach(function (k) { o[k] = a[k]; }); });
    return o;
  }

  var PERFIL_FICTICIO = { Q01: "Prefiro não informar", Q02: "30 a 39 anos", Q03: "Graduação", Q04: "Atividades administrativas técnicas ou especializadas", Q05: "Prefiro não informar", Q06: "De 1 a 2 anos", Q07: "De 5 a 9 anos" };
  var ABERTAS_FICTICIAS = { Q35: "[FICTÍCIO] Texto de teste.", Q36: "[FICTÍCIO] Texto de teste." };

  /* ---------------- Cenários fictícios ---------------- */
  var CENARIOS = [
    {
      id: "misto", obrigatorio: true,
      nome: "Coordenação · respostas mistas",
      descricao: "Q08 = Sim. Transversais e gerenciais com valores de 1 a 5 e algumas em branco. Deve listar temas com 1–3 e incluir o bloco gerencial.",
      respostas: juntar(PERFIL_FICTICIO, ABERTAS_FICTICIAS, { Q08: "1" },
        { Q09: "2", Q10: "5", Q11: "3", Q12: "4", Q13: "1", Q14: "", Q15: "4", Q16: "2", Q17: "5", Q18: "3" },
        preencher(PRATICAS, ["1", "9", "3", "5"]),
        { Q27: "2", Q28: "4", Q29a: "1", Q29b: "3", Q30: "5", Q31a: "4", Q31b: "2", Q32: "5", Q33: "3", Q34: "" })
    },
    {
      id: "sem-coord", obrigatorio: true,
      nome: "Sem coordenação (Q08 = Não) com Q27–Q34 preenchidas",
      descricao: "Simula dados inconsistentes: Q27–Q34 com valor 1 apesar de Q08 = Não. Nenhum item gerencial pode aparecer.",
      respostas: juntar(PERFIL_FICTICIO, { Q08: "0" }, preencher(TRANSV, ["4", "2", "5"]), preencher(PRATICAS, ["2"]), preencher(GER, ["1"]))
    },
    {
      id: "q08-nsa", obrigatorio: true,
      nome: "Q08 = Prefiro não informar",
      descricao: "Mesmo com Q27–Q34 baixas, o bloco gerencial não entra (R12).",
      respostas: juntar({ Q08: "9" }, preencher(TRANSV, ["3", "4"]), preencher(GER, ["2"]))
    },
    {
      id: "tudo-alto", obrigatorio: true,
      nome: "Todas as respostas 4 ou 5",
      descricao: "Nenhum tema de desenvolvimento; só a lista de aspectos frequentes.",
      respostas: juntar(PERFIL_FICTICIO, { Q08: "1" }, preencher(TRANSV, ["4", "5"]), preencher(PRATICAS, ["5"]), preencher(GER, ["5", "4"]))
    },
    {
      id: "tudo-baixo", obrigatorio: true,
      nome: "Todas as respostas 1 a 3",
      descricao: "Todos os temas aparecem, com cursos agrupados e sem repetição. Q13 não tem curso pré-selecionado.",
      respostas: juntar({ Q08: "1" }, preencher(TRANSV, ["1", "2", "3"]), preencher(PRATICAS, ["1"]), preencher(GER, ["3", "2", "1"]))
    },
    {
      id: "vazio", obrigatorio: true,
      nome: "Nada respondido",
      descricao: "Participante que enviou o questionário em branco.",
      respostas: {}
    },
    {
      id: "so-praticas", obrigatorio: false,
      nome: "Só práticas organizacionais (Q19–Q26 = 1)",
      descricao: "Práticas organizacionais nunca geram curso individual (R27).",
      respostas: juntar(PERFIL_FICTICIO, preencher(PRATICAS, ["1"]))
    }
  ];
  var vistos = {};
  var cenarioAtual = null;

  /* ---------------- Testes automáticos ---------------- */
  function codigosNoResultado(r) {
    var cods = [];
    r.oportunidades.concat(r.frequentes).forEach(function (g) { g.itens.forEach(function (i) { cods.push(i.codigo); }); });
    return cods;
  }
  function nenhumDe(lista, cods) { return lista.every(function (c) { return cods.indexOf(c) === -1; }); }

  var TESTES = [
    { nome: "Q08 = Não (0): Q27–Q34 são ignoradas", regra: "R12/R25",
      fn: function () { return nenhumDe(GER, codigosNoResultado(FB.gerar(juntar({ Q08: "0" }, preencher(GER, ["1"]))))); } },
    { nome: "Q08 = Prefiro não informar (9): Q27–Q34 são ignoradas", regra: "R12/R25",
      fn: function () { return nenhumDe(GER, codigosNoResultado(FB.gerar(juntar({ Q08: "9" }, preencher(GER, ["1"]))))); } },
    { nome: "Q08 em branco: Q27–Q34 são ignoradas", regra: "R12/R25",
      fn: function () { return nenhumDe(GER, codigosNoResultado(FB.gerar(preencher(GER, ["1"])))); } },
    { nome: "Q08 = Sim (1): Q27–Q34 são consideradas", regra: "R25",
      fn: function () {
        var cods = codigosNoResultado(FB.gerar(juntar({ Q08: "1" }, preencher(GER, ["2"]))));
        return GER.every(function (c) { return cods.indexOf(c) !== -1; });
      } },
    { nome: "Respostas 1, 2 e 3 sinalizam tema; 4 e 5 não", regra: "R26",
      fn: function () {
        var ok = true;
        ["1", "2", "3", "4", "5"].forEach(function (v) {
          var r = FB.gerar({ Q09: v });
          var emOp = r.oportunidades.length === 1, emFreq = r.frequentes.length === 1;
          if (["1", "2", "3"].indexOf(v) !== -1) ok = ok && emOp && !emFreq;
          else ok = ok && !emOp && emFreq;
        });
        return ok;
      } },
    { nome: "Itens em branco e valores inválidos são desconsiderados", regra: "R06",
      fn: function () {
        var r = FB.gerar({ Q09: "", Q10: "7", Q11: null, Q12: "2" });
        return r.respondidos === 1 && codigosNoResultado(r).join() === "Q12";
      } },
    { nome: "Práticas organizacionais (Q19–Q26) nunca entram nem geram curso", regra: "R27",
      fn: function () {
        var r = FB.gerar(juntar({ Q08: "1" }, preencher(PRATICAS, ["1"])));
        return r.respondidos === 0 && r.oportunidades.length === 0 && nenhumDe(PRATICAS, codigosNoResultado(r));
      } },
    { nome: "Perfil e questões abertas não alteram a devolutiva", regra: "R25",
      fn: function () {
        var base = juntar({ Q08: "1" }, preencher(TRANSV, ["2", "5"]), preencher(GER, ["3"]));
        var a = JSON.stringify(FB.gerar(base));
        var b = JSON.stringify(FB.gerar(juntar(base, PERFIL_FICTICIO, ABERTAS_FICTICIAS)));
        return a === b;
      } },
    { nome: "Sem escore geral: resultado só tem temas e contagem", regra: "R01",
      fn: function () {
        var chaves = Object.keys(FB.gerar({ Q09: "1" })).sort().join();
        return chaves === "frequentes,incluiGerencial,oportunidades,respondidos";
      } },
    { nome: "Cursos: todo ID mapeado existe e aponta para escolavirtual.gov.br", regra: "Mapa EV.G",
      fn: function () {
        var m = FB.MODELO, erros = [];
        Object.keys(m.cursosPorItem).forEach(function (cod) {
          m.cursosPorItem[cod].forEach(function (id) {
            var c = m.cursos[id];
            if (!c) erros.push(cod + "→" + id + " inexistente");
            else if (c.link !== "https://www.escolavirtual.gov.br/curso/" + id) erros.push("link do curso " + id);
          });
          if (TRANSV.concat(GER).indexOf(cod) === -1) erros.push(cod + " não é item de devolutiva");
        });
        return erros.length ? erros.join("; ") : true;
      } },
    { nome: "Gerar e exibir a devolutiva não faz requisição de rede", regra: "C20",
      fn: function () {
        var chamadas = 0, fOrig = window.fetch, xOrig = window.XMLHttpRequest.prototype.open, bOrig = navigator.sendBeacon;
        window.fetch = function () { chamadas++; return Promise.reject(new Error("bloqueado")); };
        window.XMLHttpRequest.prototype.open = function () { chamadas++; };
        if (bOrig) navigator.sendBeacon = function () { chamadas++; return false; };
        try {
          var div = document.createElement("div");
          FB.renderizar(FB.gerar(CENARIOS[0].respostas), div);
        } finally {
          window.fetch = fOrig; window.XMLHttpRequest.prototype.open = xOrig;
          if (bOrig) navigator.sendBeacon = bOrig;
        }
        return chamadas === 0;
      } },
    { nome: "Gerar e exibir a devolutiva não grava cookies nem armazenamento local", regra: "C15/C20",
      fn: function () {
        var antes = document.cookie, ls = -1, ss = -1, ls2 = -1, ss2 = -1;
        try { ls = localStorage.length; ss = sessionStorage.length; } catch (e) { /* bloqueado: ok */ }
        FB.renderizar(FB.gerar(CENARIOS[4].respostas), document.createElement("div"));
        try { ls2 = localStorage.length; ss2 = sessionStorage.length; } catch (e) { /* idem */ }
        return document.cookie === antes && ls === ls2 && ss === ss2;
      } }
  ];
  var resultadosTestes = [];

  function rodarTestes() {
    var tbody = $("tbody-testes");
    tbody.textContent = "";
    resultadosTestes = TESTES.map(function (t) {
      var r;
      try { r = t.fn(); } catch (e) { r = "erro: " + e.message; }
      var ok = r === true;
      tbody.appendChild(el("tr", {}, [
        el("td", { texto: t.nome }),
        el("td", { texto: t.regra }),
        el("td", {}, [el("span", { classe: "selo " + (ok ? "selo-ok" : "selo-erro"), texto: ok ? "Passou" : "Falhou" + (typeof r === "string" ? " — " + r : "") })])
      ]));
      return { nome: t.nome, regra: t.regra, ok: ok, detalhe: ok ? "" : String(r) };
    });
  }
  function testesOk() { return resultadosTestes.length > 0 && resultadosTestes.every(function (t) { return t.ok; }); }

  /* ---------------- Cenários: lista e pré-visualização ---------------- */
  function renderizarListaCenarios() {
    var lista = $("lista-cenarios");
    lista.textContent = "";
    CENARIOS.forEach(function (c) {
      var btn = el("button", { type: "button", classe: "cenario" + (cenarioAtual === c.id ? " cenario-ativo" : "") }, [
        el("span", { classe: "cenario-nome", texto: c.nome }),
        el("span", { classe: "cenario-desc", texto: c.descricao }),
        el("span", { classe: "selo " + (vistos[c.id] ? "selo-ok" : (c.obrigatorio ? "selo-alerta" : "")), texto: vistos[c.id] ? "Conferido" : (c.obrigatorio ? "Obrigatório" : "Opcional") })
      ]);
      btn.addEventListener("click", function () { mostrarCenario(c.id, c.nome, c.respostas); });
      lista.appendChild(btn);
    });
  }

  function mostrarCenario(id, nome, respostas) {
    cenarioAtual = id;
    if (id) vistos[id] = true;
    var r = FB.gerar(respostas);
    FB.renderizar(r, $("previa"), { admin: true });
    $("previa-legenda").textContent = "Cenário: " + nome + " · " + r.respondidos + " item(ns) considerado(s) · bloco gerencial " + (r.incluiGerencial ? "incluído" : "não incluído");
    var visiveis = {};
    Object.keys(respostas).sort().forEach(function (k) { if (respostas[k] !== "") visiveis[k] = respostas[k]; });
    $("previa-json").textContent = JSON.stringify(visiveis, null, 2);
    renderizarListaCenarios();
    atualizarPendencias();
    $("painel-previa").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------------- Cenário manual ---------------- */
  function opcoesSelect(cod) {
    var it = itens[cod];
    return [{ valor: "", rotulo: "—" }].concat(it.opcoes.map(function (o) {
      return { valor: o.valor, rotulo: o.valor + " · " + o.rotulo };
    }));
  }
  function montarGradeManual() {
    var grade = $("grade-manual");
    var grupos = [["Triagem", ["Q08"]], ["Transversais", TRANSV], ["Práticas (não entram)", PRATICAS], ["Gerenciais (só se Q08 = Sim)", GER]];
    grupos.forEach(function (g) {
      var col = el("div", { classe: "grade-grupo" }, [el("h3", { texto: g[0] })]);
      g[1].forEach(function (cod) {
        var sel = el("select", { id: "m-" + cod, "data-codigo": cod, classe: "input input-select" });
        opcoesSelect(cod).forEach(function (o) { sel.appendChild(el("option", { value: o.valor, texto: o.rotulo })); });
        col.appendChild(el("label", { for: "m-" + cod, classe: "grade-linha", title: itens[cod].texto }, [
          el("span", { classe: "codigo", texto: cod }),
          el("span", { classe: "grade-tema", texto: itens[cod].tema }),
          sel
        ]));
      });
      grade.appendChild(col);
    });
    $("btn-aleatorio").addEventListener("click", function () {
      grade.querySelectorAll("select").forEach(function (s) {
        var n = s.options.length;
        s.selectedIndex = Math.random() < 0.12 ? 0 : 1 + Math.floor(Math.random() * (n - 1));
      });
    });
    $("btn-manual").addEventListener("click", function () {
      var resp = {};
      grade.querySelectorAll("select").forEach(function (s) { if (s.value !== "") resp[s.getAttribute("data-codigo")] = s.value; });
      mostrarCenario(null, "Manual / sorteado", resp);
    });
  }

  /* ---------------- Situação, servidor e aprovação ---------------- */
  function endpoint() {
    var u = (CFG.ENDPOINT_URL || "").trim();
    return /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(u) ? u : null;
  }
  var statusServidor = null;

  function cursosPendentes() {
    var c = FB.MODELO.cursos;
    return Object.keys(c).filter(function (id) { return !/^validado/i.test(c[id].situacao || ""); });
  }

  function mostrarSituacaoLocal() {
    $("st-versao").textContent = FB.VERSAO;
    $("st-impressao").textContent = FB.IMPRESSAO;
    $("st-endpoint").textContent = endpoint() ? "Sim" : "Não — edite ENDPOINT_URL em js/config.js";
    var pend = cursosPendentes();
    if (pend.length) {
      $("st-cursos").hidden = false;
      $("st-cursos").textContent = pend.length + " de " + Object.keys(FB.MODELO.cursos).length +
        " cursos ainda estão com a situação “" + FB.MODELO.cursos[pend[0]].situacao +
        "” em js/cursos-evg.js. Confira-os na EV.G e, se quiser, troque o campo situacao para “Validado em DD/MM/AAAA” (isso muda a impressão digital e exige nova aprovação).";
    }
  }

  function chamarServidor(metodo, corpo) {
    var url = endpoint();
    if (!url) return Promise.reject(new Error("Endpoint não configurado em js/config.js."));
    var opcoes = { method: metodo, redirect: "follow", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" };
    if (metodo === "POST") {
      opcoes.headers = { "Content-Type": "text/plain;charset=utf-8" };
      opcoes.body = JSON.stringify(corpo);
    } else {
      url += "?acao=status";
    }
    return fetch(url, opcoes).then(function (r) { return r.text(); }).then(function (t) {
      var j; try { j = JSON.parse(t); } catch (e) { throw new Error("Resposta inválida do servidor."); }
      if (!j.ok) throw new Error(j.erro || "Falha no servidor.");
      return j;
    });
  }

  function consultarStatus() {
    $("st-servidor").textContent = "consultando…";
    return chamarServidor("GET").then(function (j) {
      statusServidor = j;
      var f = j.feedback;
      if (!f) $("st-servidor").textContent = "Não aprovada — participantes NÃO veem a devolutiva.";
      else if (f.impressao === FB.IMPRESSAO) $("st-servidor").textContent = "Aprovada (versão " + f.versao + ", em " + f.aprovadoEm + ") — participantes veem a devolutiva.";
      else $("st-servidor").textContent = "Aprovada para OUTRA impressão (" + f.impressao + "). O modelo mudou: participantes NÃO veem a devolutiva até nova aprovação.";
      var p = j.planilha || {};
      $("st-planilha").textContent = p.ok
        ? "OK — aba “" + p.aba + "”, " + p.colunas + " colunas, " + p.linhasRespostas + " linha(s) de resposta, " + (p.recusas || 0) + " recusa(s) registrada(s)"
        : "Problema: " + (p.erro || "cabeçalho não confere");
    }).catch(function (e) {
      statusServidor = null;
      $("st-servidor").textContent = "Não foi possível consultar: " + e.message;
      $("st-planilha").textContent = "—";
    });
  }

  function pendencias() {
    var p = [];
    if (!testesOk()) p.push("Há testes automáticos falhando.");
    CENARIOS.forEach(function (c) { if (c.obrigatorio && !vistos[c.id]) p.push("Conferir o cenário “" + c.nome + "”."); });
    if (!$("ck-textos").checked || !$("ck-cursos").checked || !$("ck-persistencia").checked) p.push("Marcar as três confirmações.");
    if (!endpoint()) p.push("Configurar ENDPOINT_URL em js/config.js.");
    if (!$("chave-admin").value) p.push("Digitar a chave de administração.");
    return p;
  }

  function atualizarPendencias() {
    var p = pendencias(), ul = $("pendencias");
    ul.textContent = "";
    if (!p.length) ul.appendChild(el("li", { classe: "pend-ok", texto: "Tudo pronto para aprovar esta versão do modelo." }));
    p.forEach(function (t) { ul.appendChild(el("li", { texto: t })); });
    $("btn-aprovar").disabled = p.length > 0;
  }

  function msg(texto, tipo) {
    var m = $("msg-aprovacao");
    m.textContent = texto;
    m.className = tipo === "erro" ? "mensagem-erro" : "mensagem-ok";
  }

  function resumoTestes() {
    var vistosObrig = CENARIOS.filter(function (c) { return c.obrigatorio && vistos[c.id]; }).length;
    var totObrig = CENARIOS.filter(function (c) { return c.obrigatorio; }).length;
    return resultadosTestes.filter(function (t) { return t.ok; }).length + "/" + resultadosTestes.length +
      " testes; " + vistosObrig + "/" + totObrig + " cenários obrigatórios";
  }

  function aprovar() {
    if (pendencias().length) return;
    $("btn-aprovar").disabled = true;
    msg("Enviando aprovação…");
    chamarServidor("POST", {
      acao: "aprovarFeedback", chave: $("chave-admin").value,
      impressao: FB.IMPRESSAO, versao: FB.VERSAO, resumo: resumoTestes()
    }).then(function () {
      msg("Devolutiva aprovada e liberada para esta versão do modelo.");
      return consultarStatus();
    }).catch(function (e) { msg("Não foi possível aprovar: " + e.message, "erro"); })
      .then(atualizarPendencias);
  }

  function revogar() {
    if (!$("chave-admin").value) { msg("Digite a chave de administração.", "erro"); return; }
    msg("Revogando…");
    chamarServidor("POST", { acao: "revogarFeedback", chave: $("chave-admin").value })
      .then(function () { msg("Aprovação revogada: participantes não verão mais a devolutiva."); return consultarStatus(); })
      .catch(function (e) { msg("Não foi possível revogar: " + e.message, "erro"); });
  }

  function baixarRelatorio() {
    var linhas = [];
    linhas.push("REGISTRO DE TESTE DO MODELO DE DEVOLUTIVA — IDCGT-AP | RBCIP");
    linhas.push("Gerado em: " + new Date().toLocaleString("pt-BR"));
    linhas.push("Versão do modelo: " + FB.VERSAO);
    linhas.push("Impressão digital: " + FB.IMPRESSAO);
    linhas.push("Endpoint configurado: " + (endpoint() ? "sim" : "não"));
    linhas.push("Situação no servidor: " + $("st-servidor").textContent);
    linhas.push("");
    linhas.push("TESTES AUTOMÁTICOS");
    resultadosTestes.forEach(function (t) {
      linhas.push((t.ok ? "[PASSOU] " : "[FALHOU] ") + t.nome + " (" + t.regra + ")" + (t.detalhe ? " — " + t.detalhe : ""));
    });
    linhas.push("");
    linhas.push("CENÁRIOS FICTÍCIOS");
    CENARIOS.forEach(function (c) {
      var r = FB.gerar(c.respostas);
      linhas.push((vistos[c.id] ? "[CONFERIDO] " : "[NÃO ABERTO] ") + c.nome + (c.obrigatorio ? " (obrigatório)" : " (opcional)"));
      linhas.push("    temas sinalizados: " + (r.oportunidades.map(function (g) { return g.tema; }).join("; ") || "nenhum"));
      linhas.push("    bloco gerencial: " + (r.incluiGerencial ? "incluído" : "não incluído"));
    });
    linhas.push("");
    linhas.push("CONFIRMAÇÕES");
    linhas.push("Textos sem classificação de deficiência/desempenho (R26): " + ($("ck-textos").checked ? "sim" : "não"));
    linhas.push("Cursos EV.G conferidos: " + ($("ck-cursos").checked ? "sim" : "não"));
    linhas.push("Sem persistência (R25/C20): " + ($("ck-persistencia").checked ? "sim" : "não"));
    linhas.push("Cursos com situação diferente de 'Validado': " + cursosPendentes().length);
    var blob = new Blob([linhas.join("\r\n")], { type: "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "registro_teste_devolutiva_" + FB.IMPRESSAO + ".txt";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---------------- Início ---------------- */
  document.addEventListener("DOMContentLoaded", function () {
    mostrarSituacaoLocal();
    rodarTestes();
    renderizarListaCenarios();
    montarGradeManual();
    ["ck-textos", "ck-cursos", "ck-persistencia"].forEach(function (id) { $(id).addEventListener("change", atualizarPendencias); });
    $("chave-admin").addEventListener("input", atualizarPendencias);
    $("btn-status").addEventListener("click", consultarStatus);
    $("btn-aprovar").addEventListener("click", aprovar);
    $("btn-revogar").addEventListener("click", revogar);
    $("btn-relatorio").addEventListener("click", baixarRelatorio);
    atualizarPendencias();
    if (endpoint()) consultarStatus();
    else $("st-servidor").textContent = "Endpoint não configurado.";
  });
})();
