"""Convertit un fichier MIDI (domaine public) en morceau pour la rubrique Classiques du jukebox.

Toutes les notes du fichier sont gardées telles quelles (hauteur, rythme, durée). Comme les fichiers produits par
LilyPond n'ont ni nuances ni pédale, on ajoute ce qu'un interprète apporterait : mélodie un peu plus présente que
l'accompagnement, temps forts légèrement appuyés, micro-écarts de toucher, pédale qui suit l'harmonie au piano, et à
l'orchestre une force qui suit le nombre d'instruments qui jouent.

Usage : python3 midi_vers_js.py fichier.mid sortie.js --tempo 52 --base 40 --pedal harmonic --orchestra
"""
import argparse, json, random, statistics, sys
sys.path.insert(0, __import__("os").path.dirname(__file__))
from midi import parse

GM = {  # programme General MIDI -> instrument du Studio
    **{p: "piano" for p in range(0, 8)}, 40: "violons", 41: "altos", 42: "violoncelles", 43: "contrebasses",
    44: "violons", 45: "violons", 48: "violons", 49: "violons", 46: "harpe", 47: "timbale",
    56: "trompette", 57: "trompette", 60: "cor", 61: "cor", 68: "hautbois", 69: "cor", 70: "basson", 71: "clarinette",
    72: "flute", 73: "flute", 74: "flute"
}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("out")
    ap.add_argument("--tempo", type=float, help="tempo réel voulu (noires/min) ; défaut : celui du fichier")
    ap.add_argument("--base", type=float, default=60, help="force de base 1-100")
    ap.add_argument("--pedal", choices=["none", "light", "harmonic"], default="none")
    ap.add_argument("--orchestra", action="store_true")
    ap.add_argument("--map", default="", help="piste=instrument,… (ex. 5=cor,6=trompette)")
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()
    random.seed(a.seed)
    r = parse(a.src)
    file_qpm = 60e6 / r["tempos"][-1][1]
    scale = file_qpm / a.tempo if a.tempo else 1.0
    div = r["div"]
    num, den = r["timesigs"][-1][1], r["timesigs"][-1][2]
    beat = div * 4 // den * (3 if den == 8 and num % 3 == 0 else 1)
    bar = div * 4 * num // den
    forced = dict((int(k), v) for k, v in (x.split("=") for x in a.map.split(",") if x))

    notes = []
    for ti, t in enumerate(r["tracks"]):
        for nt in t["notes"]:
            inst = forced.get(ti) or GM.get(nt["prog"], "piano")
            m = nt["m"] - (12 if inst == "contrebasses" else 0)
            notes.append({**nt, "inst": inst, "m": m, "t": nt["t"] * scale, "d": nt["d"] * scale, "trk": ti})
    notes.sort(key=lambda x: (x["t"], x["m"]))
    tracks = sorted(set(n["trk"] for n in notes))
    top_track = max(tracks, key=lambda ti: statistics.mean(n["m"] for n in notes if n["trk"] == ti)) if not a.orchestra else None

    # groupes de notes attaquées ensemble
    groups, cur = [], []
    for n in notes:
        if cur and n["t"] - cur[0]["t"] > 0.02:
            groups.append(cur); cur = []
        cur.append(n)
    if cur: groups.append(cur)

    med = {ti: statistics.median([n["d"] for n in notes if n["trk"] == ti]) for ti in tracks}
    active_at = lambda t: len({n["trk"] for n in notes if n["t"] - 0.6 <= t <= n["t"] + n["d"]})

    for g in groups:
        tick = g[0]["tick"]
        pos = tick % bar
        accent = 9 if pos == 0 else 4 if pos % beat == 0 else 0
        tutti = active_at(g[0]["t"]) if a.orchestra else 0
        g.sort(key=lambda n: n["m"])
        for i, n in enumerate(g):
            v = a.base + accent + (n["m"] - 64) * 0.25 + random.uniform(-4, 4)
            if a.orchestra:
                v *= 0.72 + 0.035 * min(tutti, 10)                          # plus d'instruments = plus fort
                if n["inst"] in ("cor", "trompette", "timbale"): v *= 0.9
            else:
                if n["trk"] == top_track:
                    top = n is max((x for x in g if x["trk"] == top_track), key=lambda x: x["m"])
                    if top and (n["d"] > med[n["trk"]] * 1.4 or sum(1 for x in g if x["trk"] == top_track) > 1): v += 14   # la mélodie
                    elif not top: v -= 6
                else:
                    v -= 10                                                # l'accompagnement, en retrait
                n["t"] += i * 0.006                                        # accord un rien arpégé, de la basse vers l'aigu
            n["t"] += random.uniform(-0.005, 0.005)
            n["v"] = max(8, min(100, round(v)))

    # pédale du piano
    if a.pedal != "none":
        bass_on = sorted({round(n["t"], 3) for n in notes if n["inst"] == "piano" and n["trk"] != top_track and n["m"] < 60})
        import bisect
        for n in notes:
            if n["inst"] != "piano": continue
            if a.pedal == "harmonic":
                k = bisect.bisect_right(bass_on, n["t"] + 0.03)
                nxt = bass_on[k] if k < len(bass_on) else n["t"] + n["d"] + 1.5
                n["d"] = max(n["d"], min(nxt - n["t"] - 0.02, 3.5))
            else:
                n["d"] = n["d"] + min(0.18, n["d"] * 0.4)

    insts = sorted(set(n["inst"] for n in notes))
    idx = {k: i for i, k in enumerate(insts)}
    notes.sort(key=lambda n: n["t"])
    flat, last = [], 0
    for n in notes:
        t = max(0, round(n["t"] * 1000))
        flat += [t - last, max(30, round(n["d"] * 1000)), idx[n["inst"]], n["m"], n["v"]]
        last = t
    length = max(round((n["t"] + n["d"]) * 1000) for n in notes)
    with open(a.out, "w", encoding="utf-8") as f:
        f.write(f"// Généré par tools/midi_vers_js.py à partir de {a.src.split('/')[-1]} — ne pas modifier à la main.\n")
        f.write("// ev : suite de [écart depuis la note précédente en ms, durée en ms, n° d'instrument, note MIDI, force 1-100].\n")
        f.write("export default " + json.dumps({"len": length, "insts": insts, "ev": flat}, separators=(",", ":")) + ";\n")
    print(f"{a.out}: {len(notes)} notes, {length/1000:.0f} s, instruments {insts}, {sum(1 for _ in open(a.out, 'rb').read())//1024} Ko")

main()
