# Web launch checklist (yours to do)

Pixi never touches your accounts, keys or live sites, so these are the steps only you can do.

## 1. Netlify environment variables (site `pixicam`)
Set these, then redeploy. Without them the live counters, the APK button and cloud backup stay hidden.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_PIXI_STATS_URL` | `https://htgrkrlddcsikxvhyogg.supabase.co` |
| `NEXT_PUBLIC_PIXI_STATS_KEY` | the project's **publishable** (anon) key, from Supabase → Project Settings → API |
| `NEXT_PUBLIC_PIXI_APK` | `/downloads/pixi.apk` (redirects to the newest GitHub Release, see `netlify.toml`) |

Build command stays `PIXI_TARGET=web npm run build`. Only the **web** build reads the Supabase variables; the Android build ignores them.

## 2. Supabase (project `creatorloop`, schema `pixi_site`)
Already applied: `supabase/pixi_site.sql` (counters) and `supabase/pixi_vault.sql` (cloud backup).
- Pixi does **not** use Supabase Auth. creatorloop has a trigger on `auth.users` that creates a creatorloop profile for every new sign-up, so Pixi users must never sign up through Auth.
- Cloud backup caps (edit in `pixi_vault.sql`, then re-apply): 60 photos / 40 MB per vault, 150 new vaults a day, 150 MB of photos in total. When the total cap is hit, uploads answer "busy" and creatorloop is protected.
- Watch size: `select pg_size_pretty(sum(bytes)) from pixi_site.vault_photos;`
- To remove everything Pixi stored: `drop schema pixi_site cascade;` and drop the `pixi_*` functions in `public`.

## 3. Android
- Back up `android/keystore.properties` and `android/app/pixi-release.jks` somewhere safe. A new key can't update installed apps.
- Install the newest release's `pixi.apk` (GitHub → Releases) on the CMF Phone 2 Pro and check: flip, 144Hz smoothness, Wide/Tele, shutter sound.

## 4. Credits
- Verify the Unsplash photographer names and IDs (they were inferred from filenames).
