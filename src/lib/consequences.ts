import type {
  ConsequenceBranch,
  SolutionPayload,
  VerdictInput,
} from '@/src/types/game';

export interface ConsequenceGeneratorInput {
  won: boolean;
  score: number;
  maxScore: number;
  culpritName: string;
  verdict: VerdictInput;
  solution: SolutionPayload;
  actionNotes?: string[];
}

export function generateConsequenceTree(input: ConsequenceGeneratorInput): ConsequenceBranch[] {
  const { won, score, maxScore, culpritName, verdict, solution } = input;
  const ratio = maxScore > 0 ? score / maxScore : 0;
  const confrontHits = Math.max(0, verdict.confrontHits ?? 0);
  const threadsHits = Math.max(0, verdict.threadsHits ?? 0);
  const forensicsHits = Math.max(0, verdict.forensicsHits ?? 0);
  const profilingHits = Math.max(0, verdict.profilingHits ?? 0);
  const suspicion = verdict.suspicion ?? 0;
  const nerves = verdict.nerves ?? 0;
  const coverBlown = suspicion >= 95;

  const branches: ConsequenceBranch[] = [];

  // 1. Los Oskarżonego
  if (won) {
    if (profilingHits >= 1 && (confrontHits > 0 || threadsHits > 0 || forensicsHits > 0)) {
      branches.push({
        id: 'branch-culprit',
        category: 'culprit',
        categoryLabel: 'Los oskarżonego',
        title: 'Żelazny akt oskarżenia — proces bez apelacji',
        summary: `${culpritName} pod naporem twardych śladów i precyzyjnego profilu psychologicznego załamał się podczas posiedzenia aresztowego. Przyznał się do zarzutów, nie pozostawiając obronie żadnego pola manewru.`,
        tone: 'positive',
        driver: `Trafne wskazanie sprawcy poparte profilowaniem (${profilingHits}) oraz dowodami z akt.`,
      });
    } else {
      branches.push({
        id: 'branch-culprit',
        category: 'culprit',
        categoryLabel: 'Los oskarżonego',
        title: 'Wyrok z wątpliwościami — apelacja w toku',
        summary: `Choć ${culpritName} trafił do aresztu śledczego, luki w dokumentacji i brak pełnego rozbicia alibi pozwoliły adwokatowi złożyć wniosek o kaucję i rewizję wyroku.`,
        tone: 'neutral',
        driver: 'Sprawca wytypowany poprawnie, lecz brakuje części kluczowych powiązań w aktach.',
      });
    }
  } else {
    branches.push({
      id: 'branch-culprit',
      category: 'culprit',
      categoryLabel: 'Los oskarżonego',
      title: 'Pomyłka śledcza — prawdziwy sprawca na wolności',
      summary: `Oficjalne oskarżenie chybiło celu. Podczas gdy prokuratura sporządza akt przeciwko niewłaściwej osobie, ${culpritName} w nocy opróżnił skrytkę bankową i zniknął za granicą.`,
      tone: 'dark',
      driver: 'Błędny werdykt końcowy w konfrontacji z aktami sprawy.',
    });
  }

  // 2. Świadkowie i Osoby Postronne
  if (profilingHits >= 2) {
    branches.push({
      id: 'branch-innocents',
      category: 'innocents',
      categoryLabel: 'Świadkowie i podejrzani',
      title: 'Ochrona niewinnych i rozbrojone szantaże',
      summary: 'Dzięki głębokiej analizie behawioralnej niewinni świadkowie zostali oczyszczeni z podejrzeń. Szantaże i matactwa wewnątrz instytucji zostały powstrzymane zanim wybuchł skandal.',
      tone: 'positive',
      driver: `Wysoka celność profilowania psychologicznego (${profilingHits} przełomów).`,
    });
  } else if (nerves >= 60 || suspicion >= 60) {
    branches.push({
      id: 'branch-innocents',
      category: 'innocents',
      categoryLabel: 'Świadkowie i podejrzani',
      title: 'Zrujnowana reputacja i rozbita rodzina świadka',
      summary: 'Agresywne, nerwowe przesłuchania i przedwczesne insynuacje wywołały falę plotek w kombinacie. Jeden z niewinnych świadków złożył rezygnację i w atmosferze linczu opuścił miasto.',
      tone: 'critical',
      driver: `Wysokie nerwy (${nerves}%) oraz presja wywierana na postronnych świadków.`,
    });
  } else {
    branches.push({
      id: 'branch-innocents',
      category: 'innocents',
      categoryLabel: 'Świadkowie i podejrzani',
      title: 'Nieufność i chłodny dystans personelu',
      summary: 'Świadkowie wrócili do codziennych obowiązków z poczuciem ulgi, choć w korytarzach wciąż unosi się zapach strachu. Wszyscy uważają teraz na każde wypowiedziane słowo.',
      tone: 'neutral',
      driver: 'Umiarkowany przebieg śledztwa bez skrajnych nadużyć.',
    });
  }

  // 3. Status Śledczego i Przykrywka
  if (coverBlown) {
    branches.push({
      id: 'branch-investigator',
      category: 'investigator',
      categoryLabel: 'Status śledczego i przykrywka',
      title: 'Śledztwo wewnętrzne BSW — zawieszenie odznaki',
      summary: 'Przykrywka została doszczętnie spalona. Komendant odebrał ci broń i odznakę w trybie dyscyplinarnym, a w twoim mieszkaniu rozpoczęła się rewizja Biura Spraw Wewnętrznych.',
      tone: 'dark',
      driver: `Poziom podejrzeń osiągnął krytyczne ${suspicion}% (przykrywka spalona).`,
    });
  } else if (suspicion < 30 && won && ratio >= 0.7) {
    branches.push({
      id: 'branch-investigator',
      category: 'investigator',
      categoryLabel: 'Status śledczego i przykrywka',
      title: 'Legenda archiwum — nietykalny status w garnizonie',
      summary: 'Chirurgiczne, bezgłośne śledztwo bez niepotrzebnego szumu medialnego. Komendant osobiście zamknął teczkę czerwoną pieczęcią i przedłożył wniosek o awans na wyższy stopień.',
      tone: 'positive',
      driver: `Wysoki wynik punktowy (${score} pkt) oraz nienaganna dyskrecja (${suspicion}% podejrzeń).`,
    });
  } else if (suspicion >= 50) {
    branches.push({
      id: 'branch-investigator',
      category: 'investigator',
      categoryLabel: 'Status śledczego i przykrywka',
      title: 'Nadzór dyscyplinarny i przeniesienie do archiwum',
      summary: 'Zbyt wiele hałasu, jawnych pytań i skarg ze strony lokalnych dygnitarzy. Zostajesz odsunięty od spraw kryminalnych do przeglądania starych odpisów w piwnicy komendy.',
      tone: 'critical',
      driver: `Podwyższony wskaźnik podejrzeń (${suspicion}%) i rozgłos wokół sprawy.`,
    });
  } else {
    branches.push({
      id: 'branch-investigator',
      category: 'investigator',
      categoryLabel: 'Status śledczego i przykrywka',
      title: 'Kolejny dzień w garnizonie — odznaka ocalona',
      summary: 'Kawa wystygła, teczka trafiła na regał z napisem "Zamknięte". Żadnych orderów ani nagan — w tym fachu brak kłopotów z przełożonymi to najlepsza nagroda.',
      tone: 'neutral',
      driver: 'Stabilna kontrola nerwów i przyzwoite maskowanie.',
    });
  }

  // 4. Pokłosie w Mieście i Echa Sprawy
  if (solution.rebuttal && won && ratio >= 0.65) {
    branches.push({
      id: 'branch-fallout',
      category: 'fallout',
      categoryLabel: 'Pokłosie w mieście',
      title: 'Rozbita siatka wpływów i czyste archiwa',
      summary: 'Dzięki zdemaskowaniu fałszywego tropu i odkryciu pełnej prawdy lokalny układ stracił kontrolę. Prasa publikuje artykuły o przełomie, a w porcie i kombinacie zapanował porządek.',
      tone: 'positive',
      driver: 'Skuteczne obalenie fałszywego tropu oraz rozwiązanie sprawy.',
    });
  } else if (!won || ratio < 0.45) {
    branches.push({
      id: 'branch-fallout',
      category: 'fallout',
      categoryLabel: 'Pokłosie w mieście',
      title: 'Cień niedopowiedzeń i nowe intrygi',
      summary: 'Wątki zbrodni pozostały niejasne, a czarne fundusze nigdy nie zostały odnalezione. W cieniu pustych gabinetów nowi gracze natychmiast zajęli opuszczone pozycje.',
      tone: 'dark',
      driver: 'Nierozwiązane sprzeczności w aktach sprawy.',
    });
  } else {
    branches.push({
      id: 'branch-fallout',
      category: 'fallout',
      categoryLabel: 'Pokłosie w mieście',
      title: 'Tłumione echo w deszczowym mieście',
      summary: 'Miasto szybko zapomina o sensacjach. W kawiarniach plotkuje się już o nowych aferach, a sprawa przechodzi do historii jako jeden z wielu mrocznych epizodów dekady.',
      tone: 'neutral',
      driver: 'Umiarkowany rezonans sprawy w lokalnej społeczności.',
    });
  }

  return branches;
}
