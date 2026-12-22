def patch(path, reps):
    s = open(path, encoding='utf-8').read()
    for old, new in reps:
        assert old in s, (path, old[:80])
        s = s.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(s)

patch('src/main.js', [
    ("const skill = { pulse: 0, flash: 0 };", "const skill = { pulse: 0, flash: 0, fill: 0, kind: 0 };"),
    ("  hist: [], histT: 0, cd: 0, rewind: null, ringFlash: 0, swing: 0,",
     "  hist: [], histT: 0, cd: 0, rewind: null, ringFlash: 0, swing: 0, ringFill: 0, ringDur: 1, ringKind: 0,"),
    ("  if (g1 > g0) { toast('风息 · ' + g1 + ' 档'); sfx.gear(g1); S.ringFlash = 0.6; }",
     "  if (g1 > g0) { toast('风息 · ' + g1 + ' 档'); sfx.gear(g1); S.ringFlash = 0.6; lightRings(0, 3.2); }"),
    ("function addWind(v) {",
     """// the gap between the two wrist rings floods with light for a few seconds (0 = gear-up, 1 = rewind)
function lightRings(kind, secs) { S.ringKind = kind; S.ringFill = secs; S.ringDur = secs; }
function addWind(v) {"""),
    ("  S.hist.length = 0; S.histT = 0; S.cd = 0; S.rewind = null; S.ringFlash = 0;",
     "  S.hist.length = 0; S.histT = 0; S.cd = 0; S.rewind = null; S.ringFlash = 0; S.ringFill = 0;"),
    ("  S.cd = REWIND_CD; S.ringFlash = 1; S.boost = 0; S.knock = 0;",
     "  S.cd = REWIND_CD; S.ringFlash = 1; S.boost = 0; S.knock = 0; lightRings(1, 3.8);"),
    ("  skill.pulse = S.cd <= 0 && !rw ? 1 : 0;\n  skill.flash = S.ringFlash;",
     """  skill.pulse = S.cd <= 0 && !rw ? 1 : 0;
  skill.flash = S.ringFlash;
  if (S.ringFill > 0) S.ringFill = Math.max(0, S.ringFill - dt);
  skill.fill = S.ringFill <= 0 ? 0 : Math.min(1, (S.ringDur - S.ringFill) / 0.25) * Math.min(1, S.ringFill / 0.9);
  skill.kind = S.ringKind;"""),
    ("const trackLabel = (t) => (t ? `${t.artist ? t.artist + ' — ' : ''}${t.title}` : '…');",
     "const trackLabel = (t) => (t ? `${t.title}${t.artist ? ' · ' + t.artist : ''}` : '…');   // <title> · <artist>"),
])

patch('src/index.template.html', [
    ("""  <button id="btnNext" class="go alt" title="随机换一首（曲库 + 穿云越谷默认BGM）">♪ <span id="trackName">…</span> · 换一首</button>""",
     """  <p class="track">♪ <span id="trackName">…</span></p>
  <button id="btnNext" class="go alt" title="随机换一首（曲库 + 穿云越谷默认BGM）">换一首</button>"""),
    (".go.alt{background:#fff;color:var(--ink);font-size:16px;letter-spacing:1px;padding:7px 10px;margin-bottom:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
     ".go.alt{background:#fff;color:var(--ink);font-size:19px;letter-spacing:8px;padding:5px 10px;margin-bottom:10px}"),
    (".track{margin:0 0 12px;font-size:14px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
     ".track{margin:0 0 8px;font-size:15px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"),
])
print('main + template patched')
