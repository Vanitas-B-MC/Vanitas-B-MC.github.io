"""Lecteur MIDI minimal (formats 0 et 1) : notes avec temps réels en secondes (carte des tempos), programmes, noms de pistes."""
import struct

def read_var(data, i):
    v = 0
    while True:
        b = data[i]; i += 1
        v = (v << 7) | (b & 0x7F)
        if not b & 0x80: return v, i

def parse(path):
    data = open(path, "rb").read()
    assert data[:4] == b"MThd"
    hlen = struct.unpack(">I", data[4:8])[0]
    fmt, ntrk, div = struct.unpack(">HHH", data[8:14])
    assert not div & 0x8000, "SMPTE non géré"
    i = 8 + hlen
    tracks = []
    tempos = [(0, 500000)]
    timesigs = [(0, 4, 4)]
    for t in range(ntrk):
        assert data[i:i+4] == b"MTrk", data[i:i+4]
        ln = struct.unpack(">I", data[i+4:i+8])[0]
        j, end = i + 8, i + 8 + ln
        tick, status = 0, 0
        name, events, prog = "", [], {}
        while j < end:
            dt, j = read_var(data, j); tick += dt
            b = data[j]
            if b == 0xFF:
                typ = data[j+1]; l, k = read_var(data, j+2); payload = data[k:k+l]; j = k + l
                if typ == 0x51: tempos.append((tick, int.from_bytes(payload, "big")))
                elif typ == 0x03: name = payload.decode("latin-1", "replace")
                elif typ == 0x58: timesigs.append((tick, payload[0], 2 ** payload[1]))
                continue
            if b in (0xF0, 0xF7):
                l, k = read_var(data, j+1); j = k + l; continue
            if b & 0x80: status = b; j += 1
            hi, ch = status & 0xF0, status & 0x0F
            if hi in (0xC0, 0xD0):
                v = data[j]; j += 1
                if hi == 0xC0: events.append((tick, "prog", ch, v, 0))
            else:
                a, v = data[j], data[j+1]; j += 2
                if hi == 0x90 and v > 0: events.append((tick, "on", ch, a, v))
                elif hi == 0x80 or (hi == 0x90 and v == 0): events.append((tick, "off", ch, a, 0))
                elif hi == 0xB0 and a == 64: events.append((tick, "pedal", ch, v, 0))
        tracks.append({"name": name, "events": events})
        i = end
    tempos.sort()
    def sec(tick):
        s, last_t, last_us = 0.0, 0, tempos[0][1]
        for tt, us in tempos:
            if tt > tick: break
            s += (tt - last_t) * last_us / div / 1e6
            last_t, last_us = tt, us
        return s + (tick - last_t) * last_us / div / 1e6
    out = []
    for ti, tr in enumerate(tracks):
        open_ = {}; prog = {}; notes = []; pedal = []
        for tick, kind, ch, a, v in sorted(tr["events"], key=lambda e: (e[0], 0 if e[1] == "off" else 1)):
            if kind == "prog": prog[ch] = a
            elif kind == "on": open_.setdefault((ch, a), []).append((tick, v))
            elif kind == "off":
                if open_.get((ch, a)):
                    t0, v = open_[(ch, a)].pop(0)
                    notes.append({"t": sec(t0), "d": sec(tick) - sec(t0), "m": a, "v": v, "ch": ch, "prog": prog.get(ch, 0), "trk": ti, "tick": t0})
            elif kind == "pedal": pedal.append((sec(tick), a))
        out.append({"name": tr["name"], "notes": notes, "pedal": pedal, "programs": sorted(set(prog.values()))})
    timesigs.sort()
    return {"format": fmt, "div": div, "tempos": tempos, "timesigs": timesigs, "tracks": out}

if __name__ == "__main__":
    import sys
    for p in sys.argv[1:]:
        r = parse(p)
        tot = [n for t in r["tracks"] for n in t["notes"]]
        dur = max((n["t"] + n["d"] for n in tot), default=0)
        print(f"== {p}: format {r['format']}, {len(r['tracks'])} pistes, {len(tot)} notes, {dur:.0f} s, {len(r['tempos'])} tempos (premier {60e6/r['tempos'][-1][1] if len(r['tempos'])==1 else 60e6/r['tempos'][1][1]:.0f} bpm)")
        for t in r["tracks"]:
            if t["notes"] or t["name"]:
                ms = [n["m"] for n in t["notes"]]
                vs = [n["v"] for n in t["notes"]]
                chs = sorted(set(n["ch"] for n in t["notes"]))
                print(f"   {t['name']!r:28} {len(t['notes']):5} notes  ch {chs} prog {t['programs']}  hauteur {min(ms) if ms else '-'}..{max(ms) if ms else '-'}  vél {min(vs) if vs else '-'}..{max(vs) if vs else '-'}  pédale {len(t['pedal'])}")
