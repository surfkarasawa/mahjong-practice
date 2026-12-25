// 途中保存と再開。
// 保存するのは「局の始まりの状態 (点数・本場・牌山)」と「その局で全員が選んだ手」。1手ごとにブラウザ (localStorage) へ書く。
// 再開するときは同じ牌山で局を始め、保存した手を裏で順番になぞって、同じ局面まで進める。
// 盤面をそのまま保存しないのは、フリテン・一発・AI の記憶なども、なぞるだけで元通りになるから。
(function (root) {
  'use strict';
  const KEY = 'mj-resume-v1', VER = 1;
  const clone = x => JSON.parse(JSON.stringify(x));
  const valid = d => !!(d && d.v === VER && d.cfg && Array.isArray(d.cfg.seats) && [3, 4].includes(d.cfg.seats.length) && d.hand && Array.isArray(d.hand.deck) &&
    d.hand.deck.length === (d.cfg.seats.length === 3 ? 108 : 136) && Array.isArray(d.hand.scores) && d.hand.scores.length === d.cfg.seats.length && Array.isArray(d.acts) && d.stats);

  const Store = {
    load() { try { const d = JSON.parse(root.localStorage.getItem(KEY) || 'null'); return valid(d) ? d : null; } catch (e) { return null; } },
    save(d) { try { root.localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } },
    // 終局したら消す (id が違うもの = 別の対局の保存は消さない)
    clear(id) { const d = this.load(); if (d && d.stats.id !== id) return; try { root.localStorage.removeItem(KEY); } catch (e) { } }
  };

  // 応答がルール上そのまま通るか (通らなければ、保存したときと局面がずれている)
  const check = (G, req, r) => req.type === 'turn' ? G.validateTurn(req.opts, r) : G.validateCall(req.opts, r);
  const same = (a, b) => a.type === b.type && a.tile === b.tile && a.kind === b.kind && !!a.riichi === !!b.riichi && String(a.combo) === String(b.combo);

  class Session {
    // cfg: 対局の設定と席。saved: 再開するときの保存データ。opt.store / opt.onFull (保存できなかったとき 1 回だけ)
    constructor(cfg, saved, opt = {}) {
      this.store = opt.store || Store; this.onFull = opt.onFull || (() => { });
      this.data = saved ? Object.assign(clone(saved), { cfg }) : { v: VER, cfg };
      this.i = 0; this.resumed = !!saved; this.full = false;
    }
    // 保存した手をなぞっている途中か
    get replaying() { return !!this.data.acts && this.i < this.data.acts.length; }
    // 局の始まり。keep: 局の始まりの成績・牌譜
    handStart(G, keep) {
      if (this.resumed) { this.resumed = false; return; }
      Object.assign(this.data, { hand: G.snapshot() }, clone(keep), { acts: [] });
      this.i = 0; this.put();
    }
    // 次の保存済みの手。局面が合わなければ null
    next(G, seat, req) {
      const a = this.data.acts[this.i];
      if (a.s !== seat || a.t !== req.type || a.w !== G.h.wall.length || !same(check(G, req, a.r), a.r)) return null;
      this.i++;
      return clone(a.r);
    }
    add(G, seat, req, r) {
      this.data.acts.push({ s: seat, t: req.type, w: G.h.wall.length, r: clone(check(G, req, r)) });
      this.i = this.data.acts.length; this.put();
    }
    put() {
      this.data.at = Date.now();
      if (this.store.save(this.data)) this.full = false;
      else if (!this.full) { this.full = true; this.onFull(); }
    }
    clear() { this.store.clear(this.data.stats && this.data.stats.id); }
  }
  root.Resume = { Store, Session, KEY };
  if (typeof module !== 'undefined') module.exports = root.Resume;
})(typeof self !== 'undefined' ? self : globalThis);
