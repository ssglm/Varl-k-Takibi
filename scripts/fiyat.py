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
    semboller.update({"ALTINS1.IS": "ALTIN.S1", "USDTRY=X": "USD", "EURTRY=X": "EUR", "GC=F": "_ONS"})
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
    ons, usd = sonuc.pop("_ONS", None), sonuc.get("USD")
    if ons and usd:
        sonuc["GRAM"] = {"f": round(ons["f"] * usd["f"] / 31.1035, 2), "t": ons["t"], "k": "Ons × dolar (hesaplanan)"}
        sonuc["CEYREK"] = {"f": round(sonuc["GRAM"]["f"] * 1.6065, 2), "t": ons["t"], "k": "Gram × 1,6065 (hesaplanan)"}
    log("Yahoo:", len(sonuc), "fiyat")
    return sonuc


def tefas():
    from tefas import Crawler

    fonlar = [s.strip() for s in (KOK / "scripts" / "fonlar.txt").read_text().split() if s.strip()]
    bas = (datetime.now(TR) - timedelta(days=10)).strftime("%Y-%m-%d")
    c = Crawler()
    sonuc = {}
    for kod in fonlar:
        for tur in ("YAT", "EMK"):
            try:
                df = c.fetch(start=bas, name=kod, kind=tur, columns=["code", "date", "price"])
            except Exception as e:  # noqa: BLE001
                log("TEFAS", kod, tur, "hata:", e)
                continue
            if df is None or df.empty:
                continue
            df = df.dropna(subset=["price"]).sort_values("date")
            if df.empty:
                continue
            son = df.iloc[-1]
            sonuc[kod] = {"f": float(son["price"]), "t": str(son["date"])[:10], "k": "TEFAS"}
            break
        time.sleep(0.3)
    log("TEFAS:", len(sonuc), "fon /", len(fonlar))
    return sonuc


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


if __name__ == "__main__":
    main()
