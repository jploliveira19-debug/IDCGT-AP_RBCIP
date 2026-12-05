/**
 * IDCGT-AP | RBCIP — Endpoint de gravação (Google Apps Script)
 * ------------------------------------------------------------
 * Este script fica VINCULADO à planilha de respostas (Extensões > Apps Script).
 *
 * O que ele faz:
 *  - POST {acao:"registrar"}       → valida e grava UMA linha por envio na aba Base_Respostas
 *                                     (uma coluna por pergunta, sem data/hora, IP ou identificador);
 *  - POST {acao:"registrarRecusa"} → grava uma linha com o valor 1 na aba Registro_Recusas
 *                                     (só a ocorrência da recusa; nada mais é aceito ou gravado);
 *  - POST {acao:"aprovarFeedback"} → (admin, com chave) libera a devolutiva para uma impressão
 *                                     digital específica do modelo;
 *  - POST {acao:"revogarFeedback"} → (admin, com chave) desliga a devolutiva;
 *  - GET  ?acao=status             → informa se a devolutiva está aprovada e se o cabeçalho confere.
 *
 * O que ele NÃO faz (de propósito):
 *  - não grava carimbo de data/hora, IP, navegador, e-mail ou conta (o Apps Script nem recebe IP);
 *  - não escreve as respostas em logs (nada de console.log/Logger com o conteúdo);
 *  - não envia e-mails.
 *
 * Propriedades do script (Configurações do projeto > Propriedades do script):
 *  - ADMIN_KEY  (obrigatória para aprovar/revogar): uma senha longa, só do administrador.
 *  - As propriedades FEEDBACK_* são criadas automaticamente na aprovação.
 */

var NOME_ABA = 'Base_Respostas';
var NOME_ABA_RECUSAS = 'Registro_Recusas';   // criada automaticamente na primeira recusa

var COLUNAS = ['concluido',
  'Q01', 'Q02', 'Q03', 'Q04', 'Q05', 'Q06', 'Q07', 'Q08',
  'Q09', 'Q10', 'Q11', 'Q12', 'Q13', 'Q14', 'Q15', 'Q16', 'Q17', 'Q18',
  'Q19', 'Q20', 'Q21', 'Q22', 'Q23', 'Q24', 'Q25', 'Q26',
  'Q27', 'Q28', 'Q29a', 'Q29b', 'Q30', 'Q31a', 'Q31b', 'Q32', 'Q33', 'Q34',
  'Q35', 'Q36', 'Q37', 'Q38', 'Q39'];

var ESCALA_1_5 = ['1', '2', '3', '4', '5'];
var ESCALA_1_5_9 = ['1', '2', '3', '4', '5', '9'];

/** Valores permitidos (aba Listas_Validacao da Matriz). Texto livre: Q35–Q39. */
var PERMITIDOS = {
  Q01: ['Mulher', 'Homem', 'Pessoa não binária', 'Outra identidade', 'Prefiro não informar'],
  Q02: ['18 a 29 anos', '30 a 39 anos', '40 a 49 anos', '50 anos ou mais', 'Prefiro não informar'],
  Q03: ['Ensino médio', 'Graduação', 'Especialização ou MBA', 'Mestrado', 'Doutorado', 'Outro', 'Prefiro não informar'],
  Q04: ['Atividades administrativas de apoio ou execução', 'Atividades administrativas técnicas ou especializadas',
        'Atividades de coordenação ou gestão administrativa', 'Prefiro não informar'],
  Q05: ['Atuação sem responsabilidade de coordenação',
        'Atuação com responsabilidade formal ou informal de coordenação de pessoas, equipes ou projetos', 'Prefiro não informar'],
  Q06: ['Menos de 1 ano', 'De 1 a 2 anos', 'De 3 a 5 anos', '6 anos ou mais', 'Prefiro não informar'],
  Q07: ['Menos de 5 anos', 'De 5 a 9 anos', 'De 10 a 19 anos', '20 anos ou mais', 'Prefiro não informar'],
  Q08: ['0', '1', '9']
};
['Q09', 'Q10', 'Q11', 'Q12', 'Q13', 'Q14', 'Q15', 'Q16', 'Q17', 'Q18',
 'Q27', 'Q28', 'Q29a', 'Q29b', 'Q30', 'Q31a', 'Q31b', 'Q32', 'Q33', 'Q34'].forEach(function (c) { PERMITIDOS[c] = ESCALA_1_5; });
['Q19', 'Q20', 'Q21', 'Q22', 'Q23', 'Q24', 'Q25', 'Q26'].forEach(function (c) { PERMITIDOS[c] = ESCALA_1_5_9; });

var TEXTO_LIVRE = ['Q35', 'Q36', 'Q37', 'Q38', 'Q39'];
var GERENCIAIS = ['Q27', 'Q28', 'Q29a', 'Q29b', 'Q30', 'Q31a', 'Q31b', 'Q32', 'Q33', 'Q34'];
var NUMERICAS = ['Q08'].concat(Object.keys(PERMITIDOS).filter(function (c) { return /^Q(09|1\d|2\d|3[0-4])/.test(c); }));
var MAX_TEXTO = 4000;
var MAX_CORPO = 60000;

/* =========================== Entradas HTTP =========================== */

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return json_({ ok: false, erro: 'Requisição vazia.' });
    if (e.postData.contents.length > MAX_CORPO) return json_({ ok: false, erro: 'Requisição grande demais.' });
    var dados = JSON.parse(e.postData.contents);
    switch (dados.acao) {
      case 'registrar': return json_(registrar_(dados));
      case 'registrarRecusa': return json_(registrarRecusa_());
      case 'aprovarFeedback': return json_(aprovarFeedback_(dados));
      case 'revogarFeedback': return json_(revogarFeedback_(dados));
      default: return json_({ ok: false, erro: 'Ação desconhecida.' });
    }
  } catch (err) {
    // Mensagem genérica: não devolvemos nem registramos o conteúdo recebido.
    return json_({ ok: false, erro: 'Requisição inválida.' });
  }
}

function doGet(e) {
  var acao = e && e.parameter ? e.parameter.acao : '';
  if (acao === 'status') {
    return json_({ ok: true, feedback: feedbackAprovado_(), planilha: verificarPlanilha_() });
  }
  return json_({ ok: true, servico: 'IDCGT-AP RBCIP' });
}

/* =========================== Gravação =========================== */

function registrar_(dados) {
  var r = dados.respostas;
  if (!r || typeof r !== 'object' || Array.isArray(r)) return { ok: false, erro: 'Respostas ausentes.' };

  // Minimização (C14/C15): só aceitamos as chaves previstas no dicionário.
  var extras = Object.keys(r).filter(function (k) { return COLUNAS.indexOf(k) === -1 || k === 'concluido'; });
  if (extras.length) return { ok: false, erro: 'Campo não previsto no instrumento.' };

  var linha = {};
  linha.concluido = 1;

  for (var i = 1; i < COLUNAS.length; i++) {
    var cod = COLUNAS[i];
    var v = r[cod];
    v = (v === undefined || v === null) ? '' : String(v).trim();

    if (TEXTO_LIVRE.indexOf(cod) !== -1) {
      if (v.length > MAX_TEXTO) return { ok: false, erro: 'Resposta aberta longa demais (' + cod + ').' };
      v = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
      // Evita que um texto iniciado por = + - @ seja interpretado como fórmula.
      if (/^[=+\-@]/.test(v)) v = "'" + v;
      linha[cod] = v;
      continue;
    }

    if (v !== '' && PERMITIDOS[cod].indexOf(v) === -1) {
      return { ok: false, erro: 'Valor inválido em ' + cod + '.' };
    }
    linha[cod] = (v !== '' && NUMERICAS.indexOf(cod) !== -1) ? Number(v) : v;
  }

  // R12: Q27–Q34 só existem quando Q08 = 1 (Sim).
  if (linha.Q08 !== 1) GERENCIAIS.forEach(function (c) { linha[c] = ''; });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'Servidor ocupado. Tente novamente.' };
  try {
    var aba = obterAba_();
    var mapa = mapaCabecalho_(aba);
    if (!mapa.ok) return { ok: false, erro: 'Cabeçalho da planilha não confere.' };

    var valores = new Array(mapa.ultimaColuna);
    for (var c = 0; c < valores.length; c++) valores[c] = '';
    COLUNAS.forEach(function (cod) { valores[mapa.indice[cod]] = linha[cod]; });

    var destino = Math.max(aba.getLastRow(), mapa.linhaCabecalho) + 1;
    var intervalo = aba.getRange(destino, 1, 1, valores.length);
    intervalo.setValues([valores]);
    SpreadsheetApp.flush();

    // Confirmação: relê a linha gravada.
    var conferido = intervalo.getValues()[0];
    if (Number(conferido[mapa.indice.concluido]) !== 1) return { ok: false, erro: 'Não foi possível confirmar a gravação.' };
  } finally {
    lock.releaseLock();
  }

  return { ok: true, feedback: feedbackAprovado_() };
}

/* =========================== Recusa (contagem anônima) =========================== */

function registrarRecusa_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'Servidor ocupado.' };
  try {
    var aba = obterAbaRecusas_(true);
    aba.getRange(aba.getLastRow() + 1, 1).setValue(1);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

function obterAbaRecusas_(criar) {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var aba = planilha.getSheetByName(NOME_ABA_RECUSAS);
  if (!aba && criar) {
    aba = planilha.insertSheet(NOME_ABA_RECUSAS);
    aba.getRange(1, 1).setValue('recusa');
  }
  return aba;
}

/* =========================== Devolutiva: aprovação =========================== */

function feedbackAprovado_() {
  var p = PropertiesService.getScriptProperties();
  var impressao = p.getProperty('FEEDBACK_IMPRESSAO');
  if (!impressao) return null;
  return {
    impressao: impressao,
    versao: p.getProperty('FEEDBACK_VERSAO') || '',
    aprovadoEm: p.getProperty('FEEDBACK_APROVADO_EM') || ''
  };
}

function aprovarFeedback_(dados) {
  var erro = conferirChave_(dados.chave);
  if (erro) return { ok: false, erro: erro };
  if (!/^[0-9a-f]{14}$/.test(String(dados.impressao || ''))) return { ok: false, erro: 'Impressão digital inválida.' };
  var p = PropertiesService.getScriptProperties();
  p.setProperties({
    FEEDBACK_IMPRESSAO: String(dados.impressao),
    FEEDBACK_VERSAO: String(dados.versao || '').slice(0, 20),
    FEEDBACK_APROVADO_EM: Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'),
    FEEDBACK_RESUMO_TESTES: String(dados.resumo || '').slice(0, 200)
  });
  return { ok: true, feedback: feedbackAprovado_() };
}

function revogarFeedback_(dados) {
  var erro = conferirChave_(dados.chave);
  if (erro) return { ok: false, erro: erro };
  var p = PropertiesService.getScriptProperties();
  ['FEEDBACK_IMPRESSAO', 'FEEDBACK_VERSAO', 'FEEDBACK_APROVADO_EM', 'FEEDBACK_RESUMO_TESTES']
    .forEach(function (k) { p.deleteProperty(k); });
  return { ok: true, feedback: null };
}

/** Compara a chave e bloqueia por 15 min depois de 5 tentativas erradas. */
function conferirChave_(chave) {
  var esperada = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!esperada || esperada.length < 12) return 'ADMIN_KEY não configurada no Apps Script (mínimo 12 caracteres).';
  var cache = CacheService.getScriptCache();
  var falhas = Number(cache.get('falhas_admin') || 0);
  if (falhas >= 5) return 'Muitas tentativas. Aguarde 15 minutos.';
  if (!iguais_(String(chave || ''), esperada)) {
    cache.put('falhas_admin', String(falhas + 1), 900);
    return 'Chave de administração incorreta.';
  }
  cache.remove('falhas_admin');
  return null;
}

function iguais_(a, b) {
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/* =========================== Planilha =========================== */

function obterAba_() {
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NOME_ABA);
  if (!aba) throw new Error('Aba ' + NOME_ABA + ' não encontrada.');
  return aba;
}

/** Procura a linha de cabeçalho (com "concluido") nas 5 primeiras linhas. */
function mapaCabecalho_(aba) {
  var ultimaColuna = Math.max(aba.getLastColumn(), 1);
  var linhas = Math.min(Math.max(aba.getLastRow(), 1), 5);
  var topo = aba.getRange(1, 1, linhas, ultimaColuna).getValues();
  for (var l = 0; l < topo.length; l++) {
    var nomes = topo[l].map(function (x) { return String(x).trim(); });
    if (nomes.indexOf('concluido') === -1) continue;
    var indice = {}, faltando = [];
    COLUNAS.forEach(function (c) {
      var i = nomes.indexOf(c);
      if (i === -1) faltando.push(c); else indice[c] = i;
    });
    return { ok: faltando.length === 0, faltando: faltando, indice: indice, linhaCabecalho: l + 1, ultimaColuna: ultimaColuna };
  }
  return { ok: false, faltando: COLUNAS.slice(), indice: {}, linhaCabecalho: 1, ultimaColuna: ultimaColuna };
}

function verificarPlanilha_() {
  try {
    var aba = obterAba_();
    var m = mapaCabecalho_(aba);
    if (!m.ok) return { ok: false, aba: NOME_ABA, erro: 'colunas ausentes: ' + m.faltando.join(', ') };
    var abaRecusas = obterAbaRecusas_(false);
    return { ok: true, aba: NOME_ABA, colunas: COLUNAS.length, linhasRespostas: Math.max(aba.getLastRow() - m.linhaCabecalho, 0),
             recusas: abaRecusas ? Math.max(abaRecusas.getLastRow() - 1, 0) : 0 };
  } catch (err) {
    return { ok: false, aba: NOME_ABA, erro: err.message };
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* =========================== Para rodar no editor =========================== */

/** Execute pelo editor (botão ▶) para conferir o cabeçalho antes de implantar. */
function verificarCabecalho() {
  var r = verificarPlanilha_();
  Logger.log(r.ok ? 'Cabeçalho OK: ' + r.colunas + ' colunas.' : 'Problema: ' + r.erro);
}
