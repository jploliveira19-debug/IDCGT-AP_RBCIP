/*
 * Devolutiva individual (feedback) — IDCGT-AP | RBCIP
 * ------------------------------------------------------------
 * Roda SOMENTE no navegador. Não faz requisições de rede, não grava nada
 * (nem planilha, nem localStorage, nem cookies) e não é enviada por e-mail.
 *
 * Regras aplicadas (aba Regras_Analise da Matriz):
 *  R25  usa Q09–Q18 e, apenas quando Q08 = 1 (Sim), Q27–Q34;
 *  R26  respostas 1–3 apenas sinalizam um tema possível — não classificam
 *       deficiência, desempenho ou necessidade;
 *  R27  Q19–Q26 (práticas organizacionais) nunca geram curso;
 *  R01  não calcula escore geral.
 *
 * IMPORTANTE: a "impressão digital" (fingerprint) abaixo é calculada a partir
 * de todo o MODELO. Se qualquer texto, regra ou curso mudar, a impressão muda
 * e o feedback deixa de ser oferecido até o administrador aprovar de novo.
 * Se você alterar a LÓGICA deste arquivo, aumente MODELO.versao.
 */
(function () {
  "use strict";

  var TRANSVERSAIS = ["Q09", "Q10", "Q11", "Q12", "Q13", "Q14", "Q15", "Q16", "Q17", "Q18"];
  var GERENCIAIS = ["Q27", "Q28", "Q29a", "Q29b", "Q30", "Q31a", "Q31b", "Q32", "Q33", "Q34"];

  var itensPorCodigo = {};
  window.QUESTIONARIO.itens.forEach(function (it) { itensPorCodigo[it.codigo] = it; });

  function resumoItem(cod) {
    var it = itensPorCodigo[cod];
    return { texto: it.texto, tema: it.tema, opcoes: it.opcoes };
  }

  var MODELO = {
    versao: "1.0",
    itensTransversais: TRANSVERSAIS,
    itensGerenciais: GERENCIAIS,
    condicaoGerencial: { item: "Q08", valor: "1" },
    valoresOportunidade: ["1", "2", "3"],
    valoresFrequentes: ["4", "5"],
    itens: (function () {
      var o = {};
      TRANSVERSAIS.concat(GERENCIAIS).forEach(function (c) { o[c] = resumoItem(c); });
      return o;
    })(),
    cursosPorItem: window.CURSOS_POR_ITEM,
    cursos: window.CURSOS_EVG,
    textos: {
      titulo: "Sua devolutiva individual",
      privacidade: "Esta devolutiva foi gerada somente neste navegador. Ela não foi enviada por e-mail, não foi registrada na planilha da pesquisa e desaparecerá quando você encerrar, fechar ou recarregar esta página.",
      natureza: "Ela reflete apenas a sua autopercepção. Não é avaliação de desempenho, não classifica deficiências e não gera nenhuma decisão sobre você.",
      oportunidadesTitulo: "Temas que você pode considerar para seu desenvolvimento",
      oportunidadesExplicacao: "Itens em que você marcou Nunca, Raramente ou Às vezes. Eles apenas sinalizam temas possíveis — use se fizer sentido para você.",
      cursosTitulo: "Cursos gratuitos da Escola Virtual de Governo (EV.G) relacionados ao tema — participação opcional:",
      semCurso: "Não há curso pré-selecionado para este tema.",
      semOportunidade: "Nenhum dos itens considerados foi marcado como Nunca, Raramente ou Às vezes.",
      frequentesTitulo: "Aspectos que você percebe como frequentes",
      frequentesExplicacao: "Itens em que você marcou Frequentemente ou Sempre.",
      semResposta: "Você não respondeu às questões consideradas nesta devolutiva, por isso não há temas a apresentar.",
      escopo: "Foram consideradas as questões de competências transversais (Q09 a Q18)",
      escopoGerencial: " e de competências gerenciais (Q27 a Q34)",
      escopoFim: ". Perfil, práticas organizacionais e questões abertas não fazem parte desta devolutiva. Itens sem resposta foram desconsiderados."
    }
  };

  /* ---------- Impressão digital do modelo (cyrb53, 53 bits, sem dependências) ---------- */
  function cyrb53(str, seed) {
    var h1 = 0xdeadbeef ^ (seed || 0), h2 = 0x41c6ce57 ^ (seed || 0);
    for (var i = 0, ch; i < str.length; i++) {
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
  }
  var IMPRESSAO = cyrb53(JSON.stringify(MODELO));

  /* ---------- Motor: respostas -> resultado ---------- */
  function gerar(respostas) {
    respostas = respostas || {};
    var incluiGerencial = respostas[MODELO.condicaoGerencial.item] === MODELO.condicaoGerencial.valor;
    var considerados = TRANSVERSAIS.concat(incluiGerencial ? GERENCIAIS : []);

    var temasOp = [], indiceOp = {}, temasFreq = [], indiceFreq = {}, respondidos = 0;

    considerados.forEach(function (cod) {
      var v = respostas[cod];
      if (v === undefined || v === null || v === "") return;
      v = String(v);
      var item = MODELO.itens[cod];
      var opcao = item.opcoes.filter(function (o) { return o.valor === v; })[0];
      if (!opcao) return;
      respondidos++;
      var registro = { codigo: cod, texto: item.texto, valor: v, rotulo: opcao.rotulo };

      if (MODELO.valoresOportunidade.indexOf(v) !== -1) {
        if (!indiceOp[item.tema]) {
          indiceOp[item.tema] = { tema: item.tema, itens: [], cursos: [] };
          temasOp.push(indiceOp[item.tema]);
        }
        var grupo = indiceOp[item.tema];
        grupo.itens.push(registro);
        (MODELO.cursosPorItem[cod] || []).forEach(function (id) {
          if (grupo.cursos.indexOf(id) === -1 && MODELO.cursos[id]) grupo.cursos.push(id);
        });
      } else if (MODELO.valoresFrequentes.indexOf(v) !== -1) {
        if (!indiceFreq[item.tema]) {
          indiceFreq[item.tema] = { tema: item.tema, itens: [] };
          temasFreq.push(indiceFreq[item.tema]);
        }
        indiceFreq[item.tema].itens.push(registro);
      }
    });

    return {
      incluiGerencial: incluiGerencial,
      respondidos: respondidos,
      oportunidades: temasOp,
      frequentes: temasFreq
    };
  }

  /* ---------- Renderização (somente textContent: sem HTML injetável) ---------- */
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

  function renderizar(resultado, alvo, opcoes) {
    opcoes = opcoes || {};
    var T = MODELO.textos;
    alvo.textContent = "";

    var aviso = el("div", { classe: "aviso aviso-info" }, [
      el("p", { texto: T.privacidade }),
      el("p", { texto: T.natureza })
    ]);
    alvo.appendChild(aviso);

    if (resultado.respondidos === 0) {
      alvo.appendChild(el("p", { classe: "fb-vazio", texto: T.semResposta }));
    } else {
      var secOp = el("section", { classe: "fb-secao" }, [
        el("h3", { texto: T.oportunidadesTitulo }),
        el("p", { classe: "fb-explica", texto: T.oportunidadesExplicacao })
      ]);
      if (resultado.oportunidades.length === 0) {
        secOp.appendChild(el("p", { classe: "fb-vazio", texto: T.semOportunidade }));
      }
      resultado.oportunidades.forEach(function (g) {
        var card = el("article", { classe: "fb-card" }, [el("h4", { texto: g.tema })]);
        var ul = el("ul", { classe: "fb-itens" });
        g.itens.forEach(function (i) {
          ul.appendChild(el("li", {}, [
            el("span", { classe: "fb-item-texto", texto: "“" + i.texto + "”" }),
            el("span", { classe: "fb-item-resp", texto: "Sua resposta: " + i.rotulo })
          ]));
        });
        card.appendChild(ul);
        if (g.cursos.length) {
          card.appendChild(el("p", { classe: "fb-cursos-titulo", texto: T.cursosTitulo }));
          var uc = el("ul", { classe: "fb-cursos" });
          g.cursos.forEach(function (id) {
            var c = MODELO.cursos[id];
            var a = el("a", { href: c.link, target: "_blank", rel: "noopener noreferrer", referrerpolicy: "no-referrer", texto: c.nome });
            var meta = el("span", { classe: "fb-curso-meta", texto: c.cargaHoraria + " h · " + c.conteudista });
            var li = el("li", {}, [a, meta]);
            if (opcoes.admin) {
              var validado = /^validado/i.test(c.situacao || "");
              li.appendChild(el("span", { classe: "selo " + (validado ? "selo-ok" : "selo-alerta"), texto: "ID " + id + " · " + (c.situacao || "sem situação") }));
            }
            uc.appendChild(li);
          });
          card.appendChild(uc);
        } else {
          card.appendChild(el("p", { classe: "fb-sem-curso", texto: T.semCurso }));
        }
        secOp.appendChild(card);
      });
      alvo.appendChild(secOp);

      if (resultado.frequentes.length) {
        var secFr = el("section", { classe: "fb-secao" }, [
          el("h3", { texto: T.frequentesTitulo }),
          el("p", { classe: "fb-explica", texto: T.frequentesExplicacao })
        ]);
        var ulf = el("ul", { classe: "fb-frequentes" });
        resultado.frequentes.forEach(function (g) {
          ulf.appendChild(el("li", { texto: g.tema }));
        });
        secFr.appendChild(ulf);
        alvo.appendChild(secFr);
      }
    }

    alvo.appendChild(el("p", {
      classe: "fb-escopo",
      texto: T.escopo + (resultado.incluiGerencial ? T.escopoGerencial : "") + T.escopoFim
    }));
  }

  window.FEEDBACK = {
    MODELO: MODELO,
    IMPRESSAO: IMPRESSAO,
    VERSAO: MODELO.versao,
    gerar: gerar,
    renderizar: renderizar,
    ITENS_TRANSVERSAIS: TRANSVERSAIS,
    ITENS_GERENCIAIS: GERENCIAIS
  };
})();
