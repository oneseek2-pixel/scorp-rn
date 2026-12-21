# Instalar a SCØRP no celular (Android e iPhone)

Guia de instalação do app React Native da Scørp (`scorp-rn`, sem WebView).
Os arquivos instaláveis saem dos builds descritos em `docs/BUILDS.md`:
`SCORP-release.apk` (Android), `SCORP-release.aab` (formato de loja, não
instala direto) e `SCORP-unsigned.ipa` (iPhone, sem assinatura).

Contexto que muda a rota: **o Italo não tem computador à mão**. Isso é
tranquilo no Android e é o ponto decisivo no iPhone — o resumo está no fim.

Aviso que vale para os dois sistemas: enquanto a API do site estiver fora
do ar (em 2026-12-21, `/api/health` e `/api/state` retornando 500 por
limite do Prisma), o app instalado abre e mostra as telas, mas **login e
feed reais não funcionam** — ele mostra skeleton/vazio/erro honesto até a
API voltar. Instalar agora serve para ver o app e o design; usar de
verdade depende da API.

---

## Android — instalar o APK direto

É a rota simples e não precisa de computador: baixar o APK no próprio
celular e abrir.

1. Baixar o `SCORP-release.apk` **só do canal oficial combinado** (link/
   artifact que a equipe entregar). Não instalar APK de site de terceiros
   nem de link repassado sem conferir.
2. Antes de distribuir/instalar como oficial, conferir o `BUILD-INFO.txt`
   que acompanha o build (campo de assinatura) e o `SHA256SUMS.txt` —
   checklist completo em `docs/BUILDS.md`. Build com assinatura efêmera
   serve só para teste: não atualiza por cima de nada e não é a versão
   oficial.
3. Abrir o arquivo baixado. Na primeira vez, o Android pede permissão
   para **instalar apps de fonte desconhecida** para o app que abriu o
   arquivo (navegador ou gerenciador de arquivos): permitir só para esse
   app, concluir a instalação e, se quiser, revogar a permissão depois
   em Configurações → Apps → acesso especial → instalar apps
   desconhecidos.
4. Abrir a SCØRP pelo ícone. Ela tem que abrir **dentro do app**, sem cair
   no navegador — se abrir o site no navegador, é o arquivo errado ou um
   atalho, não este app.

### E quem já tem o APK antigo instalado?

Depende da **assinatura** do build final, e as duas hipóteses ficam
marcadas até o build final confirmar qual vale:

- **Hipótese A — assinatura mudou em relação ao APK original antigo:**
  o Android recusa atualizar por cima. Quem tem o APK original antigo
  precisa **desinstalar o antigo uma única vez** e instalar o novo do
  zero (dados locais do app antigo, como sessão salva, se perdem; a conta
  e o conteúdo são do servidor). Depois dessa troca, as próximas versões
  atualizam por cima normalmente, desde que mantenham a mesma assinatura.
- **Hipótese B — build final assinado com a mesma chave da v5.7.1+:**
  quem já tem a **v5.7.1 ou mais nova** instalada com essa chave
  **atualiza por cima**, mantendo os dados, desde que o `versionCode` do
  build novo seja maior que o instalado. Quem ainda estiver no APK
  original anterior a essa chave continua na hipótese A (desinstalar uma
  vez).

[PENDENTE: confirmar no build final qual hipótese vale — conferir o campo
de assinatura no `BUILD-INFO.txt` e o certificado do APK conforme
`docs/BUILDS.md`, e só então anunciar para quem precisa desinstalar.]

O arquivo `.aab` não se instala tocando nele: é o formato da Play Store.
Para instalar no aparelho, é sempre o `.apk`.

---

## iPhone — as rotas reais para o IPA

O `SCORP-unsigned.ipa` sai **sem assinatura**: no iPhone, quem assina é a
ferramenta de instalação, com um Apple ID ou certificado. Não existe
"baixar e tocar para instalar" como no Android. As rotas são estas:

### Rota 1 — AltStore ou Sideloadly com Apple ID grátis (exige computador)

- **AltStore**: instala-se o AltServer num computador (Windows/Mac) e o
  AltStore no iPhone; o `.ipa` é aberto pelo AltStore.
- **Sideloadly**: programa no computador (Windows/Mac); conecta o iPhone,
  arrasta o `.ipa`, informa o Apple ID e instala.
- Nos dois casos, o **setup inicial exige computador** — sem computador,
  esta rota não começa.
- Com **Apple ID grátis, a assinatura dura 7 dias**: depois o app para de
  abrir até renovar. O AltStore renova sozinho quando o computador está
  na mesma rede Wi-Fi; o Sideloadly exige repetir a instalação no
  computador. Ou seja: não é só o setup, é uma dependência recorrente de
  computador a cada semana.
- Limite de 3 apps instalados assim por Apple ID grátis. Usar um Apple ID
  secundário é prudente.

### Rota 2 — Certificado pago de terceiro, direto no iPhone (sem computador)

- Serviços de terceiros vendem um certificado que permite assinar e
  instalar o IPA no próprio iPhone, com apps do tipo Feather/ESign, sem
  computador. Validade típica do certificado: cerca de 1 ano.
- **Riscos, sem enfeite**: é um serviço pago fora da Apple; a Apple pode
  **revogar o certificado** a qualquer momento e o app para de abrir até
  o serviço repor; não há garantia nem suporte oficial. Também é uma
  relação de confiança com um terceiro sobre o que roda no aparelho.
- **Regra de segurança inegociável: nunca digitar a senha do Apple ID em
  site ou app de terceiro.** Se um serviço pedir a senha do Apple ID
  para "assinar", não usar. Certificado legítimo dessa rota é um arquivo
  entregue pelo serviço, não a sua senha entregue a ele.

### Rota 3 — Apple Developer (US$ 99/ano) com TestFlight/App Store

- Conta oficial de desenvolvedor da Apple: assinatura própria, validade
  de 1 ano, distribuição por **TestFlight** (testadores instalam pelo app
  TestFlight no iPhone, sem computador) e, depois, App Store.
- Exige **revisão da Apple** (inclusive a revisão beta do TestFlight para
  testadores externos) e cumprir as regras da loja — por exemplo, o app
  precisa funcionar de verdade na revisão.
- **A API precisa voltar antes**: com login/feed fora do ar, não há o que
  a Apple revisar nem o que testar no TestFlight. Esta rota só faz
  sentido depois que a API estiver de pé e o app provado logado.
- É a única rota oficial e sustentável para distribuir para muita gente
  no iPhone, mas custa US$ 99/ano e leva o tempo da revisão.

---

## Rota realista para o Italo (sem computador)

- **Android: resolvido.** Baixar o APK oficial no celular, permitir a
  fonte desconhecida uma vez e instalar (desinstalando o APK original
  antigo uma vez, se a hipótese A se confirmar).
- **iPhone: a rota grátis (AltStore/Sideloadly) está fora** enquanto não
  houver computador — e mesmo com um computador emprestado para o setup,
  a renovação a cada 7 dias continua exigindo esse computador por perto.
  Sem computador, sobram duas decisões reais:
  1. **Certificado pago de terceiro** — instala já, sem computador, mas
     com custo, risco de revogação e a regra de nunca entregar a senha do
     Apple ID. É um atalho para testar, não uma distribuição oficial.
  2. **Apple Developer (US$ 99/ano) + TestFlight** — rota oficial, sem
     computador para quem instala, mas só depois que a API voltar e com
     revisão da Apple no caminho.

### O que o Italo precisa decidir

1. No iPhone, quer **testar agora via certificado pago de terceiro**
   (aceitando custo e risco de revogação) ou **esperar a API voltar e ir
   de Apple Developer/TestFlight**?
2. Se for TestFlight/App Store: aprovar o custo de **US$ 99/ano** e em
   nome de quem fica a conta de desenvolvedor.
3. No Android: confirmar, quando o build final sair, se a instalação é
   por cima ou com desinstalação única do APK antigo (hipóteses A/B
   acima) — isso se confirma pelo build, não por chute.

Enquanto a API não volta, qualquer rota instala um app que abre e mostra
o design, mas sem login/feed reais. A decisão do iPhone pode esperar a
API; a do Android não precisa.
