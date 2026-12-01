# Guia em português: app de exemplo DaVoice (Expo)

> Para: outro agente Claude que vai usar, testar ou extrair partes da versão **Expo** do app de
> exemplo (`expo/`). Tudo aqui foi conferido no código (última atualização: 01/12/2026,
> `react-native-davoice-llm` 1.0.22 (o núcleo de agente da rodada 23; inclui todos os recursos
> marcados como "núcleo de desenvolvimento" em 2.3, mais a Confiança local, 2.6),
> `react-native-davoice` 1.0.144, `react-native-wakeword` 1.1.176, Expo SDK 56 (56.0.3) com React
> Native 0.85.3). Os caminhos de arquivos são relativos à pasta `expo/`. A versão em inglês está
> em `englishHowTo.md`.
>
> **O mesmo app de `../example/`:** `src/` é idêntico ao do exemplo React Native (só
> `src/tts/languagePacks.generated.ts` muda, veja 1.5), e o `App.tsx` só muda na chave de licença
> DaVoice, porque cada app tem os seus próprios ids e uma chave presa a eles (1.1, 4). O
> comportamento do app, as demos e os testes são os mesmos. O guia do React Native é
> `../example/portugueseHowTo.md`. O que é próprio do Expo: como rodar e fazer o build (1.1), como
> os arquivos nativos entram no app (plugins de configuração, 1.6) e o que vai dentro do app e o
> que é baixado (1.5: no Expo nenhuma voz de TTS vem dentro: o inglês usa a voz embutida da biblioteca e os outros idiomas baixam o seu pacote).

> **Status: modelos de teste, ainda em treinamento.** O modelo da demo do carro, que roda no
> aparelho ("DaVoice Automotive Agent 0.6B (g12w)", checkpoint `g12w_it1`, o padrão desde
> 01/12/2026), é **um modelo de teste, não um produto final**, e continua em treinamento. Medido
> com o mesmo núcleo e as mesmas configurações do app:
> - em **492 comandos novos de carro**, de um conjunto independente: **441 (89,6%)** terminaram
>   exatamente na ação certa (ferramenta e argumentos), **10 (2,0%)** executaram uma ação errada
>   e **nenhum** executou a ação oposta ("abrir" no lugar de "fechar");
> - em **conversas longas (169 turnos)**: **157 (92,9%)** acertaram e **4** executaram uma ação
>   errada;
> - num Galaxy S20, a primeira abertura com o estado pré-aquecido (2.1) leva cerca de
>   **2,5–2,8 s**, contra cerca de **45 s** sem ele.
>
> O padrão anterior, `g3c_it3639`, continua no seletor de modelos. Toda ação do carro é
> **simulada** e conferida pelo app antes de rodar (guards, 2.3), e a configuração **Confiança
> local** (2.6) pode segurar comandos incertos. Considere os resultados uma prévia do pipeline de
> voz, não a precisão final.

O app demonstra um assistente de voz que roda no próprio aparelho:

- palavra de ativação (wake word);
- verificação de locutor (speaker verification / identificação do locutor);
- reconhecimento de fala (STT) e síntese de fala (TTS), com clonagem de voz;
- duas demos de IA local (LLM no aparelho) com ferramentas:
  - **Demo do carro:** um carro Volkswagen simulado (vidros, portas, travas, porta-malas,
    ar-condicionado, navegação, rádio...);
  - **Demo de calorias:** contador de calorias e memória pessoal.

Pacotes usados (`package.json`):

| Pacote | Versão | Para quê |
|---|---|---|
| `react-native-wakeword` | 1.1.176 | palavra de ativação + verificação de locutor (onboarding e verificação); o serviço em primeiro plano do microfone (3.5) |
| `react-native-davoice` | 1.0.144 | STT + TTS (`Speech`), clonagem de voz, filtro por locutor no STT |
| `react-native-davoice-llm` | 1.0.22 | LLM no aparelho, `Agent` (turno completo de assistente), ferramentas, guards de chamada, escopo de comandos, Confiança local |
| `react-native-fs` | ^2.20.0 | arquivos: assinatura de voz, modelos e pacotes de idioma baixados, estados de prompt salvos, banco do agente |
| `expo`, `expo-dev-client`, `expo-build-properties` | ~56.0 | prebuild do Expo / EAS Build, o development client, `minSdkVersion` 29 e só `arm64-v8a` no Android |
| `react-native` | 0.85.3 | (React 19.2.3) |

O que vai dentro do app e o que é baixado (e como mudar isso): veja 1.5. Como levar os
componentes para outro app, passo a passo: veja 4.

---

## 1. Como usar o app em português, etapa por etapa

### 1.1 Rodar o app

```bash
git lfs install             # uma vez por máquina: os modelos (*.dm, *.onnx) ficam no Git LFS
git lfs pull                # no repositório clonado: troca os arquivos ponteiro do LFS pelos modelos reais
cd expo
npm install                 # postinstall: patch-package, checagem do Git LFS e local.config.ts a partir do modelo
cp local.expo.config.example.js local.expo.config.js   # nome do app, pacote Android, bundle id iOS (ignorado pelo git)
npx expo prebuild --clean   # gera android/ e ios/ e roda os plugins de configuração (1.6)
npx expo run:android        # ou: npx expo run:ios (faz o build, instala e inicia o Metro)
```

- **`android/` e `ios/` são gerados** (ignorados pelo git) pelo `npx expo prebuild`. Os plugins
  de configuração copiam os arquivos nativos (modelos de `assets/models/local/`, a lista de
  palavras da fala, o módulo de gravação de voz) para eles **só durante o prebuild**.
  - Rode `npx expo prebuild --clean` de novo depois de mudar dependências, `app.config.js`,
    `local.expo.config.js`, os plugins, `assets/models/local/` ou `assets/stt_bias_conf/`.
  - Senão o build leva o que estiver nas pastas antigas. Em 12/11/2026 um `android/` antigo
    levou um modelo inglês desatualizado e nenhum modelo pt-BR.
  - Para conferir o que vai no app: `ls -la android/app/src/main/assets/` e
    `find ios -path '*/DaVoiceModels/*' -type f`.
- **APK release no Android:** `cd android && ./gradlew :app:assembleRelease` (cerca de 108 MB,
  medido em 01/12/2026; eram cerca de 670 MB com as vozes em inglês e pt-BR dentro e todas as
  arquiteturas de CPU). Nenhum modelo de voz de TTS vai dentro: o inglês usa a voz embutida da biblioteca e os
  outros idiomas baixam o seu pacote (1.5).
  - O Android é compilado **só para `arm64-v8a`** (`buildArchs` do `expo-build-properties` no
    `app.config.js`): celulares, sem bibliotecas de 32 bits nem de emulador. Para um emulador
    x86_64, acrescente `'x86_64'` ali e rode o prebuild de novo.
  - Depois de mudar só os pacotes do agente (`agent/`, `agent_automotive/`), confira se o
    bundle JS foi refeito (na dúvida, `./gradlew clean` antes).
- **iOS:** o prebuild roda o `pod install`. Se ele parar com um erro de codificação, rode
  `cd ios && LANG=en_US.UTF-8 pod install`.
- **EAS Build:** `eas build --platform android --profile preview` (um APK) ou
  `--profile production`; os perfis estão em `eas.json`.
  - O EAS faz o build a partir do git e roda o prebuild sozinho, então faça commit de
    `assets/models/local/` e `assets/stt_bias_conf/`.
  - O `.easignore` decide o que é enviado. Ele deixa de fora `assets/models/*.dm` (nenhum
    codificador é carregado com `require()` agora). Se você colocar um idioma dentro do app
    (1.5), libere o codificador dele com `!assets/models/<codificador>`.
- **Id do app:** `io.davoice.expo.example` (`applicationId` do Android e bundle id do iOS), tanto
  em `local.expo.config.example.js` quanto no padrão do `app.config.js` no repositório. O exemplo
  React Native usa ids próprios (`io.davoice.example`), então os dois podem ficar instalados
  lado a lado.
  - **A chave de licença da demo só funciona com esses ids.** As chaves DaVoice são da versão 2
    (`DV2.…`): assinadas e presas ao produto, à plataforma e ao id exato do app. Uma chave serve
    para as três bibliotecas (wake word, fala, LLM); o `App.tsx` passa a mesma chave para cada
    uma.
  - Se você mudar `androidPackage` ou `iosBundleIdentifier` em `local.expo.config.js` sem uma
    chave nova, as bibliotecas recusam a licença: o app mostra "License not valid: Please
    contact info@davoice.io for a new license" e para. Para outro id, peça uma chave à DaVoice
    (info@davoice.io) (4, passo 2).
- **Testes:** `npm test` (jest com `@react-native/jest-preset`, que o React Native 0.85 exige;
  os assets binários são substituídos por `jest/assetStub.js`).
- Logs do JS no Android: `adb logcat | grep ReactNativeJS`.
- As suas chaves do Gemini / busca / USDA vão em `local.config.ts` (ignorado pelo git).

### 1.2 Fluxo de inicialização

1. **Idioma.** A primeira tela pergunta o idioma. Escolha **"Português do Brasil"**.
   - Também há Português de Portugal, inglês, alemão, grego, espanhol, francês, italiano,
     holandês, dinamarquês e sueco.
   - **Nenhum modelo de voz é copiado para o app Expo** (`bundled: []`); todo idioma é um pacote
     de idioma de cerca de 136–168 MB (pt-BR: cerca de 167 MB). Ao escolher um idioma cujo pacote
     não está no aparelho, abre a tela **Downloading language pack** (progresso, MB, Retry, Back);
     o app continua quando o download termina (`selectAppLanguage` em `App.tsx`). Detalhes e
     configuração: 1.5.
   - **O inglês começa na hora:** numa instalação nova (Galaxy S20, 01/12/2026), escolher inglês
     seguiu direto, sem download, falando com a voz em inglês embutida no próprio
     `react-native-davoice` (o `languageFile()` em `src/tts/index.ts` não tem pacote, então a
     biblioteca não recebe arquivo de modelo). O botão do inglês ainda mostra "⬇ 167 MB" para o
     pacote em inglês opcional.
   - O hebraico tem suporte no código, mas está escondido nesta tela (`hidden: true` em
     `APP_LANGUAGES`) e não é baixável (a voz dele é só para uso não
     comercial).
   - A escolha define:
     - o modelo de TTS em português (`model_ex2_portuguese_brv3.dm`, baixado);
     - o codificador de voz para clonagem (`embedder_brv3.dm`, que acompanha o modelo);
     - o locale do STT (`pt-BR`);
     - o idioma das respostas do LLM;
     - o idioma do pacote do agente (`agent/pt-BR/`, e o mesmo em `agent_automotive/pt-BR/`).

   Configuração: `APP_LANGUAGES` em `src/appflow.ts` (os idiomas oferecidos) e
   `language_packs.json` (os arquivos de cada idioma; veja 1.5).
2. **Permissão de microfone.** Aceite (no iOS, também o reconhecimento de fala).
3. **Carregamento.** O app carrega a wake word e o STT/TTS. No Android pode aparecer
   "Preparing voice demo..." por alguns segundos.
4. **Apresentação falada (em português).** A narração está em `src/narration.ts`, chave
   `'pt-BR'`.
5. **Escolha da voz.** Você pode:
   - escolher uma voz integrada;
   - escolher uma voz clonada que você já criou;
   - **clonar uma nova voz** a partir de uma gravação (`src/tts/voiceClone.ts`).
6. **Verificação do locutor** (detalhes em 1.3). Três opções: criar uma nova assinatura de
   voz, usar a assinatura salva ou pular.
7. **Palavra de ativação.** A narração diz "Agora diga a palavra de ativação…". A palavra
   deste exemplo é **"Hey Coach"** (modelo `hey_coach_model_28_22012026b.dm`). É uma frase
   em inglês, também no modo português.
   - Quando a tela mostra "Say the wake word…", aparece um botão **Start without the wake
     word**, também nas builds release (desde 01/12/2026). Ele segue o mesmo caminho de uma wake
     word ouvida (o mesmo `keywordCallback`), para quem não consegue dizê-la.
8. **Escolha do modo**, depois da wake word:

| Modo | O que faz |
|---|---|
| **Local AI · Car demo** | STT → Agente Automotivo no aparelho → TTS, com o carro simulado |
| **Local AI · Calories demo** | STT → Agente Pessoal no aparelho → TTS, com calorias e memória |
| Full AI Chat | STT → Gemini (nuvem) → TTS. Precisa de uma chave Gemini válida. |
| Combined STT + TTS | você fala e ouve o texto de volta |
| STT Only | só mostra a transcrição |
| Type to TTS | você digita e o app fala |

Para voltar à escolha de modo, use o botão de voltar do app (`goBackToModeSelection` em
`App.tsx`).

### 1.3 Verificação do locutor: configuração e por que ela importa

**O que é:** o app grava uma *assinatura de voz* do dono (enrollment) e depois compara
cada fala com essa assinatura.

**Como fazer o onboarding no app:**
1. Na etapa de verificação do locutor, escolha **criar uma nova assinatura**.
2. O app coleta **5 amostras** de fala (`SV_ONBOARDING_SAMPLE_COUNT` em `src/appflow.ts`).
   Fale frases naturais, uma por amostra, em ambiente silencioso, na distância normal de
   uso do telefone.
   - Sugestão (a do README, adaptada ao português): *"Hey Coach, por favor mande uma
     mensagem para o meu amigo. Como vai estar o tempo hoje? Coloca um timer de três
     minutos. Toca uma música pra mim. Toda manhã eu tomo um café olhando o nascer do sol."*
3. A assinatura é salva em `Documents/sv_enrollment.json`
   (`writeEnrollmentJsonToFile` em `src/speaker_verification/onboarding.ts`). Na próxima
   vez, escolha **usar a assinatura salva**.
4. Ao terminar, o app registra o locutor ao vivo na wake word **e** no STT
   (`applySpeakerVerificationChoice` em `App.tsx`):
   ```ts
   await wakewordInstance.addSpeaker(SV_SPEAKER_ID, enrollmentJsonPath); // react-native-wakeword
   await Speech.addSpeaker(SV_SPEAKER_ID, enrollmentJsonPath);           // react-native-davoice
   ```
   Se o usuário pular, o app chama `setSpeakers([])` nos dois. Uma lista vazia desliga o
   filtro.
5. Limiar de decisão: `SV_DECISION_THRESHOLD` em `src/appflow.ts` (0.34 no Android, 0.35
   no iOS).

**Por que isso importa, principalmente no carro.** Sem verificação, qualquer voz no
ambiente pode comandar o assistente: passageiro, rádio, alguém do lado de fora da janela.
Com a verificação ligada:
- a wake word só dispara com uma voz cadastrada;
- cada resultado do STT informa **quem** falou: `speakerIds` (todos os locutores
  verificados na frase) e `speakerId` (o último). Veja `SpeechResultsEvent` em
  `react-native-davoice`.

**Este exemplo já faz isso para as portas.** As ferramentas `open_door` e `unlock_car`
declaram um escopo de autorização em `src/car/carToolDefinitions*.json`:
```json
"execution": { "authorization": { "scope": "door_locks", "message": "Unlock the car?" } }
```
O núcleo do agente **nunca executa** uma ferramenta assim sem um "sim" do app. Ele envia um
pedido `authorizeTool` para `onRequest`, e `isToolAuthorized` em `src/agent/LocalAgent.ts`
responde com `ownerMayAct()` (`src/speaker_verification/currentSpeaker.ts`):
- verificação de locutor **desligada** (pulada): liberado (é uma demo);
- verificação **ligada**: liberado só se o dono cadastrado foi verificado nesse pedido. Outra
  voz recebe "não autorizado", e nada abre.

Outros escopos são recusados, a não ser que estejam em `AUTHORIZED_TOOL_SCOPES` (vazio). Para
uma confirmação simples de "sim/não", sem checar o locutor, a ferramenta declara
`execution.confirmation`; o exemplo faz isso em `send_message`, com um diálogo antes de
enviar.

### 1.4 Comandos de exemplo em português

Diga "Hey Coach" (ou toque em **Start without the wake word**), espere o app ouvir e fale um dos
comandos:

- **Demo do carro:**
  - vidros: "abre o vidro traseiro direito", "fecha o vidro do carona", "abre o vidro da
    frente do lado esquerdo até a metade", "fecha todos os vidros", "abre os vidros de trás";
  - portas e travas: "abre a porta traseira esquerda", "fecha as portas", "tranca o carro",
    "destranca a porta do motorista";
  - porta-malas e volante (só no g12w): "abre o porta-malas", "fecha o porta-malas dianteiro",
    "liga o volante aquecido";
  - ar-condicionado: "coloca o ar em vinte e dois graus", "esquenta dois graus", "deixa o lado
    do passageiro em vinte", "coloca 20 graus pro motorista e 23 pro passageiro",
    "ventilação no três", "liga o desembaçador do para-brisa";
  - mídia: "toca Caetano Veloso", "sintoniza noventa e oito vírgula cinco", "aumenta o
    volume";
  - navegação: "me leva pra casa", "quanto tempo falta?", "acha um posto no caminho";
  - estado do carro: "quanto de autonomia eu tenho?";
  - "desfaz" (desfaz o último pedido do carro).
- **Demo do carro em inglês:** "open the rear right window", "lock the car", "open the trunk",
  "set the temperature to 22 degrees", "take me home".
- **Pedidos incompletos (o app deve perguntar):**
  - "abre a janela" → "Qual janela você quer abrir?";
  - "liga o desembaçador" → "O da frente ou o de trás?";
  - "esquenta os bancos" → "Qual banco: o seu, o do carona ou os dois?".
- **Demo de calorias:**
  - "comi dois ovos";
  - "almocei um prato de arroz com feijão";
  - "quantas calorias hoje?";
  - "desfaz".
- **Conversa e conhecimento (nas duas demos):**
  - "quem é você?" (resposta fixa do pacote, `fixedReplies`);
  - "o que você sabe fazer?" / "o que você pode fazer no carro?": com o g12w o próprio modelo
    responde, pelo `describe_features` (2.2), com a resposta de capacidades do pacote, que
    começa com "Posso fazer as seguintes operações no carro:" (em inglês: "I can do the
    following car operations:");
  - "me conta uma curiosidade sobre o Brasil": o modelo passa adiante; sem modelo remoto
    configurado, o app responde com a mensagem de 2.2.

---

### 1.5 O que vai dentro do app e o que é baixado

Só o que todo usuário precisa vai dentro do app. Os arquivos grandes são baixados na primeira
vez que fazem falta (nunca na instalação), do Cloudflare R2 da DaVoice
(`https://pub-27f94b1602c647ab95a601086cf52820.r2.dev`), e cada um é conferido por sha256.

| O quê | Onde | Quando |
|---|---|---|
| Wake word (`hey_coach_model_28_22012026b.dm`), verificação de locutor (`sv.dm`) | dentro do app (`assets/models/local/`, os únicos modelos ali; copiados pelo plugin de configuração, 1.6) | sempre |
| Listas de palavras do reconhecimento de fala (`assets/stt_bias_conf/words_flattened.txt`, `words_flattened.pt-BR.txt`) | dentro do app (copiadas pelo plugin de configuração, 1.6) | sempre |
| Pacotes do agente (`agent/`, `agent_automotive/`), JSON das ferramentas do carro, narração | dentro do app | sempre |
| Modelo de TTS + codificador de clonagem de **todos** os idiomas: inglês (`model_ex2_rich_kate.dm` + `embedder_en.dm`), português do Brasil (`model_ex2_portuguese_brv3.dm` + `embedder_brv3.dm`), pt-PT, de, es, fr, it, nl, da, sv, el; 136–168 MB cada (en, pt-BR: cerca de 167 MB) | R2 `language-packs/<arquivo>` → aparelho `Documents/language_packs/<idioma>/` | na primeira vez que o idioma é escolhido |
| Modelos no aparelho (GGUF, cerca de 382 MB cada): Agente Automotivo `auto23_g12w_it1` (padrão do carro) e `auto16_g3c_it3639`, Personal Agent `ft7f2_it900` | R2 `agent-llm/<arquivo>` → aparelho `Documents/local_llm/models/` | na primeira vez que a demo abre com esse modelo |
| Estado pré-aquecido do Agente Automotivo, inglês ou pt-BR (g12w: cerca de 460 MB; g3c: cerca de 430 MB) | R2 `agent-llm/prewarm/<arquivo>` → ao lado do modelo | junto com o modelo, no idioma do app |

**Configuração dos arquivos de idioma: `language_packs.json`** (em `expo/`):

```json
{
  "baseUrl": "https://pub-27f94b1602c647ab95a601086cf52820.r2.dev/language-packs",
  "bundled": [],
  "nativeModelsDir": "assets/models/local",
  "languages": {
    "fr": {
      "model":    { "file": "model_ex2_french.dm", "bytes": 144455696, "sha256": "7c8044b4…" },
      "embedder": { "file": "embedder_fr.dm",      "bytes": 22320622,  "sha256": "31d7787d…" }
    }
  }
}
```

- `bundled`: os idiomas que vêm dentro do app; **vazio no Expo** (desde 01/12/2026), então todo
  idioma em `languages` é baixado de `baseUrl/<arquivo>`. (O exemplo React Native ainda traz
  inglês e pt-BR dentro do app.)
  - Para colocar um idioma dentro do app mesmo assim, acrescente o código dele em `bundled`, ponha o modelo
    de TTS em `assets/models/local/` e o codificador em `assets/models/`, acrescente
    `!assets/models/<codificador>` ao `.easignore` e rode `npx expo prebuild --clean`. Cada um
    soma cerca de 136–168 MB ao app.
  - O `"nativeModelsDir"` é o que torna isso Expo: o plugin de configuração do Expo copia essa
    pasta para o app nativo, então um modelo que vem no app é carregado pelo nome do arquivo
    (um `require()` faria o Metro colocá-lo no app uma segunda vez).
  - Para transformar um idioma em download, tire-o de `bundled`. Os arquivos dele precisam
    estar no R2 em `language-packs/`, com os mesmos nomes.
- Não é preciso editar mais nada. O Metro só coloca no app arquivos que aparecem num
  `require()` estático, então o app não consegue ler o JSON em tempo de execução. Por isso o
  `metro.config.js` roda `scripts/generate-language-packs.js` em todo bundle (servidor de
  desenvolvimento, release Android, iOS). Ele escreve `src/tts/languagePacks.generated.ts` com
  os nomes de arquivo dos modelos que vêm no app, os `require()` dos codificadores e a tabela de
  arquivos de todos os idiomas. O gerador é o mesmo arquivo de
  `../example/scripts/generate-language-packs.js`: mantenha os dois idênticos.
  - Uma configuração errada (idioma desconhecido, arquivo faltando, tamanho errado) para o
    build com uma mensagem.
  - Para rodar à mão: `node scripts/generate-language-packs.js`.
  - Depois de trocar um arquivo em `assets/models/`, rode com `--rehash` (ele atualiza
    `bytes` e `sha256`) e suba o arquivo novo para o R2 com o mesmo nome.
- Código:
  - `src/tts/languagePacks.ts`: download (para um arquivo temporário, depois sha256, depois
    movido para o lugar), checagem de espaço livre, cancelamento e uma checagem ao iniciar
    (arquivo presente com o tamanho certo);
  - `src/tts/index.ts`: `languageFile()` usa o arquivo do app ou, se não houver, o baixado;
  - `App.tsx`: `selectAppLanguage` e a tela de download.
- A biblioteca de voz aceita o caminho absoluto de um arquivo baixado do mesmo jeito que um
  asset do app (Android e iOS).
- O codificador de clonagem agora vem com o pacote do idioma (um caminho de arquivo), então
  nenhum `embedder_*.dm` é carregado com `require()`; os arquivos que sobraram em
  `assets/models/` não vão no app.

**Os modelos do aparelho e os estados pré-aquecidos** estão em `src/local_llm/constants.ts`
(`url`, `sizeBytes`, `sha256` e `prebuiltStates` por idioma). A tela de carregamento da demo
baixa o modelo e o estado pré-aquecido do idioma do app juntos, com uma só barra de progresso
(2.1). Um estado pré-aquecido só vale **enquanto o prompt for idêntico byte a byte** ao prompt
com que foi feito: o mesmo arquivo de modelo, os mesmos pacotes do agente, as mesmas
ferramentas, na mesma ordem e com a mesma redação, e as mesmas chaves de configure que mudam o
prompt (no g12w: `carToolsExtra`, `featuresTool`, o `promptOrder`). Fora disso, a primeira
abertura só aquece no aparelho, o que é mais lento (cerca de 45 s no S20). Depois de uma mudança
assim, gere estados novos num aparelho (o app salva um depois do primeiro aquecimento), suba-os
e atualize `sha256` e `sizeBytes`.

**Manifesto remoto de vozes** (desenvolvimento, 12/11/2026): apps instalados podem receber novos
arquivos de voz sem atualizar o app.
- Ao iniciar, o app busca `<baseUrl>/manifest.json` em segundo plano. Ele só é usado quando a
  assinatura Ed25519 confere com a chave pública em `src/tts/languagePacks.ts` (a DaVoice guarda
  a chave privada fora de qualquer repositório), o esquema é um que o app lê e toda entrada é
  válida (nome do arquivo, tamanho, sha256). Qualquer outra coisa: a configuração embutida.
- Ele só muda quais arquivos de voz um idioma baixado usa: nunca código, nunca o LLM do
  aparelho, nunca um idioma que vem no app. Os arquivos continuam vindo da mesma pasta e são
  conferidos por sha256.
- Cada versão fica na sua própria pasta (`language_packs/<idioma>/<versão>/`) e só é usada
  quando os dois arquivos estão completos; a última versão que carregou
  (`markLanguagePackWorking`) é mantida, e uma versão nova que não carrega volta para a anterior
  (`rollbackLanguagePack`).

**Regras de hospedagem:**
- Primeiro suba, depois confira cada URL pública (HTTP 200, sha256 do download) e só então
  coloque a URL no app. Nunca chute uma URL.
- Antes de apagar um arquivo do R2, confirme que nenhum app ainda o lista (RN, Expo e
  Flutter). Uma instalação que já tem o arquivo continua usando.

**O exemplo React Native** (`../example/`) usa os mesmos arquivos, a mesma pasta no R2 e o mesmo
gerador; os modelos que vêm no app (lá inglês e pt-BR ainda vêm dentro) são carregados com
`require()` de `assets/models/`. **O Flutter** também funciona do mesmo jeito
(`assets/language_packs.json`: os mesmos arquivos). Os três listam os mesmos modelos do aparelho
e baixam os mesmos estados pré-aquecidos.

### 1.6 Configuração nativa do Expo (plugins de configuração)

O `app.config.js` define tudo o que é nativo; o `npx expo prebuild` aplica isso em `android/` e
`ios/`:

| Plugin | O que faz |
|---|---|
| `expo-build-properties` | `minSdkVersion` 29 e `buildArchs: ['arm64-v8a']` no Android |
| `react-native-wakeword` | o repositório Maven dele no Android e a permissão `RECORD_AUDIO` |
| `react-native-davoice-llm` | o repositório Maven dele no Android (LLM no aparelho) |
| `./plugins/withDaVoiceNativeAssets` | os repositórios Maven do `react-native-wakeword` e do `react-native-davoice`; copia todo `.dm` / `.onnx` de `assets/models/local/` (agora só `hey_coach_model_28_22012026b.dm` e `sv.dm`) e os arquivos da opção `extraFiles` (as duas listas de palavras) para os assets do Android e o bundle do iOS (`DaVoiceModels`) |
| `./plugins/withVoiceRecorder` | a gravação e o seletor de arquivo de áudio da clonagem de voz: o módulo nativo do app `VoiceRecorder` (`plugins/voice-recorder/`, os mesmos arquivos de `../example`) |

**As listas de palavras do reconhecimento de fala** (`assets/stt_bias_conf/`) puxam o STT para
as palavras que o app espera (o alfabeto fonético, "two eggs" e, desde 01/12/2026, frases de
comando do carro como "set the temperature to", "turn on", "aquecimento do volante", "abre o
porta malas").
- A biblioteca de fala lê essas listas **do app nativo, pelo nome do arquivo**, e não pelo
  Metro: `words_flattened.<locale>.txt` para o locale do STT (por exemplo
  `words_flattened.pt-BR.txt`) ou, se não houver, `words_flattened.txt`.
- No Expo elas só chegam ao app nativo **pela opção `extraFiles` do `withDaVoiceNativeAssets`,
  no prebuild**. O `app.config.js` lista as duas, `assets/stt_bias_conf/words_flattened.txt` e
  `words_flattened.pt-BR.txt`. A lista de outro locale precisa da sua própria entrada em
  `extraFiles` e de `npx expo prebuild --clean`; confira com os comandos `ls` / `find` de 1.1.
  (O exemplo React Native acrescenta a pasta inteira aos assets do Android em
  `android/app/build.gradle`.)

O `app.config.js` também define os textos de microfone e reconhecimento de fala do iOS, o modo
de segundo plano `audio` (`UIBackgroundModes`, para a wake word poder continuar ouvindo e o TTS
continuar falando) e o entitlement `increased-memory-limit` que o LLM no aparelho precisa. O
nome e os ids do app vêm de `local.expo.config.js` (1.1). O `README.md` tem o passo a passo para
colocar esses plugins no seu próprio app Expo; a seção 4 tem a mudança completa.

**Manifesto do Android:** os manifestos das próprias bibliotecas acrescentam `RECORD_AUDIO`,
`FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MICROPHONE`, `WAKE_LOCK` e outras, mais o
`MicrophoneService` da wake word (tipo `microphone`) e o `PlaybackService` da biblioteca de fala.
Este app nunca inicia nenhum dos dois serviços (ele só ouve em primeiro plano, 3.5), mas também
não os tira do manifesto final. Para um build de loja, veja 3.5 e 4.

## 2. As demos de IA local: o que esperar e como testar

### 2.1 As duas demos, os modelos e a tela de carregamento

| | Demo do carro | Demo de calorias |
|---|---|---|
| Modelo (padrão) | **DaVoice Automotive Agent 0.6B (g12w)** | **DaVoice Personal Agent 0.6B** |
| Pacote do agente (prompt de sistema) | `agent_automotive/` (sem a skill de calorias) | `agent/` + `agent/skills/calories/` |
| Ferramentas | o carro simulado (`src/car/`): 24 ferramentas no g12w, 22 no g3c | calorias, memória, busca na web |
| Cartão | Cartão do carro | Cartão de calorias |
| Banco de dados | `davoice_agent*_car.db` | `davoice_agent*.db` |

- **Implementação:** `src/local_llm/demo.ts` guarda a demo atual, e
  `LOCAL_LLM_DEMO_DEFAULT_MODEL` em `src/local_llm/constants.ts` define o modelo de cada demo.
  - Demo do carro (desde 01/12/2026): **DaVoice Automotive Agent 0.6B (g12w)**,
    `LOCAL_LLM_DAVOICE_AUTOMOTIVE_G12W` (checkpoint `g12w_it1`, descrições de ferramentas h3d,
    cerca de 382 MB, baixado uma vez e conferido por sha256), com o seu estado pré-aquecido em
    inglês ou português do Brasil (cerca de 460 MB, baixado junto com o modelo), para que a
    primeira abertura pule o aquecimento.
  - As configurações do g12w são as do g3c mais:
    - **24 ferramentas do carro:** o perfil `vw_demo` mais `set_trunk` e
      `set_steering_wheel_heater`, na ordem do catálogo (`carToolsExtra`; a ordem com que ele
      foi treinado);
    - **`describe_features`** (`featuresTool: true`): o próprio modelo responde "o que você sabe
      fazer?" com a resposta de capacidades do pacote;
    - **`replyReserve: 768`** (o padrão do núcleo é 1536): menos tokens reservados para a
      resposta, para o histórico de 6 turnos caber no contexto de 6144 tokens em pt-BR;
    - **`domainWords` no escopo** para o porta-malas e o aquecimento do volante
      (`CAR_TRUNK_DOMAIN_WORDS`), para esses comandos ficarem no aparelho (2.3);
    - **estados pré-aquecidos** em en e pt-BR no R2 (só valem enquanto o prompt for idêntico
      byte a byte, 1.5).
  - Uma instalação que tinha o g3c escolhido no carro troca **uma vez** para o g12w
    (`carG12wSwitched` em `src/local_llm/ModelRegistry.ts`); uma escolha manual depois disso
    (inclusive o g3c) é mantida.
  - O `g3c_it3639` ("DaVoice Automotive Agent 0.6B", o padrão desde 17/11/2026) continua na
    lista para comparação e para voltar atrás, com os próprios estados pré-aquecidos (cerca de
    430 MB).
  - Demo de calorias: o Personal Agent, `ft7f2_it900` (sem mudança). O padrão geral do app
    (`LOCAL_LLM_DEFAULT_MODEL`) também não mudou.
  - O exemplo RN, o app Expo e o exemplo Flutter listam os mesmos modelos.
- **Outros modelos:** cada demo lembra a sua escolha feita em **Change** (seletor de modelos,
  `src/local_llm/ModelPicker.tsx`). O seletor também lista os checkpoints experimentais C3 e A
  (reservas: não hospedados, só quando o arquivo é copiado para a pasta de modelos) e modelos
  genéricos maiores (Qwen2.5 1.5B/3B, Gemma 3n). Os maiores são mais lentos.
  - As entradas automotivas antigas (ft7c, ft7e, ft7f2, r4b_it100, r8d_it150) foram removidas.
    Um aparelho que tinha uma delas escolhida volta ao modelo da sua demo.
  - Só um modelo fica na memória por vez: escolher outro substitui o atual.
  - Fora a troca única de g3c para g12w, a escolha anterior de uma demo vale mais que um novo
    padrão: num aparelho em que outro modelo foi escolhido na demo do carro, escolha a entrada
    g12w em **Change** (ou limpe os dados do app).
- **Tela de carregamento:** ao escolher uma demo, o app mostra uma tela própria de
  carregamento com três etapas até o modelo ficar pronto:
  1. Download (barra de progresso; o modelo e, se houver, o estado pré-aquecido dele, 1.5);
  2. Carregar na memória;
  3. Aquecimento.

  Ela mostra os segundos de cada etapa e, em caso de erro, Retry e Back.
- **Tela da conversa:** só no "Ready" o app passa para uma tela limpa com:
  - a barra da conversa com a engrenagem (2.5);
  - o estado do carro (ou o cartão de calorias) no alto;
  - **You said** (o STT ao vivo; "· not for me (ignored)" quando o escopo de comandos ignorou a
    fala);
  - **Reply** (o que é falado) e, na demo do carro, o resultado do último turno ("Executed",
    "Clarified", "Declined", "Routed to remote", "Ignored", "Answered") com a nota do modelo
    (2.6);
  - o nome do modelo com **Change**;
  - na demo do carro, os controles de **Local confidence** (2.6);
  - Reset Chat e Back.
- **Aquecimento e estado salvo:** o aquecimento processa o prompt de sistema (persona +
  ferramentas: cerca de 4.000 tokens na demo do carro com o g12w, 3.988 em inglês e 4.014 em
  pt-BR, e cerca de 4.000 na de calorias).
  - **Demo do carro, inglês ou pt-BR: pré-aquecida.** O Agente Automotivo já vem com esse
    prompt processado (baixado junto com o modelo, 1.5), então até a primeira abertura o
    restaura. Com o g12w no Galaxy S20 a primeira abertura leva cerca de **2,5–2,8 s**, contra
    cerca de **45 s** sem o estado pré-aquecido. Funciona porque o modelo usa
    `promptOrder: 'cache'` (a data vem depois das ferramentas, então o prompt salvo serve todo
    dia).
  - **Nos outros casos, na primeira vez** de cada demo e idioma leva cerca de **30–45 s** num
    Galaxy S20 (CPU). Depois, o app **salva esse prompt processado** (`*.kvstate` na pasta
    dos modelos, cerca de 430–470 MB) com `saveState` do `react-native-davoice-llm`.
  - **Nas próximas vezes** o estado é restaurado (`loadState`) em **cerca de um segundo**, e o
    "Ready" chega logo. Medido no S20: restauração em 0,7–0,9 s, aquecimento em 0,5–0,6 s.
  - Os estados são guardados **por prompt** (demo, idioma, ferramentas): os 2 mais recentes
    por arquivo de modelo (`deleteUnusedModelFiles` em `src/local_llm/ModelManager.ts`). Trocar
    de demo é rápido depois do primeiro aquecimento de cada uma.
  - Com a ordem de prompt do treino (o Personal Agent), um novo dia ainda paga parte do
    aquecimento, porque a data fica perto do começo do prompt.
  - Código: `warmUp` em `src/aichat/provider.ts`; `kvStatePath`, `stablePromptKey` e
    `downloadPrebuiltState` em `src/local_llm/ModelManager.ts`.

### 2.2 Como o turno funciona

- O modelo ajustado decide sozinho, a cada frase: chamar uma ferramenta, perguntar (pedido
  incompleto), recusar (não suportado) ou **passar adiante** para um modelo remoto. Não há um
  roteador de intenções na frente dele (`usesRouter: false`).
- **Antes do modelo: o escopo de comandos** (`scope` na entrada do modelo, nos dois modelos
  automotivos). Uma checagem determinística das palavras: um comando de carro direto (até 10
  palavras; até 15 quando é claro; até 22 para um pedido de carro claro) fica no aparelho; um
  pedido geral vai para o assistente remoto; um confuso ou vago é perguntado de novo; uma função
  do carro sem ferramenta aqui é recusada; uma fala que não é para o assistente é ignorada. O
  g12w acrescenta as palavras do porta-malas e do aquecimento do volante (`domainWords`).
- **O app diz o que foi feito.** Depois de uma ação no carro o modelo não fala: a frase da
  própria ferramenta, montada a partir do resultado real, é dita e o turno termina. Código:
  `done()` / `say` em `src/car/carTools.ts`, enviados com `toolReply`. A frase diz a ação, a
  posição, a zona e o valor, em português ou inglês:
  - sucesso: "Abri o vidro traseiro direito." / "Coloquei o lado do motorista em 20°C e o do
    passageiro em 23°C." / "Abri o porta-malas do carro para você." / "Liguei o aquecimento do
    volante para você.";
  - já estava assim: "A porta dianteira direita já está trancada.";
  - recusado pelo carro: "O carro está trancado. Quer que eu destranque?", "Não posso fazer
    isso com o carro em movimento." Nada muda, e o modelo nunca age sozinho depois de uma
    recusa (antes ele destrancava o carro por conta própria);
  - consultas (horário de chegada, autonomia, pneus) são respondidas pelo app com os valores.

  Nada é anunciado antes de a ferramenta confirmar.
- **"O que você sabe fazer?"** Com o g12w o núcleo dá ao modelo uma ferramenta
  `describe_features` (`featuresTool`, núcleo da rodada 23); o modelo a chama e o usuário ouve a
  resposta de capacidades do pacote ("Posso fazer as seguintes operações no carro: …" / "I can
  do the following car operations: …"). O `featuresTool` muda o prompt: só para um modelo
  treinado com ele.
- **Desfazer:** "desfaz" / "undo that" volta o carro para como estava antes do último pedido
  (`undo: true`; `src/car/undo.ts`).
- **O que é passado adiante:** conhecimento geral, escrever um texto, papo. O modelo de 0,6B
  foi treinado para **agir** (ferramentas), não para conversar.
- **Modelo remoto: configuração atual.** **Não há modelo remoto configurado**
  (`LOCAL_LLM_LAYER2 = 'none'` em `src/local_llm/constants.ts`).
  - Tudo o que é passado adiante recebe esta resposta fixa: **"Preciso enviar isso para um
    modelo remoto. Para isso funcionar, configure um modelo remoto no aplicativo."** O texto
    fica em `LOCAL_LLM_NO_REMOTE_MESSAGE`.
  - Um pedido que o modelo entendeu, mas que a demo não faz, recebe
    `LOCAL_LLM_NOT_IN_DEMO_MESSAGE`: "Isso não está disponível nesta demonstração. Para
    disponibilizar, entre em contato com info@davoice.io".

  Essas mensagens são **esperadas**, não erros.
- **Como configurar um modelo remoto.** Mude `LOCAL_LLM_LAYER2`:
  - `'cloud'`: o app envia o pedido ao Gemini (`src/aichat/remote.ts`, chave
    `GEMINI_API_KEY` em `local.config.ts`). O agente fala uma frase de espera enquanto
    aguarda; se o Gemini falhar, ele diz que não conseguiu.
  - Qualquer outro serviço: implemente `answerRemoteRequest` em `src/aichat/remote.ts`. Ele
    recebe o pedido (`query`, `userText`, histórico, fatos da memória, resultados das
    ferramentas) e devolve `{ text }`, ou `{ failure, detail }` em caso de erro.
  - `'device'`: um segundo modelo no aparelho (`LOCAL_LLM_LAYER2_MODEL`, cerca de 470 MB).
    **Não recomendado:** os dois modelos disputam a mesma CPU.
- **Ruído do reconhecimento de fala:** transcrições curtas que são só preenchimento ("The.",
  "Mas.", "é...", "Alma Alma.") recebem "Desculpe, não entendi. Pode repetir?" sem passar pelo
  modelo. Na demo do carro, um "Pronto." solto do modelo é trocado do mesmo jeito, já que as
  ações de verdade são confirmadas pela frase do próprio app. Código:
  `src/aichat/fragments.ts`.
- **"Set" mal ouvido** (`fixMisheardCommand` em `src/aichat/fragments.ts`, desde 01/12/2026): o
  reconhecimento de fala ouve "Set the temperature to 23 degrees" como "Said the temperature to
  23 degrees", e "said" marca fala relatada, então o agente ignorava o pedido como conversa de
  fundo. Uma frase em **inglês** que **começa** com "Said" seguido de "the", "my", "it", "fan",
  "temperature", "volume", "seat"… (sem sujeito) é lida como "Set …". "He said the temperature
  was 23." continua como foi ouvida (conversa de fundo). Só vale para o inglês; roda em todo
  pedido de chat com IA no `App.tsx`.
- **Outros idiomas (demo do carro):** o modelo e as listas de palavras do núcleo são ajustados
  para inglês e português do Brasil. Em todos os outros idiomas ("básicos",
  `src/car/basicLanguage.ts` com `basic_languages.json`) o agente nunca age pela própria leitura
  do pedido: cada ação do carro é primeiro perguntada no idioma do usuário e só roda depois de
  um "sim" simples; consultas só de leitura respondem direto. O escopo de comandos e as
  checagens por palavras ficam desligados nesses idiomas (`provider.ts`).
- **Busca na web** (demo de calorias): Wikipedia por padrão. Tavily ou Brave exigem chave em
  `local.config.ts`.
- **Respostas faladas:** cada frase do texto é enviada ao TTS assim que fica pronta. O texto
  aparece na tela antes da voz.

### 2.3 O que esperar (honestamente)

- É um modelo de **0,6B parâmetros no telefone**. Ele escolhe a ferramenta certa na maioria
  das vezes, mas ainda erra, por exemplo:
  - em inglês, "open the windows" às vezes escolhe a ferramenta da porta;
  - lado ou zona errados;
  - valor absoluto vs. relativo ("vinte e dois graus" vs. "sobe dois graus");
  - números falados.
- **Os guards do núcleo** conferem cada chamada com as palavras do usuário antes de executar
  (`callGuards: 'correct'` na entrada do modelo). Eles:
  - corrigem um argumento claramente errado: "fecha" vs. "abre", "levanta o vidro" = fechar,
    "desliga o desembaçador", o lado que o usuário disse, um número partido;
  - normalizam um valor escrito em outra ordem ("right front" → `front_right`);
  - **bloqueiam** uma chamada para o tipo errado de objeto, por exemplo a ferramenta de porta
    para um vidro, com um natural "Desculpe, acho que não entendi direito. Pode repetir?". Uma
    chamada bloqueada **nunca** vira outra ferramenta;
  - bloqueiam uma chamada cujos argumentos são de outra ferramenta;
  - usam o valor que o usuário disse (`enumWords`, núcleo de desenvolvimento de 12/11/2026):
    "joga o ar nos pés" → `feet`, "acha um estacionamento" → `parking`, "quanto tem de
    combustível" → `fuel`, só quando as palavras nomeiam exatamente um valor daquele argumento
    (dois ou nenhum: nada muda);
  - leem um plural sem lugar como todos ("fecha os vidros", "Can you open my car windows?" →
    `all`); qualquer palavra de lugar ("de trás", "do carona", "meu", "back") deixa a chamada
    como está;
  - mantêm a ação numa correção que só muda o alvo: "fecha o vidro traseiro esquerdo" → "não,
    o outro de trás" fecha o traseiro direito (`followUp`; precisa de `historyAsRun: true` na
    entrada do modelo, para o histórico mostrar cada chamada como ela rodou);
  - mais, no núcleo de desenvolvimento de 13/11/2026:
    - um valor que o usuário diz numa correção nunca é desfeito: "abre o teto solar" → "não, só
      inclina" inclina;
    - um lado só ("baixa três graus no lado do passageiro") → a ferramenta de duas zonas é a
      ferramenta errada (a nova tentativa abaixo escolhe a de um lado);
    - um número depois de "pra" / "to" é um alvo: "sobe a temperatura pra vinte" = 20, não +20
      ("aumenta em dois" continua um passo);
    - "abaixa os vidros" / "roll down the windows" abre; uma fresta precisa de "um pouco",
      "uma fresta", "a little";
    - valores ditos: "pedágio" → `tolls`, "pen drive" → `usb`, AM / FM, aquecimento x
      ventilação do banco, "no 1" → `low` (lido da descrição do próprio argumento), "casa" →
      `home`, "jantar" → `restaurant`;
    - objetos ditos: um posto, um pen drive, o aquecimento do banco, "autonomia". Uma
      ferramenta que não trata deles é a ferramenta errada.
    - (mais tarde no mesmo dia, a partir de frases de teste no estilo da fala) um número que o
      usuário não disse nunca roda ("onde eu ponho etanol" → duas zonas 19 / 18: bloqueado); um
      número para uma ferramenta que não recebe número ("o ar do passageiro em 22" → direção do
      ar), um passo numa ferramenta só de alvo ("dá mais dois graus" → 23 / 23) e um número de
      rádio como temperatura ("noventa e três ponto três" → 93 °C) são a ferramenta errada;
    - uma sensação pura ("tô suando", "tá um gelo aqui") não é chamada de teto solar / vidro; "a
      trava" / "o trinco" é a trava; o desembaçador não é "desce os vidros"; para-brisa,
      consumo, pneus, tanque, pedágio e "onde eu carrego / paro" precisam de uma ferramenta que
      trate deles; o porta-luvas não é suportado; um objeto negado ("não quero a porta, quero o
      vidro") não conta como dito;
    - quanto abrir: "um pouquinho" / "um dedinho" / "a couple of inches" = fresta (teto solar:
      inclinar), "de vez" / "all the way" = abrir; "bring / get / put / roll … down" abre,
      "… up" fecha; o objeto antes do verbo ("os vidros do carro, baixa") também vale;
    - "lado dela / her side" = passageiro ("meu lado" = motorista); "tira o embaçado" = liga o
      desembaçador, "chega de desembaçador" = desliga; "liga o som de novo" = tira do mudo; um
      valor de rádio fora da faixa (FM 87,5–108, AM 530–1710) vira o único número dito; "meu
      serviço" = `work`; níveis do banco "fraquinho" / "médio" / "forte".

    Esses são bloqueios de ferramenta *errada*, em que o modelo deve escolher de novo, então
    usam a nova tentativa abaixo. O app nunca troca um bloqueio por outra ferramenta.

  Toda decisão de guard aparece no log (`guard ...`).
- **Regras de segurança** ("safety" do núcleo, enviadas pelo `provider.ts` qualquer que seja a
  Confiança local): `neverAct` (um objeto sensível ou não suportado que o usuário nomeia, como o
  airbag, o capô, os freios ou o motor, nunca vira a ação de outra ferramenta; o usuário ouve a
  mensagem de "não disponível nesta demonstração"), `seatAsk` ("Qual banco: o seu, o do carona
  ou os dois?") e `levelAsk` ("Em qual nível você quer: baixo, médio ou alto?") quando falta ou
  sobra um banco ou um nível, com as frases no idioma do app.
- **Uma nova tentativa quando o modelo escolheu a ferramenta errada** (núcleo de desenvolvimento
  de 12/11/2026; `guardRetry: true` na entrada do modelo). Quando um guard bloqueia uma chamada
  por ser a *ferramenta* errada (uma ferramenta de porta para "fecha os vidros", a ferramenta de
  duas zonas para um lado só), o mesmo modelo reconsidera **uma vez**, a partir do mesmo prompt
  já processado, sem aquela ferramenta (nem as outras que não tratam o que o usuário nomeou). A
  nova chamada passa por todos os guards de novo; a mesma ferramenta, nenhuma chamada ou outro
  bloqueio → o usuário é perguntado, como antes. O app nunca troca uma ferramenta por outra.
  - Corrigiu "fecha os vidros" depois de "abre os vidros" (o modelo chamava `close_doors` toda
    vez): de 12 para 22 de 22 turnos no conjunto de regressão do celular, 40 / 40 num conjunto de
    sequências de vidro / porta; no Galaxy S20 soma cerca de 1,5–2 s nos turnos em que acontece
    (cerca de 3% dos turnos).
  - Com o núcleo de 13/11/2026, o Automotive Agent da época, r8d_it150, acertou 156 de 161 turnos
    do teste de aceitação pt-BR (eram 149), com 12 ações erradas (eram 27) e nenhuma ação oposta
    ou não suportada. No Galaxy S20 a ação fica pronta cerca de 1,7 s depois que o texto
    reconhecido chega ao modelo (mediana; 2,2 s em 9 de cada 10 turnos), com pico de 1,8 GB de
    memória.
  - Com o núcleo de desenvolvimento mais recente de 13/11/2026: 157 de 161 (10 ações erradas,
    nenhuma oposta ou não suportada). Em frases novas no estilo da fala (com "ô", "aí", outras
    ordens de palavras) que aquele teste não tem, as ações erradas caem de cerca de 28% para
    cerca de 15% dos turnos (as certas sobem de cerca de 70% para 81%). O custo: a nova
    tentativa acontece em cerca de 20% desses turnos, e um turno com nova tentativa leva cerca
    de 3,6 s no S20 (2,0 s nos outros).
  - Travar vs. abrir / fechar (núcleo de desenvolvimento g29): uma palavra de travar ("trava",
    "tranca", "lock") numa ferramenta que só abre / fecha portas, ou uma palavra de abrir / fechar
    numa ferramenta de trava, é um bloqueio de ferramenta errada (a nova tentativa acima).
    "fecha o carro" / "abre o carro" continuam com as ferramentas de trava. "trava o carro" sem
    porta nomeada trava o carro todo.
- **Duas operações num pedido** (núcleo de desenvolvimento g29; `maxOperations: 2` na entrada do
  modelo, enviado como `maxOperations` no configure do agente). "fecha os vidros e trava o carro"
  executa as duas, uma depois da outra, na mesma sessão (mesmo modelo, mesmo prompt processado).
  - O núcleo corta a frase em "e" / "and" / "depois" / "then" / "também" / vírgula só onde cada
    parte é um comando claro ("fecha os vidros e as portas" → "fecha as portas" na segunda). Não
    corta uma autocorreção ("abre... quer dizer, fecha"), nomes ("Zezé di Camargo e Luciano"),
    números ("vinte e dois"), um lugar para duas coisas ("o vidro do motorista e o do
    passageiro", "o motorista em 20 e o passageiro em 23"), um desejo ("queria um ventinho, ...")
    ou uma primeira parte vaga ("esquenta um pouquinho, sobe dois graus").
  - Cada operação é decidida pelo modelo com as próprias palavras e conferida por todos os
    guards. A segunda vê a primeira no histórico e nunca executa de novo uma chamada que a
    primeira já executou.
  - As respostas são ditas uma depois da outra ("Fechei todos os vidros. Tranquei o carro."),
    então um sucesso parcial é contado como aconteceu. Um terceiro pedido não é feito; o usuário
    ouve "Não fiz o resto do pedido. Pode repetir?" (`prompts.notDoneRest` em `agent_automotive`).
  - O `operationTurns` do resultado fica com a resposta no histórico
    (`AIChatHistoryMessage.operationTurns`); o núcleo repete o pedido como as suas operações, e
    o turno seguinte reaproveita o prompt processado.
  - Custo no Galaxy S20: a segunda operação soma cerca de 3 s (cerca de 2 s de prompt + 1,2 s de
    decodificação), em parte escondidos enquanto a primeira resposta é falada.
- **Histórico e contexto** (nos dois modelos automotivos): só os últimos 6 turnos do usuário
  ficam no prompt (`historyTurns: 6`; tirar o mais antigo não custa reprocessamento), e uma
  ferramenta que respondeu com a própria frase aparece como `{"ok":true}` no prompt
  (`compactToolResults`). O contexto tem 6144 tokens; o g12w reserva 768 deles para a resposta
  (`replyReserve`), para os 6 turnos caberem em pt-BR (com os 1536 do núcleo o histórico era
  cortado para 2 turnos).
- **Posições:** vidros, portas e travas aceitam `front_left`, `front_right`, `rear_left`,
  `rear_right`, `driver`, `passenger`, `front`, `rear`, `left`, `right` ou `all`.
  - `driver` / `passenger` são resolvidos pelo app a partir do lado do volante do carro
    (`CarState.vehicle.steering`, padrão esquerdo; `setSteering()` em `src/car/CarState.ts`),
    então nada supõe volante à esquerda.
  - O lado do volante também vai para o núcleo (configure do agente `vehicle: { steering }`,
    enviado de novo quando muda; núcleo de desenvolvimento g29). Um lado dito para um banco da
    frente ("o banco da direita", "lado direito 22 graus") é o motorista ou o passageiro conforme
    ele. Esquerda / direita ditas explicitamente mantêm o sentido físico: "o vidro do lado
    direito" é `front_right`, também quando o modelo disse `passenger` num carro com volante à
    direita. Sem essa configuração o núcleo não supõe nada.
  - Mover o vidro, abrir a porta e travar a porta são ferramentas separadas.
- **Duas temperaturas de uma vez:** `set_dual_zone_temperature` (motorista + passageiro). O app
  confere cada valor e diz qual lado não conseguiu ajustar. Os modelos automotivos foram
  treinados nela e acertam a maioria dos pedidos com duas temperaturas, em qualquer ordem ("o
  carona quer 26 e eu 19"). Um pedido de um lado só ("lado do passageiro em 22") usa
  `set_temperature` com uma zona.
  - O guard `dualZone` coloca os valores que o usuário disse nos lados certos da chamada dupla e
    bloqueia (pede de novo) uma chamada que perderia ou copiaria um lado. Ele nunca troca uma
    ferramenta por outra.
- **Valores fora da faixa** ("coloca o ventilador no 12"; o ventilador vai de 1 a 7): as frases
  do pacote `outOfRange` / `outOfRangeAsk` (`agent_automotive/agent.json` e `pt-BR/`) dizem a
  faixa: "Desculpe, 12 não dá: vai de 1 a 7."; um número que o usuário não disse é perguntado.
- **Latência (Galaxy S20, só CPU, medida em 10/11/2026):**
  - a decisão do modelo leva cerca de 1,3–2 s por comando;
  - a frase da ação é falada logo em seguida.

  Em iPhones com Metal é mais rápido.
- **Memória do usuário (demo de calorias):** um fato salvo às vezes aparece numa resposta que
  não tem nada a ver. É uma limitação conhecida do modelo atual.
- Pedidos que o carro não sabe fazer (capô, pisca-alerta, limpador, retrovisor, freio de mão)
  devem ser **recusados**, não executados. O porta-malas e o aquecimento do volante são ações no
  g12w; no g3c (22 ferramentas) eles também são recusados.

### 2.4 Como testar

**Start without the wake word** na tela da palavra de ativação (todas as builds, 1.2) inicia o
app como se "Hey Coach" tivesse sido ouvido. Só em builds de debug (`__DEV__`): **Run test
script (dev)** na tela do chat toca as linhas de `files/inapp_test.txt` (na pasta de arquivos do
app; `#reset` começa uma conversa nova) como se fossem faladas. Ele não existe numa build
release.

1. Escolha **Local AI · Car demo** (ou Calories). Espere a tela de carregamento terminar: na
   demo do carro, na primeira vez ela baixa cerca de 840 MB (g12w, cerca de 382 MB, + o estado
   pré-aquecido do idioma, cerca de 460 MB) e depois fica pronta em cerca de 2,5–2,8 s (S20,
   01/12/2026: 3.988 tokens restaurados em 259 ms, inglês); nas próximas vezes, cerca de um
   segundo. Em qualquer idioma que não seja o inglês, uma instalação nova também já baixou o pacote de
   voz desse idioma (cerca de 167 MB) na tela de idioma, então cerca de 1 GB no total; o inglês
   não acrescenta nada.
   - Para testar o estado salvo: feche o app por completo, abra de novo e volte à demo. O log
     mostra `[LocalLLM] KV state restored: N tokens in X ms` (com `(pre-warmed)` quando o estado
     baixado foi usado).
   - Faça uma pergunta geral ("me conta uma curiosidade sobre o Brasil"): a resposta deve ser
     a mensagem do modelo remoto de 2.2.
2. **Cartão do carro** (`src/car/CarCard.tsx`):
   - a última ação em palavras e a **chamada exata** que a IA fez, por exemplo
     `set_window(window: rear_right, position: open)`;
   - as duas ações anteriores;
   - uma linha com o estado do carro: temperatura por lado, vidros, portas abertas, travas;
   - botão **"Parado / Em movimento"**: em movimento, o app recusa porta-malas, portinhola de
     recarga, girar a tela, abrir todos os vidros, abrir portas e alguns modos
     (`NOT_WHILE_DRIVING` em `src/car/carTools.ts`);
   - botão **"Reiniciar"**: zera o carro.

   Na demo de calorias, o cartão de calorias (`src/calories/CaloriesCard.tsx`) mostra o total
   do dia e a lista.
3. **O que verificar em cada comando:**
   - a ferramenta certa;
   - os argumentos exatos (posição, valor, unidade);
   - a frase falada bate com o que aconteceu ("já está…", recusas);
   - pergunta quando falta informação;
   - recusa quando não é suportado;
   - **nenhuma ação executada** em frases de conversa, conversa de fundo ou ruído de fala;
   - a linha de resultado embaixo de **Reply** (2.1).
4. **Ferramentas registradas:** `LOCAL_LLM_CAR_TOOLS` em `src/local_llm/constants.ts`:
   - `'vw_demo'` (padrão: 22 ferramentas, mais o `carToolsExtra` do modelo, então 24 no g12w;
     prompt menor e mais rápido);
   - `'all'` (o catálogo inteiro: 35 ferramentas na redação h3d).

   O `toolWording` da entrada do modelo escolhe o arquivo de descrições:
   - `h3d` (`src/car/carToolDefinitions.h3d.json`: posições + duas zonas, com as descrições
     corrigidas com que os modelos do Agente Automotivo são treinados);
   - `h3`, `h2` (modelos mais antigos);
   - `v1` (a redação original dos primeiros modelos).

   `carTools(perfil, redação, extras)` em `src/car/carTools.ts` monta a lista; a ordem é a do
   catálogo, que faz parte do prompt (e do estado pré-aquecido).
5. **Log da conversa:**
   - build debug: `adb shell run-as io.davoice.expo.example cat files/davoice_chat.log`;
   - build release: `adb logcat | grep DavoiceChat` (mesmo conteúdo).

   Mostra as palavras do usuário, o que o modelo gerou, as decisões do escopo e dos guards, as
   chamadas de ferramenta e os resultados, a resposta, e linhas `[timing]` com os tempos de
   prompt e de geração.
6. **Testes do app:**
   ```sh
   npx jest __tests__/carTools.test.ts __tests__/fragments.test.ts __tests__/confidence.test.ts
   ```
   Eles conferem as frases faladas do carro (sucesso / já estava / recusado, em português e
   inglês, posições, lado do volante, duas zonas, as frases do porta-malas e do aquecimento do
   volante), a lista de 24 ferramentas do g12w e a ordem dela, as regras de ruído de fala, a
   regra do "Set" mal ouvido e as configurações da Confiança local. O `npm test` roda tudo
   (também `basicLanguage`, `conversation`, `carUndo`, `voiceManifest`, ...).
7. **Com a verificação de locutor ligada:** confirme que a wake word não dispara com outra
   pessoa falando, que `speakerId` aparece nos resultados do STT, e que outra voz não
   consegue destrancar o carro.

### 2.5 Modos de conversa: turnos, a palavra para parar e interromper

A engrenagem ao lado da linha do microfone nas telas de chat define como a conversa funciona
(`src/conversation/`). As mudanças são um rascunho até **Save**.

- **Turnos** (padrão): a escuta pausa enquanto a IA pensa e fala, então ela nunca ouve a própria
  voz. A resposta termina → escuta de novo (just talk, o padrão), ou volta para a wake word (modo
  wake word; depois de uma resposta que faz uma pergunta, a resposta do usuário não precisa da
  wake word).
- **A wake word para o agente** (modo wake word, desligado por padrão): a wake word escuta
  enquanto a IA fala; dizer a wake word para a resposta e abre um turno novo. Esse turno começa
  com pré-captura 0, para nem a palavra de parar nem a voz da IA voltarem para ele, e o que foi
  ouvido nesse meio tempo é descartado, nunca enviado.
- **Interromper**: o reconhecimento de fala fica aberto por baixo da voz da IA. Palavras que a
  IA não está dizendo param a IA e começam o próximo pedido do usuário; palavras que ela está
  dizendo são o eco dela e são ignoradas (`src/conversation/bargeIn.ts`). Precisa de
  cancelamento de eco (`AEC: { mode: 'always' }` na configuração de roteamento no iOS;
  experimental no Android). Num carro, junte com a verificação de locutor (1.3) para só a voz do
  dono poder interromper.

As regras completas, com código para levar esses modos para outro app, estão na Parte B do guia
do agente do carro (`../example_car_agent/portugueseHowTo.md`, B5).

### 2.6 Confiança local: comandos incertos não rodam

A tela de conversa da demo do carro tem uma caixa **Local confidence**
(`src/local_llm/ConfidenceControls.tsx`):

- uma chave **On / Off** (padrão **Off**: todo comando é conferido só pelas regras de
  segurança);
- um **limiar** de 0,00 a 1,00 em passos de 0,05, com os botões − / + (padrão **0,90**, mostrado
  como "0.90 / 90%");
- o que um comando abaixo do limiar vira: **Clarify** (padrão; "Não tenho certeza se entendi.
  Pode repetir de outro jeito?"), **Remote** (uma resposta só em texto do assistente remoto,
  nunca uma ação no carro) ou **Decline** ("Não tenho certeza suficiente sobre esse comando,
  então não mudei nada."). As frases em inglês estão em `src/local_llm/confidence.ts`.

O valor fica salvo na instalação (`getLocalConfidence` / `setLocalConfidence` em
`src/local_llm/ModelRegistry.ts`; um valor numérico de 17/11/2026 é lido como On com aquele
limiar e Remote) e é enviado ao agente quando muda, sem recarregar o modelo e sem sessão nova
(`agent.configure({ confidence: { enabled, min, fallback, messages } })` a partir de
`toCoreConfidence`, em `src/aichat/provider.ts`; a demo de calorias sempre envia
`enabled: false`).

- Cada chamada de ferramenta que o modelo escreve tem uma nota: o produto das probabilidades
  dos tokens que o modelo escolheu. É a estimativa do próprio modelo, **não** uma probabilidade
  garantida de acerto. Com a chave ligada, uma chamada abaixo do limiar **nunca roda**: nem
  guard, nem ação no carro.
- **Remote** sem modelo remoto configurado (`LOCAL_LLM_LAYER2 = 'none'`): o pedido chega a
  `answerRemoteRequest` com o motivo `low-confidence`, e o `src/aichat/remote.ts` responde com
  `LOCAL_LLM_LOW_CONFIDENCE_MESSAGE`: **"Para esse comando eu preciso de um agente remoto."** (em
  inglês: *"For this command I need a remote agent."*).
- O escopo, os guards e as regras de segurança (2.3) valem qualquer que seja essa configuração.
- O resultado do turno traz `outcome` e `confidence: { value, low, unavailable }` (`readTurn` em
  `confidence.ts`); a tela de conversa mostra isso embaixo de **Reply**, por exemplo "Executed ·
  Model score 0.93 (93%)" ou "Clarified · held back by Local confidence".
- Ela não muda o prompt, então os estados pré-aquecidos continuam valendo. Núcleos antigos
  ignoram a configuração.

Medido com o `g3c_it3639` (o padrão anterior do carro) em comandos que ele nunca viu no
treinamento:

| Limiar | Ações erradas evitadas | Comandos válidos segurados |
|---|---|---|
| Off (padrão) | 0% | 0% |
| 0,80 | cerca de 40% | cerca de 13% |
| 0,90 | cerca de dois terços | cerca de 20% |
| 0,95 | cerca de 70% | cerca de 27% |

Em frases mais difíceis (pares de contraste, números falados) muito mais comandos válidos são
segurados, e algumas chamadas erradas saem com confiança alta (por exemplo "fexa as portas" →
travar), então sozinha a configuração não chega a zero ação errada. Escolha o valor com os seus
próprios comandos e o seu próprio modelo.

---

## 3. Como extrair cada componente para outro app

Regra geral: copie o **módulo** de `src/` e os **assets** listados, instale o pacote e use
**uma licença emitida para os ids do seu app** (4, passo 2). Os módulos de `src/` foram
separados do `App.tsx` exatamente para isso (veja `src/README.md`). A seção 4 põe tudo em ordem.

### 3.1 Palavra de ativação (`react-native-wakeword`)

- **Código:** `src/wakeword/index.ts`:
  - `instanceConfigs` (modelo `hey_coach_model_28_22012026b.dm`, limiar 0.999, buffer 3);
  - `addInstanceMulti` (o que o app usa: `createInstanceMulti`) e `addInstance`
    (`createInstance`);
  - `initializeWakewordBootstrap` (roteamento de áudio → instância → listener → licenças →
    detecção → `Speech.initAll` → STT pausado → wake word retomada), `startWakewordDetection`,
    `resumeWakewordDetection`;
  - `attachKeywordListenerOnce` / `detachKeywordListener`;
  - `defaultAudioRoutingConfig` (a sessão de áudio do iOS, também passada à biblioteca de fala).
- **API mínima** (na ordem que o bootstrap usa):
  ```ts
  import { createKeyWordRNBridgeInstance } from 'react-native-wakeword';
  const inst = await createKeyWordRNBridgeInstance('ww1', false);
  await inst.createInstance('hey_coach_model_28_22012026b.dm', 0.999, 3);
  inst.onKeywordDetectionEvent((frase) => aoOuvirWakeWord(frase));
  if (!(await inst.setKeywordDetectionLicense(LICENCA))) throw new Error('licença recusada');
  await inst.startKeywordDetection(0.999, true);
  // inst.pauseDetection() / inst.unPauseDetection() em volta do STT
  ```
- **Assets:** o modelo `.dm` da palavra vai em `assets/models/local/`. O plugin de
  configuração `withDaVoiceNativeAssets` o copia para os assets do Android e o bundle do iOS no
  prebuild (1.6); a biblioteca o carrega pelo nome do arquivo.

  Para outra palavra de ativação, peça um modelo à DaVoice.
- **Antes do STT:** pause a wake word antes de abrir o STT (o exemplo faz isso). Dois
  pipelines de áudio abertos ao mesmo tempo causam instabilidade. A exceção é o padrão de
  interrupção de 2.5: a wake word ouve enquanto o TTS fala, com o STT fechado.
- **Permissões:** o microfone (`RECORD_AUDIO` no Android, acrescentada pelo plugin; no iOS o app
  pede com `requestIOSMicPermissions` e `requestIOSSpeechRecognitionPermissions` do
  `react-native-wakeword`). No Android o app pede com `ensureMicPermission`
  (`src/initialization/index.ts`) antes de a wake word começar.
- **Segundo plano:** o app só ouve enquanto está na tela. Para continuar ouvindo em segundo
  plano, veja 3.5.

### 3.2 Onboarding e verificação de locutor (`react-native-wakeword` + `react-native-davoice`)

- **Código:**
  - `src/speaker_verification/onboarding.ts`: `runSpeakerVerifyEnrollment`,
    `runSpeakerVerificationStartupFlow`, `writeEnrollmentJsonToFile`,
    `loadEnrollmentJsonFromFile`;
  - `src/speaker_verification/verification.ts`: verificação contínua ou pontual;
  - `src/speaker_verification/currentSpeaker.ts`: quem foi verificado neste pedido,
    `ownerMayAct()` (usado para autorizar as ferramentas de porta, 1.3);
  - `src/appflow.ts`: limiar e número de amostras.
- **Asset:** `sv.dm` em `assets/models/local/` (copiado para o app pelo plugin de configuração,
  1.6).

  O controlador usa `modelPath: 'sv.dm'`.
- **Fluxo:**
  ```ts
  import { createSpeakerVerificationMicController, onSpeakerVerificationOnboardingDone } from 'react-native-wakeword';
  const ctrl = await createSpeakerVerificationMicController('svMic1');
  await ctrl.create(JSON.stringify({ modelPath: 'sv.dm', options: { decisionThreshold: 0.35 } }));
  await ctrl.beginOnboarding('davoice', 5, true);
  // 5x: await ctrl.getNextEmbeddingFromMic();  -> eventos de progresso; no fim, onboardingDone traz enrollmentJson
  // salve o JSON (react-native-fs) e registre o locutor:
  await wakewordInstance.addSpeaker('owner', enrollmentJsonPath);
  await Speech.addSpeaker('owner', enrollmentJsonPath);
  ```
- **No início do STT:** também dá para registrar o locutor já na inicialização:
  `Speech.initAll({ locale: 'pt-BR', model, onboardingJsonPath, speakerId: 'owner' })`.
- **Gerenciar a lista de locutores:**
  - `setSpeakers([...])` troca a lista inteira (vazia = desligado);
  - `removeSpeaker(id)` tira um locutor;
  - `getSpeakerIds()` lista os cadastrados.
- **Autorização de ações:** use `speakerId` / `speakerIds` dos resultados do STT. Veja a
  autorização das portas em 1.3.

### 3.3 STT e TTS (`react-native-davoice`)

- **Código:**
  - `src/initialization/index.ts`: `initializeSpeechLibrary` (chama `Speech.initAll`),
    `ensureMicPermission`, `withTimeout`;
  - `src/stt/index.ts`: handlers de resultado, junção de texto parcial/final;
  - `src/tts/index.ts`: modelo por idioma, vozes, velocidades;
  - `src/tts/languagePacks.ts` (+ o `languagePacks.generated.ts` gerado): arquivos de idioma do
    app ou baixados (1.5);
  - `src/tts/voiceClone.ts`: clonagem de voz.
- **Licença:** `Speech.setLicense(LICENCA)` antes do `Speech.initAll` (a mesma chave da wake
  word; o `initializeWakewordBootstrap` faz as duas coisas).
- **Assets:** um modelo de TTS e um codificador de clonagem por idioma. No Expo todos são
  pacotes de idioma **baixados** (1.5); nenhum vai dentro do app. Para português do Brasil:
  - TTS: `model_ex2_portuguese_brv3.dm` (cerca de 145 MB);
  - clonagem de voz: `embedder_brv3.dm`.
  - Copie `src/tts/languagePacks.ts` (download, sha256, versões) e `src/tts/index.ts`
    (`languageFile()`, não exportada: o arquivo do app, senão o baixado, senão o inglês).
    `Speech.initAll` e `createVoiceClone` aceitam o caminho absoluto de um arquivo baixado.
  - Para colocar um idioma dentro do app, use `bundled` em `language_packs.json` (1.5). Todo
    `require()` de um arquivo `.dm` coloca o arquivo no app, mesmo que esse código nunca rode:
    os `require()` são gerados a partir de `language_packs.json`; não acrescente um à mão.
  - As listas de palavras do STT (`assets/stt_bias_conf/words_flattened.txt`,
    `words_flattened.<locale>.txt`) são lidas pelo nome do arquivo no app nativo: no Expo, liste
    cada uma em `extraFiles` (1.6).
- **API mínima:**
  ```ts
  import Speech from 'react-native-davoice/speech';
  await Speech.setLicense(LICENCA);
  // src/tts/languagePacks.ts: baixa uma vez; depois isLanguagePackReady escolhe a versão em uso
  if (!(await isLanguagePackReady('pt-BR'))) { await downloadLanguagePack('pt-BR', aoProgredir); await isLanguagePackReady('pt-BR'); }
  await Speech.initAll({ locale: 'pt-BR', model: languagePackFilePath('pt-BR', 'model') });   // um caminho de arquivo
  Speech.onSpeechResults = (e) => console.log(e.value[0], e.speakerId);
  await Speech.unPauseSpeechRecognition(-1);   // começa a ouvir
  await Speech.pauseSpeechRecognition();       // antes de falar
  await Speech.speak('Abri a janela.', 0, 1.0);
  ```
- **Clonagem de voz:**
  `Speech.createVoiceClone(gravacao, pastaDeSaida + '/', getVoiceEmbedder())` (o codificador do
  idioma atual, um caminho de arquivo do pacote dele; `src/tts/voiceClone.ts`),
  depois `Speech.setExternalVoicesPath(pasta)` e `changeVoice(nome)`. Se a resposta trouxer
  `warnings`, peça ao usuário para gravar de novo. A gravação e o seletor de arquivo são o módulo
  nativo do próprio app (`./plugins/withVoiceRecorder`, 1.6): copie também o plugin e
  `plugins/voice-recorder/`.
- **Texto para a voz:** não reescreva o texto para a fala no app (números, domínios como
  "DaVoice.io"). A biblioteca de TTS já faz esse pré-processamento.

### 3.4 IA local e ferramentas (`react-native-davoice-llm`)

- **Instalação:**
  ```sh
  npm install react-native-davoice-llm
  ```
  No Expo, acrescente `'react-native-davoice-llm'` aos plugins em `app.config.js` (ele adiciona
  o repositório Maven dele no Android) e, no iOS, o entitlement `increased-memory-limit`; depois
  rode `npx expo prebuild --clean` (1.6). O app usa a 1.0.22 (núcleo da rodada 23):
  `featuresTool` e `replyReserve` precisam dela; núcleos mais antigos ignoram essas chaves, mas
  os estados pré-aquecidos do g12w foram feitos com elas.
- **Código para copiar:**
  - `src/local_llm/`:
    - lista de modelos e URLs com sha256, o modelo padrão de cada demo, as palavras do escopo e
      as mensagens fixas (`constants.ts`); o tipo da entrada com cada configuração explicada
      (`types.ts`);
    - a demo atual (`demo.ts`);
    - download, registro com um modelo por demo (inclusive a troca única de g3c para g12w), os
      estados salvos e a limpeza deles (`ModelManager.ts`, `ModelRegistry.ts`);
    - carregamento (`LocalLLMLoader.ts`: `setLicense` + `loadModel` no máximo uma vez por
      modelo) e seletor (`ModelPicker.tsx`);
    - Confiança local (`confidence.ts`, `ConfidenceControls.tsx`);
    - `chatTemplates.ts` (o template `qwen3`), mais `memory/`, `profile/` e `rag/`, usados pelo
      `provider.ts`.
  - `src/agent/LocalAgent.ts`: cria o `Agent` com o pacote da demo e do idioma, `onRequest`
    (`remote`, `authorizeTool`, `confirmTool`). Também tem `resetLocalAgent()` para trocar de
    demo.
  - `src/agent/AgentPack.ts`: `agentPackFor` escolhe `agent/` ou `agent/pt-BR/`, e
    `automotiveAgentFor` o pacote do carro.
  - `src/aichat/remote.ts`: o modelo remoto (`answerRemoteRequest`: as mensagens fixas, o
    Gemini ou o seu serviço, veja 2.2).
  - `src/aichat/provider.ts`: configura o agente por modelo (ferramentas, guards, escopo,
    segurança, Confiança local, modelo remoto, aquecimento, estado salvo por prompt com
    `saveState` / `loadState`) e faz o streaming para o TTS.
  - `src/aichat/fragments.ts`: regras de ruído de fala e `fixMisheardCommand`.
  - **Pacotes do agente** (arquivos JSON: dá para mudar o comportamento sem mudar código):
    - `agent/pt-BR/agent.json` + `agent/pt-BR/skills/calories/` (a demo de calorias; o mesmo
      em inglês em `agent/`);
    - `agent_automotive/pt-BR/agent.json` (a demo do carro: a mesma persona e as mesmas
      mensagens, sem a skill de calorias, com a resposta de capacidades; em inglês em
      `agent_automotive/agent.json`). Este é o prompt de sistema com que o modelo automotivo é
      treinado: mantenha-o igual quando usar esse modelo.
  - **Carro:**
    - `src/car/carToolDefinitions.h3d.json` (definições das ferramentas no formato MCP:
      `name`, `description`, `inputSchema`, `execution`; `profiles.vw_demo` é a lista de 22
      ferramentas);
    - `src/car/carTools.ts` (handlers, as frases faladas, `carTools(perfil, redação,
      extras)`);
    - `src/car/positions.ts` (posições, lado do volante, redação das frases);
    - `src/car/CarState.ts` (estado simulado) e `src/car/undo.ts` (desfazer);
    - `src/car/basicLanguage.ts` + `basic_languages.json` (idiomas fora en / pt-BR);
    - `src/car/CarCard.tsx` (UI).

    Não dê o mesmo nome a um módulo `.ts` e a um arquivo `.json`: o Metro resolve o `.json`
    primeiro.
- **API mínima:**
  ```ts
  import { setLicense, loadModel, Agent, toolReply } from 'react-native-davoice-llm';
  await setLicense(LICENCA);                                 // a mesma chave da wake word e da fala
  await loadModel(caminhoDoGguf, { contextSize: 6144 });     // as entradas automotivas usam 6144
  const agent = await Agent.create({
    pack: { agent: require('./agent_automotive/pt-BR/agent.json'), skills: [] },
    databasePath: `${RNFS.DocumentDirectoryPath}/davoice_agent_pt_br_car.db`,
  }, { onRequest });
  await agent.configure({ chatTemplate, intentRouter: false, webSearchTool: true, timeTool: true,
    guards: { /* veja provider.ts */ }, /* e as chaves da entrada do modelo, abaixo */ });
  await agent.setTools(carTools('vw_demo', 'h3d', ['set_trunk', 'set_steering_wheel_heater']));
  // um handler devolve toolReply(resultado, 'Abri a janela.') para falar ele mesmo
  const r = await agent.turn({ text, history }, (ev) => { if (ev.type === 'text') falar(ev.text); });
  // agent.cancel() para um turno em andamento (usado nas interrupções, veja 2.5)
  ```
- **Modelos:** baixe o GGUF pelas URLs de `src/local_llm/constants.ts` e confira o sha256
  (o exemplo já faz isso). Modelos ajustados precisam do mesmo template de chat (`qwen3`) e das
  configurações da entrada, que o `provider.ts` envia para `agent.configure` toda vez (o agente
  é compartilhado, então as configurações de um modelo nunca ficam presas no próximo):
  - todos os modelos DaVoice: `usesRouter: false` (→ `intentRouter: false`), `modelTools: true`,
    `remoteAssistant: true`, `temperature: 0`, `callGuards: 'correct'`;
  - o Agente Automotivo (g3c e g12w): `contextSize: 6144`, `relevantMemory: false`,
    `toolWording: 'h3d'`, `historyAsRun: true`, `guidedToolCalls: true`, `promptOrder: 'cache'`,
    `guardRetry: true`, `maxOperations: 2`, `historyTurns: 6`, `compactToolResults: true`,
    `scope: { enabled: true, localMaxWords: 10, strictMaxWords: 15, hardMaxWords: 22 }`,
    `undo: true`, além dos `prebuiltStates`;
  - o g12w, a mais: `carToolsExtra: ['set_trunk', 'set_steering_wheel_heater']`,
    `featuresTool: true`, `replyReserve: 768` e `domainWords: CAR_TRUNK_DOMAIN_WORDS` no escopo;
  - por idioma / quando muda: `confidence` e `safety` (2.6, 2.3) e `vehicle: { steering }`
    (2.3).
- **Ferramentas novas:** um modelo pequeno depende muito do texto das descrições. Use
  descrições curtas e claras e diga explicitamente "absoluto vs. relativo" e qual lado é
  qual. Mantenha no app **o mesmo texto e a mesma ordem** com que o modelo foi treinado: o
  modelo da demo do carro espera `src/car/carToolDefinitions.h3d.json` e, no g12w, a lista de 24
  ferramentas na ordem do catálogo. Qualquer mudança nas ferramentas muda o prompt, e os estados
  pré-aquecidos deixam de servir (1.5).

### 3.5 Escuta em segundo plano (Android)

O app Expo **só ouve enquanto está na tela** (modo 1 abaixo). Ele não inicia um serviço em
primeiro plano, não tem tarefa headless e não tira os serviços do manifesto (1.6). Escolha o
modo por app; nunca "sempre" por padrão.

| Modo | O que o usuário tem |
|---|---|
| 1. Só em primeiro plano (este app) | a wake word funciona enquanto o app está na tela |
| 2. Segundo plano enquanto aberto | continua ouvindo com a tela apagada ou outro app na frente; deslizar o app para fora dos Recentes fecha o app |
| 3. Sempre | continua ouvindo até o usuário parar, também depois de deslizar o app para fora |

**O modo 2 ou 3 precisa de:**
- o **serviço em primeiro plano do microfone** do react-native-wakeword: chame
  `await inst.startForegroundService()` depois do `createInstance` / `createInstanceMulti` e da
  permissão de microfone, **com o app em primeiro plano** (o Android recusa a partir do segundo
  plano). Ele mostra uma notificação; `stopForegroundService()` o para e para a detecção em todas
  as instâncias. No iOS os dois não fazem nada.
- a permissão **POST_NOTIFICATIONS** no Android 13+ (declare, por exemplo em
  `android.permissions` no `app.config.js`, e peça em tempo de execução com
  `PermissionsAndroid`), para a notificação aparecer;
- uma **tarefa JS headless** (`HeadlessJsTaskService`): o React Native pausa os timers do JS
  quando o app sai da tela, então o timer de fim de fala nunca dispara e o pedido nunca é
  enviado. Registre uma tarefa com `AppRegistry.registerHeadlessTask` que espera o app voltar a
  ficar ativo, inicie o serviço por um pequeno módulo nativo quando o `AppState` vai para
  `background` (só depois de a escuta em segundo plano começar) e declare o serviço no
  manifesto. No Expo essa parte nativa precisa de um plugin de configuração ou de um módulo
  local (não está neste app).

**O modo 2 também:** coloca `android:stopWithTask="true"` no serviço da wake word e encerra o
processo no `onTaskRemoved` do serviço headless, para deslizar o app para fora fechar mesmo
(microfone, wake word, notificação):
```xml
<service android:name="com.davoice.keywordsdetection.keywordslibrary.MicrophoneService"
         android:stopWithTask="true" tools:node="merge" />
```

**Apps só em primeiro plano (modo 1)** devem tirar o serviço e as permissões dele do manifesto
final, para o Google Play não pedir a declaração de serviço em primeiro plano:
```xml
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" tools:node="remove" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" tools:node="remove" />
<service android:name="com.davoice.keywordsdetection.keywordslibrary.MicrophoneService" tools:node="remove" />
```
(o manifesto precisa de `xmlns:tools="http://schemas.android.com/tools"`). O exemplo React Native
do carro (`../example_car_agent/`) faz isso no `AndroidManifest.xml` e também tira o
`com.davoice.tts.PlaybackService` da biblioteca de fala, que ele nunca inicia. No Expo, acrescente
essas entradas com um pequeno plugin de configuração (`withAndroidManifest` do
`@expo/config-plugins`), já que o `android/` é gerado de novo a cada prebuild.

Um modo de segundo plano publicado (2 ou 3) precisa da declaração de serviço em primeiro plano
do microfone no Google Play ("Background audio input"), com um vídeo do recurso. O **iOS**
precisa do modo de segundo plano `audio` (`UIBackgroundModes`, já no `app.config.js`).

---

## 4. Como levar os componentes para o seu app, passo a passo

Uma lista em ordem. Cada passo aponta para a seção com os detalhes.

1. **Decida o que você precisa.**
   - Componentes: wake word (3.1), verificação de locutor (3.2), STT/TTS e clonagem de voz
     (3.3), o agente no aparelho e as ferramentas (3.4). A verificação de locutor precisa do
     pacote da wake word e, para filtrar o STT, do pacote de fala; o agente precisa do STT/TTS
     para ser um assistente de voz.
   - O modo de segundo plano (3.5): só em primeiro plano, segundo plano enquanto aberto, ou
     sempre. Decida agora: ele muda o manifesto, as permissões e os formulários das lojas.
2. **Peça uma licença DaVoice para os ids do seu app.**
   - As chaves são da versão 2, assinadas e presas ao produto, à plataforma e ao id **exato** do
     app (`applicationId` do Android, bundle id do iOS). Uma chave serve para as três
     bibliotecas.
   - A chave de demo do `App.tsx` só funciona com `io.davoice.expo.example`. Peça à DaVoice
     (info@davoice.io) uma chave para os seus ids, para cada plataforma que você publica. Mudar o
     `applicationId` ou o bundle id depois exige uma chave nova, senão as bibliotecas recusam a
     licença.
   - Mantenha a chave fora de repositórios públicos se o seu contrato exigir.
3. **Instale os pacotes.**
   ```sh
   npm install react-native-wakeword react-native-davoice react-native-davoice-llm react-native-fs
   ```
   - **Expo:** acrescente os plugins ao `app.config.js` (1.6): `expo-build-properties`
     (`minSdkVersion` 29 no Android), `react-native-wakeword`, `react-native-davoice-llm`, e
     copie `plugins/withDaVoiceNativeAssets.js` (modelos + listas de palavras; ele também
     acrescenta os repositórios Maven da wake word e da fala) e, para a clonagem de voz,
     `plugins/withVoiceRecorder.js` + `plugins/voice-recorder/`. Depois
     `npx expo prebuild --clean`. O `README.md` (Section 2) mostra o mesmo caminho.
   - **React Native puro:** veja `../example/` (repositórios Maven em `android/build.gradle`,
     assets em `android/app/build.gradle`, os modelos no projeto iOS) e o guia do RN.
   - iOS (os dois): os textos de microfone e reconhecimento de fala, o modo de segundo plano
     `audio` se você usar, e o entitlement `increased-memory-limit` para o LLM.
4. **Permissões.**
   - Microfone: `RECORD_AUDIO` no Android (pedida em tempo de execução, `ensureMicPermission`);
     no iOS `NSMicrophoneUsageDescription` e `NSSpeechRecognitionUsageDescription`
     (`requestIOSMicPermissions` / `requestIOSSpeechRecognitionPermissions`).
   - Só nos modos de segundo plano: `POST_NOTIFICATIONS` no Android 13+ (3.5).
   - Só em primeiro plano: tire as permissões e o serviço em primeiro plano (3.5).
5. **Copie os módulos de `src/` e os assets de cada componente** (3.1–3.4):
   - wake word: `src/wakeword/`, `src/initialization/`, o modelo `.dm` em
     `assets/models/local/`;
   - verificação de locutor: `src/speaker_verification/`, `src/appflow.ts` (ou as constantes
     dele), `sv.dm`;
   - STT/TTS: `src/stt/`, `src/tts/`, `language_packs.json`, `scripts/generate-language-packs.js`
     e o gancho no `metro.config.js`, `assets/stt_bias_conf/` (os modelos de TTS e os
     codificadores ficam no seu servidor: são baixados, 1.5);
   - agente: `src/local_llm/`, `src/agent/`, `src/aichat/`, os pacotes (`agent/`,
     `agent_automotive/`) e, para o carro, `src/car/`;
   - `local.config.ts` (a partir de `local.config.example.ts`) para as suas chaves de API.
6. **Ligue a ordem de inicialização:** permissão → wake word → fala → LLM.
   - Primeiro a permissão (passo 4).
   - Wake word: configuração de roteamento de áudio, instância, listener,
     `setKeywordDetectionLicense`, início da detecção (`initializeWakewordBootstrap`).
   - Fala: `Speech.setLicense`, `Speech.initAll` (com um timeout), depois pause o STT e retome a
     wake word.
   - LLM: só quando o recurso de IA abre: download, `setLicense`, `loadModel`, `Agent.create`,
     `configure`, `setTools` e o aquecimento (`LocalLLMProvider.warmUp`). Defina as ferramentas
     **antes** do aquecimento: elas fazem parte do prompt em cache.
   - Depois, pause a wake word em volta do STT, e o STT em volta do TTS (2.5).
7. **Modelos e estados pré-aquecidos.**
   - Hospede os seus próprios arquivos (qualquer servidor ou bucket HTTPS; atualize `url`,
     `sizeBytes` e `sha256` em `constants.ts` e o `baseUrl` em `language_packs.json`), ou use as
     URLs do R2 da DaVoice se o seu contrato permitir. Siga as regras de hospedagem de 1.5.
   - Um estado pré-aquecido só funciona enquanto o prompt for idêntico byte a byte: o mesmo
     arquivo de modelo, os mesmos pacotes, as mesmas ferramentas, a mesma ordem e redação delas
     e as mesmas chaves de configure. Se você mudar qualquer um deles, deixe o app aquecer uma
     vez num aparelho (ele salva o `*.kvstate`), suba esse arquivo e atualize os
     `prebuiltStates`; senão toda primeira abertura aquece no aparelho (cerca de 45 s num
     Galaxy S20).
8. **Teste.**
   - `npm test` (copie os arquivos correspondentes de `__tests__/`).
   - Num aparelho, nos dois idiomas: a lista abaixo, o log da conversa (2.4), a licença (um id
     errado precisa mostrar a mensagem de licença), o download da primeira abertura e a linha
     `KV state restored (pre-warmed)`, e uma voz diferente (sem wake word, sem destrancar).
   - Se você escolheu um modo de segundo plano: tela apagada, outro app na frente e (modo 2)
     deslizar o app para fora precisa parar o microfone e a notificação.
9. **Envio para as lojas.**
   - Um link para a **política de privacidade** na página da loja **e dentro do app** (o exemplo
     do carro tem um: `../example_car_agent/src/redesign/PrivacyPolicyLink.tsx`; este app Expo
     não tem). Diga para que o microfone é usado e o que sai do aparelho (por exemplo, pedidos
     enviados a um modelo remoto).
   - Google Play: nenhuma declaração de serviço em primeiro plano para um app só em primeiro
     plano, depois de tirar o serviço e as permissões (3.5); um modo de segundo plano precisa da
     declaração "Background audio input" com um vídeo. Preencha o formulário Segurança dos dados
     para o microfone e os dados de voz.
   - App Store: os textos de uso (passo 4) e uma justificativa para o modo de segundo plano
     `audio`, se você o mantiver.

---

## Resumo rápido para testar em português

1. Instale, faça o prebuild e rode o app (1.1; o APK release tem cerca de 108 MB); escolha
   **Português do Brasil**. O pt-BR (e qualquer idioma que não seja o inglês) baixa o seu pacote
   de voz na primeira vez (cerca de 167 MB): a tela de download precisa mostrar o progresso, e o
   app só continua quando o download termina (1.5); o inglês começa na hora, com a voz embutida.
   Na segunda vez, sem download.
2. Escolha uma voz; **crie a assinatura de voz** (5 frases); diga **"Hey Coach"** (ou toque em
   **Start without the wake word**).
3. Escolha **Local AI · Car demo** → espere a tela de carregamento. Na primeira vez ela baixa
   o modelo g12w (cerca de 382 MB) e o estado pré-aquecido dele (cerca de 460 MB), cerca de
   840 MB além do pacote de voz, e fica pronta em cerca de
   2,5–2,8 s (a demo de calorias: cerca de 30–40 s na primeira vez, cerca de 1 s depois).
   Perguntas gerais recebem a mensagem "configure um modelo remoto" (veja 2.2).
4. Teste os comandos de 1.4, inclusive o porta-malas, o volante aquecido e "o que você sabe
   fazer?". Confira o cartão do carro (ferramenta e argumentos exatos), a linha de resultado e
   se a frase falada bate com o que aconteceu.
5. Com o app em inglês, diga "Said the temperature to 23 degrees": ele precisa colocar 23 °C.
   "He said the temperature was 23" não pode virar ação.
6. Teste a **Local AI · Calories demo** do mesmo jeito.
7. Lembre que, por padrão, o chat é por turnos (2.5): espere a IA terminar antes de falar de
   novo.
8. Teste também uma voz diferente: ela **não** deve ativar o assistente, nem destrancar o
   carro.
9. Na demo do carro, ligue a **Local confidence** em 0,90 com **Clarify** (2.6) e fale alguns
   comandos: os incertos não rodam e o app pede para repetir; os claros continuam rodando. Com
   **Remote**, os incertos recebem "Para esse comando eu preciso de um agente remoto."
