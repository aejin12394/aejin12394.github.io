/* 선생님 페이지·PT 안내서용 가벼운 extra 묶음 (2026-12-09 "선생님 페이지 로딩 오래 걸려")
   m/<주소>/extra.js (회원마다 30~85KB) 를 전부 받는 대신, 개수·날짜만 모은 파일 하나:
   coach-5gb96f/extras-lite.js → window.PTR_LITE = { <주소>: {forms:[{id,date,exercise,member}], notices:[{date,title,link}], …} }
   extra.js 를 고치면 꼭 다시 실행:  node _tools/make_extras_lite.js */
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), out = {};
for (const d of fs.readdirSync(path.join(root, "m")).sort()) {
  const f = path.join(root, "m", d, "extra.js");
  if (!fs.existsSync(f)) continue;
  const w = {}; new Function("window", fs.readFileSync(f, "utf8"))(w);
  const X = w.MEMBER_EXTRA; if (!X) continue;
  const L = {};
  for (const k of Object.keys(X)) {
    if (k === "forms") L.forms = (X.forms || []).map(x => { const o = { id: x.id, date: x.date, exercise: x.exercise }; if (x.member) o.member = x.member; return o; });
    else if (k === "notices") L.notices = (X.notices || []).map(n => { const o = { date: n.date, title: n.title }; if (n.link) o.link = n.link; return o; });
    else L[k] = X[k];
  }
  out[d] = L;
}
const js = "/* 자동 생성 — node _tools/make_extras_lite.js (손으로 고치지 말 것) */\nwindow.PTR_LITE = " + JSON.stringify(out) + ";\n";
fs.writeFileSync(path.join(root, "coach-5gb96f", "extras-lite.js"), js);
console.log("extras-lite.js", js.length, "bytes,", Object.keys(out).length, "명");
