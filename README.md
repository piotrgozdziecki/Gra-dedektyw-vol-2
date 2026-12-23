# LOBO — Tajne Akta Neo-Noir

Polska gra śledcza i imprezowa dla 1–12 graczy. Projekt korzysta z **Next.js App Router**, **Three.js**, **Gemini / OpenAI**, Firebase Firestore, Web Audio / Web Speech oraz opcjonalnego PostgreSQL.

## Jak uruchamiać projekt na GitHubie

Repozytorium jest przygotowane pod dwa środowiska GitHub:

1. **GitHub Codespaces** — pełne środowisko developerskie do uruchomienia gry i testowania jej w przeglądarce.
2. **GitHub Actions + GitHub Container Registry (GHCR)** — automatyczne kontrole jakości i publikacja obrazu kontenera z pełnym serwerowym silnikiem Next.js.

### GitHub Codespaces

1. Otwórz repozytorium i wybierz **Code → Codespaces → Create codespace on main**.
2. W terminalu Codespaces uruchom:
   ```bash
   bun install --frozen-lockfile
   cp .env.example .env.local
   bun run secret:generate
   ```
3. Wpisz do `.env.local` przynajmniej `GEMINI_API_KEY` albo `OPENAI_API_KEY`, aby włączyć generowanie spraw przez AI. `APP_SECRET` jest wymagany do szyfrowania tajnych danych sprawy.
4. Uruchom aplikację:
   ```bash
   bun run dev -- --hostname 0.0.0.0
   ```
5. Otwórz port **3000** w panelu Ports w Codespaces.

Po wpisaniu zmiennych Firebase w `.env.local` uruchamiaj kontener poleceniem `docker compose --env-file .env.local up --build -d`, aby przekazać je również do etapu kompilacji Next.js. Plik `.env.local` pozostaje w danym Codespace i jest ignorowany przez Git. Nie wklejaj kluczy do kodu, README, issue ani commitów.

## Publiczne wdrożenie gry — Render

Pełna gra wymaga serwera Next.js, dlatego nie może być uruchomiona w całości jako GitHub Pages. Repozytorium zawiera plik `render.yaml`, który definiuje natywną usługę Node.js w regionie Frankfurt.

1. Zaloguj się do Render i wybierz **New → Blueprint**.
2. Połącz konto GitHub, wybierz repozytorium `piotrgozdziecki/Gra-dedektyw-vol-2` i gałąź `main`.
3. Render odczyta `render.yaml`, zainstaluje Bun, zbuduje aplikację Next.js w trybie standalone i uruchomi jej serwer Node.
4. W formularzu sekretów podaj wartości `GEMINI_API_KEY` i `OPENAI_API_KEY` (co najmniej jeden klucz). `APP_SECRET` zostanie wygenerowany automatycznie.
5. Uzupełnij pięć wartości Firebase Web: `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`. Projekt i baza mają domyślne identyfikatory zapisane w konfiguracji gry. Bez tych pięciu wartości pokoje Multi pozostaną wyłączone.
6. Po wdrożeniu otwórz publiczny adres `*.onrender.com`, który Render pokaże na stronie usługi. Kontrola zdrowia działa pod `/api/health`.

Wdrożenie jest powiązane z gałęzią `main` i ma ustawienie `autoDeployTrigger: checksPass`: Render publikuje nowy commit dopiero po przejściu kontroli GitHub Actions. Zmienne Firebase `NEXT_PUBLIC_*` są dostępne podczas budowania Next.js i zostają wkompilowane do przeglądarkowej części aplikacji.

**Plan Free:** usługa publiczna może zostać uśpiona po okresie bez ruchu. Pierwsze wejście po uśpieniu może potrzebować czasu na wybudzenie. Aby gra była stale gotowa, wybierz płatny plan.

## Uruchomienie jako kontener

W środowisku z Docker Engine i Docker Compose v2:

```bash
cp .env.example .env.local
bun run secret:generate
# uzupełnij klucze w .env.local
docker compose --env-file .env.local up --build -d
```

Gra będzie dostępna pod `http://localhost:3000`. Kontener używa serwera Node.js 22 LTS i artefaktu `output: standalone` Next.js. Sekrety są przekazywane w czasie uruchomienia z `.env.local`, a nie wbudowywane do obrazu.

## Automatyzacja GitHub Actions

Workflow **Quality checks** uruchamia się przy pushu do `main`, pull requeście i ręcznie. Sprawdza ESLint, TypeScript, testy regresji silnika i testy jednostkowe, a następnie buduje produkcyjny obraz Docker. Przy pull requeście obraz jest tylko testowany. Po udanym pushu do `main` jest publikowany do GitHub Container Registry.

Obraz:
- `ghcr.io/piotrgozdziecki/gra-dedektyw-vol-2:main`
- `ghcr.io/piotrgozdziecki/gra-dedektyw-vol-2:sha-<commit>`

Workflow używa wbudowanego `GITHUB_TOKEN`. Nie wymaga tokenu zewnętrznego ani sekretów AI. Klucze AI, `APP_SECRET` i dane bazy są potrzebne dopiero procesowi uruchomionej aplikacji.

Aby pobrać gotowy obraz na serwerze z Dockerem:

```bash
docker pull ghcr.io/piotrgozdziecki/gra-dedektyw-vol-2:main
```

Pakiet GHCR może wymagać jednorazowego ustawienia widoczności **Public** w zakładce Packages, jeżeli ma być pobierany bez logowania.

## Ważne: GitHub Pages a silnik gry

Ta aplikacja nie jest projektem statycznym. Silnik wywołuje serwerowe endpointy, między innymi `/api/gm/*`, `/api/tts`, `/api/archive`, używa kluczy AI i może łączyć się z PostgreSQL. **GitHub Pages nie uruchamia kodu serwerowego Next.js ani endpointów POST**, więc nie jest właściwym hostingiem dla pełnej wersji gry. Samo opublikowanie katalogu HTML/JS nie uruchomi całego silnika.

Codespaces nadaje się do pracy i podglądu podczas działania środowiska. GHCR przechowuje gotowy obraz kontenera. Do stałego publicznego adresu potrzebny jest host obsługujący kontenery Docker — GitHub Actions i GitHub Pages nie są serwerem, na którym ten proces działa bez przerwy.

## Zmienne środowiskowe

| Zmienna | Zastosowanie |
| --- | --- |
| `APP_SECRET` | Wymagany, silny i stały klucz do AES-256-GCM. Generuj lokalnie przez `bun run secret:generate`. |
| `GEMINI_API_KEY` | Główny dostawca generowania spraw i lektora TTS. |
| `OPENAI_API_KEY` | Alternatywny dostawca / fallback AI. |
| `GEMINI_MODEL`, `OPENAI_MODEL` | Opcjonalne modele generowania. |
| `GEMINI_TTS_MODEL` | Opcjonalny model lektora AI. |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`, `DATABASE_ID` | Konfiguracja Firebase dla pokoi Multi. Wszystkie wartości muszą pochodzić z web-appki właściwego projektu gry. |
| `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` | Opcjonalne archiwum PostgreSQL. Wymagane razem. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Opcjonalny współdzielony rate limit dla zapytań AI. |

Zmiany `APP_SECRET` mogą uniemożliwić odszyfrowanie wcześniej zapisanych danych. Zachowuj ten sam klucz pomiędzy kolejnymi uruchomieniami tej samej instalacji i przechowuj go poza repozytorium.


### Firebase Multi — ważne przed włączeniem pokoi

Konfiguracja Firebase dołączona wcześniej do repozytorium wskazywała inny projekt. Została wyczyszczona, żeby gra nie zapisywała pokoi ani danych graczy w obcej bazie. **Nie wpisuj tutaj konfiguracji z innej aplikacji.**

Aby uruchomić Multi, pobierz konfigurację Web z projektu Firebase przeznaczonego dla tej gry. Pięć wartości z konfiguracji Web ustaw jako:
`NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`.
Identyfikator projektu gry (`NEXT_PUBLIC_FIREBASE_PROJECT_ID=gen-lang-client-0740045763`) i identyfikator dedykowanej bazy (`NEXT_PUBLIC_FIREBASE_DATABASE_ID=ai-studio-lobogame-62531563-a326-4b04-b2c9-73a20b56b9e3`) są już ustawione jako domyślne wartości projektu.

W Firebase włącz **Authentication → Anonymous**, włącz Google Authentication, jeśli ma działać logowanie Google, oraz opublikuj reguły z `firestore.rules`. Pięć wartości z konfiguracji Web ustaw:
- lokalnie w `.env.local` przed uruchomieniem;
- jako GitHub Actions repository secrets pod tymi samymi nazwami — są używane jako argumenty builda kontenera, ponieważ Next.js osadza zmienne `NEXT_PUBLIC_*` w kodzie przeglądarki.

W środowisku uruchomieniowym serwera ustaw komplet siedmiu zmiennych `NEXT_PUBLIC_FIREBASE_*`, aby endpoint diagnostyczny i obsługa Multi widziały tę samą konfigurację. Jeżeli zmienisz projekt lub bazę, zaktualizuj również domyślne wartości w `firebase-applet-config.json`, `Dockerfile` i `compose.yaml`.

To publiczna konfiguracja klienta Firebase, a nie hasło dostępu do serwera. Dostęp do danych kontrolują Firebase Security Rules. Bez kompletu konfiguracji klienta można uruchomić i testować grę solo; pokoje Multi pozostaną niedostępne.

## Lokalne kontrole jakości

Wymagany Node.js 22 LTS oraz Bun 1.x.

```bash
bun install --frozen-lockfile
bun run lint
bun run typecheck
bunx --package=tsx@4.20.6 tsx scripts/verify-engine.ts
bunx --package=tsx@4.20.6 tsx --test src/lib/*.test.ts
bun run build
```

## Architektura

- **Next.js App Router** — interfejs, serwer gry i endpointy API.
- **Three.js** — hybrydowa scena 3D: biurko śledczego i tablica dowodowa.
- **AI** — generowanie spraw, scen, zwrotów akcji i TTS po stronie serwera.
- **Firebase Firestore** — pokoje i stan multiplayer.
- **AES-256-GCM** — szyfrowanie rozwiązań i sekretów graczy.
- **PostgreSQL / Drizzle** — opcjonalne archiwum i ranking.
- **Web Audio / Web Speech** — dźwięk i lektor urządzenia.
