# IDCGT-AP | RBCIP — Site de coleta

Site estático (HTML, CSS e JavaScript puro, sem bibliotecas) + Google Apps Script que grava as respostas no Google Sheets.

```
index.html               → página do participante (TCLE, aviso, consentimento, questionário, devolutiva)
admin.html               → área do administrador (teste e aprovação da devolutiva com respostas fictícias)
css/style.css            → estilos gerais
css/admin.css            → estilos da área do administrador
js/config.js             → ÚNICO arquivo a editar: URL do Apps Script e número do parecer
js/questionario.js       → as 41 questões (gerado da aba Dicionario_Itens da Matriz)
js/cursos-evg.js         → cursos EV.G por item (gerado da aba Mapa_Cursos_EVG)
js/feedback.js           → regras e textos da devolutiva (roda só no navegador)
js/app.js                → fluxo do participante
js/admin.js              → testes, cenários fictícios e aprovação
docs/*.pdf               → TCLE e Aviso de Privacidade para download
apps-script/Code.gs      → código do servidor (colar no Apps Script da planilha)
```

## Como funciona

1. O participante abre `index.html`, lê o TCLE e o Aviso (com botões para baixar os PDFs).
2. Se escolher **Não concordo**, a página encerra e nada é enviado. Se escolher **Concordo**, o questionário abre.
3. Nenhuma pergunta é obrigatória. O bloco gerencial (Q27–Q34) só aparece se Q08 = **Sim** (regra R12).
4. Ao clicar em **Enviar respostas**, o navegador envia um único POST ao Apps Script, que valida os valores e grava **uma linha** na aba `Base_Respostas` (coluna `concluido` + uma coluna por questão). O script relê a linha e só então responde `ok`.
5. Com a gravação confirmada, se o administrador tiver aprovado **esta versão exata** do modelo de devolutiva, o site oferece a devolutiva opcional. Ela é calculada no navegador, não vai por e-mail, não é gravada em lugar nenhum e é apagada ao clicar em "Encerrar" (ou ao fechar a página).

### Proteções que já estão no código
- Sem cookies, `localStorage`, `sessionStorage`, login, fontes externas, analytics ou qualquer recurso de terceiros (a política CSP no `<head>` bloqueia isso).
- O envio usa `credentials: "omit"` (não manda cookies de uma sessão Google do participante) e `no-referrer`.
- A planilha não recebe data/hora, IP, navegador ou identificador. O script não registra as respostas em log.
- O servidor rejeita campos fora do dicionário e valores fora das listas de validação, limpa Q27–Q34 se Q08 ≠ 1 e impede que textos abertos virem fórmula.

## Implantação passo a passo

### 1. Planilha de teste
1. No Google Drive da **conta exclusiva do pesquisador** (com 2FA), envie `Base_Respostas_IDCGT_AP_RBCIP_Coleta_Principal.xlsx` e abra com o Google Sheets (Arquivo → Salvar como Planilhas Google).
2. Confira que a aba se chama `Base_Respostas` e que o cabeçalho começa em `concluido` (o script procura o cabeçalho nas 5 primeiras linhas).

### 2. Apps Script
1. Na planilha: **Extensões → Apps Script**. Apague o conteúdo e cole `apps-script/Code.gs`.
2. **Configurações do projeto (engrenagem) → Propriedades do script → Adicionar**: `ADMIN_KEY` = uma senha longa (12+ caracteres) que só o administrador conhece.
3. Selecione a função `verificarCabecalho` e clique em ▶ Executar. Autorize. O log deve dizer "Cabeçalho OK: 42 colunas".
4. **Implantar → Nova implantação → Tipo: App da Web**
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa** (é o que permite responder sem login)
5. Copie a URL que termina em `/exec`.

> Se alterar o `Code.gs` depois, use **Implantar → Gerenciar implantações → Editar (lápis) → Versão: Nova versão**, para manter a mesma URL.

### 3. Configurar o site
Edite `js/config.js`:
```js
ENDPOINT_URL: "https://script.google.com/macros/s/XXXX/exec",
PARECER: "nº X.XXX.XXX, de DD/MM/AAAA",
```

### 4. GitHub Pages
1. Crie um repositório (pode ser privado se o plano permitir Pages; senão, público — não há dados nele).
2. Envie **todo o conteúdo desta pasta** para a raiz do repositório.
3. **Settings → Pages → Deploy from a branch → main / (root)**.
4. O questionário fica em `https://USUARIO.github.io/REPOSITORIO/` e o painel em `.../admin.html` (não há link para ele na página pública).

Para testar no computador antes: na pasta do site, rode `python3 -m http.server 8000` e abra `http://localhost:8000`.

### 5. Testar e aprovar a devolutiva (administrador)
1. Abra `admin.html`. Os 12 testes automáticos devem estar "Passou".
2. Clique em **todos os cenários obrigatórios** e confira a pré-visualização (é exatamente o que o participante verá). Use "Montar cenário manual" para testar outras combinações.
3. Marque as três confirmações, digite a `ADMIN_KEY` e clique em **Aprovar e liberar devolutiva**.
4. Clique em **Baixar registro dos testes (.txt)** e guarde como evidência (Checklist C17 e C20).

Enquanto não houver aprovação, o participante só vê "Respostas registradas" — sem oferta de devolutiva. Qualquer mudança em `js/feedback.js` ou `js/cursos-evg.js` muda a impressão digital do modelo e **desliga a devolutiva automaticamente** até nova aprovação. "Revogar aprovação" desliga na hora.

### 6. Teste de gravação
Preencha o questionário em `index.html` com respostas fictícias e confira na planilha de teste: uma linha nova, 42 colunas, sem data/hora. Teste também Q08 = Não (Q27–Q34 em branco) e um envio todo em branco.

## Antes da coleta real
- Os 36 cursos de `js/cursos-evg.js` estão como "A validar antes da liberação", como na Matriz. Confira cada link na EV.G; se quiser, troque `situacao` para `"Validado em DD/MM/AAAA"` e aprove de novo.
- Q13 não tem curso pré-selecionado no Mapa_Cursos_EVG; a devolutiva mostra o tema com o aviso "Não há curso pré-selecionado".
- Use uma planilha **nova** para a coleta principal (separada da de teste e do pré-teste — R17/R18) e repita os passos 1–3 com ela.
- O Google Sheets mantém um **histórico de versões** com data das alterações. Isso é registro da infraestrutura, não do banco analítico, mas some ao excluir a planilha no encerramento (R22).

## Encerramento (R21–R22)
Exportar a aba para arquivo local criptografado → conferir integridade → **Implantar → Gerenciar implantações → Arquivar** → excluir o projeto Apps Script e a planilha → esvaziar a lixeira → desativar o GitHub Pages / apagar o repositório.
