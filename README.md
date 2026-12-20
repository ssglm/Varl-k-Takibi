# Varlık takibi

Kişisel varlık ve portföy takibi. Telefonda ana ekrana eklenen bir web uygulaması (PWA).

- `web/` – uygulama (GitHub Pages'te yayınlanır)
- `supabase/sema.sql` – veritabanı tabloları ve erişim kuralları (yalnızca izinli e-postalar)
- `supabase/functions/ai` – ekran görüntüsü okuma, fiyat ve puan (Anthropic API, anahtar sunucuda)
- `.github/workflows/kurulum.yml` – her `main` güncellemesinde her şeyi kurar ve yayınlar

Depoda hiçbir kişisel veri, e-posta ya da anahtar yoktur. Hepsi GitHub Secrets ve Supabase'de durur.

## Gerekli GitHub Secrets

| Ad | Nereden |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | supabase.com → Account → Access Tokens |
| `SUPABASE_PROJECT_REF` | Proje adresindeki kod (`https://<REF>.supabase.co`) |
| `ANTHROPIC_API_KEY` | console.anthropic.com → API Keys |
| `IZINLI_EPOSTALAR` | Giriş yapabilecek e-postalar, virgülle |

Pages: Settings → Pages → Source: **GitHub Actions**.
