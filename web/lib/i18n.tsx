'use client'

/**
 * Bilingual strings for the whole page.
 *
 * ⚠ THE GAME ITSELF STAYS PORTUGUESE AND THAT IS NOT AN OVERSIGHT. The printed
 * books are Portuguese, so a player necessarily reads Portuguese to play at all;
 * translating CERTO/ERRADO would serve nobody. This page is different — it has
 * two distinct audiences that barely overlap: Brazilians who owned one of these
 * in 1988, and an international technical audience who will care about a toy
 * that derives 14,850 answers from two constants. Both have to land.
 *
 * Default language follows the browser and can be overridden; the choice is
 * remembered. There is no IP geolocation and no cookie banner, because there is
 * nothing to consent to — one localStorage key holding "pt" or "en".
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

export type Lang = 'pt' | 'en'

const STORAGE_KEY = 'pbw-lang'

export const STRINGS = {
  en: {
    nav: { status: 'SYS.ONLINE', counted: 'counted' },
    hero: {
      kicker: '// TRANSMISSION 001 — THE LEGEND RETURNS',
      title1: 'THINK WELL.',
      title2: 'PLAY HARD.',
      title3: 'GROW UP SMART.',
      body: 'The learning handheld a whole generation grew up with, rebuilt from the ground up on a US$15 board. Same soul. New brain. Open source, and working today.',
      cta: 'BUILD YOURS',
      alt: 'DISCOVER',
      scroll: 'SCROLL — SEE WHAT IT ACTUALLY DOES ↓',
    },
    features: {
      kicker: '// WHAT SHIPS TODAY',
      title: 'A 1980s ICON. A 2020s MACHINE.',
      today: [
        {
          code: 'SYS.01',
          title: 'Offline-first, always',
          body: 'No accounts, no loading screens. Every question and every answer is computed on the device. The internet is optional.',
        },
        {
          code: 'SYS.02',
          title: '14,850 answers, none stored',
          body: 'The original ran on 128 bytes of RAM — too little to hold the answers, so it derived them. Two constants, six lines of arithmetic, 99 books.',
        },
        {
          code: 'SYS.03',
          title: 'Two buttons, no wiring',
          body: 'The board already has the screen, the buttons and a battery charger. Nothing to solder. One command to flash.',
        },
        {
          code: 'SYS.04',
          title: 'Real printed books',
          body: 'It plays against the actual 1988 activity books, preserved and free to download. Paper is still part of the game.',
        },
      ],
      specs: [
        ['BOARD', 'LilyGO T-Display V1.1 (ESP32)'],
        ['STORAGE', '0 answers stored · 14,850 derived'],
        ['BOOKS', '99 · free from Datassette'],
        ['COST', '~US$15 board · code is free'],
      ],
      nextKicker: '// NOT BUILT YET',
      nextTitle: "WHAT'S NEXT — IF ENOUGH PEOPLE WANT IT",
      nextBody:
        'None of this exists. It gets built if enough people want it, and not otherwise — so the vote is a star on the repo.',
      // ⚠ HOW it would work, because a roadmap without a mechanism is a wish.
      //   And the constraint is stated with it: a limitation named up front is
      //   information, the same one discovered later is a broken promise.
      nextHowTitle: 'How the duels would work',
      nextHowBody:
        'Board to board over ESP-NOW — the same radio already in the firmware. No server, no accounts, no pairing: two boards in the same room talk to each other directly.',
      nextHowCaveat:
        'The catch, up front: ESP-NOW shares the Wi-Fi channel, so two boards both joined to Wi-Fi have to be on the same network — or the duel drops Wi-Fi for the round. Same room is exactly the case that works.',
      duelNoServer: 'no server · no accounts · no pairing',
      duelNotBuilt: 'not built — this is the design, not a feature',
      gateNeeds: 'to get built it needs 50 ★ and 5 boards that said hello',
      gateSoFar: (n: number) => `${n} board${n === 1 ? '' : 's'} so far`,
      gateCta: '★ star the repo — that is the vote',
      notBuilt: 'not built',
      next: [
        {
          title: 'War Mode duels',
          body: 'Same-room head-to-head. Press together, count down, fastest brain wins.',
        },
        {
          title: 'A pet that learns with you',
          body: 'Answer right and your companion grows. It never dies and never punishes.',
        },
        {
          title: 'Leaderboards',
          body: 'Pseudonymous and opt-in. Offline play stays anonymous — always.',
        },
      ],
      starCta: '★ star the repo — that is the vote',
    },
    build: {
      kicker: '// 100% OPEN SOURCE — BUILD IT YOURSELF',
      title: 'BUILD YOURS',
      body: 'Nothing is for sale here and there is nothing to sign up for. Everyone builds their own: grab a US$15 board, flash the code, and it is yours.',
      steps: [
        {
          title: 'Get a board',
          body: 'A LilyGO T-Display V1.1, around US$15 anywhere. No wiring — it already has the screen, two buttons and a LiPo charger.',
          link: 'find one',
        },
        {
          title: 'Flash it',
          body: 'One command. Or paste a prompt into Claude Code and let it do the whole setup for you.',
          link: 'the repo',
        },
        {
          title: 'Play',
          body: 'Open a real printed book, type its three-digit code, answer thirty questions. The books are free.',
          link: 'get the books',
        },
      ],
      nextLine: 'Multiplayer is next —',
      nextLink: 'star the repo',
      nextTail: 'if you want it.',
      nextSub: 'That star is the vote. Nothing gets built for an audience of zero.',
      coffee: '☕ buy me a coffee — never required, nothing is owed',
      boardsOne: 'board has said hello',
      boardsMany: 'boards have said hello',
      // ⚠ "built their own" is a COMPLIMENT here, not a caveat. The README asks
      // people to build from source; that is the normal path, not a lesser one.
      // Never "verified", never "unofficial", never anything implying the rest
      // are fake — the stamp cannot support that claim.
      buildsSplit: (official: number, community: number) =>
        `${official} on a release · ${community} built their own`,
      videosKicker: '// SEE IT RUNNING',
      videos: [
        ['Playing it', 'code entry, a question, an answer'],
        ['The boot animation', 'particles assembling into the title'],
        ['An over-the-air fix landing', 'a rendering bug caught on camera, fixed, reflashed — the board never moved'],
      ],
      priceLead: 'The whole thing costs',
      priceValue: '~US$15',
      priceTail: 'one board. The code is free, the books are free, and there is nothing to buy from me.',
      boardBuy: 'find the board →',
      forkRibbon: 'fork me on github',
      statKicker: 'BOARDS THAT SAID HELLO',
    },
    footer: {
      left: 'PENSE BEM 2.0 — AN UNOFFICIAL LOVE LETTER TO A CLASSIC',
      right: '© 2026 // BUILT WITH SAUDADE',
    },
  },

  pt: {
    nav: { status: 'SIST.ONLINE', counted: 'contadas' },
    hero: {
      kicker: '// TRANSMISSÃO 001 — A LENDA VOLTA',
      title1: 'PENSE BEM.',
      title2: 'JOGUE MUITO.',
      title3: 'CRESÇA ESPERTO.',
      body: 'O brinquedo eletrônico com que uma geração inteira cresceu, refeito do zero numa placa de US$ 15. Mesma alma. Cérebro novo. Código aberto, e funcionando hoje.',
      cta: 'MONTE O SEU',
      alt: 'CONHEÇA',
      scroll: 'ROLE — VEJA O QUE ELE FAZ DE VERDADE ↓',
    },
    features: {
      kicker: '// O QUE JÁ FUNCIONA',
      title: 'UM ÍCONE DOS ANOS 80. UMA MÁQUINA DE HOJE.',
      today: [
        {
          code: 'SIS.01',
          title: 'Funciona sem internet',
          body: 'Sem conta, sem tela de carregamento. Cada pergunta e cada resposta é calculada no próprio aparelho. A internet é opcional.',
        },
        {
          code: 'SIS.02',
          title: '14.850 respostas, nenhuma guardada',
          body: 'O original rodava com 128 bytes de RAM — pouco demais para guardar as respostas, então ele as derivava. Duas constantes, seis linhas de conta, 99 livros.',
        },
        {
          code: 'SIS.03',
          title: 'Dois botões, nenhuma fiação',
          body: 'A placa já vem com a tela, os botões e o carregador de bateria. Nada para soldar. Um comando para gravar.',
        },
        {
          code: 'SIS.04',
          title: 'Livros impressos de verdade',
          body: 'Ele joga contra os livros de atividades originais de 1988, preservados e livres para baixar. O papel continua fazendo parte do jogo.',
        },
      ],
      specs: [
        ['PLACA', 'LilyGO T-Display V1.1 (ESP32)'],
        ['MEMÓRIA', '0 respostas guardadas · 14.850 derivadas'],
        ['LIVROS', '99 · grátis no Datassette'],
        ['CUSTO', 'placa ~US$ 15 · código livre'],
      ],
      nextKicker: '// AINDA NÃO EXISTE',
      nextTitle: 'O QUE VEM DEPOIS — SE GENTE SUFICIENTE QUISER',
      nextBody:
        'Nada disso existe ainda. Só será construído se gente suficiente quiser — e o voto é uma estrela no repositório.',
      nextHowTitle: 'Como os duelos funcionariam',
      nextHowBody:
        'De placa para placa via ESP-NOW — o mesmo rádio que já está no firmware. Sem servidor, sem conta, sem pareamento: duas placas na mesma sala conversam direto.',
      nextHowCaveat:
        'O porém, dito logo: o ESP-NOW divide o canal do Wi-Fi, então duas placas conectadas ao Wi-Fi precisam estar na mesma rede — ou o duelo desliga o Wi-Fi durante a partida. Mesma sala é justamente o caso que funciona.',
      duelNoServer: 'sem servidor · sem conta · sem pareamento',
      duelNotBuilt: 'não construído — isto é o desenho, não um recurso',
      gateNeeds: 'para ser construído precisa de 50 ★ e 5 placas que disseram olá',
      gateSoFar: (n: number) => `${n} placa${n === 1 ? '' : 's'} até agora`,
      gateCta: '★ dê uma estrela no repo — esse é o voto',
      notBuilt: 'não existe',
      next: [
        {
          title: 'Modo guerra',
          body: 'Duelo na mesma sala. Aperta junto, conta até três, ganha o cérebro mais rápido.',
        },
        {
          title: 'Um bicho que aprende com você',
          body: 'Acertou, seu bichinho cresce. Ele nunca morre e nunca castiga.',
        },
        {
          title: 'Placar público',
          body: 'Com apelido, e só se você quiser. Jogo offline continua anônimo — sempre.',
        },
      ],
      starCta: '★ dê uma estrela — a estrela é o voto',
    },
    build: {
      kicker: '// 100% CÓDIGO ABERTO — MONTE VOCÊ MESMO',
      title: 'MONTE O SEU',
      body: 'Nada aqui está à venda e não há nada para se cadastrar. Cada um monta o seu: pegue uma placa de US$ 15, grave o código, e ele é seu.',
      steps: [
        {
          title: 'Arrume uma placa',
          body: 'Uma LilyGO T-Display V1.1, uns US$ 15 em qualquer lugar. Sem fiação — já vem com a tela, dois botões e carregador de bateria.',
          link: 'procurar uma',
        },
        {
          title: 'Grave o código',
          body: 'Um comando. Ou cole um prompt no Claude Code e deixe ele fazer a configuração inteira.',
          link: 'o repositório',
        },
        {
          title: 'Jogue',
          body: 'Abra um livro impresso de verdade, digite o código de três dígitos, responda trinta perguntas. Os livros são grátis.',
          link: 'baixar os livros',
        },
      ],
      nextLine: 'O multiplayer é o próximo passo —',
      nextLink: 'dê uma estrela',
      nextTail: 'se você quiser ele.',
      nextSub: 'A estrela é o voto. Nada é construído para uma plateia de zero pessoas.',
      coffee: '☕ me paga um café — nunca obrigatório, você não deve nada',
      boardsOne: 'placa disse olá',
      boardsMany: 'placas disseram olá',
      buildsSplit: (official: number, community: number) =>
        `${official} em release · ${community} compilaram a sua`,
      videosKicker: '// VEJA FUNCIONANDO',
      videos: [
        ['Jogando', 'digitar o código, uma pergunta, uma resposta'],
        ['A animação de boot', 'partículas se juntando no título'],
        ['Uma correção chegando pelo ar', 'um bug de tela pego na câmera, corrigido e regravado — sem encostar na placa'],
      ],
      priceLead: 'Tudo isso custa',
      priceValue: '~US$15',
      priceTail: 'uma placa. O código é livre, os livros são livres, e não há nada para comprar de mim.',
      boardBuy: 'achar a placa →',
      forkRibbon: 'me fork no github',
      statKicker: 'PLACAS QUE DISSERAM OLÁ',
    },
    footer: {
      left: 'PENSE BEM 2.0 — UMA CARTA DE AMOR NÃO OFICIAL A UM CLÁSSICO',
      right: '© 2026 // FEITO COM SAUDADE',
    },
  },
} as const

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (typeof STRINGS)['en'] }

const LangContext = createContext<Ctx | null>(null)

export function LangProvider({ children }: { children: ReactNode }) {
  /* ⚠ Starts as 'en' on BOTH server and client, then corrects in an effect.
     Reading navigator.language during the first render would make the server
     HTML and the client's first paint disagree, which React reports as a
     hydration error and which no amount of local testing in one locale would
     reveal. */
  const [lang, setLangState] = useState<Lang>('en')

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'pt' || saved === 'en') {
      setLangState(saved)
      return
    }
    if (navigator.language?.toLowerCase().startsWith('pt')) setLangState('pt')
  }, [])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try {
      window.localStorage.setItem(STORAGE_KEY, l)
    } catch {
      /* private mode — the toggle still works for this visit */
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en'
  }, [lang])

  return (
    <LangContext.Provider
      value={{ lang, setLang, t: STRINGS[lang] as (typeof STRINGS)['en'] }}
    >
      {children}
    </LangContext.Provider>
  )
}

export function useLang(): Ctx {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error('useLang must be used inside <LangProvider>')
  return ctx
}

export function LangToggle() {
  const { lang, setLang } = useLang()
  return (
    <div className="flex items-center gap-1 font-mono text-xs">
      {(['pt', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={
            lang === l
              ? 'rounded px-2 py-1 text-primary underline underline-offset-4'
              : 'rounded px-2 py-1 text-muted-foreground hover:text-foreground'
          }
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
