// Varlık takibi: ekran görüntüsü okuma, fiyat bulma ve bilanço puanı.
// Anthropic anahtarı yalnızca burada, sunucuda durur.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const MODEL = Deno.env.get("AI_MODEL") ?? "claude-sonnet-5-5";
const GUNLUK = Number(Deno.env.get("AI_GUNLUK_LIMIT") ?? "60");
const KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const bugun = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

type Part = Record<string, unknown>;

async function claude(content: Part[], aramaSayisi = 0, maxTokens = 3000) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      messages: [{ role: "user", content }],
      ...(aramaSayisi ? { tools: [{ type: "web_search_20250305", name: "web_search", max_uses: aramaSayisi }] } : {}),
    }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message ?? `Anthropic hatası ${r.status}`);
  const blocks = (d.content ?? []) as Part[];
  const text = blocks.filter((c) => c.type === "text").map((c) => c.text as string).join("\n");
  const kaynaklar: string[] = [];
  for (const c of blocks) {
    if (c.type === "web_search_tool_result" && Array.isArray(c.content)) {
      for (const x of c.content as Part[]) if (typeof x.url === "string") kaynaklar.push(x.url);
    }
  }
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("Yapay zekâ yanıtı okunamadı"); }
  return { value, kaynaklar: [...new Set(kaynaklar)].filter((u) => u.startsWith("https://")).slice(0, 8) };
}

const okuPrompt = `Bu ekran görüntüleri bir yatırım uygulamasının (ör. Midas, BES, banka) portföy ekranından. Görünen her varlık satırını oku. Türkçe sayı biçimini (1.234,56) sayıya çevir. Bir satır iki görüntüde de görünüyorsa bir kez yaz. Yarısı kesik, okunamayan satırları atla.
Bölüm başlığının sağında "T" görünüyorsa kâr/zarar toplamdır, "G" görünüyorsa günlüktür.
Sadece şu JSON'u döndür, başka metin yazma:
{"satirlar":[{"ad":"THYAO","bolum":"BIST hisseleri","deger":59580.00,"fiyat":331.00,"kz":8590.01,"kzTuru":"T"}],"toplam":588206.85}
fiyat: adın altında görünen birim fiyat, yoksa null. kz: kâr/zarar tutarı (zarar eksi), yoksa null. kzTuru: "T", "G" ya da null. toplam: en üstteki toplam, yoksa null.`;

const fiyatPrompt = (kodlar: string[]) => `Bugün ${bugun()}. Şu kodların en güncel Türk lirası fiyatını web'de bul: ${kodlar.join(", ")}.
Kurallar: Borsa İstanbul hisse ve sertifika kodları için son işlem/kapanış fiyatı. TEFAS fon kodları (3 harf) için son açıklanan pay fiyatı. GRAM = gram altın alış fiyatı. CEYREK = çeyrek altın alış. USD, EUR = TL karşılığı. Emin olamadığın kodu listeye koyma, uydurma.
Sadece JSON döndür: {"fiyatlar":[{"kod":"THYAO","fiyat":331.0,"tarih":"2026-12-19","kaynak":"https://..."}]}`;

const puanPrompt = (kod: string, olcek: string, referans: string) =>
  olcek === "altin"
    ? `Bugün ${bugun()}. ${kod} (Borsa İstanbul'da işlem gören altın sertifikası) için web'de güncel fiyatını, gram altın fiyatını ve son bir yılda gram altının değişimini ara, Türkiye'nin son yıllık enflasyonunu bul.
Şu ölçekle 100 üzerinden puanla: gram altına göre prim 40 (prim ne kadar düşükse o kadar yüksek; %0 prim 40, %10 prim yaklaşık 25), reel getiri 20 (gram altının yıllık getirisi eksi enflasyon), maliyet ve likidite 20, portföyde çeşitlendirme katkısı 20.
Sadece JSON: {"puan":64,"karlilik":25,"buyume":6,"borc":17,"degerleme":16,"donem":"${bugun()}","not":"tek cümle Türkçe gerekçe","kaynaklar":["https://..."]}`
    : `Bugün ${bugun()}. Borsa İstanbul hissesi ${kod} için en son açıklanan bilanço dönemini (ör. 2026/9 ya da yıl sonu) ve güncel fiyatı web'de ara.
Şu yöntemle 100 üzerinden puanla: kârlılık 30 (özkaynak kârlılığı ve marjlar; kârın büyük kısmı parasal kazanç veya değerleme artışından geliyorsa düşük ver), büyüme 25 (yıllık net kâr ve FAVÖK değişimi; enflasyonun altındaysa düşük), borç ve sermaye 25 (net borç/FAVÖK; banka ve sigortada sermaye yeterliliği ve aktif kalitesi), değerleme 20 (güncel fiyatla F/K, PD/DD, FD/FAVÖK).
Tutarlılık için aynı yöntemle verilmiş referans puanlar: ${referans || "yok"}.
Sadece JSON: {"ad":"şirket adı","puan":67,"karlilik":20,"buyume":12,"borc":20,"degerleme":15,"donem":"2026/9","fk":4.8,"pddd":0.96,"netKarDegisim":-23,"not":"tek cümle Türkçe gerekçe","kaynaklar":["https://..."]}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST gerekli" }, 405);
  try {
    if (!KEY) return json({ error: "Yapay zekâ anahtarı tanımlı değil" }, 500);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const tok = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u } = await admin.auth.getUser(tok);
    const email = u?.user?.email?.toLowerCase();
    if (!email) return json({ error: "Giriş gerekli" }, 401);
    const { data: izin } = await admin.from("izinli").select("email").eq("email", email).maybeSingle();
    if (!izin) return json({ error: "Bu hesabın yetkisi yok" }, 403);

    const gun = new Date(); gun.setHours(gun.getHours() - 24);
    const { count } = await admin.from("ai_log").select("id", { count: "exact", head: true }).gte("at", gun.toISOString());
    if ((count ?? 0) >= GUNLUK) return json({ error: `Günlük sınır doldu (${GUNLUK} işlem). Yarın tekrar dene.` }, 429);

    const b = await req.json();
    let sonuc;
    if (b.islem === "oku") {
      const gorseller = (Array.isArray(b.gorseller) ? b.gorseller : []).slice(0, 6);
      if (!gorseller.length) return json({ error: "Görsel yok" }, 400);
      const content: Part[] = gorseller.map((g: { tip: string; veri: string }) => ({
        type: "image",
        source: { type: "base64", media_type: /^image\/(jpeg|png|webp|gif)$/.test(g.tip) ? g.tip : "image/jpeg", data: String(g.veri) },
      }));
      content.push({ type: "text", text: okuPrompt });
      sonuc = await claude(content, 0, 4000);
    } else if (b.islem === "fiyat") {
      const kodlar = [...new Set((b.kodlar ?? []).map((k: string) => String(k).toUpperCase().replace(/[^A-Z0-9.]/g, "")))]
        .filter(Boolean).slice(0, 40) as string[];
      if (!kodlar.length) return json({ error: "Kod yok" }, 400);
      sonuc = await claude([{ type: "text", text: fiyatPrompt(kodlar) }], 8, 4000);
    } else if (b.islem === "puan") {
      const kod = String(b.kod ?? "").toUpperCase().replace(/[^A-Z0-9.]/g, "").slice(0, 12);
      if (!kod) return json({ error: "Kod yok" }, 400);
      const ref = String(b.referans ?? "").replace(/[^A-Z0-9., ]/g, "").slice(0, 600);
      sonuc = await claude([{ type: "text", text: puanPrompt(kod, b.olcek === "altin" ? "altin" : "hisse", ref) }], 6, 3000);
    } else return json({ error: "Bilinmeyen işlem" }, 400);

    await admin.from("ai_log").insert({ email, islem: b.islem });
    return json(sonuc);
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
