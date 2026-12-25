# 発声の音声ファイル (sound/voice/*.wav) を VOICEVOX で作り直すための手順。
# 先に VOICEVOX (またはエンジン) を起動しておき、リポジトリの一番上で実行する: python3 tools/voicevox/make_voice.py
import array, io, json, os, wave, urllib.parse, urllib.request
URL = os.environ.get('VOICEVOX_URL', 'http://127.0.0.1:50021')
CAST = {'metan': ('四国めたん', 'ノーマル'), 'zundamon': ('ずんだもん', 'ノーマル'), 'sora': ('九州そら', 'ノーマル'), 'kiritan': ('東北きりたん', 'ノーマル')}
# ことば: (読み, アクセント核, 速さ, 抑揚)
WORDS = {'riichi': ('リーチ', 1, 0.95, 1.4), 'pon': ('ポン', 1, 0.9, 1.4), 'chi': ('チー', 1, 0.9, 1.4), 'kan': ('カン', 1, 0.9, 1.4),
         'ron': ('ロン', 1, 0.85, 1.5), 'tsumo': ('ツモ', 1, 0.9, 1.5), 'pe': ('ペー', 1, 0.9, 1.4)}
def post(path, params, body=None):
    q = urllib.request.Request(URL + path + '?' + urllib.parse.urlencode(params), data=json.dumps(body).encode() if body is not None else b'', headers={'Content-Type': 'application/json'}, method='POST')
    return urllib.request.urlopen(q, timeout=120).read()
# 出だしの無音を切り、声の大きさをキャラどうしでそろえる
def tidy(wav):
    with wave.open(io.BytesIO(wav)) as w: r, a = w.getframerate(), array.array('h', w.readframes(w.getnframes()))
    top = max(map(abs, a)); on = [i for i, x in enumerate(a) if abs(x) > top * 0.05]
    a = a[max(0, on[0] - r // 100):min(len(a), on[-1] + r // 20)]
    loud = sorted((sum(x * x for x in a[i:i + r // 50]) / (r // 50)) ** .5 for i in range(0, len(a) - r // 50, r // 50))[-8:]
    g = min(6500 / (sum(loud) / len(loud)), 31000 / max(map(abs, a)))
    f = r // 200 # 始まりと終わりの 5ms はなめらかにする (プツッという音を防ぐ)
    a = array.array('h', (int(x * g * min(1, (i + 1) / f, (len(a) - i) / f)) for i, x in enumerate(a)))
    out = io.BytesIO()
    with wave.open(out, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(r); w.writeframes(a.tobytes())
    return out.getvalue()
speakers = json.load(urllib.request.urlopen(URL + '/speakers', timeout=60))
os.makedirs('sound/voice', exist_ok=True)
for key, (name, style) in CAST.items():
    sid = next(st['id'] for sp in speakers if sp['name'] == name for st in sp['styles'] if st['name'] == style)
    for w, (kana, acc, speed, into) in WORDS.items():
        q = json.loads(post('/audio_query', {'text': kana, 'speaker': sid}))
        for p in q['accent_phrases']: p['accent'] = min(acc, len(p['moras']))
        q['accent_phrases'] = json.loads(post('/mora_data', {'speaker': sid}, q['accent_phrases']))
        q.update(speedScale=speed, intonationScale=into, volumeScale=1.0, prePhonemeLength=0.02, postPhonemeLength=0.08, outputSamplingRate=24000, outputStereo=False)
        wav = tidy(post('/synthesis', {'speaker': sid}, q))
        with open(f'sound/voice/{key}_{w}.wav', 'wb') as f: f.write(wav)
        print(name, kana, len(wav))
