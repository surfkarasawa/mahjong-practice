// 気になった局面を残して、あとで (またはその場で) AI に「なぜこの手か」を聞くための記録。
// Miai などの麻雀 AI は手ごとの確率 (評価) しか返さないので、理由は文章の AI に局面ごと渡して考えてもらう。
(function (root) {
  'use strict';
  const KEY = 'mj-notes-v1', MAX = 200;
  const ok = n => n && typeof n.id === 'number' && typeof n.state === 'string' && typeof n.title === 'string';
  const Store = {
    load() { try { const l = JSON.parse(root.localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l.filter(ok) : []; } catch (e) { return []; } },
    save(l) { try { root.localStorage.setItem(KEY, JSON.stringify(l)); return true; } catch (e) { return false; } },
    get(id) { return this.load().find(n => n.id === id) || null; },
    // いっぱいのときは古いものを勝手に消さず、保存できなかったことを返す
    put(n) { const l = this.load(), i = l.findIndex(x => x.id === n.id); if (i < 0 && l.length >= MAX) return false; if (i < 0) l.push(n); else l[i] = n; return this.save(l); },
    remove(id) { return this.save(this.load().filter(n => n.id !== id)); }
  };
  // 推奨と自分の手が同じか (AI によって「ツモ切り」の有無や和了の呼び方が違うので、そろえて比べる)
  const norm = s => /和了|^ロン$|^ツモ$/.test(s) ? '和了' : s.replace('(ツモ切り)', '');
  // AI に渡す質問文
  function prompt(n, question) {
    const L = ['麻雀の局面について教えてください。', ''];
    L.push(`【ルール】${n.n === 3 ? '三人麻雀 (2m〜8mなし・チーなし・北抜きドラ・ツモ損あり)' : '四人麻雀'} / ${n.rule === 'tenhou' ? '天鳳' : '雀魂'}ルール準拠 / 赤ドラあり・喰いタンあり`, '【牌の書き方】m=萬子 p=筒子 s=索子。相手の手牌は見えていません', '');
    L.push('【局面】', n.state, '');
    if (n.ask) L.push('【判断の内容】', n.ask, '');
    if (n.rec) L.push(`【麻雀AI「${n.rec.src}」の推奨】${n.rec.diff ? '(数字は最善手との評価の差)' : '(数字はその手を選ぶ確率)'}`, ...n.rec.list.map((c, i) => ` ${i + 1}. ${c.label} ${c.num}`), '');
    L.push('【牌効率の計算 (参考。向聴数・受入枚数・役の判定はこの値を正としてください)】', n.engine, '');
    if (n.choice) L.push(`【自分が選んだ手】${n.choice}`, '');
    L.push('【聞きたいこと】');
    const q = (question || '').trim();
    if (q) L.push(q);
    if (n.rec) {
      L.push(`${q ? 'あわせて、' : ''}麻雀AIは確率しか出さず、理由は分かりません。1位の「${n.rec.list[0].label}」が選ばれた理由として考えられることを、次の順で説明してください。`,
        '1. 結論を1行で', '2. 主な理由 (牌効率・打点・守備・点数状況のうち、効いているものだけ)',
        n.choice && norm(n.choice) !== norm(n.rec.list[0].label) ? `3. 自分が選んだ「${n.choice}」との違いと、どのくらいの差か` : '3. 2位以下の手や、ほかの自然な手との違い',
        '4. 状況がどう変われば判断が変わるか', '断定できないところは「推測」と書いてください。');
    } else if (!q) L.push('この局面でどの手がよいか、理由と一緒に教えてください。');
    return L.join('\n');
  }
  root.Notes = { Store, prompt, KEY, MAX };
  if (typeof module !== 'undefined') module.exports = root.Notes;
})(typeof self !== 'undefined' ? self : globalThis);
