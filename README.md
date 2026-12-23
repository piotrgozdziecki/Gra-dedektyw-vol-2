# LOBO — Tajne Akta Neo-Noir

Polska gra śledcza i imprezowa dla 1–12 graczy. Projekt korzysta z **Next.js App Router**, **Three.js**, **Gemini / OpenAI**, Firebase Firestore, Web Audio / Web Speech oraz opcjonalnego PostgreSQL.

## Jak uruchamiać projekt na GitHubie

Repozytorium jest przygotowane pod dwa środowiska GitHub:

1. **GitHub Codespaces** — pełne środowisko developerskie do uruchomienia gry i testowania jej w przeglądarce.
2. **GitHub Actions + GitHub Container Registry (GHCR)** — automatyczne testy i budowanie obrazu kontenera z pełnym serwerowym silnikiem Next.js.

### GitHub Codespaces

1. Otwórz repozytorium i wybierz **Code → Codespaces → Create codespace on main**.
2. Po utworzeniu środowiska doinstaluj zależności, jeśli nie zrobiły się automatycznie:
   ```bash
   bun install --frozen-lockfile
   ```
3. Utwórz lokalny plik środowiskowy i wygeneruj klucz szyfrujący:
   ```bash
   cp .env.example .env.local
   bun run secret:generate
   ```
4. Wpisz do `.env.local` przynajmniej `GEMINI_API_KEY` albo `OPENAI_API_KEY`, aby włączyć generowanie spraw przez AI. `APP_SECRET` jest wymagany do szyfrowania tajnych danych sprawy.
5. Uruchom aplikację:
   ```bash
   bun run dev -- --hostname 0.0.0.0
   ```
6. Otwórz port **3000** w panelu Ports w Codespaces.

Plik `.env.local` pozostaje w danym Codespace i jest ignorowany przez Git. Nie wklejaj kluczy do kodu, README, issue ani commitów.

## Uruchomienie jako kontener

W środowisku z Docker Engine i Docker Compose v2:

```bash
cp .env.example .env.local
bun run secret:generate
# uzupełnij klucze w .env.local
docker compose up --build -d
```

Gra będzie dostępna pod `http://localhost:3000`. Kontener używa serwera Node.js 24 i artefaktu `output: standalone` Next.js. Sekrety są przekazywane w czasie uruchomienia z `.env.local`, a nie wbudowywane do obrazu.

## Automatyzacja GitHub Actions

- **Quality checks** uruchamiają się przy pushu do `main`, pull requeście i ręcznie. Sprawdzają ESLint, TypeScript, testy regresji silnika, testy jednostkowe i produkcyjny build.
- **Build game runtime image** uruchamia się po pomyślnym przejściu Quality checks na `main` i publikuje kontener do GitHub Container Registry.
- Obraz: `ghcr.io/piotrgozdziecki/gra-dedektyw-vol-2:main` oraz tag z SHA commita.

Do samego budowania i publikowania obrazu workflow używa wbudowanego `GITHUB_TOKEN`. Nie wymaga tokenu zewnętrznego ani sekretów AI. Klucze AI, `APP_SECRET` i dane bazy są potrzebne dopiero procesowi uruchomionej aplikacji.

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
| `NEXT_PUBLIC_FIREBASE_*` | Konfiguracja klienta Firebase dla pokoi sieciowych. W Firebase włącz Anonymous Authentication i opublikuj `firestore.rules`. |
| `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` | Opcjonalne archiwum PostgreSQL. Wymagane razem. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Opcjonalny współdzielony rate limit dla zapytań AI. |

Zmiany `APP_SECRET` mogą uniemożliwić odszyfrowanie wcześniej zapisanych danych. Zachowuj ten sam klucz pomiędzy kolejnymi uruchomieniami tej samej instalacji i przechowuj go poza repozytorium.

## Lokalne kontrole jakości

Wymagany Node.js 24.x oraz Bun 1.x.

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
