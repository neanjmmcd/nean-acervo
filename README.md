# Nean Acervo

Módulo para **Foundry VTT 14** que abre o seu acervo de imagens, sons, vídeos, PDFs e textos (do computador, do servidor
do Foundry ou do Google Drive) e manda para a mesa **já reduzido**, para os jogadores carregarem rápido.

O acervo grande fica onde está. Só o que você envia vai para o servidor: uma imagem 4K de 15 MB vira cerca de 300 KB na
qualidade *Leve*. Funciona com qualquer sistema.

> Em desenvolvimento (v0.4.0). Dentro do Foundry há um manual com imagens: *Configurar Módulos → Nean Acervo → Abrir o manual*,
> ou o menu do título da janela do acervo.

![A janela do Nean Acervo](manual/02-janela.webp)

## Sumário

1. [Abrir](#1-abrir)
2. [Abas](#2-abas)
3. [Navegar](#3-navegar)
4. [Prévia](#4-prévia)
5. [Enviar para a mesa](#5-enviar-para-a-mesa)
6. [Arrastar e colar](#6-arrastar-e-colar)
7. [Google Drive](#7-google-drive)
8. [Pasta do computador e https](#8-pasta-do-computador-e-https)
9. [Configurações](#9-configurações)
10. [Arquivos e privacidade](#10-arquivos-e-privacidade)
11. [Problemas comuns](#11-problemas-comuns)
12. [Para quem programa](#12-para-quem-programa)

## 1. Abrir

<img src="manual/01-botoes-abrir.webp" alt="Botões para abrir" width="360">

- Botão com ícone de **foto e filme** nos controles da cena (grupo dos tokens);
- botão **Nean Acervo** no topo da aba **Diários**;
- *Configurações → Configurar Módulos → Nean Acervo → Abrir o Nean Acervo*;
- atalho de teclado: defina em *Configurar Controles*.

Por padrão só o mestre abre a janela. Os jogadores só recebem o que o mestre envia.

## 2. Abas

Cada aba é uma fonte de arquivos. Clique em **+** para adicionar:

<img src="manual/03-nova-aba.webp" alt="Adicionar pasta" width="420">

- **Pasta do computador**: qualquer pasta do seu PC. O navegador lembra a pasta; ao reabrir o Foundry, ele pede um clique
  em **Permitir acesso**. Arrastar uma pasta do Windows Explorer para a janela também cria a aba.
- **Pasta do servidor do Foundry**: qualquer pasta dentro de `Data`.
- **Google Drive ou links**: uma pasta do Drive ([item 7](#7-google-drive)) ou links soltos.
- **Colados**: aparece sozinha quando você cola (Ctrl+V) ou arrasta arquivos para a janela. Vale só nesta sessão.

<img src="manual/04-config-aba.webp" alt="Configurar a aba" width="420">

- **Duplo clique ou botão direito** na aba: nome, **cor**, **ícone** e, no Drive, o link da pasta.
- **Arraste a aba** para o lado de outra para mudar a ordem.
- O **×** fecha a aba. Nenhum arquivo é apagado.
- As duas primeiras abas são fixas: **Favoritos** (os arquivos marcados com a estrela, de todas as abas) e
  **Enviados recentemente** (os últimos 300 envios: já estão no servidor e saem na hora, mesmo sem a pasta original).

## 3. Navegar

![Busca nas subpastas](manual/05-busca.webp)

- **Migalhas** no alto: clique numa parte do caminho para voltar; a seta sobe uma pasta.
- **Busca** pelo nome; marque **subpastas** para procurar também dentro delas (a partir da pasta aberta).
- **Filtro** por tipo (imagens, áudio, vídeos, PDF, textos) e **ordem** por nome, data, tamanho ou tipo; a seta inverte.
- **Vistas**: miniaturas grandes, miniaturas ou lista com detalhes.
- As miniaturas ficam guardadas no seu computador: da segunda vez, a pasta abre rápido. Pastas enormes vão sendo
  desenhadas conforme você rola.

| Atalho | O que faz |
|---|---|
| Clique | seleciona |
| Ctrl + clique / Shift + clique | seleciona vários / um intervalo |
| Ctrl + A | seleciona todos os arquivos da pasta |
| Duplo clique | abre a pasta; na imagem, abre grande; no som, toca ou pausa |
| Enter / Backspace | abre a pasta selecionada / sobe uma pasta |
| Delete | tira dos Favoritos, Recentes ou Links (nunca apaga o arquivo) |

## 4. Prévia

<img src="manual/06-previa.webp" alt="Prévia" width="360">

- **Imagem**: com as dimensões e **Vai como** (o tamanho final na qualidade escolhida). Duplo clique abre grande.
- **Áudio e vídeo**: com player. No áudio, **Vai como** mostra se ele vai ser convertido.
- **PDF e texto**: aparecem na própria prévia.
- **Favoritar**: a estrela coloca o arquivo na aba Favoritos.

## 5. Enviar para a mesa

![Imagem no chat](manual/07-chat.webp)

Embaixo da janela:

- **Qualidade**: *Leve* (lado maior até 1280 px), *Boa* (até 2560 px) ou *Original*. As imagens viram WebP; GIF animado e
  SVG vão como estão. Sons **WAV e FLAC viram OGG** (96 kbps na Leve, 160 kbps na Boa), com cerca de 10% do tamanho;
  MP3, OGG e M4A vão como estão.
- **Para**: *Todos*, *Só o mestre* ou *Escolher jogadores…*

<img src="manual/08-escolher.webp" alt="Escolher jogadores" width="320">

| Botão | O que faz |
|---|---|
| **Chat** | posta no chat. Imagens abrem grandes ao clicar; som e vídeo vêm com player; PDF e texto como link. Até 12 por mensagem. |
| **Mostrar** | abre a imagem ou o vídeo na tela dos jogadores. |
| **Diário** | cada arquivo vira uma página (imagem, vídeo, PDF ou texto), num diário novo ou num que já existe. Os novos ficam na pasta *Nean Acervo*. |
| **Tocar** | toca o som para todos pela playlist *Nean Acervo*; pare pela barra de playlists. |
| **Playlist** | adiciona os sons a uma playlist (nova ou existente). |

O mesmo arquivo na mesma qualidade não é enviado duas vezes. Por padrão o **nome do arquivo não aparece** para os
jogadores, para não entregar spoilers.

## 6. Arrastar e colar

<img src="manual/09-cena.webp" alt="Arrastar para a cena" width="420">

- Da lista para a **cena**: imagem ou vídeo vira **tile**; som vira **som ambiente**. Shift solta fora da grade; Alt cria escondido.
- Da lista para uma **ficha** de ator ou item: a imagem vira o **retrato**.
- Da lista para a **caixa do chat**: posta como pelo botão Chat.
- **Colar (Ctrl+V) ou arrastar uma imagem na caixa do chat**, de qualquer lugar: ela é reduzida, enviada e postada, sem
  abrir a janela. Links de imagem, som ou vídeo (por exemplo do Drive) também.
- Colar ou arrastar arquivos **na janela**: vão para a aba *Colados*.

## 7. Google Drive

![Pasta do Drive com a chave](manual/10-drive.webp)

**+ → Google Drive ou links** e cole o link da pasta. Ela precisa estar compartilhada como *qualquer pessoa com o link*.
Pastas antigas (o ID começa com `0B`) precisam do link inteiro, com `resourcekey`.

| | Com chave do Google (recomendado) | Sem chave |
|---|---|---|
| Lista | na própria janela, como uma pasta do computador | a página do Google aparece embutida |
| Selecionar, prévia, favoritar | todos os arquivos | só os que você arrastar para *Meus links* |
| Subpastas, busca, filtro | sim | não |

Nos dois jeitos, as imagens são baixadas do Drive, reduzidas e enviadas ao seu servidor: os jogadores não acessam o Drive.

### Criar a chave (grátis, uma vez)

<img src="manual/11-config-drive.webp" alt="Configurar o Google Drive" width="420">

1. Abra [console.cloud.google.com](https://console.cloud.google.com), entre com uma conta do Google e crie um projeto
   (qualquer nome, por exemplo *Nean Acervo*).
2. Em **APIs e serviços → Biblioteca**, procure **Google Drive API** e clique em **Ativar**.
3. Em **APIs e serviços → Credenciais**, clique em **Criar credenciais → Chave de API**.
4. Na chave criada, em **Restrições de API**, escolha **Restringir chave** e marque só a **Google Drive API**. Salve.
5. No Foundry: *Configurações → Configurar Módulos → Nean Acervo → Configurar o Google Drive*. Cole a chave
   (começa com `AIza`), clique em **Testar** (pode colar o link de uma pasta para testar com ela) e em **Salvar**.

A chave só lê pastas compartilhadas como *qualquer pessoa com o link* e não dá acesso à sua conta. Ela fica **só no
navegador do mestre** (não vai para o mundo nem para os jogadores); outro mestre da mesa cola a chave no navegador dele.
O uso de uma mesa fica muito abaixo do limite gratuito do Google. Se o Google recusar a chave, a aba mostra o motivo e
oferece **Ver pela página do Google**, que é o modo sem chave.

### Sem chave

<img src="manual/12-drive-sem-chave.webp" alt="Drive sem chave" width="420">

Em **Pasta do Drive** aparece a página do próprio Google: **não clique** (abre o navegador), **arraste**. Arraste um
arquivo para a **caixa do chat** para mandar na hora, ou para o botão **Meus links** para guardar na lista, onde ele
ganha prévia e os botões do acervo. A caixa de links da aba também aceita links soltos do Drive, do Dropbox (o módulo
troca para o link direto) ou de qualquer site.

Se um arquivo não puder ser baixado pelo navegador (arquivo grande do Drive com aviso de vírus, ou site que bloqueia),
ele vai como link, sem reduzir, e o módulo avisa.

## 8. Pasta do computador e https

A pasta do computador que fica lembrada só funciona no **programa do Foundry, Chrome ou Edge**, e quando o Foundry é
aberto por **`localhost`** ou **`https`**:

| Como o mestre abre o Foundry | Pasta lembrada |
|---|---|
| Programa do Foundry no próprio PC | sim |
| Navegador em `http://localhost:30000` | sim |
| Navegador em `http://IP:30000` (servidor Linux, outro PC) | **não**: vale só nesta sessão |
| Navegador em `https://seu-endereco` | sim |

Sem https, escolha a pasta de novo a cada sessão. O navegador pode perguntar se quer "enviar" os arquivos para o site:
nada é enviado, ele só lista a pasta. A conversão de WAV/FLAC também precisa de https ou localhost.

Para ter https num servidor próprio: preencha os campos *SSL Certificate* e *SSL Key* na tela de configuração do Foundry
(Configuration), ou use um proxy reverso (Caddy ou Nginx) com um certificado gratuito do Let's Encrypt. Os dois precisam
de um domínio, que pode ser gratuito. Os jogadores não precisam de nada disso.

## 9. Configurações

![Configurações do módulo](manual/13-configuracoes.webp)

| Configuração | Padrão | O que faz |
|---|---|---|
| Abrir o Nean Acervo | — | abre a janela. |
| Abrir o manual | — | manual com imagens dentro do Foundry. |
| Configurar o Google Drive *(mestre)* | sem chave | chave do Google, guardada só neste navegador ([item 7](#7-google-drive)). |
| Limpar miniaturas | — | apaga as miniaturas guardadas neste computador; elas são refeitas. |
| Colar imagens no chat | ligado | colar ou arrastar imagem (ou link de mídia) na caixa do chat reduz, envia e posta. |
| Qualidade das imagens coladas no chat | Leve | Leve, Boa ou Original. |
| Mostrar o nome do arquivo | desligado | mostra o nome no chat e no título da imagem mostrada. |
| Qualquer imagem do chat abre grande | ligado | vale também para imagens que não vieram do acervo. |
| Jogadores podem abrir o acervo | desligado | libera a janela para jogadores com a permissão *Enviar novos arquivos*. |
| Pasta de envio | vazio | onde ficam os enviados, dentro de Data. Vazio: `worlds/<mundo>/nean-acervo`. |
| Mostrar outros arquivos *(cada usuário)* | desligado | lista também arquivos que o acervo não sabe abrir. |

Na janela do acervo, o menu do título também abre o manual e, para o mestre, a configuração do Google Drive.

## 10. Arquivos e privacidade

- Os enviados ficam em `worlds/<mundo>/nean-acervo/` (imagens, sons, vídeos, documentos), ou na *Pasta de envio*.
  O nome leva uma marca do conteúdo, por isso nada se repete.
- Abas, pastas, miniaturas, favoritos, recentes e a chave do Google ficam **só no navegador deste computador**. Nada sai
  dele até você enviar um arquivo para a mesa, e o envio vai só para o servidor do seu Foundry.

## 11. Problemas comuns

- **A aba pede "Permitir acesso".** É o navegador protegendo suas pastas: um clique libera nesta sessão.
- **"Você não tem permissão para enviar arquivos".** *Configurações → Permissões de usuário → Enviar novos arquivos* para o papel do usuário.
- **A pasta do computador some ao fechar o Foundry.** O endereço não tem https ([item 8](#8-pasta-do-computador-e-https)).
- **O Drive com chave mostra um erro.** A mensagem diz o motivo: chave incompleta, API não ativada, restrição errada ou
  pasta não compartilhada. Corrija em *Configurar o Google Drive → Testar*.
- **Um arquivo do Drive foi "como link, sem reduzir".** O Google não deixou baixar (arquivos muito grandes têm um aviso
  de vírus). Ele funciona, mas os jogadores carregam do Drive.
- **Aviso `frame-ancestors` no console.** Vem da página do Google embutida (modo sem chave). É só um registro e não bloqueia nada.
- **Miniatura antiga depois de trocar a imagem.** *Limpar miniaturas* nas configurações.

## 12. Para quem programa

`game.modules.get("nean-acervo").api` expõe `abrir()`, `manual(secao)`, `reduzirImagem(file, "leve" | "boa" | "original")`,
`converterParaOgg(file, "leve" | "boa")` e `enviarArquivo(file, { tipo, sufixo })`.

## Licença

Uso livre, venda proibida. Veja [LICENSE](LICENSE). Nean Acervo, por NeaN World.
