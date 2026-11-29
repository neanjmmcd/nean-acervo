# Nean Acervo

Módulo para **Foundry VTT 14** que abre o seu acervo de imagens, sons, vídeos, PDFs e textos direto do computador
(ou de uma pasta do servidor) e manda para a mesa **já reduzido**, para os jogadores carregarem rápido.

O acervo grande fica onde está. Só o que você envia vai para o servidor, e as imagens vão em WebP no tamanho
escolhido: uma imagem 4K de 15 MB vira cerca de 300 KB na qualidade *Leve*.

> Em desenvolvimento (v0.3.0). Funciona com qualquer sistema.

## Recursos

- **Abas de pastas**: clique em **+** e escolha
  - **Pasta do computador**: o navegador lembra a pasta entre sessões (pede um clique de "Permitir acesso" ao reabrir);
  - **Pasta do servidor do Foundry**: qualquer pasta dentro de `Data`;
  - **Google Drive ou links**: pasta do Drive (com chave do Google, vira uma lista normal) ou links soltos. Veja abaixo.
  Arrastar uma pasta do Windows Explorer para a janela também cria uma aba.
- **Abas configuráveis**: duplo clique ou botão direito na aba muda o nome, a **cor** e o **ícone**; arraste a aba para
  mudar a ordem.
- **Favoritos e Recentes**: duas abas fixas no começo. A estrela na prévia marca o arquivo como favorito (de qualquer aba).
  *Enviados recentemente* guarda os últimos 300 envios: eles já estão no servidor e saem na hora, sem a pasta original.
  Delete tira o item da lista (nunca apaga o arquivo).
- **Lista**: miniaturas grandes, miniaturas ou lista com detalhes; ordenar por nome, data, tamanho ou tipo; filtro por
  tipo; busca pelo nome, também nas subpastas. As miniaturas ficam guardadas neste computador, então a pasta abre rápido
  da segunda vez em diante. Pastas com milhares de arquivos vão sendo desenhadas conforme você rola.
- **Prévia**: imagem (com as dimensões e como ela vai ser enviada), áudio e vídeo com player, PDF e texto.
- **Ações**:
  - **Chat**: imagens clicáveis (abrem grandes), áudio e vídeo com player, PDF e texto como link;
  - **Mostrar**: abre a imagem ou o vídeo na tela dos jogadores;
  - **Diário**: cada arquivo vira uma página (imagem, vídeo, PDF ou texto), num diário novo ou num que já existe;
  - **Tocar**: toca o som para todos pela playlist *Nean Acervo* (dá para parar na barra de playlists);
  - **Playlist**: adiciona os sons a uma playlist.
- **Para**: todos, só o mestre ou jogadores escolhidos.
- **Qualidade**: *Leve* (lado maior até 1280 px), *Boa* (até 2560 px) ou *Original*. GIF animado e SVG vão sempre como estão.
- **Áudio WAV e FLAC viram OGG** (Opus 96 kbps na *Leve*, 160 kbps na *Boa*), com cerca de 10% do tamanho, convertidos no
  próprio navegador. MP3, OGG e M4A vão como estão. A conversão precisa de https ou localhost; sem isso, vai o original.
- **Arrastar para a mesa**: arraste um arquivo da lista para a **cena** (imagem ou vídeo vira tile, som vira som ambiente),
  para uma **ficha** de ator ou item (a imagem vira o retrato) ou para a **caixa do chat**. Vai reduzido, como pelos botões.
- **Colar e arrastar**: cole (Ctrl+V) ou arraste imagens para a janela (aba *Colados*). Colar ou arrastar uma imagem na
  **caixa do chat** reduz, envia e posta a imagem, sem abrir a janela.
- **Sem repetição**: o mesmo arquivo na mesma qualidade não é enviado de novo.
- **Sem spoiler**: por padrão o nome do arquivo não aparece para os jogadores.

## Como abrir

- Botão com ícone de foto e filme nos controles da cena (grupo dos tokens);
- Botão **Nean Acervo** no topo da aba **Diários**;
- *Configurações → Configurar Módulos → Nean Acervo → Abrir o Nean Acervo*;
- Atalho de teclado (defina em *Configurar Controles*).

Por padrão só o mestre abre a janela. A configuração *Jogadores podem abrir o acervo* libera para jogadores com a
permissão **Enviar novos arquivos**.

## Google Drive

Clique em **+ → Google Drive ou links** e cole o link da pasta. Ela precisa estar compartilhada como
*qualquer pessoa com o link*. Pastas antigas (o ID começa com `0B`) só abrem com o `resourcekey` que vem no link:
cole o link inteiro.

A aba funciona de dois jeitos, e o módulo escolhe sozinho:

| | Com chave do Google (recomendado) | Sem chave |
|---|---|---|
| Lista | Na própria janela, igual a uma pasta do computador | A página do Google aparece embutida |
| Selecionar, prévia, favoritar | Todos os arquivos | Só os que você arrastar para *Meus links* |
| Subpastas, busca, filtro | Sim | Não |

Nos dois jeitos, as imagens são baixadas do Drive, reduzidas e enviadas ao seu servidor: os jogadores não acessam o Drive.

### Criar a chave (grátis, uma vez)

1. Abra [console.cloud.google.com](https://console.cloud.google.com), entre com uma conta do Google e crie um projeto
   (qualquer nome, por exemplo *Nean Acervo*).
2. Em **APIs e serviços → Biblioteca**, procure **Google Drive API** e clique em **Ativar**.
3. Em **APIs e serviços → Credenciais**, clique em **Criar credenciais → Chave de API**.
4. Na chave criada, em **Restrições de API**, escolha **Restringir chave** e marque só a **Google Drive API**. Salve.
5. No Foundry: *Configurações → Configurar Módulos → Nean Acervo → Configurar o Google Drive*. Cole a chave
   (começa com `AIza`), clique em **Testar** (pode colar o link de uma pasta para testar com ela) e em **Salvar**.

A chave só lê pastas compartilhadas como *qualquer pessoa com o link* e não dá acesso à sua conta. Ela fica **só no
navegador do mestre** (não vai para o mundo nem para os jogadores); outro mestre da mesa cola a chave no navegador dele.
O uso de uma mesa fica muito abaixo do limite gratuito do Google.

Se o Google recusar a chave (copiada pela metade, API não ativada, restrição errada, pasta não compartilhada), a aba
mostra o motivo e oferece **Ver pela página do Google**, que é o modo sem chave.

### Sem chave

Em **Pasta do Drive** aparece a página do próprio Google: **não clique** (abre o navegador), **arraste**. Arraste um
arquivo para a **caixa do chat** para mandar na hora, ou para o botão **Meus links** para guardar na lista, onde ele
ganha prévia e os botões do acervo. Também dá para colar links soltos do Drive, do Dropbox (o módulo troca para o link
direto) ou de qualquer site na caixa de links da aba.

Se um arquivo não puder ser baixado pelo navegador (arquivo grande do Drive com aviso de vírus, ou site que bloqueia), ele vai
como link, sem reduzir, e o módulo avisa.

## Pasta do computador: acesso direto e https

O acesso direto (a aba que lembra a pasta) só funciona em **Chrome, Edge ou no programa do Foundry**, e quando o
Foundry é aberto por **`localhost`** ou **`https`**:

| Como o mestre abre o Foundry | Acesso direto |
|---|---|
| Programa do Foundry no próprio PC | Sim |
| Navegador em `http://localhost:30000` | Sim |
| Navegador em `http://IP:30000` (servidor Linux, outro PC) | **Não**: a pasta vale só nesta sessão |
| Navegador em `https://seu-endereco` | Sim |

Sem acesso direto, o módulo usa o seletor comum de pastas: funciona, mas é preciso escolher a pasta de novo a cada sessão.
O navegador pode perguntar se quer "enviar" os arquivos para o site: nada é enviado, ele só lista a pasta.

Para ter https num servidor próprio: preencha os campos *SSL Certificate* e *SSL Key* na tela de configuração do Foundry (Configuration), ou use um
proxy reverso (Caddy ou Nginx) com um certificado gratuito do Let's Encrypt. Os dois precisam de um domínio, que pode ser
gratuito.

Os jogadores não precisam de nada disso: eles só recebem os arquivos já enviados.

## Onde ficam os arquivos enviados

`worlds/<mundo>/nean-acervo/` (imagens, sons, vídeos, documentos), ou a pasta definida em *Pasta de envio*.
Os nomes levam uma marca do conteúdo, por isso o mesmo arquivo não se repete.

## Configurações

| Configuração | Padrão |
|---|---|
| Colar imagens no chat | ligado |
| Qualidade das imagens coladas no chat | Leve |
| Mostrar o nome do arquivo | desligado |
| Qualquer imagem do chat abre grande | ligado |
| Jogadores podem abrir o acervo | desligado |
| Pasta de envio | `worlds/<mundo>/nean-acervo` |
| Mostrar outros arquivos (de cada usuário) | desligado |
| Configurar o Google Drive (botão, só o mestre) | sem chave |
| Limpar miniaturas (botão) | — |

## Privacidade

As abas, as pastas, as miniaturas, os favoritos e os recentes ficam só no navegador deste computador. Nada sai dele até você enviar um arquivo
para a mesa, e o envio vai só para o servidor do seu Foundry.

## Para quem programa

`game.modules.get("nean-acervo").api` expõe `abrir()`, `reduzirImagem(file, "leve" | "boa" | "original")`,
`converterParaOgg(file, "leve" | "boa")` e `enviarArquivo(file, { tipo, sufixo })`.

## Licença

Uso livre, venda proibida. Veja [LICENSE](LICENSE). Nean Acervo, por NeaN World.
