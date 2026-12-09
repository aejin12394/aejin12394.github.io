/* 회원 명단 (2026-11-17 선생님 "앱에서도 회원 추가") — 선생님 페이지·PT 안내서·회원 노트가 같이 씀.
   회원은 두 종류:
   1) Claude가 만든 회원 = m/<주소>/data.js 파일 + coach 폴더 members.js 에 주소
   2) 선생님이 앱(선생님 페이지 "+ 새 회원")에서 만든 회원 = 출석 창고 "저장소" 탭에만 있음
        pub:m:<coach 폴더>:roster  = [{slug, name, sex, at}]   (명단)
        pub:m:<회원 주소>:profile  = {name, sex, goal, start, at} (회원 기본 정보)
      → 주소 /m/<주소>/ 에 파일이 없으면 GitHub Pages가 404.html을 보여 주고, 404.html이 창고에서 정보를 받아 노트를 그림.
   같은 주소로 Claude가 data.js를 만들면 파일 쪽이 이김(주소는 그대로). */
(function () {
  "use strict";
  var SITE = window.SITE || {};
  var API = SITE.att_api || "";
  var COACH = SITE.coach || "";

  function getJSON(url) { return fetch(url, { cache: "no-store" }).then(function (r) { return r.json(); }); }

  /* 창고에 있는 앱 회원 명단 */
  function appRoster() {
    if (!API || !COACH) return Promise.resolve([]);
    return getJSON(API + "?m=" + encodeURIComponent(COACH)).then(function (j) {
      var r = j && j.kv && j.kv["pub:m:" + COACH + ":roster"];
      return Array.isArray(r) ? r.filter(function (x) { return x && /^[a-z0-9-]{3,40}$/.test(x.slug); }) : [];
    }).catch(function () { return []; });
  }

  /* 전체 회원 주소 = members.js(파일) + 앱 회원(창고), 겹치면 한 번만 */
  function slugs(fileList) {
    var files = (fileList || window.COACH_MEMBERS || []).slice();
    return appRoster().then(function (r) {
      r.forEach(function (x) { if (files.indexOf(x.slug) < 0) files.push(x.slug); });
      return files;
    });
  }

  /* 앱 회원 기본 정보 → PT 노트가 읽는 MEMBER 모양 */
  function fromProfile(p) {
    var st = /^\d{4}-\d{2}-\d{2}$/.test(p.start || "") ? p.start : "";
    var now = new Date(), d = now.getFullYear() + ". " + (now.getMonth() + 1) + ". " + now.getDate();
    var at = String(p.at || "").match(/(\d{4})-(\d{2})-(\d{2})/);
    return {
      name: String(p.name || "회원"),
      sex: p.sex === "F" ? "F" : "M",
      since: st ? st.slice(0, 4) + ". " + (+st.slice(5, 7)) : "",
      goal: String(p.goal || ""),
      journey: st ? { start: st } : undefined,
      notices: [{ date: at ? at[1] + ". " + (+at[2]) + ". " + (+at[3]) : d, title: "PT 노트가 열렸어요", body: "앞으로 루틴·자세 복습지·식단·공지를 여기서 확인하세요." }],
      next_class: null, forms: [], routine: null, diet: null,
      _app: true
    };
  }

  /* 앱 회원 + Claude가 올린 복습지 (2026-11-19 선생님 "자세 복습지에 넣어줘")
     /m/<주소>/extra.js 가 window.MEMBER_EXTRA = {forms, notices, …} 를 정하면 창고 profile 로 만든 노트에 합침.
     index.html·data.js 가 없으니 그 주소는 계속 404.html(앱 회원)로 열리고, 이름·목표·시작일은 창고 profile 그대로. */
  function mergeExtra(M, X) {
    if (!X) return M;
    Object.keys(X).forEach(function (k) {
      if (k === "notices") M.notices = (X.notices || []).concat(M.notices || []);
      else if (k === "forms") M.forms = (X.forms || []).concat(M.forms || []);
      else M[k] = X[k];
    });
    return M;
  }
  function extraText(slug) {
    /* 선생님 페이지·PT 안내서는 가벼운 묶음(coach-5gb96f/extras-lite.js, 개수·날짜만)을 먼저 — 회원마다 extra.js 통째로 안 받게 (2026-12-09) */
    var LT = window.PTR_LITE;
    if (LT && LT[slug]) return Promise.resolve(JSON.parse(JSON.stringify(LT[slug])));
    return fetch("/m/" + slug + "/extra.js", { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("none"); return r.text(); })
      .then(function (t) { var w = {}; new Function("window", t)(w); return w.MEMBER_EXTRA || null; })
      .catch(function () { return null; });
  }
  function withExtra(M, slug) { return extraText(slug).then(function (X) { return mergeExtra(M, X); }); }

  /* 회원 한 명 불러오기: 파일(data.js) 먼저, 없으면 창고 정보 (+ extra.js) */
  /* 회원 한 명 불러오기: 파일(data.js) 먼저, 없으면 창고 정보 (+ extra.js)
     app = 창고 명단에 있는 회원이면 창고 GET 을 data.js 와 동시에 시작(2026-11-23 "선생님 페이지 로딩 오래 걸려").
     창고 GET 응답(출석 days·폰 루틴 routine 포함)은 M._att 로 붙여서 선생님 페이지가 같은 요청을 또 하지 않게. */
  function load(slug, app) {
    var g = null;
    function att() { if (!g) g = API ? getJSON(API + "?m=" + encodeURIComponent(slug)).catch(function () { return null; }) : Promise.resolve(null); return g; }
    if (app) att();
    return fetch("/m/" + slug + "/data.js", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("nofile");
      return r.text();
    }).then(function (t) {
      var w = {}; new Function("window", t)(w);
      if (!w.MEMBER) throw new Error("nofile");
      if (g) return g.then(function (j) { if (j && j.ok) w.MEMBER._att = j; return w.MEMBER; });
      return w.MEMBER;
    }).catch(function () {
      return att().then(function (j) {
        var p = j && j.kv && j.kv["pub:m:" + slug + ":profile"];
        return p ? withExtra(fromProfile(p), slug).then(function (M) { M._att = j; return M; }) : null;
      });
    });
  }

  /* 한글 이름 → 로마자 (주소용, 간단 규칙) */
  var CHO = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
  var JUNG = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
  var JONG = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];
  function roman(name) {
    var out = "";
    String(name || "").split("").forEach(function (ch) {
      var c = ch.charCodeAt(0) - 0xAC00;
      if (c >= 0 && c < 11172) out += CHO[Math.floor(c / 588)] + JUNG[Math.floor((c % 588) / 28)] + JONG[c % 28];
      else if (/[a-z0-9]/i.test(ch)) out += ch.toLowerCase();
    });
    out = out.replace(/[^a-z0-9]/g, "").slice(0, 16);
    return out || "member";
  }
  function newSlug(name) {
    var s = "", a = "abcdefghijkmnpqrstuvwxyz23456789";
    var b = new Uint8Array(6); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach(function (_, i) { b[i] = Math.random() * 256; });
    for (var i = 0; i < 6; i++) s += a[b[i] % a.length];
    return roman(name) + "-" + s;
  }

  /* 앱에서 새 회원 만들기 (선생님 열쇠 필요) */
  function create(info, key) {
    var name = String(info.name || "").trim().slice(0, 30);
    if (!name) return Promise.reject(new Error("name"));
    var slug = newSlug(name.replace(/\s*·\s*/g, "-"));
    var at = new Date().toISOString().slice(0, 10);
    var prof = { name: name, sex: info.sex === "F" ? "F" : "M", goal: String(info.goal || "").trim().slice(0, 80), start: info.start || "", at: at };
    return appRoster().then(function (r) {
      r = r.filter(function (x) { return x.slug !== slug; });
      r.push({ slug: slug, name: name, sex: prof.sex, at: at });
      var items = {};
      items["pub:m:" + slug + ":profile"] = prof;
      items["pub:m:" + COACH + ":roster"] = r;
      return fetch(API, { method: "POST", body: JSON.stringify({ a: "kv_set", m: COACH, key: key, items: items }) }).then(function (x) { return x.json(); });
    }).then(function (j) {
      if (!j || !j.ok) { var e = new Error((j && j.error) || "save"); throw e; }
      var res = { slug: slug, url: (SITE.site || location.origin) + "/m/" + slug + "/" };
      return publish(key).catch(function () {}).then(function () { return res; });   /* 팀장님 PT 노트용 공개 목록도 */
    });
  }

  /* 앱 회원 명단에서 빼기 (노트·출석 기록은 창고에 남음) */
  function remove(slug, key) {
    return appRoster().then(function (r) {
      var items = {};
      items["pub:m:" + COACH + ":roster"] = r.filter(function (x) { return x.slug !== slug; });
      items["pub:m:" + slug + ":profile"] = null;
      return fetch(API, { method: "POST", body: JSON.stringify({ a: "kv_set", m: COACH, key: key, items: items }) }).then(function (x) { return x.json(); });
    }).then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.error) || "save");
      return publish(key).catch(function () {}).then(function () { return true; });   /* 팀장님 PT 노트용 공개 목록도 */
    });
  }

  /* 팀장님(박현규) PT 노트용 공개 목록 (2026-11-18 선생님 "팀장님 PT 노트 페이지에서 내가 폰으로 만든 회원도 보이게")
     창고 저장소 pub:m:roster-list:members = [{slug, name, sex, goal, start}] — 앱 회원(창고 명단 + 각 회원 profile) 기준, 명단 순서 그대로.
     회원 만들기·빼기 뒤 + 선생님 페이지를 열 때마다 맞춤(선생님 열쇠, kv_set). 이미 같으면 다시 쓰지 않음.
     누구나 읽기: 창고 GET ?m=roster-list → 응답 kv["pub:m:roster-list:members"] (창고 재배포 필요 없음). */
  var PUB_LIST = "pub:m:roster-list:members";
  function post(body) { return fetch(API, { method: "POST", body: JSON.stringify(body) }).then(function (x) { return x.json(); }); }
  function publish(key) {
    if (!API || !COACH || !key) return Promise.resolve(false);
    return post({ a: "kv_get", m: COACH, key: key, prefix: "pub:m:" }).then(function (j) {
      if (!j || !j.ok || !j.kv) throw new Error((j && j.error) || "get");
      var kv = j.kv, r = kv["pub:m:" + COACH + ":roster"];
      var list = (Array.isArray(r) ? r : []).filter(function (x) { return x && /^[a-z0-9-]{3,40}$/.test(x.slug); }).map(function (x) {
        var pf = kv["pub:m:" + x.slug + ":profile"] || {};
        return { slug: x.slug, name: String(pf.name || x.name || ""), sex: (pf.sex || x.sex) === "F" ? "F" : "M", goal: String(pf.goal || ""), start: String(pf.start || "") };
      });
      if (JSON.stringify(kv[PUB_LIST]) === JSON.stringify(list)) return true;
      var items = {}; items[PUB_LIST] = list;
      return post({ a: "kv_set", m: COACH, key: key, items: items }).then(function (k) {
        if (!k || !k.ok) throw new Error((k && k.error) || "save");
        return true;
      });
    });
  }

  /* 앱 회원 정보 고치기 (2026-11-19 선생님 "고인혜·김서현 노트 고인혜 이름 빼줘") — 주소는 그대로, 이름·성별·목표·시작일만.
     저장소 profile + 명단(roster)의 이름·성별을 같이 바꾸고 팀장님 공개 목록(publish)도 다시 씀. 출석·복습지 등은 주소 기준이라 그대로. */
  function update(slug, info, key) {
    var name = String(info.name || "").trim().slice(0, 30);
    if (!name) return Promise.reject(new Error("name"));
    var prof = { name: name, sex: info.sex === "F" ? "F" : "M", goal: String(info.goal || "").trim().slice(0, 80), start: info.start || "", at: info.at || new Date().toISOString().slice(0, 10) };
    return appRoster().then(function (r) {
      var hit = false;
      r = r.map(function (x) { if (x.slug !== slug) return x; hit = true; return { slug: x.slug, name: name, sex: prof.sex, at: x.at }; });
      if (!hit) r.push({ slug: slug, name: name, sex: prof.sex, at: prof.at });
      var items = {};
      items["pub:m:" + slug + ":profile"] = prof;
      items["pub:m:" + COACH + ":roster"] = r;
      return fetch(API, { method: "POST", body: JSON.stringify({ a: "kv_set", m: COACH, key: key, items: items }) }).then(function (x) { return x.json(); });
    }).then(function (j) {
      if (!j || !j.ok) { var e = new Error((j && j.error) || "save"); e.j = j; throw e; }
      try { localStorage.setItem("ptnote:" + slug + ":profile", JSON.stringify(prof)); } catch (e) {}
      return publish(key).catch(function () {}).then(function () { return prof; });
    });
  }
  window.PTR = { slugs: slugs, load: load, appRoster: appRoster, fromProfile: fromProfile, create: create, remove: remove, roman: roman, publish: publish, withExtra: withExtra, update: update };
})();
