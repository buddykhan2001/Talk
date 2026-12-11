const express = require("express"), http = require("http"), fs = require("fs");
const { Server } = require("socket.io");
const app = express(), srv = http.createServer(app);
const io = new Server(srv, { maxHttpBufferSize: 3e6 });
app.use(express.static(__dirname + "/public"));

const room = []; // last 100 group messages, kept in memory
let waiting = [];
const pair = new Map();
const str = (v, n) => String(v ?? "").slice(0, n);
const arr = (v, n, m) => (Array.isArray(v) ? v : []).slice(0, n).map(x => str(x, m));
const media = (v, kind) => (typeof v === "string" && v.startsWith("data:" + kind + "/") ? v : "");
const pub = m => { const { k, ...rest } = m; return rest; };

function cleanProfile(p = {}) {
  const g = ["m", "f"].includes(p.g) ? p.g : "", mg = ["m", "f"].includes(p.mg) ? p.mg : "any";
  return { g, mg, mc: str(p.mc, 8), u: str(p.u, 20), f: str(p.f, 8), i: arr(p.i, 5, 20), l: arr(p.l, 3, 20), b: arr(p.b, 200, 20) };
}
const wants = (a, b) => (a.p.mg === "any" || b.p.g === a.p.mg) && (!a.p.mc || b.p.f === a.p.mc);
const okPair = (a, b) => a !== b && a.p.u !== b.p.u && !a.p.b.includes(b.p.u) && !b.p.b.includes(a.p.u) && wants(a, b) && wants(b, a);
const shared = (a, b) => ["l", "i"].flatMap(k => a.p[k].filter(x => b.p[k].includes(x)));

function unpair(s) {
  const o = pair.get(s.id);
  if (o) { pair.delete(o.id); o.emit("left"); }
  pair.delete(s.id);
  waiting = waiting.filter(w => w !== s);
}
function match(s) {
  waiting = waiting.filter(w => w.connected && w !== s);
  const o = waiting.find(w => okPair(s, w) && shared(s, w).length) || waiting.find(w => okPair(s, w));
  if (!o) { waiting.push(s); return s.emit("status", "wait"); }
  waiting = waiting.filter(w => w !== o);
  pair.set(s.id, o); pair.set(o.id, s);
  const sh = shared(s, o);
  s.emit("matched", { f: o.p.f, u: o.p.u, shared: sh, caller: true });
  o.emit("matched", { f: s.p.f, u: s.p.u, shared: sh, caller: false });
}

io.on("connection", s => {
  io.emit("online", io.engine.clientsCount);
  s.emit("history", room.map(pub));

  s.on("room", m => {
    const msg = { id: Math.random().toString(36).slice(2, 10), k: str(m.k, 40), n: str(m.n, 30), f: str(m.f, 8),
      p: str(m.p, 40), u: str(m.u, 20), x: str(m.x, 500), img: media(m.img, "image"), aud: media(m.aud, "audio"), t: Date.now() };
    if (!msg.x && !msg.img && !msg.aud) return;
    room.push(msg); if (room.length > 100) room.shift();
    io.emit("room", pub(msg));
  });
  s.on("edit", d => {
    const m = room.find(r => r.id === d.id && r.k && r.k === d.k);
    if (m && m.x) { m.x = str(d.x, 500); m.ed = true; io.emit("edit", pub(m)); }
  });
  s.on("del", d => {
    const i = room.findIndex(r => r.id === d.id && r.k && r.k === d.k);
    if (i >= 0) { room.splice(i, 1); io.emit("del", d.id); }
  });

  s.on("find", p => { unpair(s); s.p = cleanProfile(p); match(s); });
  s.on("leave", () => unpair(s));
  s.on("dm", d => {
    const o = pair.get(s.id); if (!o || !d) return;
    o.emit("dm", { id: str(d.id, 12), x: str(d.x, 500), img: media(d.img, "image"), aud: media(d.aud, "audio"),
      typing: !!d.typing, edit: str(d.edit, 12), del: str(d.del, 12) });
  });
  s.on("rtc", d => { const o = pair.get(s.id); if (o) o.emit("rtc", d); });
  s.on("report", r => fs.appendFile(__dirname + "/reports.log", JSON.stringify({ r, t: new Date() }).slice(0, 4000) + "\n", () => {}));

  s.on("disconnect", () => { unpair(s); io.emit("online", io.engine.clientsCount); });
});

srv.listen(process.env.PORT || 3000, () => console.log("Talk running on port " + (process.env.PORT || 3000)));
