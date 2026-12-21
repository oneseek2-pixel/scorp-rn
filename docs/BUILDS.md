# Builds da SCØRP (Android APK/AAB + iOS IPA)

Rota de build real do app React Native (Expo, TypeScript, sem WebView) via
**GitHub Actions**, no repo privado `oneseek2-pixel/scorp-rn`.
Nada aqui publica em loja, TestFlight ou no site/Vercel — os binários saem
como **artifacts** do workflow, para baixar e instalar manualmente.

| Workflow | Arquivo | Runner | Saída (artifact) |
|---|---|---|---|
| Android (APK + AAB) | `.github/workflows/android.yml` | `ubuntu-latest`, Node 22, Java 17 | `scorp-android-<run>` com `SCORP-release.apk`, `SCORP-release.aab`, `BUILD-INFO.txt`, `SHA256SUMS.txt` |
| iOS (IPA não assinado) | `.github/workflows/ios.yml` | `macos-26` (Xcode novo, Swift 6.2+) | `scorp-ios-unsigned-<run>` com `SCORP-unsigned.ipa`, `BUILD-INFO.txt`, `SHA256SUMS.txt` |

Os dois disparam em **push na `main`** e manualmente (**Actions → workflow →
Run workflow**). Push novo cancela o run anterior ainda rodando
(`concurrency`), para não gastar minutos à toa.

## Pré-requisitos no `app.json` (o workflow confere e para se estiver errado)

O app novo é a reformulação do **primeiro APK original do Antigravity**
(`SCORP-Android-original.apk`, inspecionado somente leitura em 2026-12-21):

- **package:** `com.delta.social`
- **versionCode:** `30`
- **versionName:** `5.7.0`
- minSdk 26, targetSdk 34, 7.114.087 bytes,
  sha256 `aaf830e81d0cae607a3c7cdaab67206730ebff2c6f14594bf6fd44ee0d26b031`

Para o Android aceitar como atualização, o `app.json` precisa de:

```json
{
  "expo": {
    "name": "SCØRP",
    "slug": "scorp",
    "version": "5.8.0",
    "android": { "package": "com.delta.social", "versionCode": 32 },
    "ios": { "bundleIdentifier": "com.delta.social", "buildNumber": "32" }
  }
}
```

- `android.package` e `ios.bundleIdentifier` = `com.delta.social` (obrigatório;
  o workflow falha se for outro).
- `android.versionCode` **maior que 30** (obrigatório; o workflow falha se
  for ≤ 30). Recomendado **32 ou maior**: a v5.7.1 já usou o 31, e quem tem
  ela instalada não atualiza por cima de um APK com o mesmo versionCode.
- Subir `version`/`versionCode`/`buildNumber` a cada build que for distribuir.

## Assinatura Android: chave atual, consequência e secrets

### O que existe hoje

Em `~/workspace/scorp-src/keystore/` (fora do repo; **nunca** commitar):

- `scorp-release.jks` — keystore criada em 2026-12-19, 1 entrada, alias
  **`scorp`**, RSA 2048, validade 10000 dias.
  Certificado SHA-256:
  `EE:22:F7:A5:5D:DE:AB:AB:BA:EA:6C:49:5A:E6:E7:C8:2E:01:83:8B:C7:21:CA:3C:A0:7F:E1:14:00:BE:C6:C1`
- `.keystore-password` — senha do keystore. Conferida por integridade do
  arquivo JKS em 2026-12-21: **a senha está correta** (valor não registrado
  aqui nem em log).
- `README.md` — histórico da chave.

⚠️ **Essa não é a chave do APK original.** O certificado que assinou o
original 5.7.0 é outro
(`DC:96:FF:1D:DA:D5:DF:48:85:5C:17:F9:66:65:19:B7:86:08:0A:F3:DD:C9:10:05:0A:94:C0:73:EE:79:8D:F0`,
CN=Delta Social — chave do Antigravity, que não temos).
A `scorp-release.jks` é a chave **nova**, oficial desde a v5.7.1
(versionCode 31). Consequência prática:

- Quem tem o **original 5.7.0** (ou anterior) precisa **desinstalar e
  instalar de novo uma única vez** — o Android recusa atualizar por cima
  com assinatura diferente, mesmo com package e versionCode certos.
- Quem já tem a **v5.7.1+** assinada com a `scorp-release.jks` atualiza por
  cima normalmente, desde que o versionCode seja maior.
- Daqui em diante, **todo** APK/AAB tem que sair assinado com essa chave.
  Perder a keystore ou a senha = nova troca de assinatura e todo mundo
  reinstala. Manter backup do diretório em local seguro.

⚠️ **Senha da chave ≠ senha do keystore (a confirmar).** O teste de
integridade confirmou a senha do keystore, mas o teste de descriptografia
da chave privada indica que a senha da chave (alias `scorp`) **não é a
mesma** — ou o teste local divergiu do `keytool`. Antes de cadastrar os
secrets, confirmar com `keytool -list` / uma assinatura de teste qual é a
senha da chave. Se o secret `ANDROID_KEY_PASSWORD` estiver errado, o build
falha na etapa de assinatura do Gradle (erro explícito, não sai APK
"meio assinado").

### Cadastrar os secrets (uma vez, pelo coordenador/Italo)

No repo privado, em **Settings → Secrets and variables → Actions**, ou via
`gh` a partir da máquina que tem a keystore (os valores vão direto para o
GitHub, sem passar por chat/log):

```bash
# keystore em base64 (o arquivo nunca entra no repo; .gitignore já barra *.jks)
base64 -w0 ~/workspace/scorp-src/keystore/scorp-release.jks | gh secret set ANDROID_KEYSTORE_BASE64 -R oneseek2-pixel/scorp-rn
gh secret set ANDROID_KEY_ALIAS -R oneseek2-pixel/scorp-rn --body "scorp"
gh secret set ANDROID_KEYSTORE_PASSWORD -R oneseek2-pixel/scorp-rn < ~/workspace/scorp-src/keystore/.keystore-password
gh secret set ANDROID_KEY_PASSWORD -R oneseek2-pixel/scorp-rn   # digitar a senha da chave quando pedir
```

O workflow decodifica a keystore só dentro do runner
(`$RUNNER_TEMP`, permissão 600), liga o `signingConfig release` do
`android/app/build.gradle` **gerado pelo prebuild** lendo variáveis de
ambiente (nenhum segredo é escrito em arquivo do projeto) e o runner é
descartado no fim. Observação: `android/` é pasta gerada (CNG) e não é
commitada; o patch de assinatura existe só dentro do CI. Se um dia o
projeto adotar EAS/config plugin de assinatura, este patch sai.

### Sem secrets: chave efêmera declarada

Se `ANDROID_KEYSTORE_BASE64` não existir, o workflow gera uma keystore
efêmera só para aquele run, assina com ela e **declara no resumo e no
`BUILD-INFO.txt`** (`assinatura: EFEMERA...`). Serve para provar que o
build compila e instalar num aparelho de teste, mas:

- não atualiza por cima de nenhuma instalação (nem de outro build efêmero);
- não é distribuível como atualização oficial.

Não confundir um artifact efêmero com o oficial: conferir sempre o campo
`assinatura:` do `BUILD-INFO.txt` e o fingerprint do certificado (abaixo).

## Como rodar e baixar

1. Push na `main` do `oneseek2-pixel/scorp-rn`, ou **Actions → Android
   (APK + AAB) / iOS (IPA não assinado) → Run workflow**.
   No Android dá para escolher as ABIs no disparo manual (padrão
   `arm64-v8a,armeabi-v7a`; adicionar `x86_64` só para emulador — dobra o
   tempo de build).
2. Esperar o run terminar verde. Antes do build nativo, os workflows rodam
   `npm ci`, `npx tsc --noEmit` e a conferência de package/versionCode —
   se algo disso falhar, não sai binário (de propósito).
3. Na página do run, seção **Artifacts**: baixar
   `scorp-android-<run>.zip` / `scorp-ios-unsigned-<run>.zip`
   (ficam disponíveis por 30 dias).
4. Conferir `BUILD-INFO.txt` e `SHA256SUMS.txt` antes de instalar/distribuir
   (checklist abaixo).

Tempo de build: o APK anterior ficou **47 min no Gradle e foi cancelado sem
gerar arquivo**. Mitigações já nos workflows: cache do Gradle/wrapper entre
runs (`actions/cache`, chave pelo `package-lock.json`), build paralelo com
build-cache, `-x lint -x test`, ABIs limitadas a ARM (sem x86_64), cache de
Pods no iOS e cancelamento de run substituído. O **primeiro** run (cache
frio) continua sendo o mais lento — timeout de 75 min nos dois workflows.
Se o primeiro run estourar, não cancelar na mão antes disso: deixar o cache
esquentar e rodar de novo.

iOS: o runner é `macos-26` e o workflow seleciona o Xcode mais novo
instalado, exigindo **Swift ≥ 6.2** (o build anterior quebrou com Xcode
antigo por causa do ExpoModulesJSI). Se o GitHub renomear o runner, ajustar
o `runs-on` — o passo de seleção do Xcode falha com mensagem clara se o
Swift for velho.

## Instalar no Android

- Baixar `SCORP-release.apk` do artifact e abrir no aparelho (permitir
  instalação de fontes desconhecidas quando o Android pedir), ou
  `adb install -r SCORP-release.apk` com o aparelho conectado.
- Vindo do original 5.7.0: **desinstalar o app antigo antes** (assinatura
  diferente, ver acima). Vindo da v5.7.1+: instala por cima, mantendo dados.
- `SCORP-release.aab` não instala direto no aparelho; é o formato da Play
  Store (e de testes via `bundletool`). Guardar junto do APK de cada versão.

## Instalar no iPhone (IPA não assinado)

O `SCORP-unsigned.ipa` sai **sem assinatura**: quem assina é a ferramenta de
instalação, com o Apple ID de quem instala.

**Com computador (grátis):**

- **AltStore** (Windows/Mac): instalar o AltServer no computador e o AltStore
  no iPhone, depois abrir o `.ipa` pelo AltStore ("My Apps → +").
- **Sideloadly** (Windows/Mac): conectar o iPhone, arrastar o `.ipa`,
  informar o Apple ID e instalar.
- Nos dois: Apple ID **grátis** assina por **7 dias** — depois o app para de
  abrir até renovar (AltStore renova sozinho quando o computador está na
  mesma rede; Sideloadly exige repetir a instalação). Limite de 3 apps
  sideloaded por Apple ID grátis. Usar um Apple ID secundário é prudente.

**Sem computador:**

- Certificado pago de terceiros + app tipo **Feather**/ESign no próprio
  iPhone: assina e instala sem PC, validade do certificado (geralmente
  1 ano), mas é serviço pago de terceiro, com risco de revogação pela Apple.
- **Apple Developer Program (US$ 99/ano)**: assinatura própria, validade de
  1 ano, distribuição por **TestFlight** (até 10 mil testadores externos com
  revisão beta) ou Ad Hoc (até 100 aparelhos registrados). É o caminho
  "oficial" quando a SCØRP for distribuir para muita gente no iPhone.

## Validar os binários antes de distribuir

Não declarar "pronto" só porque o workflow ficou verde. Conferir no
artifact baixado:

**Android (`SCORP-release.apk` / `.aab`)**

- [ ] `BUILD-INFO.txt`: `assinatura: oficial (keystore dos secrets)`
      (se estiver `EFEMERA`, não distribuir como oficial).
- [ ] Badging: `package: name='com.delta.social'`, `versionCode` maior que
      o da versão instalada (e > 30), `versionName` esperado.
      Local: `aapt2 dump badging SCORP-release.apk` (build-tools do SDK).
- [ ] Certificado: `apksigner verify --print-certs SCORP-release.apk` →
      SHA-256 `EE:22:F7:A5:...:BE:C6:C1` (chave oficial atual).
      Se vier outro fingerprint, é build efêmero ou chave errada.
- [ ] Tamanho plausível (dezenas de MB num app RN; APK de poucos MB ou
      centenas de MB é sinal de problema) e `sha256sum -c SHA256SUMS.txt`.
- [ ] Instalar num aparelho de verdade, abrir **dentro do app** (sem cair no
      navegador), logar e clicar nos fluxos principais — build verde não
      prova tela funcionando.

**iOS (`SCORP-unsigned.ipa`)**

- [ ] `unzip -l SCORP-unsigned.ipa` mostra `Payload/<Nome>.app/Info.plist`
      (estrutura `Payload/*.app` é o que AltStore/Sideloadly esperam).
- [ ] `BUILD-INFO.txt`: `bundleId: com.delta.social`, versão/build esperados,
      `assinatura: NENHUMA` (esperado neste workflow).
- [ ] Tamanho plausível e `shasum -a 256 -c SHA256SUMS.txt`.
- [ ] Instalar via AltStore/Sideloadly num iPhone de verdade, abrir, logar e
      clicar nos fluxos principais. Lembrar do vencimento de 7 dias no
      Apple ID grátis ao entregar para alguém.

## O que estes workflows NÃO fazem

- Não publicam na Play Store, App Store ou TestFlight.
- Não sobem APK/IPA para o site, Vercel ou página de downloads — trocar o
  download do site é decisão separada, depois de validar o binário no
  aparelho.
- Não usam EAS (sem login Expo): build é Gradle/Xcode direto no GitHub
  Actions. OTA update (expo-updates) também não está configurado aqui.
