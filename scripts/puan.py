"""Haftalık otomatik bilanço puanı.

Yöntem (100 üzerinden): kârlılık 30, büyüme 25, borç/sermaye 25, değerleme 20.
Banka ve sigorta şirketleri için ayrı formül. Büyüme enflasyondan arındırılır (TÜİK yıllık).
Veri: Yahoo Finance çeyreklik gelir tablosu ve bilanço. Çıktı: web/puanlar.json
"""
import datetime as dt
import json
import sys
import time
import urllib.request
from pathlib import Path

import yfinance as yf

KOK = Path(__file__).resolve().parent.parent
CIKTI = KOK / "web" / "puanlar.json"
BANKA = {"AKBNK", "GARAN", "YKBNK", "ISCTR", "HALKB", "VAKBN", "TSKB", "SKBNK", "ALBRK", "QNBTR", "ICBCT", "KLNMA"}
SIGORTA = {"ANHYT", "ANSGR", "AKGRT", "TURSG", "AGESA", "RAYSG", "GUSGR"}
ARACI = {"ISMEN", "GEDIK", "INFO", "OYYAT", "GLBMD"}
KUR = {"TRY": 1.0}
PARA_YEDEK = {"THYAO": "USD", "PGSUS": "EUR", "TAVHL": "EUR"}  # info alınamazsa


def yz(x):
    return ("−" if x < 0 else "") + f"%{abs(x)*100:.0f}"


def ara(x, a, b, p_a, p_b):
    """x, a'da p_a puan, b'de p_b puan; arası doğrusal, dışı sınırda."""
    if x is None:
        return None
    t = (x - a) / (b - a)
    t = max(0.0, min(1.0, t))
    return p_a + (p_b - p_a) * t


def kalem(df, adlar, n=None):
    for ad in adlar:
        if ad in df.index:
            s = df.loc[ad]
            s = s[s.notna()]
            if len(s):
                return s if n is None else s.iloc[:n]
    return None


def enflasyon():
    try:
        d = json.loads((KOK / "web" / "enflasyon.json").read_text())
        tuik = d["tuik"]
        ay = sorted(tuik)[-12:]
        k = 1.0
        for a in ay:
            k *= 1 + tuik[a] / 100
        return k - 1, d["son"]
    except Exception:  # noqa: BLE001
        return 0.30, None


def donem(ts):
    return f"{ts.year}/{ts.month}"


def puanla(kod, enf):
    t = yf.Ticker(kod + ".IS")
    try:
        info = t.info or {}
    except Exception:  # noqa: BLE001
        info = {}
    para = info.get("financialCurrency") or PARA_YEDEK.get(kod, "TRY")
    kur = KUR.get(para)
    if kur is None:
        return None
    enf_k = enf if para == "TRY" else 0.0
    gt, bl = t.quarterly_income_stmt, t.quarterly_balance_sheet
    if gt is None or gt.empty or bl is None or bl.empty:
        return None
    ni = kalem(gt, ["Net Income Common Stockholders", "Net Income"])
    if ni is None or len(ni) < 4:
        return None
    son = ni.index[0]
    ttm = float(ni.iloc[:4].sum())
    # büyüme: son 2 çeyrek, geçen yılın aynı 2 çeyreğine göre (yoksa son çeyrek)
    def yoy(s):
        if s is None:
            return None
        idx = list(s.index)
        pairs = []
        for d in idx[:2]:
            eski = [e for e in idx if abs((d - e).days - 365) <= 20]
            if eski:
                pairs.append((float(s[d]), float(s[eski[0]])))
        if not pairs:
            return None
        yeni, eski = sum(p[0] for p in pairs), sum(p[1] for p in pairs)
        if eski <= 0:
            return 1.0 if yeni > 0 else (-1.0 if yeni < eski else None)
        nominal = yeni / eski - 1
        return (1 + nominal) / (1 + enf_k) - 1

    g_ni = yoy(ni)
    oz = kalem(bl, ["Common Stock Equity", "Stockholders Equity", "Total Equity Gross Minority Interest"])
    oz = float(oz.iloc[0]) if oz is not None else None
    pd_ = info.get("marketCap")
    if not pd_:
        # hisse sayısı = son çeyrek net kâr / hisse başı kâr; piyasa değeri = fiyat × hisse
        eps = kalem(gt, ["Basic EPS", "Diluted EPS"])
        adet = None
        if eps is not None:
            for d in eps.index[:4]:
                if d in ni.index and abs(float(eps[d])) > 1e-9:
                    adet = abs(float(ni[d]) / float(eps[d]))
                    break
        try:
            h = t.history(period="7d")["Close"].dropna()
            fiyat = float(h.iloc[-1]) if len(h) else None
        except Exception:  # noqa: BLE001
            fiyat = None
        pd_ = fiyat * adet if fiyat and adet else None
    pd_ = float(pd_) / kur if pd_ else None  # finansal tablo para birimine çevir
    fk = pd_ / ttm if pd_ and ttm > 0 else None
    pddd = pd_ / oz if pd_ and oz and oz > 0 else None
    roe = ttm / oz if oz and oz > 0 else None
    notlar = []
    uyari = []
    kalite = None
    fin = kod in BANKA or kod in SIGORTA or kod in ARACI
    if fin:
        varlik = kalem(bl, ["Total Assets"])
        varlik = float(varlik.iloc[0]) if varlik is not None else None
        sermaye = oz / varlik if oz and varlik else None
        k_ = ara(roe, 0, 0.35, 0, 30)
        b_ = ara(g_ni, -0.3, 0.3, 0, 25)
        if kod in BANKA:
            s_ = ara(sermaye, 0.06, 0.12, 0, 25)
        elif kod in ARACI:
            s_ = ara(sermaye, 0.10, 0.35, 0, 25)
        else:
            s_ = 15.0  # sigorta/emeklilik: bilançoda fon varlıkları olduğu için oran anlamlı değil, nötr
        d_ = (ara(fk, 4, 15, 10, 0) if fk else 0) + (ara(pddd, 0.8, 2.5, 10, 0) if pddd else 0)
        if roe is not None:
            notlar.append("özkaynak kârlılığı " + yz(roe).replace(".", ","))
        if sermaye is not None and kod not in SIGORTA:
            notlar.append(f"özkaynak/aktif %{sermaye*100:.1f}".replace(".", ","))
    else:
        gelir = kalem(gt, ["Total Revenue", "Operating Revenue"])
        g_gel = yoy(gelir)
        gelir_ttm = float(gelir.iloc[:4].sum()) if gelir is not None and len(gelir) >= 4 else None
        favok = kalem(gt, ["EBITDA", "Normalized EBITDA", "EBIT", "Operating Income"])
        favok_ttm = float(favok.iloc[:4].sum()) if favok is not None and len(favok) >= 4 else None
        borc = kalem(bl, ["Total Debt"])
        borc = float(borc.iloc[0]) if borc is not None else 0.0
        nakit = kalem(bl, ["Cash Cash Equivalents And Short Term Investments", "Cash And Cash Equivalents"])
        nakit = float(nakit.iloc[0]) if nakit is not None else 0.0
        net_borc = borc - nakit
        marj = ttm / gelir_ttm if gelir_ttm and gelir_ttm > 0 else None
        k_ = (ara(marj, 0, 0.15, 0, 15) or 0) + (ara(roe, 0, 0.30, 0, 15) or 0)
        b_ = (ara(g_ni, -0.3, 0.3, 0, 15) or 0) + (ara(g_gel, -0.2, 0.2, 0, 10) or 0)
        if net_borc <= 0:
            s_ = 25.0
            nb = None
        elif favok_ttm and favok_ttm > 0:
            nb = net_borc / favok_ttm
            s_ = ara(nb, 0, 4, 25, 0)
        else:
            nb = None
            s_ = 0.0
        d_ = (ara(fk, 5, 25, 12, 0) if fk else 0) + (ara(pddd, 0.8, 4, 8, 0) if pddd else 0)
        # kâr kalitesi: faaliyetlerden nakit akışı / net kâr (son 12 ay)
        try:
            nk = kalem(t.quarterly_cashflow, ["Operating Cash Flow", "Cash Flow From Continuing Operating Activities"])
            if nk is not None and len(nk) >= 4 and ttm > 0:
                kalite = float(nk.iloc[:4].sum()) / ttm
        except Exception:  # noqa: BLE001
            kalite = None
        if kalite is not None and ttm > 0:
            if kalite <= 0:
                k_, b_ = (k_ or 0) * 0.5, (b_ or 0) * 0.5
                d_ = ara(pddd, 0.8, 4, 8, 0) if pddd else 0  # kâr güvenilmez, F/K'yı sayma
                uyari.append("Kâr nakde dönmüyor: faaliyetlerden nakit akışı negatif")
            elif kalite < 0.5:
                k_, b_ = (k_ or 0) * 0.75, (b_ or 0) * 0.75
                uyari.append(f"Kârın sadece %{kalite*100:.0f}'i nakde döndü")
        if marj is not None and marj > 0.5:
            uyari.append(f"Net marj olağan dışı yüksek (%{marj*100:.0f}); kâr değerleme artışı ya da tek seferlik gelir olabilir")
        if marj is not None:
            notlar.append("net marj " + yz(marj))
        if roe is not None:
            notlar.append("özkaynak kârlılığı " + yz(roe))
        notlar.append("net nakit" if net_borc <= 0 else (f"net borç/FAVÖK {nb:.1f}".replace(".", ",") if nb else "FAVÖK negatif, borçlu"))
    if fk and fk < 2:
        uyari.append(f"F/K çok düşük ({fk:.1f}); kâr kalıcı olmayabilir".replace(".", ","))
    if g_ni is not None and g_ni > 2:
        uyari.append("Kâr bir yılda 3 katından fazla arttı; kalıcı mı kontrol et")
    if (dt.date.today() - son.date()).days > 200:
        uyari.append(f"Veri eski: son bilanço {donem(son)}")
    if g_ni is not None:
        notlar.insert(0, f"reel kâr değişimi {'+' if g_ni >= 0 else '−'}%{abs(g_ni)*100:.0f}")
    if ttm <= 0:
        notlar.insert(0, "son 12 ayda zarar")
    if fk:
        notlar.append(f"F/K {fk:.1f}".replace(".", ","))
    if pddd:
        notlar.append(f"PD/DD {pddd:.2f}".replace(".", ","))
    k_, b_, s_, d_ = (round(x or 0) for x in (k_, b_, s_, d_))
    return {
        "p": int(max(0, min(100, k_ + b_ + s_ + d_))),
        "donem": donem(son),
        "d": {"karlilik": k_, "buyume": b_, "borc": s_, "degerleme": d_},
        "not": (lambda s_: s_[0].upper() + s_[1:])(", ".join(notlar) + ".") if notlar else None,
        "fin": fin,
        "uyari": uyari,
        "kalite": round(kalite, 2) if kalite is not None else None,
        "para": para,
    }


def main():
    onceki_url = sys.argv[1] if len(sys.argv) > 1 else None
    zorla = "--zorla" in sys.argv
    onceki = None
    if onceki_url and onceki_url.startswith("http"):
        try:
            with urllib.request.urlopen(onceki_url, timeout=20) as r:
                onceki = json.loads(r.read().decode())
        except Exception:  # noqa: BLE001
            onceki = None
    bugun = dt.date.today()
    SURUM = 2
    if onceki and onceki.get("surum") != SURUM:
        onceki = {k: v for k, v in onceki.items() if k != "puanlar"}
        zorla = True
    if onceki and not zorla:
        g = dt.date.fromisoformat(onceki.get("guncel", "2000-01-01"))
        if (bugun - g).days < 6:
            CIKTI.write_text(json.dumps(onceki, ensure_ascii=False, separators=(",", ":")))
            print("Puanlar güncel, önceki dosya kullanıldı", onceki["guncel"])
            return
    enf, enf_son = enflasyon()
    try:
        KUR["USD"] = float(yf.Ticker("USDTRY=X").history(period="7d")["Close"].dropna().iloc[-1])
        KUR["EUR"] = float(yf.Ticker("EURTRY=X").history(period="7d")["Close"].dropna().iloc[-1])
    except Exception:  # noqa: BLE001
        pass
    kodlar = [k.strip() for k in (KOK / "scripts" / "hisseler.txt").read_text().split() if k.strip()]
    sonuc = dict((onceki or {}).get("puanlar", {}))
    ok = 0
    for kod in kodlar:
        for deneme in range(2):
            try:
                p = puanla(kod, enf)
                if p:
                    sonuc[kod] = p
                    ok += 1
                break
            except Exception as e:  # noqa: BLE001
                print(kod, "hata", e)
                time.sleep(2)
        time.sleep(0.4)
    out = {"surum": SURUM, "guncel": bugun.isoformat(), "enflasyon": round(enf * 100, 1), "enflasyonAy": enf_son, "puanlar": sonuc}
    CIKTI.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"{ok}/{len(kodlar)} hisse puanlandı")


if __name__ == "__main__":
    main()
