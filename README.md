# Nean Acervo

Módulo para **Foundry VTT 14** que abre o seu acervo de imagens, sons, vídeos, PDFs e textos direto do computador
(ou de uma pasta do servidor) e manda para a mesa **já reduzido**, para os jogadores carregarem rápido.

O acervo grande fica onde está. Só o que você envia vai para o servidor, e as imagens vão em WebP no tamanho
escolhido: uma imagem 4K de 15 MB vira cerca de 300 KB na qualidade *Leve*.

> Em desenvolvimento (v0.1.0). Funciona com qualquer sistema.

## Recursos

- **Abas de pastas**: clique em **+** e escolha
  - **Pasta do computador**: o navegador lembra a pasta entre sessões (pede um clique de "Permitir acesso" ao reabrir);
  - **Pasta do servidor do Foundry**: qualquer pasta dentro de `Data`.
  Arrastar uma pasta do Windows Explorer para a janela também cria uma aba. Duplo clique na aba renomeia.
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
| Jogadores podem abrir o acervo | desligado |
| Pasta de envio | `worlds/<mundo>/nean-acervo` |
| Mostrar outros arquivos (de cada usuário) | desligado |
| Limpar miniaturas (botão) | — |

## Privacidade

As abas, as pastas e as miniaturas ficam só no navegador deste computador. Nada sai dele até você enviar um arquivo
para a mesa, e o envio vai só para o servidor do seu Foundry.

## Para quem programa

`game.modules.get("nean-acervo").api` expõe `abrir()`, `reduzirImagem(file, "leve" | "boa" | "original")` e
`enviarArquivo(file, { tipo, sufixo })`.

## Licença

Uso livre, venda proibida. Veja [LICENSE](LICENSE). Nean Acervo, por NeaN World.
