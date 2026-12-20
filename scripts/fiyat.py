"""Günlük kapanış fiyatlarını çekip web/fiyatlar.json dosyasına yazar.

Kaynaklar (gayriresmî, ücretsiz): Yahoo Finans (BIST hisseleri, kur, ons altın)
ve TEFAS (yatırım ve emeklilik fonları). Bir kaynak çalışmazsa önceki
yayındaki fiyatlar korunur.
"""
import json
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
CIKTI = KOK / "web" / "fiyatlar.json"
ONCEKI_URL = sys.argv[1] if len(sys.argv) > 1 else ""
TR = timezone(timedelta(hours=3))
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"


def log(*a):
    print(*a, flush=True)


def onceki():
    if not ONCEKI_URL:
        return {}
    try:
        req = urllib.request.Request(ONCEKI_URL + "?t=" + str(int(time.time())), headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.load(r).get("fiyatlar", {})
    except Exception as e:  # noqa: BLE001
        log("Önceki fiyatlar alınamadı:", e)
        return {}


def yahoo():
    import yfinance as yf

    hisseler = [s.strip() for s in (KOK / "scripts" / "hisseler.txt").read_text().split() if s.strip()]
    semboller = {f"{h}.IS": h for h in hisseler}
    semboller.update({"ALTINS1.IS": "ALTIN.S1", "ALTIN.IS": "_ALTIN2", "ALTINS.IS": "_ALTIN3", "USDTRY=X": "USD", "EURTRY=X": "EUR", "GBPTRY=X": "GBP", "GC=F": "_ONS"})
    df = yf.download(list(semboller), period="7d", interval="1d", group_by="ticker",
                     auto_adjust=False, progress=False, threads=True)
    sonuc = {}
    for sym, kod in semboller.items():
        try:
            seri = df[sym]["Close"].dropna()
            if seri.empty:
                continue
            sonuc[kod] = {"f": round(float(seri.iloc[-1]), 4), "t": seri.index[-1].strftime("%Y-%m-%d"), "k": "Yahoo"}
        except Exception:  # noqa: BLE001
            continue
    for alt in ("_ALTIN2", "_ALTIN3"):
        v = sonuc.pop(alt, None)
        if v and "ALTIN.S1" not in sonuc:
            sonuc["ALTIN.S1"] = v
            log("Altın sertifikası kaynağı:", alt)
    ons, usd = sonuc.pop("_ONS", None), sonuc.get("USD")
    if ons and usd:
        sonuc["GRAM"] = {"f": round(ons["f"] * usd["f"] / 31.1035, 2), "t": ons["t"], "k": "Ons × dolar (hesaplanan)"}
        sonuc["CEYREK"] = {"f": round(sonuc["GRAM"]["f"] * 1.6065, 2), "t": ons["t"], "k": "Gram × 1,6065 (hesaplanan)"}
    log("Yahoo:", len(sonuc), "fiyat")
    return sonuc


def tefas():
    from tefas import Crawler

    fonlar = [s.strip() for s in (KOK / "scripts" / "fonlar.txt").read_text().split() if s.strip()]
    simdi = datetime.now(TR)
    bas = (simdi - timedelta(days=10)).strftime("%Y-%m-%d")
    bit = simdi.strftime("%Y-%m-%d")
    c = Crawler()
    sonuc = {}
    for kod in fonlar:
        for tur in ("YAT", "EMK"):
            df = None
            for deneme in range(3):
                try:
                    df = c.fetch(start=bas, end=bit, name=kod, kind=tur, columns=["code", "date", "price"])
                    break
                except Exception as e:  # noqa: BLE001
                    log("TEFAS", kod, tur, "deneme", deneme + 1, "hata:", e)
                    time.sleep(5 * (deneme + 1))
            if df is None or df.empty:
                continue
            df = df.dropna(subset=["price"]).sort_values("date")
            if df.empty:
                continue
            son = df.iloc[-1]
            sonuc[kod] = {"f": float(son["price"]), "t": str(son["date"])[:10], "k": "TEFAS"}
            break
        time.sleep(1.5)
    log("TEFAS:", len(sonuc), "fon /", len(fonlar))
    return sonuc


def gecmis(onceki_url):
    """Karşılaştırma için uzun dönem günlük kapanışlar: dolar, gram altın, BIST 100, TUPRS."""
    import yfinance as yf

    hedef = KOK / "web" / "gecmis.json"
    try:
        df = yf.download(["USDTRY=X", "EURTRY=X", "GBPTRY=X", "GC=F", "XU100.IS", "TUPRS.IS"], period="15y", interval="1d",
                         group_by="ticker", auto_adjust=False, progress=False, threads=True)
        seri = {}
        for sym, kod in (("USDTRY=X", "USD"), ("EURTRY=X", "EUR"), ("GBPTRY=X", "GBP"), ("XU100.IS", "XU100"), ("TUPRS.IS", "TUPRS"), ("GC=F", "_ONS")):
            try:
                s_ = df[sym]["Close"].dropna()
            except Exception:  # noqa: BLE001
                if kod in ("EUR", "GBP"):
                    continue
                raise
            seri[kod] = {d.strftime("%Y-%m-%d"): float(v) for d, v in s_.items()}
        usd, ons = seri["USD"], seri.pop("_ONS")
        gram, son_usd = {}, None
        for d in sorted(set(usd) | set(ons)):
            son_usd = usd.get(d, son_usd)
            if d in ons and son_usd:
                gram[d] = ons[d] * son_usd / 31.1035
        seri["GRAM"] = gram
        out = {}
        for kod, m in seri.items():
            ks = sorted(m)
            if len(ks) < 100:
                if kod in ("EUR", "GBP"):
                    continue
                raise RuntimeError(f"{kod} için yetersiz veri")
            out[kod] = {"t": ks, "f": [round(m[k], 4) for k in ks]}
        hedef.write_text(json.dumps({"guncel": datetime.now(TR).isoformat(timespec="minutes"), "seri": out},
                                    separators=(",", ":")))
        log("Geçmiş:", {k: len(v["t"]) for k, v in out.items()})
    except Exception as e:  # noqa: BLE001
        log("Geçmiş alınamadı, önceki korunuyor:", e)
        if onceki_url:
            try:
                u = onceki_url.rsplit("/", 1)[0] + "/gecmis.json"
                with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=30) as r:
                    hedef.write_bytes(r.read())
            except Exception as e2:  # noqa: BLE001
                log("Önceki geçmiş de alınamadı:", e2)


def main():
    fiyatlar = onceki()
    for ad, fn in (("Yahoo", yahoo), ("TEFAS", tefas)):
        try:
            yeni = fn()
            for kod, v in yeni.items():
                if kod not in fiyatlar or fiyatlar[kod]["t"] <= v["t"]:
                    fiyatlar[kod] = v
        except Exception as e:  # noqa: BLE001
            log(ad, "hatası:", e)
    CIKTI.write_text(json.dumps({"guncel": datetime.now(TR).isoformat(timespec="minutes"), "fiyatlar": fiyatlar},
                                ensure_ascii=False, separators=(",", ":")))
    log("Toplam:", len(fiyatlar), "fiyat →", CIKTI)
    gecmis(ONCEKI_URL)


if __name__ == "__main__":
    main()
