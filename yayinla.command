#!/bin/bash
# Çift tıkla: bu klasördeki oyunu olduğu gibi GitHub'a gönderir (Dropbox'taki hâli = GitHub'daki hâli).
# Bütün oyunlarda aynı dosyadır; yalnız aşağıdaki üç satır oyuna göre değişir. Gönderilmeyecek dosyalar .gitignore'da yazar.
DEPO='goktugkarpat/feza-futbol'
AD='Feza Futbol'
ON_ADIM='python3 tools/sw_uret.py'

cd "$(dirname "$0")" || exit 1
URL="https://github.com/$DEPO.git"
dur() { echo "$1"; sleep 5; exit 1; }
command -v git >/dev/null 2>&1 || dur "git kurulu değil."
command -v gh >/dev/null 2>&1 || dur "GitHub programı (gh) kurulu değil. Kurup 'gh auth login' ile giriş yapın."
if [ -n "$ON_ADIM" ]; then
  eval "$ON_ADIM" || dur "Hazırlık adımı başarısız oldu ($ON_ADIM). Gönderim durdu."
fi
[ -d .git ] || git init -q -b main
git config user.name "goktugkarpat"
git config user.email "goktugkarpat@users.noreply.github.com"
if git remote get-url origin >/dev/null 2>&1; then
  [ "$(git remote get-url origin)" = "$URL" ] || dur "Gönderim durduruldu: bu klasör başka bir depoya bağlı."
elif gh repo view "$DEPO" >/dev/null 2>&1; then
  git remote add origin "$URL" && git fetch -q origin && git reset -q origin/main
fi
[ "$(git branch --show-current)" = main ] || dur "Bu klasör main dalında değil."
git add -A
git update-index --chmod=+x yayinla.command 2>/dev/null
if git diff --cached --quiet; then
  echo "Yeni değişiklik yok."
else
  git commit -q -m "$AD: güncelleme $(date '+%Y-%m-%d %H:%M')" \
    -m "$(printf 'Co-authored-by: Codex <codex@openai.com>\nCo-Authored-By: Claude <noreply@anthropic.com>')" \
    && echo "Değişiklikler kaydedildi."
fi
if git remote get-url origin >/dev/null 2>&1; then
  git push -q -u origin main || dur "Gönderilemedi. İnternet bağlantısını ve 'gh auth login' girişini kontrol edin."
else
  gh repo create "$DEPO" --public --source . --remote origin --push || dur "Depo oluşturulamadı. 'gh auth login' girişini kontrol edin."
fi
gh api "repos/$DEPO/pages" >/dev/null 2>&1 || gh api -X POST "repos/$DEPO/pages" -f 'source[branch]=main' -f 'source[path]=/' >/dev/null 2>&1
echo "Tamam! GitHub güncellendi: https://goktugkarpat.github.io/${DEPO#*/}/"
echo "(Sitenin yenilenmesi birkaç dakika sürebilir.)"
sleep 4
