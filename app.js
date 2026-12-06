"use strict";
/* The user study page: a lobby and a Mahjong table for one person against three agents.

   The server (scmj/web/server.py) answers with "frames": views of the table from the
   person's seat, each with the events that happened since the previous one. The agents
   answer at once, so the page shows the frames one after another at a pace a person can
   follow. Then it waits for the person's decision under a clock, as mobile Mahjong apps do.
   When the clock runs out, the page asks the server for the default action.

   The page keeps nothing but the player's name and language (localStorage). */

let API = (window.SCMJ_API || "").replace(/\/+$/, "");
const app = document.getElementById("app");
// The lobby or the table is drawn into the stage; messages and panels over it stay in place.
const stage = app.appendChild(document.createElement("div"));
stage.id = "stage";

// Action ids of scmj/actions.py. A discard of tile t is the id t itself.
const EXCHANGE = 27, VOID = 54, CONCEALED_KONG = 57, ADD_KONG = 84, PUNG = 111, KONG = 112, WIN = 113, PASS = 114;
const SUITS = "mps";
// Milliseconds a frame stays on the table before the next one, by its slowest event.
const DELAY = { DRAW: 320, DISCARD: 680, PUNG: 1000, KONG_EXPOSED: 1000, KONG_CONCEALED: 1000, KONG_ADDED: 1000,
  WIN_DRAW: 1700, WIN_DISCARD: 1700, WIN_ROB: 1700, EXCHANGE: 2000, VOID: 1300, END: 600 };
// How fast the agents' moves are shown: a factor on DELAY; 0 shows them almost at once.
const SPEEDS = [3, 2, 1, 0];
const KONGS = ["KONG_EXPOSED", "KONG_CONCEALED", "KONG_ADDED"];
const WINS = ["WIN_DRAW", "WIN_DISCARD", "WIN_ROB"];

// ------------------------------------------------------------------ text

const TEXT = {
  zh: {
    title: "四川麻将 · 血战到底",
    sub: "一个人对三个 AI。这是斯坦福 CS238 课程项目的小实验，谢谢你来玩！",
    name: "你的名字（用来记录战绩，下次用同一个名字可以接着打）",
    namePh: "昵称",
    exp: "你打四川麻将的水平",
    exps: ["没打过", "知道规则", "偶尔打", "经常打"],
    enter: "进入",
    consent: "我们会记录你的名字、每一步操作和每局得分，只用于课程报告。",
    hello: "你好，{name}",
    hands: "已打局数", total: "总分", mean: "场均", wins: "胡牌局数",
    start: "开始第 {n} 局", resume: "继续第 {n} 局",
    howTitle: "怎么玩",
    how: "每局的牌都是随机发的，打完自动记录，还会告诉你 AI 坐在你的位置打同一副牌能得多少分。牌是由“种子”决定的，牌桌左上角会显示本局的种子：同一个种子永远发同一副牌，AI 看不到你的手牌和牌墙。不放心的话可以在开局前自己填种子。想打几局都行，中途退出也没关系，下次回来接着打。",
    board: "排行榜", player: "玩家", refCol: "AI 同牌场均", rate: "胡牌率", count: "局数",
    boardNote: "“AI 同牌场均”是 AI 坐在你的位置、打你打过的那些牌时的场均得分。",
    noBoard: "还没有人打完一局。",
    rules: "规则", other: "换个名字", lang: "English",
    feedback: "留言", feedbackPh: "bug、建议、吐槽都行", send: "发送", thanks: "收到，谢谢！",
    seats: ["你", "下家", "对家", "上家"],
    suits: ["万", "筒", "条"],
    ranks: "一二三四五六七八九",
    dealer: "庄", voidOf: "缺{s}", won: "已胡", wall: "剩 {n} 张", deal: "第 {n} 局",
    speeds: ["AI 速度：慢", "AI 速度：中", "AI 速度：快", "AI 速度：极快"], exit: "退出",
    more: "+30 秒", sort: "理牌", seed: "种子 {n}",
    seedLabel: "自选种子（可不填）：同一个种子永远发同一副牌",
    seedPh: "留空就随机发牌",
    errors: { "you have already played this deal": "这个种子你已经打过了，换一个",
      "a seed is a whole number from 0 to 1999999999": "种子要填 0 到 1999999999 之间的整数" },
    pick: "换三张：选三张同一花色的牌（{n}/3）",
    confirm: "确定",
    chooseVoid: "定缺：选一门不要的花色",
    tiles: "{n} 张",
    yourTurn: "轮到你出牌",
    mustVoid: "先打缺的{s}",
    tapHint: "点一下选中，再点一下打出；按住拖动可以摆牌",
    asked: "{who}打出{tile}",
    robbed: "{who}补杠{tile}，可以抢杠",
    waiting: "",
    win: "胡", selfDraw: "自摸", kong: "杠", pung: "碰", pass: "过", rob: "抢杠胡",
    exDir: ["", "换三张：你的牌给了下家，收到上家的三张", "换三张：和对家互换", "换三张：你的牌给了上家，收到下家的三张"],
    ev: { DISCARD: "{who}打出{tile}", PUNG: "{who}碰{tile}", KONG_EXPOSED: "{who}明杠{tile}", KONG_ADDED: "{who}补杠{tile}",
      KONG_CONCEALED: "{who}暗杠", WIN_DRAW: "{who}自摸", WIN_DISCARD: "{who}胡{tile}", WIN_ROB: "{who}抢杠胡{tile}" },
    timeout: "超时，系统代打",
    offline: "连接不上服务器，正在重试…",
    over: "第 {n} 局结束", exhausted: "牌摸完了，查花猪、查大叫", threeWon: "三家已胡",
    refLine: "AI 坐你的位置打这副牌得 {x} 分",
    next: "下一局", lobby: "返回大厅",
    fan: "{n} 番", from: "{who}点炮", notWon: "没胡", pig: "花猪", notReady: "没下叫",
    patterns: { basic: "平胡", all_pungs: "对对胡", seven_pairs: "七对", full_flush: "清一色", root: "根", self_draw: "自摸",
      kong_draw: "杠上花", kong_discard: "杠上炮", rob_kong: "抢杠胡" },
    reasons: { win: "胡牌", win_paid: "别人胡牌", kong_concealed: "暗杠", kong_added: "补杠", kong_exposed: "明杠",
      flower_pig: "查花猪", not_ready: "查大叫", kong_refund: "退杠钱" },
    yours: "你的收支：",
    close: "知道了",
    rulesTitle: "规则（和常见的血战到底基本一样）",
    rulesList: [
      "108 张牌：万、筒、条，没有字牌和花牌。只能碰和杠，不能吃。",
      "换三张：开局每人选三张同一花色的牌，随机换给下家、对家或上家。",
      "定缺：每人选一门不要的花色。缺的那门必须先打完，手里有缺门的牌不能胡。",
      "血战到底：有人胡了牌局继续，直到三家胡牌或者牌摸完。可以一炮多响，可以抢杠胡。",
      "算分：底分 1，每一番翻一倍，4 番封顶（16 分）。对对胡 1 番，七对 2 番，清一色 2 番，每个根 1 番，自摸、杠上花、杠上炮、抢杠胡各加 1 番。点炮只有点炮的人给，自摸没胡的人都给。",
      "杠：暗杠没胡的每人给 2 分，补杠每人给 1 分，明杠点杠的人给 2 分。",
      "牌摸完时：花猪（手里还有缺门的牌）给每个不是花猪的未胡玩家 16 分；没下叫的给下叫的玩家他能胡的最大牌型的分；花猪和没下叫的要把收到的杠钱退回去。",
      "没有的规则：天胡地胡、海底捞月、金钩钓、带幺九、过手胡的限制、呼叫转移。",
      "倒计时：换三张 {ex} 秒，定缺 {vo} 秒，出牌 {tu} 秒，碰杠胡 {re} 秒。需要多想可以点“+30 秒”。超时系统代打：能胡就胡，出牌打刚摸的那张，其他情况过。",
      "手牌可以按住拖动自己摆，点“理牌”按花色和数字重新排好。右上角可以调 AI 出牌的速度。",
    ],
  },
  en: {
    title: "Sichuan Mahjong · Bloody Battle",
    sub: "One person against three AI players. A small experiment for a Stanford CS238 course project. Thank you for playing!",
    name: "Your name (your results are kept under it; use the same name to continue later)",
    namePh: "Nickname",
    exp: "How well do you know Sichuan Mahjong?",
    exps: ["Never played", "I know the rules", "I play sometimes", "I play often"],
    enter: "Enter",
    consent: "We record your name, every move and the score of every hand, for the course report only.",
    hello: "Hello, {name}",
    hands: "Hands played", total: "Total", mean: "Per hand", wins: "Hands won",
    start: "Start hand {n}", resume: "Continue hand {n}",
    howTitle: "How it works",
    how: "Every hand is a new random deal. The result is saved when the hand ends, and you are told what the AI scores in your seat on the same deal. A deal is fixed by its seed, which is shown at the top left of the table: the same seed always deals the same tiles, and the AI players see neither your hand nor the wall. You can enter a seed of your own before a hand. Play as many hands as you like. You can leave at any time and continue later.",
    board: "Leaderboard", player: "Player", refCol: "AI, same deals", rate: "Win rate", count: "Hands",
    boardNote: "\"AI, same deals\" is the mean score of the AI in your seat on the deals you played.",
    noBoard: "Nobody has finished a hand yet.",
    rules: "Rules", other: "Change name", lang: "中文",
    feedback: "Feedback", feedbackPh: "Bugs, ideas, complaints", send: "Send", thanks: "Received, thank you!",
    seats: ["You", "Right", "Across", "Left"],
    suits: ["characters", "dots", "bamboo"],
    ranks: "123456789",
    dealer: "Dealer", voidOf: "no {s}", won: "Won", wall: "{n} tiles left", deal: "Hand {n}",
    speeds: ["AI speed: slow", "AI speed: medium", "AI speed: fast", "AI speed: instant"], exit: "Leave",
    more: "+30 s", sort: "Sort", seed: "seed {n}",
    seedLabel: "Your own seed (optional): the same seed always deals the same tiles",
    seedPh: "Leave empty for a random deal",
    errors: {},
    pick: "Exchange: pick three tiles of one suit ({n}/3)",
    confirm: "Confirm",
    chooseVoid: "Choose the suit you give up",
    tiles: "{n} tiles",
    yourTurn: "Your turn",
    mustVoid: "Discard your {s} first",
    tapHint: "Tap a tile to select it, tap again to discard; drag to rearrange",
    asked: "{who} discarded {tile}",
    robbed: "{who} adds {tile} to a pung: you can rob it",
    waiting: "",
    win: "Win", selfDraw: "Win", kong: "Kong", pung: "Pung", pass: "Pass", rob: "Rob the kong",
    exDir: ["", "Exchange: your tiles went right, you got three from the left", "Exchange: swapped with the player across",
      "Exchange: your tiles went left, you got three from the right"],
    ev: { DISCARD: "{who}: discards {tile}", PUNG: "{who}: pung of {tile}", KONG_EXPOSED: "{who}: kong of {tile}",
      KONG_ADDED: "{who}: adds {tile} to a pung", KONG_CONCEALED: "{who}: concealed kong", WIN_DRAW: "{who}: wins by self-draw",
      WIN_DISCARD: "{who}: wins on {tile}", WIN_ROB: "{who}: robs the kong of {tile}" },
    timeout: "Time is up: played for you",
    offline: "Cannot reach the server, trying again…",
    over: "Hand {n} is over", exhausted: "the wall is empty", threeWon: "three players have won",
    refLine: "The AI in your seat scored {x} on this deal",
    next: "Next hand", lobby: "Back to the lobby",
    fan: "{n} fan", from: "{who} dealt in", notWon: "no win", pig: "flower pig", notReady: "not ready",
    patterns: { basic: "basic hand", all_pungs: "all pungs", seven_pairs: "seven pairs", full_flush: "full flush", root: "root",
      self_draw: "self-draw", kong_draw: "kong replacement", kong_discard: "kong discard", rob_kong: "robbed kong" },
    reasons: { win: "Wins", win_paid: "Others' wins", kong_concealed: "Concealed kongs", kong_added: "Added kongs",
      kong_exposed: "Exposed kongs", flower_pig: "Flower pig", not_ready: "Not ready", kong_refund: "Kong refunds" },
    yours: "Your payments: ",
    close: "OK",
    rulesTitle: "Rules",
    rulesList: [
      "108 tiles: characters, dots and bamboo, no honours and no flowers. Pungs and kongs only: a discard cannot be claimed for a sequence.",
      "Exchange: everybody picks three tiles of one suit; they are passed to the right, across or to the left, at random.",
      "Void suit: everybody gives up one suit. Its tiles must be discarded before any other, and a hand that holds one cannot win.",
      "Bloody battle: after a win the hand goes on until three players have won or the wall is empty. Several players may win on one discard, and an added kong can be robbed.",
      "Scoring: the base is 1 point, every fan doubles it, with a cap of 4 fan (16 points). All pungs 1 fan, seven pairs 2, full flush 2, each root (four copies of a tile) 1, and 1 each for a self-draw, a win on a kong replacement, on a kong discard and by robbing a kong. A win on a discard is paid by the discarder, a self-draw by everybody who has not won.",
      "Kongs: a concealed kong gets 2 points from everybody who has not won, an added kong 1 point from each of them, an exposed kong 2 points from the discarder.",
      "When the wall is empty: a flower pig (still holding void tiles) pays 16 points to every other player who has not won and is no pig; a player who is not ready pays every ready player the value of that player's best win; pigs and players who are not ready return the kong payments they received.",
      "Not in these rules: heavenly and earthly hands, last-tile bonuses, the single-tile wait, terminals in every set, the restriction on winning after passing a win, the transfer of kong payments.",
      "Clock: exchange {ex} s, void suit {vo} s, your turn {tu} s, a claim {re} s. Tap \"+30 s\" for more time. When time is up the system plays for you: it wins if it can, discards the tile just drawn, and passes otherwise.",
      "Drag the tiles of your hand to arrange them; \"Sort\" orders them by suit and rank again. The button at the top right sets how fast the AI players move.",
    ],
  },
};

const state = {
  lang: localStorage.getItem("scmj.lang") || ((navigator.language || "zh").startsWith("zh") ? "zh" : "en"),
  name: localStorage.getItem("scmj.name") || "",
  status: null,       // the player's record and the leaderboard, from the server
  screen: "lobby",
  view: null,         // the frame on the table
  queue: [],          // frames still to show
  epoch: 0,           // grows when the table is left, so that a running animation stops
  pumping: false,
  busy: false,        // a decision is on its way to the server
  sel: [],            // indexes of the selected tiles in `shown`
  shown: [],          // the tiles of the hand in the order they are displayed
  mark: -1,           // the seat whose latest discard is marked
  final: null,        // the reply that ended the hand
  speed: Number(localStorage.getItem("scmj.speed") || 1),  // index into SPEEDS
  manual: false,      // the person has arranged the hand: it is not sorted for them any more
  press: null,        // the tile of the hand that a finger or the mouse holds
  gone: [],           // places in `shown` of the tiles that the decision on its way gives away
  clockStart: 0,
  deadline: 0,
  timer: 0,
};

function T(key, vars) {
  let s = TEXT[state.lang][key];
  for (const k in vars || {}) s = s.replace("{" + k + "}", vars[k]);
  return s;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const signed = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x);
const signClass = (x) => (x > 0 ? "pos" : x < 0 ? "neg" : "");
const suitOf = (t) => Math.floor(t / 9);

function tileName(t) {
  const L = TEXT[state.lang];
  return state.lang === "zh" ? L.ranks[t % 9] + L.suits[suitOf(t)] : `${t % 9 + 1} of ${L.suits[suitOf(t)]}`;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

/* A button. A tap is taken from the pointer events, because a browser may give no click for
   the second of two fast taps at one place; the click still serves the keyboard. */
function button(text, cls, action) {
  const b = el("button", cls, text);
  let down = false, tapped = 0;
  b.onpointerdown = () => { down = true; };
  b.onpointerleave = b.onpointercancel = () => { down = false; };
  b.onpointerup = (e) => {
    if (!down || b.disabled) return;
    down = false;
    tapped = Date.now();
    action(e);
  };
  b.onclick = (e) => { if (Date.now() - tapped > 500) action(e); };
  return b;
}

function tileImg(t, size) {
  const img = el("img", "tile" + (size ? " " + size : ""));
  img.src = t < 0 ? "tiles/back.png" : `tiles/${t % 9 + 1}${SUITS[suitOf(t)]}.png`;
  img.alt = t < 0 ? "" : tileName(t);
  img.draggable = false;
  if (t >= 0) img.dataset.t = t;
  return img;
}

function toast(text, ms = 1800) {
  let t = document.getElementById("toast");
  if (!t) t = app.appendChild(el("div"));
  t.id = "toast";
  t.textContent = text;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.remove(), ms);
}

// ------------------------------------------------------------------ server

/* A request to the server. A failure of the network is retried for ever: every request
   can be repeated without harm, because a decision names the decision it answers. */
async function api(path, body) {
  for (let wait = 1000; ; wait = Math.min(wait * 1.6, 8000)) {
    try {
      const reply = await fetch(API + path, body && {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const data = await reply.json();
      return reply.ok ? data : { error: data.error || String(reply.status) };
    } catch (e) {
      toast(T("offline"), wait + 500);
      await sleep(wait);
      await findServer();
    }
  }
}

// The server may have moved to a new address since the page was loaded: read config.js again.
async function findServer() {
  try {
    const text = await (await fetch("config.js?t=" + Date.now())).text();
    const found = text.match(/SCMJ_API\s*=\s*"([^"]*)"/);
    if (found) API = found[1].replace(/\/+$/, "");
  } catch (e) { /* the next attempt will try again */ }
}

// ------------------------------------------------------------------ layout

/* The table is drawn in landscape. On a phone held upright, the whole page is turned by a
   quarter. --tw, the width of a tile of the hand, follows the size of the window. */
function layout() {
  let w = window.innerWidth, h = window.innerHeight;
  const turned = state.screen === "table" && h > w;
  app.classList.toggle("rot", turned);
  if (turned) [w, h] = [h, w];
  app.style.width = w + "px";
  app.style.height = h + "px";
  const tw = Math.max(20, Math.min(62, (w - Math.max(74, 0.12 * w) - 40) / 14.6, h * 0.13));
  app.style.setProperty("--tw", tw.toFixed(1) + "px");
}
window.addEventListener("resize", layout);

// ------------------------------------------------------------------ lobby

function setLang(lang) {
  state.lang = lang;
  localStorage.setItem("scmj.lang", lang);
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  document.title = T("title");
}

async function openLobby() {
  state.epoch++;
  state.queue = [];
  stopClock();
  state.screen = "lobby";
  state.view = null;
  closeVeil();
  layout();
  if (state.name) {
    const status = await api("/api/status", { name: state.name });
    state.status = status.error ? null : status;
    if (status.error) state.name = "";
  }
  if (state.screen === "lobby") renderLobby();
}

function renderLobby() {
  stage.replaceChildren();
  const lobby = stage.appendChild(el("div"));
  lobby.id = "lobby";
  const top = lobby.appendChild(el("div", "topright"));
  top.append(button(T("lang"), "link", () => { setLang(state.lang === "zh" ? "en" : "zh"); renderLobby(); }));
  lobby.append(el("h1", "", T("title")), el("div", "sub", T("sub")));

  const card = lobby.appendChild(el("div", "card"));
  const s = state.status;
  if (!s) {
    card.append(el("label", "", T("name")));
    const name = card.appendChild(el("input"));
    name.maxLength = 20;
    name.placeholder = T("namePh");
    name.value = state.name;
    card.append(el("label", "", T("exp")));
    const exp = card.appendChild(el("select"));
    T("exps").forEach((text, i) => { const o = exp.appendChild(el("option", "", text)); o.value = i; });
    exp.value = 2;
    card.append(el("p", "", T("consent")));
    const enter = async () => {
      if (!name.value.trim()) return name.focus();
      const reply = await api("/api/join", { name: name.value, experience: { level: Number(exp.value), lang: state.lang } });
      if (reply.error) return toast(reply.error, 3000);
      state.name = reply.name;
      state.status = reply;
      localStorage.setItem("scmj.name", reply.name);
      renderLobby();
    };
    name.onkeydown = (e) => { if (e.key === "Enter") enter(); };
    card.append(button(T("enter"), "primary big", enter));
  } else {
    card.append(el("h2", "", T("hello", { name: s.name })));
    const stats = card.appendChild(el("div", "stats"));
    const mean = s.hands ? s.total / s.hands : 0;
    for (const [value, label, cls] of [[s.hands, T("hands"), ""], [signed(s.total), T("total"), signClass(s.total)],
      [s.hands ? signed(Number(mean.toFixed(2))) : "–", T("mean"), signClass(mean)], [s.wins, T("wins"), ""]]) {
      const box = stats.appendChild(el("div", "stat"));
      box.append(el("b", cls, value), el("span", "", label));
    }
    let seedBox = null;
    card.append(button(T(s.in_progress ? "resume" : "start", { n: s.next_hand }), "primary big",
      () => openTable(seedBox && seedBox.value.trim() !== "" ? Number(seedBox.value) : undefined)));
    if (!s.in_progress) {  // the player may name the seed of the next deal
      card.append(el("label", "", T("seedLabel")));
      seedBox = card.appendChild(el("input"));
      seedBox.type = "number";
      seedBox.inputMode = "numeric";
      seedBox.min = 0;
      seedBox.max = 1999999999;
      seedBox.step = 1;
      seedBox.placeholder = T("seedPh");
    }
    const row = card.appendChild(el("div", "row"));
    row.style.marginTop = "10px";
    row.append(button(T("rules"), "", showRules), button(T("other"), "link", () => {
      localStorage.removeItem("scmj.name");
      state.name = "";
      state.status = null;
      renderLobby();
    }));
  }

  const how = lobby.appendChild(el("div", "card"));
  how.append(el("h2", "", T("howTitle")), el("p", "", T("how")));
  if (!s) how.append(button(T("rules"), "", showRules));

  const board = lobby.appendChild(el("div", "card"));
  board.append(el("h2", "", T("board")));
  const rows = s ? s.leaderboard : state.board || [];
  if (!rows.length) board.append(el("p", "", T("noBoard")));
  else {
    const table = board.appendChild(el("table"));
    const head = table.appendChild(el("tr"));
    for (const h of ["#", T("player"), T("count"), T("mean"), T("refCol"), T("rate")]) head.append(el("th", "", h));
    rows.forEach((r, i) => {
      const tr = table.appendChild(el("tr", s && r.name === s.name ? "me" : ""));
      for (const cell of [i + 1, r.name, r.hands, signed(r.mean), signed(r.reference), Math.round(r.win_rate * 100) + "%"])
        tr.append(el("td", "", cell));
    });
    board.append(el("p", "", T("boardNote")));
  }

  if (s) {
    const fb = lobby.appendChild(el("div", "card"));
    fb.append(el("h2", "", T("feedback")));
    const text = fb.appendChild(el("textarea"));
    text.rows = 2;
    text.maxLength = 2000;
    text.placeholder = T("feedbackPh");
    const row = fb.appendChild(el("div", "row"));
    row.style.marginTop = "8px";
    row.append(button(T("send"), "", async () => {
      if (!text.value.trim()) return;
      const reply = await api("/api/feedback", { name: state.name, text: text.value });
      if (!reply.error) text.value = "";
      toast(reply.error || T("thanks"));
    }));
  }
}

function showRules() {
  const c = state.clock || {};
  const limits = { ex: c.EXCHANGE || 40, vo: c.VOID || 20, tu: c.TURN || 25, re: c.RESPONSE || 15 };
  const veil = openVeil();
  veil.append(el("h2", "", T("rulesTitle")));
  const list = veil.appendChild(el("div", "body")).appendChild(el("ul"));
  for (const item of T("rulesList")) {
    let text = item;
    for (const k in limits) text = text.replace("{" + k + "}", limits[k]);
    list.append(el("li", "", text));
  }
  const buttons = veil.appendChild(el("div", "buttons"));
  buttons.append(button(T("close"), "primary", closeVeil));
}

function openVeil() {
  closeVeil();
  const veil = app.appendChild(el("div"));
  veil.id = "veil";
  return veil.appendChild(el("div", "box"));
}

function closeVeil() {
  const veil = document.getElementById("veil");
  if (veil) veil.remove();
}

// ------------------------------------------------------------------ table: frames

// What the server says when it refuses, in the player's language if we have it.
function refusal(message) {
  return T("errors")[message] || message;
}

async function openTable(seed) {
  state.screen = "table";
  state.view = null;
  state.final = null;
  state.queue = [];
  state.sel = [];
  state.shown = [];
  state.manual = false;
  state.press = null;
  state.mark = -1;
  const epoch = ++state.epoch;
  layout();
  closeVeil();
  stage.replaceChildren();
  const reply = await api("/api/start", seed === undefined ? { name: state.name } : { name: state.name, seed });
  if (epoch !== state.epoch) return;
  if (reply.error) { toast(refusal(reply.error), 3500); return openLobby(); }
  play(reply);
}

function play(reply) {
  if (reply.result) state.final = reply;
  if (reply.status) state.status = reply.status;
  state.queue.push(...reply.frames);
  if (!state.pumping) pump();
}

async function pump() {
  const epoch = state.epoch;
  state.pumping = true;
  while (state.queue.length && epoch === state.epoch) {
    // The table is not redrawn under a tile that is being dragged.
    while (state.press && Date.now() - state.press.at < 5000 && epoch === state.epoch) await sleep(40);
    state.press = null;
    if (epoch !== state.epoch) break;
    const view = state.queue.shift();
    show(view);
    if (state.queue.length) await sleep(frameDelay(view));
  }
  state.pumping = false;
  if (epoch !== state.epoch) return;
  const view = state.view;
  if (view.over && state.final) {
    await sleep(SPEEDS[state.speed] ? 1200 : 300);
    if (epoch === state.epoch) showResult();
  } else if (view.to_act) startClock(view.limit);
}

function frameDelay(view) {
  const factor = SPEEDS[state.speed];
  let ms = 0;
  for (const e of view.events) {
    const own = e.player === 0 && (e.type === "DISCARD" || e.type === "DRAW");  // the person saw it happen
    const think = e.type === "DRAW" ? 0.75 + 0.5 * Math.random() : 1;  // an agent does not always take the same time
    ms = Math.max(ms, own ? 260 : (DELAY[e.type] || 300) * (factor || 1) * think);
  }
  return factor ? ms : Math.min(ms, 200);
}

// ------------------------------------------------------------------ table: clock

function startClock(seconds) {
  stopClock();
  state.clockStart = Date.now();
  state.deadline = state.clockStart + seconds * 1000;
  state.timer = setInterval(tick, 200);
  tick();
}

// The person asks for more time: 30 seconds, up to two minutes on the clock.
function moreTime() {
  if (!state.timer) return;
  state.deadline = Math.min(state.deadline + 30000, Date.now() + 120000);
  tick();
}

function stopClock() {
  clearInterval(state.timer);
  state.timer = 0;
  const clock = document.getElementById("clock");
  if (clock) { clock.textContent = ""; clock.className = ""; }
}

function tick() {
  const left = Math.ceil((state.deadline - Date.now()) / 1000);
  const clock = document.getElementById("clock");
  if (clock) {
    clock.textContent = Math.max(0, left);
    clock.className = left <= 5 ? "low" : "";
  }
  if (left <= 0) {
    toast(T("timeout"));
    send(null);
  }
}

// ------------------------------------------------------------------ table: decisions

async function send(actions, gone = []) {
  const view = state.view;
  if (state.busy || !view || !view.to_act) return;
  state.busy = true;
  state.gone = gone;
  const epoch = state.epoch;
  const think = state.timer ? (Date.now() - state.clockStart) / 1000 : 0;  // seconds the clock has run
  const body = { name: state.name, deal: view.deal, decision: view.decision, think: Number(think.toFixed(2)) };
  if (actions) body.actions = actions;
  else body.timeout = true;
  stopClock();
  const reply = await api("/api/act", body);
  state.busy = false;
  if (epoch !== state.epoch) return;
  state.sel = [];
  if (reply.error) {  // the server refused: show the table as the server has it
    toast(reply.error, 3000);
    const again = await api("/api/start", { name: state.name });
    if (epoch !== state.epoch) return;
    if (again.error) return openLobby();
    return play(again);
  }
  play(reply);
}

function onTile(i) {
  const view = state.view;
  if (!view.to_act || state.busy) return;
  const t = state.shown[i];
  if (view.phase === "TURN") {
    if (!view.legal.includes(t)) return;
    if (state.sel[0] === i) return send([t], [i]);
    state.sel = [i];
  } else if (view.phase === "EXCHANGE") {
    const at = state.sel.indexOf(i);
    if (at >= 0) state.sel.splice(at, 1);
    else if (state.sel.length < 3 && pickable(view, t)) state.sel.push(i);
    else return;
  } else return;
  refresh();
}

// Whether tile t can be added to the tiles picked for the exchange.
function pickable(view, t) {
  if (!view.legal.includes(EXCHANGE + t)) return false;
  return !state.sel.length || suitOf(state.shown[state.sel[0]]) === suitOf(t);
}

// ------------------------------------------------------------------ table: drawing

function show(view) {
  const before = state.view && state.view.deal === view.deal ? state.view : null;
  state.view = view;
  state.sel = [];
  for (const e of view.events) {
    if (e.type === "DISCARD") state.mark = e.player;
    else if (e.type === "PUNG" || e.type === "KONG_EXPOSED") state.mark = -1;
  }
  if (!before && view.trigger) state.mark = view.trigger.player;

  stage.replaceChildren();
  const table = stage.appendChild(el("div"));
  table.id = "table";

  const top = table.appendChild(el("div"));
  top.id = "top";
  top.append(el("b", "", T("deal", { n: view.number })), el("span", "", T("seed", { n: view.deal })),
    el("span", "", T("wall", { n: view.wall })), el("span", "grow"),
    button(T("speeds")[state.speed], "", (e) => {
      state.speed = (state.speed + 1) % SPEEDS.length;
      localStorage.setItem("scmj.speed", state.speed);
      e.currentTarget.textContent = T("speeds")[state.speed];
    }),
    button(T("rules"), "", showRules), button(T("exit"), "", openLobby));

  const panels = [];
  for (const r of [3, 2, 1]) panels[r] = table.appendChild(seatPanel(view, r));

  const board = table.appendChild(el("div"));
  board.id = "board";
  for (const r of [3, 2, 1, 0]) {
    const river = board.appendChild(el("div", "river"));
    river.id = "r" + r;
    const rows = Math.ceil(view.seats[r].discards.length / (r % 2 ? 6 : 10));
    view.seats[r].discards.forEach((t, i, all) => {
      const img = river.appendChild(tileImg(t, rows > (r % 2 ? 5 : 2) ? "xs" : "s"));  // a long river gets smaller tiles
      if (r === state.mark && i === all.length - 1) img.classList.add("last");
    });
  }
  const center = board.appendChild(el("div"));
  center.id = "center";
  const clock = center.appendChild(el("span"));
  clock.id = "clock";
  const msg = center.appendChild(el("span", "", message(view)));
  msg.id = "msg";
  if (view.trigger && view.to_act) center.append(tileImg(view.trigger.tile, "s"));
  if (view.to_act) center.append(button(T("more"), "more", moreTime));

  const me = table.appendChild(el("div"));
  me.id = "me";
  const actions = me.appendChild(el("div"));
  actions.id = "actions";
  const row = me.appendChild(el("div"));
  row.id = "myrow";
  panels[0] = row.appendChild(seatPanel(view, 0));
  panels[0].id = "myinfo";
  if (!view.seats[0].won) panels[0].append(button(T("sort"), "sort", sortHand));
  const hand = row.appendChild(el("div"));
  hand.id = "hand";
  const melds = row.appendChild(el("div"));
  melds.id = "mymelds";
  for (const m of view.seats[0].melds) melds.append(meldBox(m, "m"));

  state.shown = arrange(view);
  state.gone = [];

  // What just happened: a call over the seat, and the points that changed hands.
  for (const e of view.events) {
    const word = e.type === "PUNG" ? T("pung") : KONGS.includes(e.type) ? T("kong")
      : e.type === "WIN_DRAW" ? T("selfDraw") : e.type === "WIN_ROB" ? T("rob") : e.type === "WIN_DISCARD" ? T("win") : "";
    if (word && e.player >= 0) panels[e.player].append(el("div", "bubble", word));
    if (e.type === "EXCHANGE") toast(T("exDir")[e.value], 3500);
  }
  if (before) view.seats.forEach((seat, r) => {
    const change = seat.score - before.seats[r].score;
    if (change) panels[r].append(el("div", "delta " + signClass(change), signed(change)));
  });
  drawHand();
}

/* The hand in the order it is shown. It is sorted by suit and rank with the void suit at the
   right end, until the person moves a tile: from then on the tiles stay where they are and
   new ones go to the right end. The tile just drawn is the last one either way. */
function arrange(view) {
  if (!state.manual) {
    const v = view.seats[0].void;
    const tiles = view.hand.filter((t) => suitOf(t) !== v).concat(view.hand.filter((t) => suitOf(t) === v));
    if (view.drawn >= 0) tiles.push(tiles.splice(tiles.lastIndexOf(view.drawn), 1)[0]);
    return tiles;
  }
  // Of two equal tiles, the one that the person gave away is the one that leaves its place.
  const rest = [...view.hand], tiles = [];
  for (const t of state.shown.filter((_, i) => !state.gone.includes(i))) {
    const at = rest.indexOf(t);
    if (at >= 0) tiles.push(rest.splice(at, 1)[0]);
  }
  return tiles.concat(rest);
}

function drawHand() {
  const view = state.view, hand = document.getElementById("hand");
  if (!view || !hand) return;
  hand.replaceChildren();
  const tiles = state.shown;
  const fresh = view.phase === "VOID" ? [...view.exchange.in] : [];  // mark the tiles that the exchange brought
  tiles.forEach((t, i) => {
    const img = hand.appendChild(tileImg(t));
    if (t === view.drawn && i === tiles.length - 1) img.classList.add("drawn");
    const at = fresh.indexOf(t);
    if (at >= 0) { fresh.splice(at, 1); img.classList.add("fresh"); }
    img.onpointerdown = (e) => pressTile(e, i);
  });
  refresh();
}

// The button that sorts the hand again after the person has arranged it.
function sortHand() {
  if (state.press || !state.view) return;
  state.manual = false;
  state.sel = [];
  state.shown = arrange(state.view);
  drawHand();
}

/* A tile of the hand is tapped, or dragged to another place. All distances are in the coordinates of the table, which is
   turned by a quarter on a phone held upright. */
function pressTile(e, i) {
  if (e.button > 0 || state.press) return;
  const img = e.currentTarget;
  state.press = { i, to: i, id: e.pointerId, x: e.clientX, y: e.clientY, img, moved: false, at: Date.now() };
  img.setPointerCapture(e.pointerId);
  img.onpointermove = dragTile;
  img.onpointerup = img.onpointercancel = dropTile;
}

function dragTile(e) {
  const p = state.press;
  if (!p || e.pointerId !== p.id) return;
  moveTile(p, e);
}

// Put the held tile where the pointer is and find the place it would be dropped at.
function moveTile(p, e) {
  const turned = app.classList.contains("rot");
  const along = turned ? e.clientY - p.y : e.clientX - p.x;
  const across = turned ? p.x - e.clientX : e.clientY - p.y;
  if (!p.moved && Math.hypot(along, across) < 8) return;
  p.moved = true;
  p.at = Date.now();
  p.img.classList.add("drag");
  p.img.style.transform = `translate(${along}px, ${across}px) scale(1.06)`;
  // The tile goes before the first other tile whose middle is to the right of its own middle.
  const others = [...p.img.parentNode.children].filter((x) => x !== p.img);
  const middle = p.img.offsetLeft + p.img.offsetWidth / 2 + along;
  p.to = others.filter((x) => x.offsetLeft + x.offsetWidth / 2 < middle).length;
  others.forEach((x, j) => {
    x.classList.toggle("before", j === p.to);
    x.classList.toggle("after", p.to === others.length && j === others.length - 1);
  });
}

function dropTile(e) {
  const p = state.press;
  if (!p || e.pointerId !== p.id) return;
  state.press = null;
  p.img.onpointermove = p.img.onpointerup = p.img.onpointercancel = null;
  if (e.type === "pointerup") moveTile(p, e);  // the tile is dropped where the pointer was let go
  if (!p.moved) {
    if (e.type === "pointerup") onTile(p.i);  // it did not move: a tap
    return;
  }
  if (e.type === "pointerup" && p.to !== p.i) {
    const order = state.shown.map((t, j) => ({ t, selected: state.sel.includes(j) }));
    order.splice(p.to, 0, order.splice(p.i, 1)[0]);
    state.shown = order.map((o) => o.t);
    state.sel = order.map((o, j) => (o.selected ? j : -1)).filter((j) => j >= 0);
    state.manual = true;
  }
  drawHand();
}

function seatPanel(view, r) {
  const seat = view.seats[r];
  const panel = el("div", `seat seat${r}` + (view.turn === r ? " active" : "") + (seat.won ? " out" : ""));
  const who = panel.appendChild(el("div", "who"));
  who.append(el("b", "", T("seats")[r]));
  if (r) who.append(el("span", "badge ai", "AI"));
  if (view.dealer === r) who.append(el("span", "badge dealer", T("dealer")));
  if (seat.void >= 0) who.append(el("span", "badge", T("voidOf", { s: T("suits")[seat.void] })));
  if (seat.won) who.append(el("span", "badge won", T("won")));
  who.append(el("span", "score " + signClass(seat.score), signed(seat.score)));
  if (r) {
    const backs = panel.appendChild(el("div", "backs"));
    if (seat.win) backs.append(tileImg(seat.win.tile, "s"), el("span", "", fanText(seat.win)));
    else backs.append(tileImg(-1, "s"), el("span", "", "×" + seat.hand_size));
    const melds = panel.appendChild(el("div", "melds"));
    for (const m of seat.melds) melds.append(meldBox(m, "s"));
  } else if (seat.win) {
    const backs = panel.appendChild(el("div", "backs"));
    backs.append(tileImg(seat.win.tile, "s"), el("span", "", fanText(seat.win)));
  }
  return panel;
}

function fanText(win) {
  return win.fan ? T("fan", { n: win.fan }) : T("patterns").basic;
}

function meldBox(m, size) {
  const box = el("div", "meld");
  const n = m.type === "PUNG" ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const hidden = m.type === "KONG_CONCEALED" && (m.tile < 0 || i === 0 || i === 3);
    box.append(tileImg(hidden ? -1 : m.tile, size));
  }
  return box;
}

function who(r) {
  return T("seats")[r];
}

// The line in the middle of the table: what the person is asked, or what just happened.
function message(view) {
  if (view.to_act) {
    if (view.phase === "TURN") {
      const v = view.seats[0].void;
      return view.hand.some((t) => suitOf(t) === v) ? T("mustVoid", { s: T("suits")[v] }) : T("yourTurn");
    }
    if (view.phase === "RESPONSE") return T("asked", { who: who(view.trigger.player), tile: "" });
    if (view.phase === "ROB_KONG") return T("robbed", { who: who(view.trigger.player), tile: "" });
    return "";
  }
  for (let i = view.events.length - 1; i >= 0; i--) {
    const e = view.events[i];
    if (TEXT[state.lang].ev[e.type]) return TEXT[state.lang].ev[e.type].replace("{who}", who(e.player)).replace("{tile}", e.tile >= 0 ? tileName(e.tile) : "");
  }
  return T("waiting");
}

/* Draw what depends on the selection: the raised tiles, the tiles that cannot be chosen,
   the copies on the table of the selected tile, and the buttons. */
function refresh() {
  const view = state.view;
  const hand = document.getElementById("hand");
  const actions = document.getElementById("actions");
  if (!view || !hand) return;
  const turn = view.to_act && view.phase === "TURN", exchange = view.to_act && view.phase === "EXCHANGE";
  [...hand.children].forEach((img, i) => {
    const t = state.shown[i], selected = state.sel.includes(i);
    img.classList.toggle("sel", selected);
    const usable = turn ? view.legal.includes(t) : exchange ? selected || (state.sel.length < 3 && pickable(view, t)) : true;
    img.classList.toggle("dim", !usable || view.seats[0].won);
  });
  const chosen = turn && state.sel.length ? String(state.shown[state.sel[0]]) : null;
  for (const img of document.querySelectorAll("#board img.tile, .melds img.tile, #mymelds img.tile"))
    img.classList.toggle("same", img.dataset.t === chosen);

  actions.replaceChildren();
  if (!view.to_act) return;
  const legal = view.legal;
  if (turn && !legal.some((a) => a >= EXCHANGE)) actions.append(el("span", "hint", T("tapHint")));
  if (exchange) {
    actions.append(el("span", "hint", T("pick", { n: state.sel.length })));
    const ok = actions.appendChild(button(T("confirm"), "ok", () => send(state.sel.map((i) => EXCHANGE + state.shown[i]), [...state.sel])));
    ok.disabled = state.sel.length !== 3;
  } else if (view.phase === "VOID") {
    actions.append(el("span", "hint", T("chooseVoid")));
    for (let s = 0; s < 3; s++) {
      if (!legal.includes(VOID + s)) continue;
      const n = view.hand.filter((t) => suitOf(t) === s).length;
      actions.append(button(`${T("suits")[s]} · ${T("tiles", { n })}`, "suit", () => send([VOID + s])));
    }
  } else {
    if (legal.includes(WIN))
      actions.append(button(T(view.phase === "TURN" ? "selfDraw" : view.phase === "ROB_KONG" ? "rob" : "win"), "win", () => send([WIN])));
    for (const a of legal) {
      if (a === KONG) actions.append(button(T("kong"), "kong", () => send([a])));
      else if (a >= CONCEALED_KONG && a < PUNG) {
        const b = actions.appendChild(button(T("kong"), "kong", () => send([a])));
        b.append(tileImg((a - CONCEALED_KONG) % 27, "s"));
      }
    }
    if (legal.includes(PUNG)) actions.append(button(T("pung"), "pung", () => send([PUNG])));
    if (legal.includes(PASS)) actions.append(button(T("pass"), "pass", () => send([PASS])));
  }
}

// ------------------------------------------------------------------ table: the end of a hand

function showResult() {
  const { result, reference } = state.final;
  const view = state.view;
  const outer = openVeil();
  const head = outer.appendChild(el("div", "head"));
  head.append(el("h2", "", `${T("over", { n: view.number })} · ${T(result.exhausted ? "exhausted" : "threeWon")}`),
    el("span", "ref", `${T("seed", { n: view.deal })} · ${T("refLine", { x: signed(reference) })}`), el("span", "mine " + signClass(result.scores[0]), signed(result.scores[0])));
  const box = outer.appendChild(el("div", "body"));

  const reasonsOf = (r) => {  // what the settlement of an empty wall found about seat r
    const paid = result.payments.filter((p) => p.payer === r).map((p) => p.reason);
    return paid.includes("flower_pig") ? T("pig") : paid.includes("not_ready") ? T("notReady") : T("notWon");
  };
  for (let r = 0; r < 4; r++) {
    const line = box.appendChild(el("div", "line"));
    line.append(el("span", "name", who(r)), el("span", "pts " + signClass(result.scores[r]), signed(result.scores[r])));
    const tiles = line.appendChild(el("div", "tiles"));
    for (const t of result.hands[r]) tiles.append(tileImg(t, "s"));
    for (const m of result.melds[r]) {
      tiles.append(el("span", "gap"));
      for (let i = 0; i < (m.type === "PUNG" ? 3 : 4); i++) tiles.append(tileImg(m.tile, "s"));
    }
    const win = result.wins.find((w) => w.player === r);
    let how = reasonsOf(r);
    if (win) {
      if (win.src >= 0) {  // a tile won from a discard is not part of the hand
        tiles.append(el("span", "gap"));
        tiles.appendChild(tileImg(win.tile, "s")).classList.add("last");
      }
      const names = win.patterns.map((p) => T("patterns")[p]);
      how = [...names, T("fan", { n: win.fan }), win.src >= 0 ? T("from", { who: who(win.src) }) : null].filter(Boolean).join(" · ");
    }
    line.append(el("div", "how", how));
  }

  const sums = {};
  for (const p of result.payments) {
    if (p.payee === 0) sums[p.reason] = (sums[p.reason] || 0) + p.amount;
    if (p.payer === 0) {
      const key = p.reason === "win" ? "win_paid" : p.reason;
      sums[key] = (sums[key] || 0) - p.amount;
    }
  }
  const parts = Object.entries(sums).filter(([, x]) => x).map(([k, x]) => `${T("reasons")[k]} ${signed(x)}`);
  if (parts.length) box.append(el("div", "pay", T("yours") + parts.join("　")));

  const buttons = outer.appendChild(el("div", "buttons"));
  buttons.append(button(T("lobby"), "", openLobby), button(T("next"), "primary", () => openTable()));
}

// ------------------------------------------------------------------ start

setLang(state.lang);
for (const name of ["back", ...[..."mps"].flatMap((s) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((r) => r + s))])
  new Image().src = `tiles/${name}.png`;  // load the pictures before the first hand
api("/api/leaderboard").then((reply) => {
  state.board = reply.leaderboard || [];
  state.clock = reply.clock;
  if (state.screen === "lobby" && !state.status) renderLobby();
});
openLobby();
