import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ENV_LOCAL_PATH = path.resolve(process.cwd(), '.env.local');
const ENV_EXAMPLE_PATH = path.resolve(process.cwd(), '.env.example');

const PLACEHOLDER_RE = /^(|replace_with_.*|my_.*|ci-only.*|changeme|secret|test)$/i;

export function isStrongAppSecret(value: string | undefined): boolean {
  const trimmed = (value ?? '').trim();
  if (trimmed.length < 32) return false;
  if (PLACEHOLDER_RE.test(trimmed)) return false;
  return true;
}

export function generateAppSecretToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

function readEnvFile(filePath: string): string {
  if (!fs.existsSync(filePath)) return '';
  return fs.readFileSync(filePath, 'utf8');
}

function extractEnvValue(content: string, key: string): string {
  const match = content.match(new RegExp(`^${key}\\s*=\\s*(.*)$`, 'm'));
  if (!match) return '';
  return match[1].trim().replace(/^["']|["']$/g, '');
}

function upsertEnvValue(content: string, key: string, value: string): string {
  const line = `${key}="${value}"`;
  const re = new RegExp(`^${key}\\s*=.*$`, 'm');
  if (re.test(content)) {
    return content.replace(re, line);
  }
  const base = content.length > 0 ? content : readEnvFile(ENV_EXAMPLE_PATH);
  if (re.test(base)) {
    return base.replace(re, line);
  }
  const suffix = base.endsWith('\n') || base.length === 0 ? '' : '\n';
  return `${base}${suffix}${line}\n`;
}

function main() {
  const args = new Set(process.argv.slice(2));
  const checkOnly = args.has('--check');
  const forceRotate = args.has('--rotate');

  const existingContent = readEnvFile(ENV_LOCAL_PATH);
  const existingSecret = extractEnvValue(existingContent, 'APP_SECRET');

  if (checkOnly) {
    if (isStrongAppSecret(existingSecret)) {
      console.log('OK: .env.local zawiera silny APP_SECRET (>= 32 znaków).');
      process.exit(0);
    }
    console.error('BŁĄD: Brak silnego APP_SECRET w .env.local. Uruchom: bun run secret:generate');
    process.exit(1);
  }

  let activeSecret = existingSecret;
  if (!isStrongAppSecret(activeSecret) || forceRotate) {
    activeSecret = generateAppSecretToken();
    const updated = upsertEnvValue(existingContent, 'APP_SECRET', activeSecret);
    fs.writeFileSync(ENV_LOCAL_PATH, updated, { encoding: 'utf8', mode: 0o600 });
    console.log('Zapisano nowy 256-bitowy APP_SECRET w .env.local (plik ignorowany przez Git).');
  } else {
    console.log('Istniejący APP_SECRET jest już silny. Użyj --rotate, aby go zmienić.');
  }

  console.log('\nKonfiguracja środowiska uruchomieniowego:');
  console.log('1. Uzupełnij w .env.local GEMINI_API_KEY albo OPENAI_API_KEY, aby włączyć generowanie spraw AI.');
  console.log('2. Ten sam APP_SECRET zachowuj pomiędzy kolejnymi uruchomieniami tej instalacji.');
  console.log('3. .env.local nie jest śledzony przez Git — nie kopiuj kluczy do kodu ani commitów.');
  console.log('4. Docker Compose wczytuje zmienne z .env.local przy uruchomieniu kontenera.');
}

const entryFile = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entryFile && entryFile === fileURLToPath(import.meta.url)) {
  main();
}
