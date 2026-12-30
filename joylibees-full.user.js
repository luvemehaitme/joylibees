// ==UserScript==
// @name         Joylibees.
// @namespace    https://aistudio.google.com/
// @version      5.2.0
// @description  Joylibees RP Studio
// @match        https://aistudio.google.com/*
// @match        *://*.youtube.com/*
// @match        *://youtube.com/*
// @updateURL    https://raw.githubusercontent.com/luvemehaitme/joylibees/main/joylibees-full.user.js
// @downloadURL  https://raw.githubusercontent.com/luvemehaitme/joylibees/main/joylibees-full.user.js
// @run-at       document-start
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM_setClipboard
// @connect      docs.google.com
// @connect      googleusercontent.com
// @connect      files.catbox.moe
// @connect      youtube.com
// @connect      www.youtube.com
// @connect      api.rss2json.com
// @connect      *
// ==/UserScript==

(async function () {
  "use strict";

/* === 💿 CẦU NỐI HÚT CLIP TRÊN WEB YOUTUBE (0% LAG · CHẠY CẢ DESKTOP & MOBILE) === */
  if (/(?:^|\.)youtube\.com$/i.test(location.hostname)) {
    if (window !== window.top || /^\/embed\b/i.test(location.pathname) || window.__JB_YT_HARVESTER__) return;
    window.__JB_YT_HARVESTER__ = true;

    const getYtMeta = () => {
      const path = location.pathname || "/";
      const sp = new URLSearchParams(location.search);
      const listId = sp.get("list") || "";
      const watchVid = sp.get("v") || "";
      const isPlaylist = /^\/playlist\b/i.test(path) && !!listId;
      const isWatch = /^\/watch\b/i.test(path) && !!watchVid;
      const cleanDocTitle = (document.title || "").replace(/^\(\d+\)\s*/, "").replace(/\s*-\s*YouTube$/i, "").trim();

      let name = "";
      if (isPlaylist) {
        const h = document.querySelector("yt-dynamic-sizing-formatted-string, h1.ytd-playlist-header-renderer, .page-header-view-model-wiz__page-header-title h1, ytm-playlist-header-renderer h1, h1");
        name = (h && h.textContent || "").trim() || cleanDocTitle || "Playlist YouTube";
        return { kind: "playlist", name, url: `https://www.youtube.com/playlist?list=${listId}`, listId };
      }
      if (isWatch) {
        const ch = document.querySelector("ytd-watch-metadata ytd-channel-name a, .slim-owner-channel-name, #owner #channel-name a");
        name = (ch && ch.textContent || "").trim() || "Clip lẻ";
        return { kind: "single", name, url: `https://www.youtube.com/watch?v=${watchVid}`, vid: watchVid };
      }
      const chH = document.querySelector(".page-header-view-model-wiz__page-header-title h1, h1.dynamicTextViewModelH1, ytd-channel-name #text, ytm-channel-header-renderer h1, #channel-header-container #text");
      name = (chH && chH.textContent || "").replace(/\s+/g, " ").trim() || cleanDocTitle || "Kênh YouTube";
      const basePath = (path.match(/^\/(?:@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)/i) || [path])[0];
      return { kind: "channel", name, url: `https://www.youtube.com${basePath}` };
    };

    const scanPageVideos = () => {
      const meta = getYtMeta();
      const out = [], seen = new Set();
      const pushV = (id, title, dur = "") => {
        if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id) || seen.has(id)) return;
        const t = String(title || "").replace(/\s+/g, " ").trim();
        if (!t || /^(?:phát tất cả|play all|xem sau|watch later)$/i.test(t)) return;
        seen.add(id);
        out.push({ id, title: t, dur: String(dur || "").trim() });
      };

      if (meta.kind === "single") {
        const h = document.querySelector("h1.ytd-watch-metadata yt-formatted-string, h1.ytd-watch-metadata, .slim-video-information-title, h1.title");
        const tit = (h && h.textContent || "").trim() || (document.title || "").replace(/^\(\d+\)\s*/, "").replace(/\s*-\s*YouTube$/i, "").trim();
        pushV(meta.vid, tit, "");
        return { meta, videos: out };
      }

      const activeBrowse = Array.from(document.querySelectorAll("ytd-browse, ytm-browse")).find((n) => n.offsetParent !== null && !n.hasAttribute("hidden"))
        || document.querySelector("#primary, main") || document.body;
      if (!activeBrowse) return { meta, videos: out };

      const cards = activeBrowse.querySelectorAll(
        "ytd-rich-grid-media, ytd-grid-video-renderer, ytd-playlist-video-renderer, yt-lockup-view-model, ytm-video-with-context-renderer, ytm-compact-video-renderer, ytm-playlist-video-renderer, ytm-rich-item-renderer"
      );

      const readCard = (card) => {
        const a = card.querySelector('a#video-title-link[href*="/watch"], a#video-title[href*="/watch"], a[href*="/watch?v="]');
        if (!a) return;
        const href = a.getAttribute("href") || "";
        if (/\/shorts\//i.test(href)) return;
        const m = href.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
        if (!m) return;
        const tNode = card.querySelector("#video-title, h3, .media-item-headline, .compact-media-item-headline, .yt-lockup-metadata-view-model__title");
        const title = (tNode && (tNode.getAttribute("title") || tNode.textContent)) || a.getAttribute("title") || a.textContent || "";
        let dur = "";
        const dNode = card.querySelector("badge-shape .badge-shape-wiz__text, ytd-thumbnail-overlay-time-status-renderer, .time-status, .ytm-time-status");
        if (dNode) {
          const dm = (dNode.textContent || "").trim().match(/\d+:\d+(?::\d+)?/);
          if (dm) dur = dm[0];
        }
        pushV(m[1], title, dur);
      };

      if (cards.length) cards.forEach(readCard);
      else {
        for (const a of activeBrowse.querySelectorAll('a[href*="/watch?v="]')) {
          if (a.closest("ytd-miniplayer, ytd-masthead, #secondary, nav")) continue;
          const m = (a.getAttribute("href") || "").match(/[?&]v=([a-zA-Z0-9_-]{11})/);
          if (!m) continue;
          pushV(m[1], a.getAttribute("title") || a.textContent || "", "");
        }
      }
      return { meta, videos: out };
    };

    const showYtToast = (msg) => {
      let t = document.getElementById("jb-yth-toast");
      if (!t) {
        t = document.createElement("div");
        t.id = "jb-yth-toast";
        t.style.cssText = "position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:2147483640;padding:9px 16px;border-radius:999px;background:#161922;color:#FFE082;border:1.5px solid #F472B6;font:700 12.5px system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.5);pointer-events:none;transition:opacity .2s;max-width:92vw;text-align:center";
        (document.body || document.documentElement).appendChild(t);
      }
      t.textContent = msg;
      t.style.opacity = "1";
      clearTimeout(t.__tm);
      t.__tm = setTimeout(() => { t.style.opacity = "0"; }, 3200);
    };

    const ytCopyStr = async (str, okMsg) => {
      let ok = false;
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(str); ok = true; } } catch {}
      if (!ok) {
        try {
          const ta = document.createElement("textarea");
          ta.value = str; ta.style.cssText = "position:fixed;left:0;top:0;opacity:0;font-size:16px";
          document.body.appendChild(ta); ta.focus(); ta.select(); ok = document.execCommand("copy"); ta.remove();
        } catch {}
      }
      if (!ok && typeof GM_setClipboard === "function") { try { GM_setClipboard(str, "text"); ok = true; } catch {} }
      showYtToast(ok ? okMsg : "Không copy được — hãy thử lại!");
    };

    let fab = null, pop = null, popOpen = false, autoScrolling = false;

    const pushToJoylibees = (copyBackup = false) => {
      const { meta, videos } = scanPageVideos();
      if (!videos.length) {
        showYtToast("⚠️ Chưa thấy tập nào — vào tab “Video” của kênh hoặc Playlist rồi cuộn nhé!");
        return;
      }
      const batch = { kind: meta.kind, name: meta.name, url: meta.url, videos, ts: Date.now() };
      let gmOk = false;
      try {
        if (typeof GM_getValue === "function" && typeof GM_setValue === "function") {
          const raw = GM_getValue("jb:ytBridgeQueue", "[]");
          const q = Array.isArray(raw) ? raw : JSON.parse(raw || "[]");
          q.push(batch);
          GM_setValue("jb:ytBridgeQueue", JSON.stringify(q.slice(-15)));
          gmOk = true;
        }
      } catch {}
      if (copyBackup || !gmOk) {
        ytCopyStr(JSON.stringify({ __jbYtHarv: 1, batch }), `💿 Đã hút ${videos.length} tập & copy mã nạp (về AI Studio bấm “📋 Dán” nếu chưa tự vào)!`);
      } else {
        showYtToast(`💿 Đã hút ${videos.length} tập của “${meta.name}” → Quay lại tab AI Studio là tự nạp vào Tủ!`);
      }
    };

    const renderPop = () => {
      if (!pop) return;
      const { meta, videos } = scanPageVideos();
      pop.replaceChildren();

      const hd = document.createElement("div");
      hd.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.14);background:#1B202C";
      const tt = document.createElement("div");
      tt.style.cssText = "min-width:0;flex:1";
      const b = document.createElement("b");
      b.style.cssText = "color:#FFE082;font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
      b.textContent = `💿 ${meta.name}`;
      const sub = document.createElement("div");
      sub.style.cssText = "color:#9BA3B4;font-size:11px;margin-top:2px";
      sub.textContent = `Đang thấy trên trang: ${videos.length} tập`;
      tt.append(b, sub);

      const xBtn = document.createElement("button");
      xBtn.textContent = "✕";
      xBtn.style.cssText = "padding:4px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:#252A38;color:#fff;cursor:pointer;font-size:12px";
      xBtn.onclick = () => { popOpen = false; pop.style.display = "none"; };
      hd.append(tt, xBtn);

      const bd = document.createElement("div");
      bd.style.cssText = "padding:10px 12px;display:flex;flex-direction:column;gap:7px";

      const mkBtn = (txt, bg, fn) => {
        const btn = document.createElement("button");
        btn.textContent = txt;
        btn.style.cssText = `width:100%;padding:9px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:${bg};color:#fff;font:700 12.5px system-ui,sans-serif;cursor:pointer;text-align:center`;
        btn.onclick = fn;
        return btn;
      };

      bd.append(
        mkBtn(`📥 Hút ${videos.length} tập về Đĩa AI Studio`, "linear-gradient(135deg,#F5B041,#E06D94)", () => {
          pushToJoylibees(false);
          popOpen = false; pop.style.display = "none";
        }),
        meta.kind !== "single" ? mkBtn(autoScrolling ? "⏹ Dừng tự cuộn" : "⬇️ Tự cuộn xuống lấy thêm tập", "#252B3B", async () => {
          if (autoScrolling) { autoScrolling = false; renderPop(); return; }
          autoScrolling = true; renderPop();
          showYtToast("⬇️ Đang tự cuộn tải thêm tập… bấm lại nút đó để dừng!");
          for (let i = 0; i < 10 && autoScrolling; i++) {
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
            await new Promise((r) => setTimeout(r, 950));
            if (fab) fab.textContent = `💿 Hút (${scanPageVideos().videos.length})`;
            if (popOpen) renderPop();
          }
          autoScrolling = false;
          if (popOpen) renderPop();
          showYtToast(`✓ Đã tải xong ${scanPageVideos().videos.length} tập — bấm “📥 Hút” hoặc “📊 Copy 3 cột” ngay!`);
        }) : "",
        mkBtn("📋 Copy mã nạp tay (Dán vào Đĩa AI Studio)", "#252B3B", () => {
          pushToJoylibees(true);
          popOpen = false; pop.style.display = "none";
        }),
        mkBtn("📊 Copy 3 cột dán Google Sheet", "#252B3B", () => {
          const cur = scanPageVideos();
          if (!cur.videos.length) { showYtToast("Chưa thấy tập nào!"); return; }
          const tsv = cur.videos.map((v) => `${cur.meta.name}\t${v.title}\thttps://youtu.be/${v.id}`).join("\n");
          ytCopyStr(tsv, `📊 Đã copy ${cur.videos.length} dòng chuẩn 3 cột Google Sheet!`);
          popOpen = false; pop.style.display = "none";
        })
      );

      const hint = document.createElement("div");
      hint.style.cssText = "font-size:11px;color:#9BA3B4;line-height:1.4;margin-top:2px";
      hint.textContent = "💡 Vào tab “Video” của kênh rồi cuộn xuống để hiện nhiều tập (50, 100, 200...) trước khi bấm Hút!";
      bd.append(hint);
      pop.append(hd, bd);
    };

    const mountYtHarvester = () => {
      if (!document.body || document.getElementById("jb-yth-fab")) return;
      fab = document.createElement("button");
      fab.id = "jb-yth-fab";
      fab.style.cssText = "position:fixed;left:14px;bottom:20px;z-index:2147483550;padding:9px 14px;border-radius:999px;background:#161922;color:#FFE082;border:1.5px solid #F472B6;font:700 13px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.5);cursor:pointer;user-select:none";
      fab.textContent = "💿 Hút (0)";

      pop = document.createElement("div");
      pop.id = "jb-yth-pop";
      pop.style.cssText = "position:fixed;left:14px;bottom:68px;z-index:2147483560;width:min(315px,calc(100vw - 28px));border-radius:16px;background:#161922;border:1.5px solid rgba(244,114,182,.6);box-shadow:0 16px 40px rgba(0,0,0,.6);font-family:system-ui,sans-serif;overflow:hidden;display:none";

      fab.onclick = () => {
        popOpen = !popOpen;
        pop.style.display = popOpen ? "block" : "none";
        if (popOpen) renderPop();
      };
      document.body.append(fab, pop);

      setInterval(() => {
        if (document.hidden || !fab) return;
        fab.textContent = `💿 Hút (${scanPageVideos().videos.length})`;
      }, 1400);
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountYtHarvester, { once: true });
    else mountYtHarvester();
    return;
  }

  if (window.__JOYLIBEES_V33__) return;
  window.__JOYLIBEES_V33__ = true;

  /* ======================== 1. LINK KHO LỆNH & BỘ STICKER ĐÃ CHỐT ======================== */
  const GA_SHEET_URL = "https://docs.google.com/spreadsheets/d/107oMTULzBjFRkQxat-vN54_AMfpHewnBRBlT7zkGHxw/export?format=csv";
  const GA_CREATOR_NAME = "em Gà iu";
  const GA_WEB_URL = "https://myjoylibees.ai.studio/";
  const GA_WEB_NOTE = "Nhà chính của em Gà iu 🐤";
  const GA_CREATOR_SHEET_URL = "https://docs.google.com/spreadsheets/d/10DQN5ngfzbIThvpbwwLmt-v4dg7nP1PDM92UttJYsQ0/export?format=csv";
  const APP_VER = "5.2.0";
  const GA_UPDATE_SHEET_URL = "https://docs.google.com/spreadsheets/d/10fnAdv5lLwh4oHRu9gGIRbeEkdqiB8sLm-IDVvh-tAE/edit?usp=drivesdk";

  const ASSETS = {
    chick1: "https://files.catbox.moe/8ihp6j.png",
    chick2: "https://files.catbox.moe/e5rl8n.png",
    chick3: "https://files.catbox.moe/1gk61c.png",
    chick4: "https://files.catbox.moe/ytxqve.png",
    snake6: "https://files.catbox.moe/h5s82t.png",
    snake7: "https://files.catbox.moe/tbgink.png",
    snake8: "https://files.catbox.moe/cs3udq.png",
    snake9: "https://files.catbox.moe/xilh52.png"
  };

  const DEFAULT_STICKERS = {
    ga: [
      { id: "ga-model-bg",  target: "model",  img: ASSETS.chick1, anchor: "bottom-right", xPx: -40, yPx: -71.63, size: 320, rot: 0,  flip: false, opacity: 0.45, layer: "under", tint: "none", on: true },
      { id: "ga-model-top", target: "model",  img: ASSETS.chick2, anchor: "top-left",     xPx: -44, yPx: -97,    size: 175, rot: -2, flip: false, opacity: 1.00, layer: "over",  tint: "none", on: true },
      { id: "ga-user-bot",  target: "user",   img: ASSETS.chick3, anchor: "bottom-right", xPx: -24, yPx: -18,    size: 136, rot: 6,  flip: false, opacity: 1.00, layer: "over",  tint: "none", on: true },
      { id: "ga-prompt",    target: "prompt", img: ASSETS.chick4, anchor: "top-right",    xPx: -44, yPx: -104,   size: 176, rot: 8,  flip: false, opacity: 0.97, layer: "over",  tint: "none", on: true }
    ],
    xixi: [
      { id: "sn-model-mid", target: "model",  img: ASSETS.snake9, anchor: "center",       xPx: 0,   yPx: 0,   size: 360, rot: 0,   flip: false, opacity: 0.16, layer: "under", tint: "slytherin", on: true },
      { id: "sn-user-top",  target: "user",   img: ASSETS.snake7, anchor: "top-left",     xPx: 14,  yPx: -8,  size: 136, rot: 180, flip: false, opacity: 0.28, layer: "under", tint: "slytherin", on: true },
      { id: "sn-user-bot",  target: "user",   img: ASSETS.snake8, anchor: "bottom-right", xPx: -14, yPx: -16, size: 156, rot: -2,  flip: false, opacity: 0.85, layer: "over",  tint: "slytherin", on: true },
      { id: "sn-prompt",    target: "prompt", img: ASSETS.snake6, anchor: "top-right",    xPx: 6,   yPx: -26, size: 284, rot: 6,   flip: false, opacity: 0.85, layer: "over",  tint: "slytherin", on: true }
    ]
  };

  const KAOMOJI_CATS = [
    { id: "mine", label: "⭐ Của tôi",      dot: "#FFD166", kw: "cua toi mine custom" },
    { id: "vui",  label: "Vui vẻ",          dot: "#F6C945", kw: "vui happy cuoi smile" },
    { id: "yeu",  label: "Yêu & Tim",       dot: "#F472B6", kw: "yeu love tim heart kiss" },
    { id: "cute", label: "Dễ thương",       dot: "#A78BFA", kw: "cute de thuong kawaii meo" },
    { id: "ngai", label: "Ngại ngùng",      dot: "#FB7185", kw: "ngai shy blush do mat" },
    { id: "doi",  label: "Dỗi & Lườm",      dot: "#F59E0B", kw: "doi luom pout sulk meo" },
    { id: "khoc", label: "Khóc",            dot: "#38BDF8", kw: "khoc cry tear buon" },
    { id: "gian", label: "Giận dữ",         dot: "#EF4444", kw: "gian angry tuc lat ban" },
    { id: "ngac", label: "Ngạc nhiên & ?",  dot: "#FB923C", kw: "ngac nhien hoi cham surprised" },
    { id: "om",   label: "Ôm & Xoa đầu",    dot: "#F9A8D4", kw: "om hug an ui xoa dau" },
    { id: "ok",   label: "Ok & Cố lên",     dot: "#34D399", kw: "ok co len fighting cheer" },
    { id: "bua",  label: "Bựa & Meme",      dot: "#C084FC", kw: "bua meme dao sung gian smug" },
    { id: "ngu",  label: "Buồn ngủ",        dot: "#818CF8", kw: "ngu sleep zzz met" },
    { id: "div",  label: "Thanh ngăn cách", dot: "#2DD4BF", kw: "divider ngan cach thanh trang tri" }
  ];

  const BUILTIN_KAO = [
    ...["(◕‿◕✿)","٩(◕‿◕｡)۶","(≧◡≦)","(o^▽^o)","ヽ(・∀・)ﾉ","( ´ ▽ ` )ﾉ","(⌒‿⌒)","(☆▽☆)","(๑˃ᴗ˂)ﻭ","╰(*´︶`*)╯","(o´▽`o)","ヽ(>∀<☆)ノ","(✯◡✯)","(⁀ᗢ⁀)","(˶ᵔ ᵕ ᵔ˶)","◝(ᵔᗜᵔ)◜","(ˊᵒ̴̶̷̤ ꇴ ᵒ̴̶̷̤ˋ)"].map(k=>["vui",k]),
    ...["(♡°▽°♡)","(｡♥‿♥｡)","( ˘ ³˘)♥","(´,,•ω•,,)♡","(◍•ᴗ•◍)","(っ˘з(˘⌣˘ )","(*˘︶˘*).｡.:*♡","(´▽`ʃ♡ƪ)","(灬º‿º灬)♡","(ʃƪ˘ﻬ˘)","(❀❛ ֊ ❛„)♡","(∩˃o˂∩)♡"].map(k=>["yeu",k]),
    ...["(✿◠‿◠)","(๑•́ ₃ •̀๑)","(づ｡◕‿‿◕｡)づ","(≧▽≦)","(●´ω｀●)","(✿´‿`)","𐔌՞ ܸ.ˬ.ܸ՞𐦯","₍˄•͈⚇•͈˄₎","/•᷅‎‎•᷄\\੭","(•؎ •)","(*•؎ •*)","(๑>؂•̀๑)","(っ˘ڡ˘ς)","( ˘⊖˘)"].map(k=>["cute",k]),
    ["cute", "   /\\____/\\\n >| ˶ • ᴛ • ˶ |<\n  /   𝇌♡𝇋   \\", true],
    ...["(⁄ ⁄•⁄ω⁄•⁄ ⁄)","(〃▽〃)","(„• ֊ •„)","(⁄ ⁄>⁄ ▽ ⁄<⁄ ⁄)","(〃ﾟ3ﾟ〃)","(๑˃́ꇴ˂̀๑)","( ˶ˆ꒳ˆ˵ )","(⸝⸝๑﹏๑⸝⸝)"].map(k=>["ngai",k]),
    ...["（￣へ￣）","¬_¬","\"( – ⤙ – )","(⸝⸝⩌ ⤙ ⩌⸝⸝)","(¬⤙¬ )","/ᐠ ¬`‸´¬ マ","💢/ᐠ •̀ ˕ •́ マ","( ,,⩌'︿'⩌,,)","(¬`‸´¬)","( ｡ •̀ ᴖ •́ ｡)","(·•᷄‎ࡇ•᷅ )","(¬_¬\")💢"].map(k=>["doi",k]),
    ...["(╥﹏╥)","(ಥ﹏ಥ)","(っ˘̩╭╮˘̩)っ","(ノ_<。)","(ಥ_ಥ)","｡ﾟ(ﾟ´Д｀ﾟ)ﾟ｡","(T⌓T)","(இ﹏இ`｡)","(╯_╰)",".·°՞(っ-ᯅ-ς)՞°·.","(° ˃̣̣̥⌓˂̣̣̥ )","｡°(°¯᷄◠¯᷅°)°｡","༼;´༎ຶ ۝ ༎ຶ༽","(;´༎ຶٹ༎ຶ`)","ヽ༼இل͜இ༽ﾉ"].map(k=>["khoc",k]),
    ...["(╬ Ò﹏Ó)","(ノಠ益ಠ)ノ彡┻━┻","(ง'̀-'́)ง","(>_<)","(◣_◢)","(ಠ益ಠ)","(╯°□°）╯︵ ┻━┻","(#`Д´)","(ノ `Д´)ノ","٩(๑`^´๑)۶","(‡▼益▼)","(눈_눈)","(҂` ﾛ ´)凸","(ง •̀_•́)ง","(ノಠ益ಠ)ノ","(╯‵□′)╯︵┻━┻","ヽ༼ °益° ༽ﾉ","٩(ˋᗣˊ*)و"].map(k=>["gian",k]),
    ...["(⊙_⊙)","(°ロ°)","Σ(°△°|||)","(O_O)","(・о・)","(゜o゜)","∑(ﾟﾛﾟ;)","(・・ ) ?","(◎_◎;)","(゜_゜>)","(⊙_☉)","(・_・?)","(⁰▿⁰)","＼(º □ º l|l)/","∘ ∘ ∘ ( °ヮ° ) ?","(°ᯅ°)","( ꩜ ᯅ ꩜;)⁭ ⁭"].map(k=>["ngac",k]),
    ...["(づ￣ ³￣)づ","(っ´▽`)っ","(つ≧▽≦)つ","(っ˘ω˘ς )","(づ◡﹏◡)づ","⊂(・▽・⊂)","(⊃ • ʖ̫ • )⊃"].map(k=>["om",k]),
    ...["ദ്ദി ˉ͈̀꒳ˉ͈́ )✧","ᕙ(  •̀ ᗜ •́  )ᕗ","ദ്ദി ༎ຶ‿༎ຶ )","( ᵒ̴̶̷᷄◡̶͂ᵒ̴̶̷᷅ )و","(ง ͠ಥ_ಥ)ง"].map(k=>["ok",k]),
    ...["⎛⎝( ` ᢍ ´ )⎠⎞ᵐᵘʰᵃʰᵃ","ヾ(๑╹◡╹)ﾉ🔪","( -_•)ᡕᠵデᡁ᠊╾━💥","╭∩╮( •̀_•́ )╭∩╮","∠( ᐛ 」∠)＿","( ͡ʘ ͜ʖ ͡ʘ)","༼ ͡° ͜ʖ ͡° ༽","(☞ ͡° ͜ʖ ͡°)☞","(•ؔʶ̷ ˡ̲̮ ؔʶ̷)","（ ͜.人 ͜.）","(っ´ཀ`)っ （ ͜.人 ͜.）"].map(k=>["bua",k]),
    ...["(－ω－) zzZ","(￣o￣) . z Z","(∪｡∪)｡｡｡zzZ","(－_－) zzZ","(︶｡︶)zzZ","(⁎ᴗ͈ˬᴗ͈⁎)","( ´O` )~","‎꜀( ꜆-ࡇ-)꜆ ᶻ 𝗓 𐰁"].map(k=>["ngu",k]),
    ...["ᶻ 𝗓 𐰁ᶻ 𝗓 𐰁ᶻ 𝗓 𐰁","°❀⋆.ೃ࿔*:･°❀⋆.ೃ࿔*:･","✦•┈๑⋅⋯ ⋯⋅๑┈•✦","﹌﹌﹌﹌﹌﹌﹌﹌","── ⋆⋅𖤓⋅⋆ ──","𓆝 𓆟 𓆞 𓆝 𓆟","────۶ৎ────",". ܁₊ ⊹ . ܁ ⟡ ܁ . ⊹ ₊ ܁","─── ⋆⋅☆⋅⋆ ───","⋅•⋅⊰∙∘☽༓☾∘∙⊱⋅•⋅","༺═────────────═༻","─── ･ ｡ﾟ☆: *.☽ .* :☆ﾟ. ───"].map(k=>["div",k,true])
  ];

  const FONTS = [
    { id: "be-vietnam",   name: "Be Vietnam Pro (Mặc định)",   q: "Be+Vietnam+Pro:ital,wght@0,400;0,600;0,700;1,400;1,600", stack: "'Be Vietnam Pro', system-ui, sans-serif" },
    { id: "quicksand",    name: "Quicksand (Tròn mềm)",        q: "Quicksand:wght@400;500;600;700", stack: "'Quicksand', 'Be Vietnam Pro', sans-serif" },
    { id: "nunito",       name: "Nunito (Dễ thương)",          q: "Nunito:ital,wght@0,400;0,600;0,700;1,400;1,600", stack: "'Nunito', 'Be Vietnam Pro', sans-serif" },
    { id: "lora",         name: "Lora (Tiểu thuyết)",          q: "Lora:ital,wght@0,400;0,600;0,700;1,400;1,600", stack: "'Lora', Georgia, serif" },
    { id: "merriweather", name: "Merriweather (Sách in)",      q: "Merriweather:ital,wght@0,400;0,700;1,400;1,700", stack: "'Merriweather', Georgia, serif" },
    { id: "cormorant",    name: "Cormorant Garamond (Cổ điển)", q: "Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600", stack: "'Cormorant Garamond', Georgia, serif" },
    { id: "literata",     name: "Literata (Ebook)",            q: "Literata:ital,wght@0,400;0,600;0,700;1,400;1,600", stack: "'Literata', Georgia, serif" }
  ];

  const OC_BASIC_CATS = [
    { id: "name",   label: "Tên", ph: "VD: Minh Anh" },
    { id: "nick",   label: "Tên thân mật / Biệt danh", ph: "VD: Gà con, Bé Mỡ" },
    { id: "age",    label: "Tuổi", ph: "VD: 20" },
    { id: "gender", label: "Giới tính", ph: "VD: Nữ / Nam / Omega..." },
    { id: "look",   label: "Ngoại hình", ph: "Tóc, mắt, dáng, gu ăn mặc, đặc điểm nhận dạng...", multi: true }
  ];

  const OC_MORE_CATS = [
    { id: "nation",  label: "Quốc tịch", ph: "" },
    { id: "job",     label: "Nghề nghiệp", ph: "" },
    { id: "bday",    label: "Sinh nhật", ph: "" },
    { id: "scent",   label: "Mùi hương", ph: "" },
    { id: "voice",   label: "Giọng nói", ph: "" },
    { id: "pers",    label: "Tính cách", ph: "", multi: true },
    { id: "vibe",    label: "Vibe / Ấn tượng ban đầu", ph: "", multi: true },
    { id: "like",    label: "Thích", ph: "", multi: true },
    { id: "dislike", label: "Không thích", ph: "", multi: true },
    { id: "fear",    label: "Sợ", ph: "" },
    { id: "habit",   label: "Thói quen", ph: "" },
    { id: "flaw",    label: "Tật xấu", ph: "" },
    { id: "bg",      label: "Gia cảnh / Quá khứ (Background)", ph: "", multi: true },
    { id: "secret",  label: "Bí mật", ph: "", multi: true },
    { id: "love",    label: "Love language", ph: "" },
    { id: "power",   label: "Năng lực", ph: "" },
    { id: "weapon",  label: "Vũ khí", ph: "" },
    { id: "phero",   label: "Pheromone", ph: "" }
  ];

  /* ======================== 2. TIỆN ÍCH CƠ BẢN ======================== */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const chatId = () => (location.pathname.match(/\/prompts\/([^/?#]+)/) || [])[1] || "default";

  /* 💾 KHO LỚN: bộ nhớ thường (localStorage) chỉ ~5MB cho cả trang. Cái nào không còn chỗ thì tự chuyển sang kho lớn của trình duyệt (IndexedDB).
     Xoá script tạo lại vẫn còn. KHÔNG xoá bản nào ở chỗ cũ. */
  const KHO = { m: new Map(), db: null, on: false, dang: new Set(), cho: new Set(), bc: null, pre: "jb:", nang: "jb:ytAudioV1" };
  const khoReq = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const khoOpen = () => new Promise((ok, no) => {
    const r = indexedDB.open("joylibees-kho", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onerror = () => no(r.error);
    r.onsuccess = () => {
      const db = KHO.db = r.result;
      db.onclose = db.onversionchange = () => { try { db.close(); } catch {} if (KHO.db === db) KHO.db = null; };
      ok(db);
    };
  });
  const khoRead = async (all) => {
    const truoc = new Map(KHO.m), st = (KHO.db || await khoOpen()).transaction("kv").objectStore("kv");
    const keys = (await khoReq(st.getAllKeys())).filter((k) => String(k).startsWith(KHO.pre) && (all || k !== KHO.nang));
    const vals = await Promise.all(keys.map((k) => khoReq(st.get(k))));
    keys.forEach((k, i) => { if (typeof vals[i] === "string" && KHO.m.get(k) === truoc.get(k)) KHO.m.set(k, vals[i]); });
  };
  const khoPut = async (k) => {
    const tx = (KHO.db || await khoOpen()).transaction("kv", "readwrite");
    tx.objectStore("kv").put(KHO.m.get(k), k);
    await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); try { tx.commit && tx.commit(); } catch {} });
  };
  const khoSave = async (k) => {
    if (KHO.dang.has(k)) { KHO.cho.add(k); return; }
    KHO.dang.add(k);
    for (let i = 0; i < 4; i++) {
      try { await khoPut(k); break; } catch { KHO.db = null; await sleep(250 * (i + 1)); }
    }
    KHO.dang.delete(k);
    if (KHO.cho.delete(k)) khoSave(k);
  };
  const khoStart = async () => {
    try { await Promise.race([khoRead(true).then(() => { if (KHO.on === null) KHO.m.clear(); else KHO.on = true; }), sleep(5000)]); } catch {}
    if (!KHO.on) { KHO.on = null; return; }
    try {
      KHO.bc = new BroadcastChannel("joylibees-kho");
      KHO.bc.onmessage = (e) => { const d = e.data || {}; if (typeof d.s === "string" && String(d.k).startsWith(KHO.pre)) KHO.m.set(d.k, d.s); };
    } catch {}
    document.addEventListener("visibilitychange", () => { if (!document.hidden) khoRead(false).catch(() => {}); });
  };
  // Trả về true nếu mục này nằm trong kho lớn
  const khoSet = (k, s) => {
    if (!KHO.on) return;
    KHO.m.set(k, s);
    khoSave(k);
    if (KHO.bc && k !== KHO.nang) { try { KHO.bc.postMessage({ k, s }); } catch {} }
  };

  const Store = {
    get(k, def) {
      if (KHO.m.has(k)) { try { return JSON.parse(KHO.m.get(k)); } catch {} }
      try {
        let raw = localStorage.getItem(k);
        const dau = localStorage.getItem(k + ":gm");
        if ((raw == null || dau) && typeof GM_getValue === "function") {
          const g = GM_getValue(k, null);
          if (g != null && (raw == null || Store.dau(g) === dau)) raw = g;
        }
        return raw == null ? def : JSON.parse(raw);
      } catch {
        try { const raw = localStorage.getItem(k); return raw == null ? def : JSON.parse(raw); } catch { return def; }
      }
    },
    set(k, v) {
      const s = JSON.stringify(v);
      try { if (typeof GM_setValue === "function") GM_setValue(k, s); } catch {}
      if (KHO.m.has(k)) { khoSet(k, s); return; }
      try { localStorage.setItem(k, s); localStorage.removeItem(k + ":gm"); }
      catch { khoSet(k, s); }
    },
    dau(s) {
      let h = 0;
      for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
      return s.length + ":" + h;
    }
  };
  await khoStart();

  function el(tag, attrs, ...children) {
    const n = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === "class") n.className = v;
        else if (k === "style") n.style.cssText = v;
        else if (k === "html") n.innerHTML = v;
        else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, v === true ? "" : String(v));
      }
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      n.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return n;
  }

  let toastTimer = 0;
  function toast(msg, ms = 2400) {
    let t = $("#jb-toast");
    if (!t) { t = el("div", { id: "jb-toast", "data-jb": "1" }); document.body.append(t); }
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("is-show"), ms);
  }

  async function copyText(text, okMsg = "✓ Đã copy vào bộ nhớ tạm!") {
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); ok = true; } } catch {}
    if (!ok) {
      try {
        const ta = el("textarea", { style: "position:fixed;left:0;top:0;width:2em;height:2em;opacity:0;font-size:16px" });
        ta.value = text; document.body.append(ta); ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, text.length);
        ok = document.execCommand("copy"); ta.remove();
      } catch {}
    }
    if (!ok) { try { if (typeof GM_setClipboard === "function") { GM_setClipboard(text, "text"); ok = true; } } catch {} }
    toast(ok ? okMsg : "Không copy tự động được — hãy thử lại!");
    return ok;
  }

  function nodeToMd(node, inPre = false) {
    if (node.nodeType === 3) return inPre ? node.nodeValue : node.nodeValue.replace(/\s+/g, " ");
    if (node.nodeType !== 1) return "";
    const tag = node.tagName.toLowerCase();
    if (node.hasAttribute("data-jb") || /^(button|svg|mat-icon|style|script|ms-thought-chunk)$/.test(tag) || (node.matches && node.matches(".material-symbols-outlined, .material-symbols-rounded, .material-icons, .mat-icon"))) return "";
    const inner = () => Array.from(node.childNodes).map((c) => nodeToMd(c, inPre)).join("");
    switch (tag) {
      case "br": return "  \n";
      case "hr": return "\n\n---\n\n";
      case "strong": case "b": { const s = inner().trim(); return s ? `**${s}**` : ""; }
      case "em": case "i": { const s = inner().trim(); return s ? `*${s}*` : ""; }
      case "del": case "s": { const s = inner().trim(); return s ? `~~${s}~~` : ""; }
      case "mark": { const s = inner().trim(); return s ? `==${s}==` : ""; }
      case "code": return inPre ? inner() : "`" + node.textContent + "`";
      case "pre": return "\n\n```\n" + node.textContent.replace(/\n$/, "") + "\n```\n\n";
      case "ms-code-block": { const p = node.querySelector("pre"); return p ? nodeToMd(p, true) : "\n\n```\n" + node.textContent.trim() + "\n```\n\n"; }
      case "p": return "\n\n" + inner().trim() + "\n\n";
      case "blockquote": {
        if (node.classList && node.classList.contains("jb-callout")) {
          const headLine = node.dataset.jbCoRaw || "[!NOTE]";
          const bdNode = node.querySelector(":scope > .jb-co-bd");
          const bdMd = bdNode ? Array.from(bdNode.childNodes).map((c) => nodeToMd(c, inPre)).join("").trim() : inner().trim();
          const full = bdMd ? `${headLine}\n${bdMd}` : headLine;
          return "\n\n" + full.split("\n").map((l) => "> " + l).join("\n") + "\n\n";
        }
        return "\n\n" + inner().trim().split("\n").map((l) => "> " + l).join("\n") + "\n\n";
      }
      case "ul": case "ol": {
        const lis = Array.from(node.querySelectorAll("li")).filter((li) => li.closest("ul, ol") === node);
        return "\n\n" + lis.map((li, i) => {
          const cb = li.querySelector('input[type="checkbox"]');
          const pref = cb ? (cb.checked ? "- [x] " : "- [ ] ") : (tag === "ol" ? `${i + 1}. ` : "- ");
          return pref + Array.from(li.childNodes).map((c) => nodeToMd(c, inPre)).join("").trim();
        }).join("\n") + "\n\n";
      }
      case "li": return inner();
      case "a": { const h = node.getAttribute("href"), t = inner().trim(); return h && t ? `[${t}](${h})` : t; }
      default: return /^h[1-6]$/.test(tag) ? "\n\n" + "#".repeat(+tag[1]) + " " + inner().trim() + "\n\n" : inner();
    }
  }

  function extractTurnMarkdown(turn) {
    const chunks = $$("ms-text-chunk, ms-cmark-node", turn).filter((n) => !n.closest("ms-thought-chunk, [data-jb]"));
    const top = chunks.filter((n) => !chunks.some((o) => o !== n && o.contains(n)));
    return top.map((n) => nodeToMd(n)).join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  /* ======================== 3. CẤU HÌNH & LƯU TRỮ ======================== */
  const DEFAULT_CFG = {
    theme: "ga-light",
    showStickers: true,
    antiLag: false,
    antiLagKeep: 5,
    collapseLong: false,
    zen: false,
    hideThinking: false,
    showCounts: true,
    showSymBar: true,
    symHide: {},
    showQuickPhrase: true,
    qpMode: "insert",
    qpU: "Em",
    qpC: "hắn",

    font: "be-vietnam",
    fontSize: 15,
    lineHeight: 1.7,
    cardOpacity: 0.9,
    userSheetUrl: "",
    kaoMode: "copy",
    cmdTab: "ga",
    custom: {
      bgMode: "gradient",
      c1: "#E4F1E0",
      c2: "#F7F3E3",
      cardModel: "#FCFDF9",
      cardUser: "#EBF4E5",
      text: "#2B3A2C",
      accent: "#4F8A5B",
      promptText: "TEXT",
      promptCol: "#3B6E47",
      promptStyle: "serif"
    },
    hl: {
      dlg:    { on: true, color: "", weight: 650, line: "none" },
      italic: { on: true, color: "", weight: 400, line: "none" },
      bold:   { on: true, color: "", weight: 700, line: "mark" },
      caps:   { on: true, color: "", weight: 700, line: "subtle" }
    }
  };

  const cfg = (() => {
    const s = Store.get("jb:cfg32", Store.get("jb:cfg31", {})) || {};
    const o = Object.assign({}, DEFAULT_CFG, s);
    if (!["ga-light", "ga-dark", "xi-xi", "custom"].includes(o.theme)) o.theme = "ga-light";
    o.custom = Object.assign({}, DEFAULT_CFG.custom, s.custom || {});
    o.antiLagKeep = clamp(parseInt(o.antiLagKeep, 10) || 5, 2, 100);
    o.symHide = Object.assign({}, s.symHide || {});
    o.hl = {
      dlg:    Object.assign({}, DEFAULT_CFG.hl.dlg,    s.hl && s.hl.dlg),
      italic: Object.assign({}, DEFAULT_CFG.hl.italic, s.hl && s.hl.italic),
      bold:   Object.assign({}, DEFAULT_CFG.hl.bold,   s.hl && s.hl.bold),
      caps:   Object.assign({}, DEFAULT_CFG.hl.caps,   s.hl && s.hl.caps)
    };
    return o;
  })();
  const saveCfg = () => Store.set("jb:cfg32", cfg);

  const stickerStore = { ga: DEFAULT_STICKERS.ga, xixi: DEFAULT_STICKERS.xixi };
  const stickerGroupKey = () => cfg.theme === "xi-xi" ? "xixi" : "ga";
  const getActiveStickers = () => (cfg.showStickers && cfg.theme !== "custom") ? (stickerStore[stickerGroupKey()] || []).filter((s) => s.on !== false) : [];

  const profiles = Store.get("jb:profiles2", {}) || {};
  const defProfile = Store.get("jb:defProf2", { u: "Bạn", a: "Nhân vật", uAv: "", aAv: "" });
  function getProfile() {
    const p = profiles[chatId()] || {};
    return { u: p.u ?? defProfile.u ?? "Bạn", a: p.a ?? defProfile.a ?? "Nhân vật", uAv: p.uAv ?? defProfile.uAv ?? "", aAv: p.aAv ?? defProfile.aAv ?? "" };
  }
  function setProfile(patch, asDef = false) {
    const id = chatId();
    profiles[id] = Object.assign(getProfile(), patch);
    Store.set("jb:profiles2", profiles);
    if (asDef) {
      Object.assign(defProfile, { u: profiles[id].u, a: profiles[id].a, uAv: profiles[id].uAv, aAv: profiles[id].aAv });
      Store.set("jb:defProf2", defProfile);
    }
    refreshAllTurns();
  }

  let gaCmds = Store.get("jb:gaCmds", []);
  let userCmds = Store.get("jb:userCmds", []);
  let myKao = Store.get("jb:myKao2", []);
  let bookmarks = Store.get("jb:bm2", {}) || {};
  const getBm = () => bookmarks[chatId()] || [];
  const saveBm = (list) => { bookmarks = Store.get("jb:bm2", {}) || {}; bookmarks[chatId()] = list; Store.set("jb:bm2", bookmarks); };

  const ocStudio = (() => {
    const raw = Store.get("jb:ocStudio", null);
    return {
      traits: (raw && raw.traits && typeof raw.traits === "object") ? raw.traits : {},
      customCats: (raw && Array.isArray(raw.customCats)) ? raw.customCats : [],
      ocs: (raw && Array.isArray(raw.ocs)) ? raw.ocs : [],
      pastes: (raw && Array.isArray(raw.pastes)) ? raw.pastes : []
    };
  })();
  const saveOcStudio = () => Store.set("jb:ocStudio", ocStudio);

  const CHAR_TAGS = ["Ngược", "Ngọt", "Cổ trang", "Hiện đại", "R18", "OPW", "Anime", "ABO", "Học đường", "Kinh dị"];
  const charLib = (() => {
    const raw = Store.get("jb:charLib", null);
    return {
      chars: (raw && Array.isArray(raw.chars)) ? raw.chars : [],
      myCreators: (raw && Array.isArray(raw.myCreators)) ? raw.myCreators : []
    };
  })();
  const saveCharLib = () => Store.set("jb:charLib", charLib);
  let hubCreators = Store.get("jb:hubCreators", []);

/* ======================== 4. 3 BẢNG MÀU ======================== */
  const SNAKE_FILTER = "invert(1) sepia(1) saturate(1.38) hue-rotate(104deg) brightness(0.94)";

  const PALETTES = {
    "ga-light": {
      dark: false,
      bg: "#FFF5EE",
      bgLayer: `radial-gradient(65% 50% at 90% 10%, rgba(255, 226, 126, 0.68) 0%, transparent 75%),
        linear-gradient(145deg, #FFE8F0 0%, #FFF9E9 52%, #FFEBF2 100%)`,
      bgSize: "100% 100%, 100% 100%",
      cardModel: "255, 251, 249",
      cardUser:  "255, 241, 194",
      panel:     "255, 248, 244",
      sidebar:   "255, 245, 240",
      inputBg:   "255, 252, 245",
      borderModel: "rgba(238, 168, 190, 0.65)",
      borderUser:  "rgba(236, 186, 86, 0.80)",
      pillModelBg: "rgba(255, 218, 230, 0.82)",
      pillModelTx: "#8A3552",
      pillUserBg:  "rgba(255, 218, 114, 0.88)",
      pillUserTx:  "#6B4510",
      text: "#452F2B",
      muted: "#95716A",
      ink: "#5C3036",
      accent: "#EC7FA3",
      accentSoft: "rgba(255, 208, 224, 0.52)",
      runBg: "linear-gradient(135deg, #F8BD4B, #EE83A6)",
      runTx: "#FFFFFF",
      logoColor: "#E04B82",
      dlgDef: "#B83B66",
      italicDef: "#966B60",
      boldDef: "#6E352B",
      capsDef: "#D16220",
      shadow: "rgba(186, 116, 134, 0.20)"
    },
    "ga-dark": {
      dark: true,
      bg: "#071226",
      bgLayer: `radial-gradient(55% 45% at 86% 14%, rgba(255, 206, 108, 0.20) 0%, transparent 72%),
        linear-gradient(155deg, #081630 0%, #0C1B38 52%, #081328 100%)`,
      bgSize: "100% 100%, 100% 100%",
      cardModel: "13, 25, 50",
      cardUser:  "38, 33, 60",
      panel:     "10, 20, 42",
      sidebar:   "8, 17, 36",
      inputBg:   "13, 25, 48",
      borderModel: "rgba(124, 184, 255, 0.38)",
      borderUser:  "rgba(255, 214, 120, 0.50)",
      pillModelBg: "rgba(82, 148, 232, 0.32)",
      pillModelTx: "#D2E8FF",
      pillUserBg:  "rgba(255, 208, 108, 0.30)",
      pillUserTx:  "#FFE9B8",
      text: "#EDF4FF",
      muted: "#99B2D8",
      ink: "#F7FAFF",
      accent: "#FFD470",
      accentSoft: "rgba(255, 212, 112, 0.18)",
      runBg: "linear-gradient(135deg, #5390EC, #F5BE58)",
      runTx: "#0C152B",
      logoColor: "#FFE082",
      dlgDef: "#FFE082",
      italicDef: "#B4CCF2",
      boldDef: "#FFBBD4",
      capsDef: "#FFA95C",
      shadow: "rgba(2, 6, 18, 0.62)"
    },
   "xi-xi": {
      dark: true,
      bg: "#07110D",
      bgLayer: `radial-gradient(58% 46% at 90% 10%, rgba(44, 138, 94, 0.26) 0%, transparent 74%),
        linear-gradient(160deg, #050D0A 0%, #0A1B14 55%, #07120E 100%)`,
      bgSize: "100% 100%, 100% 100%",
      cardModel: "11, 29, 22",
      cardUser:  "27, 41, 49",
      panel:     "9, 21, 16",
      sidebar:   "7, 17, 13",
      inputBg:   "12, 27, 21",
      borderModel: "rgba(86, 196, 142, 0.45)",
      borderUser:  "rgba(166, 196, 210, 0.48)",
      pillModelBg: "rgba(38, 118, 82, 0.50)",
      pillModelTx: "#B8F2D6",
      pillUserBg:  "rgba(148, 178, 194, 0.30)",
      pillUserTx:  "#DCEAF2",
      text: "#DFEFE6",
      muted: "#87A897",
      ink: "#EBF9F1",
      accent: "#52C28C",
      accentSoft: "rgba(82, 194, 140, 0.18)",
      runBg: "linear-gradient(135deg, #1B6846, #3CA373)",
      runTx: "#F0FFF7",
      logoColor: "#7EE5B4",
      dlgDef: "#84E8B6",
      italicDef: "#9BB8A9",
      boldDef: "#EEF9F2",
      capsDef: "#D5DF9E",
      shadow: "rgba(0, 0, 0, 0.62)"
    }
  };

  const loadedFonts = new Set();
  function loadFont(id) {
    const f = FONTS.find((x) => x.id === id) || FONTS[0];
    if (loadedFonts.has(f.q)) return f;
    loadedFonts.add(f.q);
    const go = () => (document.head || document.documentElement).append(
      el("link", { rel: "stylesheet", href: `https://fonts.googleapis.com/css2?family=${f.q}&display=swap`, "data-jb": "font" })
    );
    document.head ? go() : document.addEventListener("DOMContentLoaded", go, { once: true });
    return f;
  }

  /* ======================== 5. CSS CHUẨN CHỈNH ======================== */
  const CSS = `
  :root { --jb-font: 'Be Vietnam Pro', system-ui, sans-serif; --jb-fs: 15px; --jb-lh: 1.7; --jb-op: 0.9; }

  html { background-color: var(--jb-bg) !important; color: var(--jb-text) !important; }
  body { background: transparent !important; color: var(--jb-text) !important; }

#jb-bg-canvas {
    position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; contain: strict;
    background-color: var(--jb-bg);
    background-image: var(--jb-bg-layer);
    background-size: var(--jb-bg-size, cover);
    background-position: center;
    background-repeat: no-repeat;
  }

  body > app-root, body > ms-app, ms-app, .ms-main-container {
    position: relative; z-index: 1; background: transparent !important; background-color: transparent !important;
  }

  :root, body, .dark-theme, .light-theme, ms-app {
    --mat-sys-background: transparent !important;
    --mat-sys-surface: transparent !important;
    --mat-sys-surface-dim: transparent !important;
    --mat-sys-surface-bright: rgba(var(--jb-card-model), .96) !important;
    --mat-sys-surface-container-lowest: transparent !important;
    --mat-sys-surface-container-low: transparent !important;
    --mat-sys-surface-container: rgba(var(--jb-card-model), .92) !important;
    --mat-sys-surface-container-high: rgba(var(--jb-card-model), .95) !important;
    --mat-sys-surface-container-highest: rgba(var(--jb-card-user), .95) !important;
    --mat-sys-on-surface: var(--jb-text) !important;
    --mat-sys-on-surface-variant: var(--jb-muted) !important;
    --mat-sys-primary: var(--jb-accent) !important;
    --mat-sys-outline: var(--jb-border-model) !important;
    --mat-sys-outline-variant: var(--jb-border-model) !important;
    --color-surface: transparent !important;
    --color-surface-container-lowest: transparent !important;
    --color-surface-container-low: transparent !important;
    --color-v3-surface: transparent !important;
    --color-v3-surface-container-lowest: transparent !important;
    --color-v3-surface-container-low: transparent !important;
    --color-v3-surface-container: rgba(var(--jb-card-model), .92) !important;
    --color-v3-surface-container-high: rgba(var(--jb-card-model), .95) !important;
    --color-v3-surface-container-highest: rgba(var(--jb-card-user), .95) !important;
    --color-v3-on-surface: var(--jb-text) !important;
    --color-v3-on-surface-variant: var(--jb-muted) !important;
    --color-v3-text: var(--jb-text) !important;
    --color-v3-text-var: var(--jb-muted) !important;
    --color-v3-outline: var(--jb-border-model) !important;
    --color-gradient-background: transparent !important;
    --color-gradient-background-top: transparent !important;
    --mat-sys-surface-variant: rgba(var(--jb-card-model), .9) !important;
    --mat-sys-on-surface-variant: var(--jb-muted) !important;
    --mat-sys-primary-container: var(--jb-accent-soft) !important;
    --mat-sys-on-primary-container: var(--jb-ink) !important;
    --mat-sys-secondary-container: var(--jb-accent-soft) !important;
    --mat-sys-on-secondary-container: var(--jb-ink) !important;
    --mat-sys-tertiary-container: rgba(var(--jb-card-user), .9) !important;
    --mat-sys-on-tertiary-container: var(--jb-ink) !important;
    --color-surface-variant: rgba(var(--jb-card-model), .9) !important;
    --color-v3-surface-variant: rgba(var(--jb-card-model), .9) !important;
    --color-v3-primary-container: var(--jb-accent-soft) !important;
    --color-v3-secondary-container: var(--jb-accent-soft) !important;
    --mdc-filled-button-container-color: var(--jb-accent-soft) !important;
    --mdc-filled-button-label-text-color: var(--jb-ink) !important;
    --mdc-outlined-button-label-text-color: var(--jb-text) !important;
    --mdc-outlined-button-outline-color: var(--jb-border-model) !important;
    --mdc-text-button-label-text-color: var(--jb-text) !important;
    --mat-button-filled-container-color: var(--jb-accent-soft) !important;
    --mat-button-filled-label-text-color: var(--jb-ink) !important;
    --mat-button-tonal-container-color: var(--jb-accent-soft) !important;
    --mat-button-tonal-label-text-color: var(--jb-ink) !important;
    --mat-button-outlined-label-text-color: var(--jb-text) !important;
    --mat-button-text-label-text-color: var(--jb-text) !important;
    --mat-chip-elevated-container-color: rgba(var(--jb-card-model), .92) !important;
    --mat-chip-label-text-color: var(--jb-ink) !important;
    --mat-standard-button-toggle-background-color: rgba(var(--jb-card-model), .88) !important;
    --mat-standard-button-toggle-selected-state-background-color: var(--jb-accent-soft) !important;
    --mat-standard-button-toggle-text-color: var(--jb-text) !important;
    --mat-standard-button-toggle-selected-state-text-color: var(--jb-ink) !important;
  }

  .dark-theme, .light-theme, .mat-app-background,
  main, ms-playground, ms-playground-page, ms-chat-session, ms-chunk-list,
  ms-prompt-renderer, ms-autoscroll-container,
  mat-sidenav-container, mat-sidenav-content, .mat-drawer-container, .mat-drawer-content,
  [class*="chat-container"], [class*="chat-session"], [class*="chat-view"],
  [class*="content-wrapper"], [class*="content-container"], [class*="page-container"],
  [class*="layout-wrapper"], [class*="main-content"], [class*="overall-"] {
    background: transparent !important; background-color: transparent !important; color: var(--jb-text) !important;
  }

  :is(header, ms-toolbar, .toolbar, [class*="page-header" i], [class*="header-container" i], [class*="top-bar" i], [class*="playground-header" i]):not([data-jb], [data-jb] *, ms-prompt-box *, .prompt-input-wrapper *),
  :is(header, ms-toolbar, .toolbar, [class*="page-header" i]):not([data-jb], [data-jb] *) > div {
    background: rgba(var(--jb-panel), .88) !important; background-image: none !important;
    box-shadow: none !important; border-color: var(--jb-border-model) !important;
    color: var(--jb-ink) !important;
  }
  :is(header, ms-toolbar, .toolbar) :is(span, h1, h2, .title, mat-icon, .material-symbols-outlined):not([data-jb] *) { color: var(--jb-ink) !important; }


  /* SIDEBAR TRÁI + LOGO GOOGLE AI STUDIO LOANG ÁNH SÁNG */
  ms-navbar, nav:has(ms-nav-items-v2), mat-sidenav, .mat-drawer, aside {
    background-color: rgba(var(--jb-sidebar), .88) !important; background-image: none !important; color: var(--jb-text) !important;
  }
  ms-navbar, mat-sidenav, .mat-drawer {
    border-right: 1px solid var(--jb-border-model) !important;
  }
  [data-jb-logo-bg="1"] { background: rgba(var(--jb-sidebar), .88) !important; background-image: none !important; }
  html body [data-jb-logo="t"],
  html body [data-jb-logo="t"] * { color: var(--jb-logo-color) !important; -webkit-text-fill-color: var(--jb-logo-color) !important; }
  html body [data-jb-logo="i"] { filter: var(--jb-logo-filter) !important; }

  :is(ms-navbar, nav:has(ms-nav-items-v2)) :is(ms-nav-items-v2, ms-nav-items-main-v2, ms-nav-items-playground-v2, ms-nav-items-build-v2) { background: transparent !important; }
  :is(ms-navbar, nav:has(ms-nav-items-v2)) :is(a, button, .nav-item, .nav-item-main-text, span, div):not([data-jb], [data-jb] *, [data-jb-logo], [data-jb-logo] *) { color: var(--jb-text) !important; }
  :is(ms-navbar, nav:has(ms-nav-items-v2)) .section-header { color: var(--jb-muted) !important; font-weight: 700 !important; letter-spacing: .12em !important; }
  :is(ms-navbar, nav:has(ms-nav-items-v2)) a:is(.active, .active-override, [aria-current="page"]) {
    background: var(--jb-accent-soft) !important; border: 1px solid var(--jb-border-model) !important;
    border-radius: 14px !important; color: var(--jb-ink) !important; font-weight: 700 !important;
  }
  :is(ms-navbar, nav:has(ms-nav-items-v2)) :is(mat-icon, .material-symbols-outlined, .material-symbols-rounded) { color: var(--jb-accent) !important; }
  :is(ms-navbar, nav:has(ms-nav-items-v2)) .icon-box button,
  :is(ms-navbar, nav:has(ms-nav-items-v2)) ms-account-switcher button {
    background: rgba(var(--jb-card-model), .8) !important; border: 1px solid var(--jb-border-model) !important;
    border-radius: 14px !important; color: var(--jb-text) !important;
  }
  ms-navbar-promo-card .promo-card {
    position: relative !important; background: rgba(var(--jb-card-user), .84) !important; background-image: none !important;
    border: 1px dashed var(--jb-border-user) !important; border-radius: 18px !important;
    box-shadow: 0 6px 16px -8px var(--jb-shadow) !important; overflow: hidden !important;
  }
  html:is([data-jb-theme="ga-light"], [data-jb-theme="ga-dark"]) ms-navbar-promo-card .promo-card { padding-right: 84px !important; min-height: 86px !important; }
  html:is([data-jb-theme="ga-light"], [data-jb-theme="ga-dark"]) ms-navbar-promo-card .promo-card::after {
    content: ""; position: absolute; right: -4px; bottom: -4px; width: 92px; height: 92px;
    background: url("${ASSETS.chick4}") center / 118% no-repeat; pointer-events: none;
  }

 /* CỘT PHẢI RUN SETTINGS */
  ms-right-side-panel, ms-run-settings {
    background-color: rgba(var(--jb-panel), .94) !important;
    border-left: 1px solid var(--jb-border-model) !important; color: var(--jb-text) !important;
  }
  ms-right-side-panel, ms-navbar, mat-sidenav, .mat-drawer {
    z-index: 50 !important;
  }
  :is(ms-right-side-panel, ms-run-settings) :is(h1, h2, h3, h4, p, span, label, div):not(.material-symbols-outlined, mat-icon, [data-jb] *) { color: var(--jb-text) !important; }
  :is(ms-right-side-panel, ms-run-settings) :is(small, .description, .subtitle, [class*="description" i]) { color: var(--jb-muted) !important; }
  :is(ms-right-side-panel, ms-run-settings) [data-jb-rcard] {
    background-color: rgba(var(--jb-card-model), .9) !important; border: 1px solid var(--jb-border-model) !important;
    border-radius: 14px !important; box-shadow: 0 4px 12px -8px var(--jb-shadow) !important;
  }
  :is(ms-right-side-panel, ms-run-settings) .mat-mdc-form-field .mat-mdc-text-field-wrapper { background-color: rgba(var(--jb-card-model), .9) !important; border-radius: 12px !important; }
  :is(ms-right-side-panel, ms-run-settings) .mat-mdc-select-trigger { background: transparent !important; border: 0 !important; box-shadow: none !important; }
  :is(ms-right-side-panel, ms-run-settings) :is(mat-expansion-panel, .mat-expansion-panel, .mat-expansion-panel-header) { background: transparent !important; box-shadow: none !important; }
  :is(ms-right-side-panel, ms-run-settings) hr, :is(ms-right-side-panel, ms-run-settings) mat-divider { border-top: 1px dashed var(--jb-border-model) !important; background: transparent !important; }
  .mat-mdc-menu-panel, .mat-mdc-select-panel, .mdc-menu-surface, .mdc-dialog__surface {
    background-color: rgba(var(--jb-panel), .98) !important; border: 1px solid var(--jb-border-model) !important;
    border-radius: 16px !important; color: var(--jb-text) !important; box-shadow: 0 14px 36px -10px var(--jb-shadow) !important;
    --mdc-outlined-button-label-text-color: var(--jb-text) !important;
    --mdc-text-button-label-text-color: var(--jb-text) !important;
    --mat-button-outlined-label-text-color: var(--jb-text) !important;
    --mat-button-text-label-text-color: var(--jb-text) !important;
  }
  .mat-mdc-menu-panel *, .mat-mdc-select-panel *,
  .cdk-overlay-pane :is(button, a, .mdc-button__label):not([data-jb], [data-jb] *, [class*="badge" i], [class*="tier" i]),
  .cdk-overlay-pane :is(button, a):not([data-jb], [data-jb] *, [class*="badge" i], [class*="tier" i]) span {
    color: var(--jb-text) !important;
  }
  ms-account-switcher :is([class*="badge" i], [class*="tier" i]),
  ms-account-switcher :is([class*="badge" i], [class*="tier" i]) * {
    color: #FFFFFF !important;
  }
  .mat-mdc-menu-item:hover, .mat-mdc-option:hover { background-color: var(--jb-accent-soft) !important; }

  /* 🪬 THU GỌN TIN NHẮN CŨ */
  ms-chat-turn.jb-collapsed { display: none !important; content-visibility: hidden !important; }
  #jb-antilag-bar {
    width: min(86%, 760px); margin: 14px auto 6px; padding: 9px 14px;
    border-radius: 14px; border: 1px dashed var(--jb-border-model);
    background: rgba(var(--jb-panel), .96);
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;
    font: 600 12px var(--jb-font); color: var(--jb-ink); box-sizing: border-box;
  }

  /* KHUNG ĐOẠN CHAT */
  ms-chat-turn:not(.jb-thought) {
    position: relative !important;
    z-index: 3 !important;
    isolation: isolate !important;
    display: flex !important;
    flex-direction: column !important;
    width: min(86%, 760px) !important;
    margin: 26px auto !important;
    padding: 4px 0 6px !important;
    border-radius: 22px !important;
    background-color: rgba(var(--jb-card-model), var(--jb-op)) !important;
    border: 1.3px solid var(--jb-border-model) !important;
    box-shadow: 0 2px 8px -4px var(--jb-shadow) !important;
    overflow: visible !important;
    box-sizing: border-box !important;
  }
  ms-chat-turn.jb-user {
    margin-left: auto !important; margin-right: 12px !important; border-bottom-right-radius: 8px !important;
    background-color: rgba(var(--jb-card-user), var(--jb-op)) !important; border-color: var(--jb-border-user) !important;
  }
  ms-chat-turn.jb-model {
    margin-left: 12px !important; margin-right: auto !important; border-bottom-left-radius: 8px !important;
  }
  html[data-jb-theme="xi-xi"] ms-chat-turn.jb-model { border-radius: 16px !important; border-bottom-left-radius: 6px !important; }

  ms-chat-turn > .chat-turn-container, ms-chat-turn > .turn-container { position: relative !important; z-index: 2 !important; }
  ms-chat-turn .turn-container, ms-chat-turn .chat-turn-container, ms-chat-turn .turn-content,
  ms-chat-turn .user-prompt-container, ms-chat-turn .prompt-container, ms-chat-turn ms-prompt-chunk,
  ms-chat-turn ms-text-chunk, ms-chat-turn ms-cmark-node, ms-chat-turn .virtual-scroll-container,
  ms-chat-turn .chat-turn-container.user > div, ms-chat-turn .chat-turn-container.user > div > div {
    background: transparent !important; background-color: transparent !important; background-image: none !important;
    border: 0 !important; box-shadow: none !important; max-width: 100% !important;
  }
  ms-chat-turn.jb-user .chat-turn-container,
  ms-chat-turn.jb-user .turn-container,
  ms-chat-turn.jb-user .turn-content,
  ms-chat-turn.jb-user .user-prompt-container,
  ms-chat-turn.jb-user .prompt-container,
  ms-chat-turn.jb-user .chat-turn-container.user > div:not(.actions-container, [data-jb]),
  ms-chat-turn.jb-user .chat-turn-container.user > div:not(.actions-container, [data-jb]) > div:not(.actions-container, [data-jb]),
  ms-chat-turn.jb-user ms-prompt-chunk,
  ms-chat-turn.jb-user ms-text-chunk {
    width: 100% !important; max-width: 100% !important;
    margin-left: 0 !important; margin-right: 0 !important;
    align-items: stretch !important; align-self: stretch !important;
    justify-content: flex-start !important; text-align: left !important;
    box-sizing: border-box !important;
  }
  ms-chat-turn .chat-turn-container { padding: 6px 20px 8px !important; }
  ms-chat-turn:has(textarea:not([data-jb])) ms-chunk-editor,
  ms-chat-turn:has(textarea:not([data-jb])) ms-autosize-textarea {
    height: auto !important; min-height: 0 !important;
  }
  ms-chat-turn:has(textarea:not([data-jb])) :is(ms-chunk-editor, ms-autosize-textarea, .textarea-wrapper, .chunk-editor, .virtual-scroll-container) {
    height: auto !important; max-height: none !important; overflow: visible !important;
  }
  ms-chat-turn textarea:not([data-jb]) {
    min-height: 48px !important; max-height: none !important; overflow-y: hidden !important; box-sizing: border-box !important;
  }
  ms-chat-turn .author-label { display: none !important; }

  ms-chat-turn .actions-container:not(ms-code-block *) {
    position: absolute !important; width: 1px !important; height: 1px !important; overflow: hidden !important; opacity: 0 !important; pointer-events: none !important;
  }
  ms-chat-turn ms-code-block { overflow: hidden !important; }
  ms-chat-turn ms-code-block :is(mat-expansion-panel, .mat-expansion-panel, .mat-expansion-panel-header) {
    background: transparent !important; color: var(--jb-ink) !important; box-shadow: none !important;
  }
  ms-chat-turn ms-code-block button {
    color: var(--jb-ink) !important; background: var(--jb-accent-soft) !important;
    border: 1px solid var(--jb-border-model) !important; border-radius: 8px !important;
    opacity: 1 !important; pointer-events: auto !important;
  }
  ms-chat-turn ms-code-block button * { color: var(--jb-ink) !important; }

  ms-chat-turn :is(ms-text-chunk, ms-cmark-node):not(ms-thought-chunk *, h1 *, h2 *, h3 *, h4 *, h5 *, h6 *, em, em *, i, i *, strong, strong *, b, b *, .jb-hl-it, .jb-hl-it *) {
    font-family: var(--jb-font) !important; font-size: var(--jb-fs) !important; line-height: var(--jb-lh) !important; color: var(--jb-text) !important;
  }
  ms-chat-turn :is(code, pre) { font-family: ui-monospace, Menlo, monospace !important; }
  ms-chat-turn :is(h1, h2, h3, h4, h5, h6):not(ms-thought-chunk *, [data-jb] *) {
    font-family: var(--jb-font) !important; font-weight: 700 !important; color: var(--jb-ink) !important;
    line-height: 1.35 !important; margin: .85em 0 .45em !important; display: block !important;
  }
  ms-chat-turn :is(h1, h2, h3, h4, h5, h6):not(ms-thought-chunk *, [data-jb] *) * {
    font-size: inherit !important; line-height: inherit !important; font-weight: inherit !important; color: inherit !important;
  }
  ms-chat-turn h1:not(ms-thought-chunk *, [data-jb] *) { font-size: calc(var(--jb-fs) * 1.65) !important; border-bottom: 1.5px solid var(--jb-border-model); padding-bottom: .22em; }
  ms-chat-turn h2:not(ms-thought-chunk *, [data-jb] *) { font-size: calc(var(--jb-fs) * 1.42) !important; border-bottom: 1px dashed var(--jb-border-model); padding-bottom: .18em; }
  ms-chat-turn h3:not(ms-thought-chunk *, [data-jb] *) { font-size: calc(var(--jb-fs) * 1.25) !important; }
  ms-chat-turn h4:not(ms-thought-chunk *, [data-jb] *) { font-size: calc(var(--jb-fs) * 1.13) !important; }
  ms-chat-turn h5:not(ms-thought-chunk *, [data-jb] *) { font-size: calc(var(--jb-fs) * 1.04) !important; }
  ms-chat-turn h6:not(ms-thought-chunk *, [data-jb] *) { font-size: calc(var(--jb-fs) * 0.96) !important; opacity: .88; }
  ms-chat-turn p { margin-block: 0 .74em !important; }
  ms-chat-turn pre, ms-chat-turn ms-code-block { background: rgba(var(--jb-panel), .94) !important; border: 1px solid var(--jb-border-model) !important; border-radius: 12px !important; color: var(--jb-text) !important; }
  ms-chat-turn pre *, ms-chat-turn code:not(pre *) { color: var(--jb-ink) !important; }
  ms-chat-turn code:not(pre *, pre) { background: var(--jb-accent-soft) !important; padding: 1px 6px !important; border-radius: 6px !important; }
  ms-chat-turn blockquote:not(ms-thought-chunk *, [data-jb] *) {
    margin: .7em 0 !important; padding: 10px 14px !important; border-radius: 12px !important;
    background: color-mix(in srgb, var(--jb-accent) 10%, rgba(var(--jb-panel), .92)) !important;
    border: 1px solid var(--jb-border-model) !important; border-left: 4px solid var(--jb-accent) !important;
    color: var(--jb-text) !important;
  }
  ms-chat-turn blockquote.jb-callout {
    padding: 0 !important; overflow: hidden !important;
    background: color-mix(in srgb, var(--jb-co, var(--jb-accent)) 13%, rgba(var(--jb-panel), .95)) !important;
    border: 1px solid color-mix(in srgb, var(--jb-co, var(--jb-accent)) 45%, transparent) !important;
    border-left: 4px solid var(--jb-co, var(--jb-accent)) !important;
  }
  .jb-co-hd {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 8px 12px; font-weight: 700; font-size: calc(var(--jb-fs) * 0.96);
    background: color-mix(in srgb, var(--jb-co, var(--jb-accent)) 16%, transparent);
    color: var(--jb-ink) !important; user-select: none;
  }
  .jb-co-hd span.jb-co-t { display: inline-flex; align-items: center; gap: 6px; color: color-mix(in srgb, var(--jb-co, var(--jb-ink)) 82%, var(--jb-ink)) !important; }
  .jb-co-bd { padding: 8px 13px 10px; color: var(--jb-text) !important; }
  .jb-co-bd > :last-child { margin-bottom: 0 !important; }
  blockquote.jb-callout.is-closed .jb-co-bd { display: none !important; }
  blockquote.jb-callout.is-closed .jb-co-arr { transform: rotate(-90deg); }
  .jb-co-arr { transition: transform .15s ease; font-size: 11px; opacity: .75; }
  ms-chat-turn mark.jb-mark {
    background: color-mix(in srgb, var(--jb-accent) 34%, #FFE58F) !important;
    color: var(--jb-ink) !important; padding: 1px 6px !important; border-radius: 6px !important; font-weight: 600;
  }
  html[data-jb-theme="ga-dark"] ms-chat-turn mark.jb-mark { background: rgba(255, 212, 112, .32) !important; color: #FFF8DC !important; }
  html[data-jb-theme="xi-xi"] ms-chat-turn mark.jb-mark { background: rgba(82, 194, 140, .30) !important; color: #EBFFF4 !important; }
  html[data-jb-theme="ga-light"] :is(button.mat-mdc-unelevated-button, button.mat-mdc-tonal-button, button.mat-mdc-outlined-button, button.mat-mdc-button, .mat-mdc-chip, .mat-button-toggle, .mat-button-toggle-button):not([data-jb], [data-jb] *, .run-button, ms-run-button *, [class*="badge" i], [class*="tier" i]) {
    background-color: rgba(var(--jb-card-model), .92) !important; color: var(--jb-ink) !important; border-color: var(--jb-border-model) !important;
  }
  html[data-jb-theme="ga-light"] :is(button.mat-mdc-unelevated-button, button.mat-mdc-tonal-button, button.mat-mdc-outlined-button, button.mat-mdc-button, .mat-mdc-chip, .mat-button-toggle):not([data-jb], [data-jb] *, .run-button, ms-run-button *, [class*="badge" i], [class*="tier" i]) :is(span, mat-icon, .material-symbols-outlined) {
    color: var(--jb-ink) !important;
  }

  /* ĐẦU TIN & CHÂN TIN */
  .jb-head {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 10px 14px 4px 18px; user-select: none; position: relative; z-index: 3;
  }
  .jb-who { display: inline-flex; align-items: center; gap: 7px; min-width: 0; }
  .jb-pill {
    display: inline-flex; align-items: center; gap: 7px; padding: 3px 12px 3px 4px; border-radius: 999px;
    background: var(--jb-pill-model-bg); color: var(--jb-pill-model-tx); border: 1px solid var(--jb-border-model); max-width: 230px;
  }
  ms-chat-turn.jb-user .jb-pill { background: var(--jb-pill-user-bg); color: var(--jb-pill-user-tx); border-color: var(--jb-border-user); }
  .jb-av {
    width: 28px; height: 28px; border-radius: 50%; flex: none; overflow: hidden;
    background: rgba(255,255,255,.45); background-size: cover; background-position: center;
    display: inline-flex; align-items: center; justify-content: center;
  }
  .jb-av img { width: 100%; height: 100%; object-fit: contain; display: block; }
  html:is([data-jb-theme="ga-light"], [data-jb-theme="ga-dark"]) .jb-av img.is-def { transform: scale(1.65); }
  html[data-jb-theme="xi-xi"] .jb-av img.is-def { filter: ${SNAKE_FILTER}; transform: scale(1.22); }
  .jb-name { font-family: var(--jb-font); font-size: 12.5px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .jb-top-r { display: inline-flex; align-items: center; gap: 6px; flex: none; }
  .jb-meta { font-family: ui-monospace, Menlo, monospace; font-size: 10.5px; color: var(--jb-muted); white-space: nowrap; }
  html[data-jb-counts="0"] .jb-meta { display: none !important; }

  .jb-act-ic {
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    min-width: 30px; height: 28px; padding: 0 9px; border-radius: 999px;
    border: 1px solid var(--jb-border-model); background: rgba(var(--jb-panel), .8);
    color: var(--jb-ink); font: 600 11.5px/1 var(--jb-font); cursor: pointer; touch-action: manipulation;
    transition: background .15s ease, transform .14s ease, border-color .15s ease;
  }
  .jb-act-ic:hover { background: var(--jb-accent-soft); border-color: var(--jb-accent); }
  .jb-act-ic:active { transform: scale(.93); }
  .jb-act-ic.is-on { background: var(--jb-accent-soft); border-color: var(--jb-accent); color: #E59E00; }
  .jb-act-ic.is-del:hover { background: rgba(239,68,68,.18); border-color: rgba(239,68,68,.6); color: #ef4444; }
  .jb-act-ic svg { width: 13.5px; height: 13.5px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

  .jb-foot {
    position: relative; z-index: 3; display: flex; align-items: center; justify-content: space-between;
    gap: 8px; padding: 6px 16px 8px; margin-top: 2px; background: transparent !important;
    border-top: 1px dashed color-mix(in srgb, var(--jb-border-model) 55%, transparent); user-select: none;
  }
  .jb-foot-acts { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .jb-foot .jb-act-ic { border-radius: 7px !important; padding: 0 10px; height: 27px; }

  /* STICKER GHIM CỨNG GÓC CHUẨN PX */
  .jb-stk-layer { position: absolute; inset: 0; pointer-events: none; }
  .jb-stk-layer.is-under { z-index: 0; overflow: hidden; border-radius: inherit; }
  .jb-stk-layer.is-over  { z-index: 6; overflow: visible; }
  #jb-prompt-stk-host { position: fixed; inset: 0; pointer-events: none; z-index: 940; overflow: visible; }
  .jb-stk-node { position: absolute; pointer-events: none; user-select: none; -webkit-user-select: none; }
  .jb-stk-node img { display: block; width: 100%; height: auto; pointer-events: none; }
 .jb-stk-node.is-sly img { filter: ${SNAKE_FILTER}; }
  .jb-stk-layer.is-under .jb-stk-node.is-sly img { filter: invert(1) sepia(1) saturate(1.38) hue-rotate(104deg) brightness(0.94); }

  /* THINKING LIỀN MẠCH + NÚT DẤU X XOÁ TAY */
  ms-chat-turn.jb-thought {
    position: relative !important;
    z-index: 1 !important;
    background: transparent !important; border: 0 !important; box-shadow: none !important; backdrop-filter: none !important;
    width: min(86%, 760px) !important; margin: 12px auto 12px 12px !important; padding: 0 !important; overflow: visible !important;
  }
  ms-chat-turn.jb-thought .jb-head, ms-chat-turn.jb-thought .jb-foot, ms-chat-turn.jb-thought .jb-stk-layer { display: none !important; }
  ms-chat-turn.jb-thought > .chat-turn-container {
    background-color: rgba(var(--jb-panel), .9) !important;
    border: 1.2px dashed var(--jb-border-model) !important;
    border-radius: 16px !important;
    padding: 8px 38px 8px 14px !important;
  }
  ms-thought-chunk {
    position: relative !important; display: block !important;
    background-color: rgba(var(--jb-panel), .86) !important;
    border: 1.2px dashed var(--jb-border-model) !important; border-radius: 16px !important;
    box-shadow: 0 6px 18px -10px var(--jb-shadow) !important; overflow: hidden !important;
  }
  ms-thought-chunk :is(mat-accordion, .thoughts-container, mat-expansion-panel, .mat-expansion-panel, mat-expansion-panel-header, .mat-expansion-panel-header, .mat-expansion-panel-content, .mat-expansion-panel-body, .mat-content, div) {
    background: transparent !important; background-color: transparent !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; outline: none !important;
  }
  ms-thought-chunk * { color: var(--jb-muted) !important; }
  ms-thought-chunk .mat-expansion-panel-header { padding-right: 42px !important; min-height: 44px !important; }

  .jb-th-del {
    position: absolute; top: 8px; right: 10px; z-index: 12; width: 24px; height: 24px; border-radius: 6px;
    border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .9);
    color: var(--jb-muted); font: 700 12px/1 system-ui, sans-serif;
    display: inline-flex; align-items: center; justify-content: center; cursor: pointer; touch-action: manipulation;
  }
  .jb-th-del:hover { background: rgba(239,68,68,.18); border-color: rgba(239,68,68,.6); color: #ef4444; }


  /* ZEN MODE */
  html[data-jb-hide-th="1"] ms-chat-turn.jb-thought, html[data-jb-hide-th="1"] ms-thought-chunk,
  html[data-jb-zen="1"] ms-chat-turn.jb-thought, html[data-jb-zen="1"] ms-thought-chunk,
  html[data-jb-zen="1"] .jb-foot, html[data-jb-zen="1"] .jb-top-r, html[data-jb-zen="1"] .jb-th-del,
  html[data-jb-zen="1"] #jb-prompt-stk-host { display: none !important; }
  html[data-jb-zen="1"] ms-toolbar, html[data-jb-zen="1"] header,
  html[data-jb-zen="1"] ms-navbar, html[data-jb-zen="1"] nav:has(ms-nav-items-v2),
  html[data-jb-zen="1"] ms-right-side-panel, html[data-jb-zen="1"] ms-run-settings,
  html[data-jb-zen="1"] ms-prompt-box, html[data-jb-zen="1"] ms-prompt-input-wrapper,
  html[data-jb-zen="1"] .prompt-input-wrapper, html[data-jb-zen="1"] footer,
  html[data-jb-zen="1"] #jb-sym-bar { display: none !important; }

  #jb-zen-exit {
    display: none; position: fixed; top: 12px; right: 14px; z-index: 2147483200;
    padding: 7px 14px; border-radius: 999px; border: 1px solid var(--jb-border-model);
    background: rgba(var(--jb-panel), .88); color: var(--jb-ink); font: 700 12px var(--jb-font);
    cursor: pointer; box-shadow: 0 6px 18px var(--jb-shadow);
  }
  html[data-jb-zen="1"] #jb-zen-exit { display: inline-flex; align-items: center; gap: 5px; }

  /* THANH NHẬP CHAT */
  ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper {
    position: relative !important; border-radius: 22px !important;
    background-color: rgba(var(--jb-input-bg), .96) !important; background-image: none !important;
    border: 1.4px solid var(--jb-border-model) !important;
    box-shadow: 0 8px 22px -10px var(--jb-shadow) !important;
  }
  :is(ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper) *:not(button, button *, mat-icon, svg, path, img, [data-jb], [data-jb] *) {
    background-color: transparent !important; background-image: none !important; box-shadow: none !important;
  }
  :is(ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper) textarea,
  :is(ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper) [contenteditable="true"] {
    color: var(--jb-text) !important; font-family: var(--jb-font) !important; caret-color: var(--jb-accent) !important;
  }
  :is(ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper) textarea::placeholder { color: var(--jb-muted) !important; opacity: .85 !important; }
  :is(ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper) button:not(.run-button, ms-run-button *, [data-jb] *) {
    background-color: var(--jb-accent-soft) !important; border: 1px solid var(--jb-border-model) !important;
    border-radius: 999px !important; color: var(--jb-ink) !important; box-shadow: none !important;
  }
  :is(ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper) button:not(.run-button, ms-run-button *, [data-jb] *) * { color: var(--jb-ink) !important; }
  button.run-button, ms-run-button button { background: var(--jb-run-bg) !important; color: var(--jb-run-tx) !important; border: 0 !important; border-radius: 999px !important; font-weight: 700 !important; }
  button.run-button *, ms-run-button button * { color: var(--jb-run-tx) !important; }

 /* TÔ MÀU VĂN BẢN */
  html[data-jb-hl-dlg="1"] ms-chat-turn .jb-hl-dlg,
  html[data-jb-hl-dlg="1"] ms-chat-turn .jb-hl-dlg ms-cmark-node {
    color: var(--jb-c-dlg) !important; font-weight: var(--jb-w-dlg, 650) !important;
    background: var(--jb-bg-dlg, transparent); text-decoration: var(--jb-td-dlg, none);
    border-left: var(--jb-bl-dlg, none); padding: var(--jb-pd-dlg, 0); border-radius: 4px;
    box-decoration-break: clone; -webkit-box-decoration-break: clone;
  }
  html[data-jb-hl-italic="1"] ms-chat-turn :is(em, i, .jb-hl-it, [style*="italic" i], [class*="italic" i]):not(ms-thought-chunk *, [data-jb] *, mat-icon, .material-symbols-outlined),
  html[data-jb-hl-italic="1"] ms-chat-turn :is(em, i, .jb-hl-it, [style*="italic" i], [class*="italic" i]):not(ms-thought-chunk *, [data-jb] *, mat-icon, .material-symbols-outlined) *:not(.jb-hl-dlg, .jb-hl-caps, strong, b, strong *, b *, [data-jb], [data-jb] *) {
    color: var(--jb-c-italic) !important; font-weight: var(--jb-w-italic, 400) !important;
  }
  html[data-jb-hl-italic="1"] ms-chat-turn :is(em, i, .jb-hl-it, [style*="italic" i], [class*="italic" i]):not(ms-thought-chunk *, [data-jb] *, mat-icon, .material-symbols-outlined) {
    background: var(--jb-bg-italic, transparent) !important; text-decoration: var(--jb-td-italic, none) !important;
    padding: var(--jb-pd-italic, 0) !important; border-radius: 4px;
    box-decoration-break: clone; -webkit-box-decoration-break: clone;
  }
  html[data-jb-hl-bold="1"] ms-chat-turn :is(strong, b):not(ms-thought-chunk *, [data-jb] *),
  html[data-jb-hl-bold="1"] ms-chat-turn :is(strong, b):not(ms-thought-chunk *, [data-jb] *) :is(ms-cmark-node, span:not(.jb-hl-dlg, .jb-hl-caps)) {
    color: var(--jb-c-bold) !important; font-weight: var(--jb-w-bold, 700) !important;
  }
  html[data-jb-hl-bold="1"] ms-chat-turn :is(strong, b):not(ms-thought-chunk *, [data-jb] *) {
    background: var(--jb-bg-bold, transparent) !important; text-decoration: var(--jb-td-bold, none) !important;
    padding: var(--jb-pd-bold, 0) !important; border-radius: 4px;
    box-decoration-break: clone; -webkit-box-decoration-break: clone;
  }
  html[data-jb-hl-caps="1"] ms-chat-turn .jb-hl-caps {
    color: var(--jb-c-caps) !important; font-weight: var(--jb-w-caps, 700) !important;
    background: var(--jb-bg-caps, transparent); text-decoration: var(--jb-td-caps, none);
    padding: var(--jb-pd-caps, 0 2px); border-radius: 4px; letter-spacing: .03em;
  }

  /* THANH DẤU NHANH + ĐÈN TRẠNG THÁI PiP */
  ms-autoscroll-container { position: relative !important; z-index: 1 !important; }
  ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper { overflow: visible !important; z-index: 2 !important; }
  #jb-sym-bar {
    position: absolute; left: 8px; bottom: calc(100% + 8px); z-index: 30;
    display: flex; align-items: center; gap: 5px;
    padding: 4px 8px; border-radius: 999px; background: rgba(var(--jb-panel), .96);
    border: 1px solid var(--jb-border-model);
    box-shadow: 0 6px 16px -6px var(--jb-shadow); overflow-x: auto; scrollbar-width: none; box-sizing: border-box;
    max-width: calc(100% - 16px);
  }
  #jb-sym-bar::-webkit-scrollbar { display: none; }
  #jb-sym-bar[hidden] { display: none !important; }
  html[data-jb-theme="custom"] .jb-has-plbl {
    border-color: transparent !important;
  }
  #jb-prompt-ring {
    position: absolute; inset: -1.5px; border-radius: inherit;
    border: 1.6px solid var(--jb-border-model); pointer-events: none; z-index: 24;
    -webkit-clip-path: polygon(0 0, calc(100% - var(--jb-gap-l, 120px)) 0, calc(100% - var(--jb-gap-l, 120px)) 16px, calc(100% - var(--jb-gap-r, 24px)) 16px, calc(100% - var(--jb-gap-r, 24px)) 0, 100% 0, 100% 100%, 0 100%);
    clip-path: polygon(0 0, calc(100% - var(--jb-gap-l, 120px)) 0, calc(100% - var(--jb-gap-l, 120px)) 16px, calc(100% - var(--jb-gap-r, 24px)) 16px, calc(100% - var(--jb-gap-r, 24px)) 0, 100% 0, 100% 100%, 0 100%);
  }
  #jb-prompt-ring[hidden] { display: none !important; }
  #jb-prompt-label {
    position: absolute; top: -1px; right: 26px; transform: translateY(-50%); z-index: 25;
    padding: 0 7px; pointer-events: none; user-select: none;
    background: transparent !important; border: 0 !important;
    color: var(--jb-pt-col, var(--jb-accent));
    font-family: var(--jb-pt-font, var(--jb-font));
    font-size: 13px; font-weight: 800; line-height: 1.1; letter-spacing: var(--jb-pt-ls, .12em);
    font-style: var(--jb-pt-st, normal);
    max-width: 48%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  #jb-prompt-label[hidden] { display: none !important; }
  .jb-sym-btn {
    flex: none; padding: 4px 9px; border-radius: 999px; border: 1px solid var(--jb-border-model);
    background: rgba(var(--jb-card-model), .86); color: var(--jb-ink);
    font: 600 12px/1.2 ui-monospace, Menlo, var(--jb-font); cursor: pointer; touch-action: manipulation;
  }
  .jb-sym-btn:active { transform: scale(.92); }
  .jb-sym-btn.is-tool { background: var(--jb-accent-soft); border-color: var(--jb-accent); }
  .jb-pip-btn { opacity: .72; transition: all .2s ease; }
  .jb-pip-btn.is-pip-on {
    opacity: 1 !important; background: linear-gradient(135deg, #22C55E, #10B981) !important;
    border-color: #86EFAC !important; color: #FFFFFF !important; box-shadow: 0 0 14px rgba(34, 197, 94, .65) !important;
  }

  #jb-quote-pop {
    position: fixed; z-index: 2147483100; display: none; align-items: center; gap: 5px;
    padding: 7px 13px; border-radius: 999px; background: var(--jb-run-bg); color: var(--jb-run-tx);
    border: 1px solid rgba(255,255,255,.35); font: 700 12px var(--jb-font); cursor: pointer;
    box-shadow: 0 10px 24px rgba(0,0,0,.35); touch-action: manipulation;
  }
  #jb-quote-pop.is-show { display: inline-flex; }

  #jb-fab {
    position: fixed; z-index: 2147482400; width: 50px; height: 50px; border-radius: 50%;
    border: 1.5px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .96);
    box-shadow: 0 10px 24px -6px var(--jb-shadow); display: flex; align-items: center; justify-content: center;
    cursor: grab; touch-action: none; user-select: none; padding: 0; overflow: hidden; box-sizing: border-box;
  }
  #jb-fab img { width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
  html:is([data-jb-theme="ga-light"], [data-jb-theme="ga-dark"]) #jb-fab img { transform: scale(1.72); }
  html[data-jb-theme="xi-xi"] #jb-fab img { filter: ${SNAKE_FILTER}; transform: scale(1.18); }

  #jb-fab-menu, #jb-fab-menu * { box-sizing: border-box !important; }
  #jb-fab-menu {
    position: fixed; z-index: 2147482500; width: min(296px, calc(100vw - 24px)); padding: 12px;
    border-radius: 22px; background: rgba(var(--jb-panel), .97); border: 1.2px solid var(--jb-border-model);
    box-shadow: 0 20px 44px -12px var(--jb-shadow);
    display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px;
    opacity: 0; pointer-events: none; transform: scale(.92); transition: opacity .15s ease, transform .18s ease;
  }
  .jb-ch-filters { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; }
  .jb-ch-filters .jb-sel { flex: 1; min-width: 110px; }
  .jb-ch-card { padding: 10px 12px; margin-bottom: 8px; border-radius: 14px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .84); }
  .jb-ch-card.is-pin { border-style: dashed; border-color: var(--jb-accent); background: color-mix(in srgb, var(--jb-accent) 10%, rgba(var(--jb-card-model), .9)); }
  .jb-ch-hd { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
  .jb-ch-link { color: var(--jb-ink) !important; font-weight: 700; font-size: 13.5px; text-decoration: none; word-break: break-word; }
  .jb-ch-link:hover { color: var(--jb-accent) !important; text-decoration: underline; }
  .jb-ch-meta { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; margin-top: 5px; font-size: 11px; }
  .jb-ch-cr { display: inline-flex; align-items: center; gap: 3px; padding: 2px 8px; border-radius: 999px; background: var(--jb-accent-soft); color: var(--jb-ink); font-weight: 700; border: 0; cursor: pointer; font-size: 11px; font-family: var(--jb-font); }
  .jb-ch-tag { display: inline-block; padding: 2px 7px; border-radius: 999px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-panel), .7); color: var(--jb-muted); font-size: 10.5px; font-weight: 600; cursor: pointer; }
  .jb-ch-tag.is-on { border-color: var(--jb-accent); background: var(--jb-accent-soft); color: var(--jb-ink); }
  .jb-ch-stars { display: inline-flex; align-items: center; gap: 2px; margin-top: 5px; }
  .jb-ch-star { border: 0; background: transparent; padding: 0 2px; font-size: 15px; line-height: 1; cursor: pointer; color: var(--jb-muted); opacity: .45; }
  .jb-ch-star.is-on { color: #F59E0B; opacity: 1; }
  .jb-ch-note { margin-top: 5px; font-size: 12px; color: var(--jb-muted); white-space: pre-wrap; word-break: break-word; }
  .jb-ch-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; margin-top: 7px; padding-top: 6px; border-top: 1px dashed color-mix(in srgb, var(--jb-border-model) 60%, transparent); }
  .jb-ch-heart { font-size: 14px; min-width: 34px; }
  .jb-ch-heart.is-on { background: rgba(244, 63, 94, .16); border-color: rgba(244, 63, 94, .55); color: #F43F5E; }
  .jb-ga-name {
    background: linear-gradient(90deg, #E86A9A 0%, #F09B4B 100%);
    -webkit-background-clip: text; background-clip: text;
    -webkit-text-fill-color: transparent !important; color: transparent !important;
    font-weight: 800 !important;
  }
  html[data-jb-theme="ga-dark"] .jb-ga-name {
    background: linear-gradient(90deg, #FFD470 0%, #FF9EC4 100%);
    -webkit-background-clip: text; background-clip: text;
  }
  html[data-jb-theme="xi-xi"] .jb-ga-name {
    background: linear-gradient(90deg, #7EE5B4 0%, #C8F7DC 100%);
    -webkit-background-clip: text; background-clip: text;
  }
  .jb-ch-cr.is-ga { border: 1px dashed var(--jb-accent); }
  #jb-fab-menu.is-open { opacity: 1; pointer-events: auto; transform: scale(1); }
  .jb-fm-btn {
    min-width: 0; width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 5px; padding: 10px 4px; border-radius: 14px; border: 1px solid var(--jb-border-model);
    background: rgba(var(--jb-card-model), .8); color: var(--jb-ink); font: 600 10.5px/1.2 var(--jb-font);
    cursor: pointer; text-align: center; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
  }
  .jb-fm-btn span.ic { font-size: 18px; line-height: 1; }
  .jb-fm-btn:hover { background: var(--jb-accent-soft); border-color: var(--jb-accent); }

  /* DRAWER & MODAL */
  .jb-drawer, .jb-drawer * { box-sizing: border-box; }
  .jb-drawer {
    position: fixed; left: 50%; bottom: 0; transform: translate(-50%, 106%);
    z-index: 2147482800; width: min(680px, 100vw); height: min(52vh, 460px);
    display: flex; flex-direction: column; border-radius: 22px 22px 0 0;
    background: rgba(var(--jb-panel), .97); border: 1px solid var(--jb-border-model); border-bottom: 0;
        box-shadow: 0 -14px 40px -10px var(--jb-shadow); transition: transform .25s cubic-bezier(.22, 1, .36, 1);
    color: var(--jb-text); font-family: var(--jb-font); overflow: hidden;
  }
  .jb-drawer.is-open { transform: translate(-50%, 0); }
  .jb-drawer.is-kao-float {
    width: min(356px, calc(100vw - 24px)); height: min(330px, 46vh);
    border-radius: 18px; border-bottom: 1px solid var(--jb-border-model);
    box-shadow: 0 18px 42px -10px var(--jb-shadow);
    transform: scale(.92); opacity: 0; pointer-events: none;
    transition: opacity .15s ease, transform .16s ease;
  }
  .jb-drawer.is-kao-float.is-open { transform: scale(1); opacity: 1; pointer-events: auto; }
  .jb-drawer-hd { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 14px 8px; border-bottom: 1px solid var(--jb-border-model); flex: none; }
  .jb-drawer-hd b { font-size: 13.5px; color: var(--jb-ink); }
  .jb-drawer-tools { display: flex; align-items: center; gap: 6px; }
  .jb-drawer-bd { flex: 1; min-height: 0; overflow-y: auto; padding: 10px 12px 18px; overscroll-behavior: contain; }
  .jb-search { width: 100%; padding: 8px 12px; border-radius: 12px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .88); color: var(--jb-text); font: 13px var(--jb-font); margin-bottom: 8px; outline: none; }
  .jb-cats { display: flex; flex-wrap: nowrap; overflow-x: auto; gap: 6px; padding-bottom: 8px; margin-bottom: 6px; scrollbar-width: none; }
  .jb-cats::-webkit-scrollbar { display: none; }
  .jb-cat { flex: none; display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 999px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .72); color: var(--jb-text); font: 600 11.5px var(--jb-font); cursor: pointer; }
  .jb-cat i { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
  .jb-cat em { font-style: normal; opacity: .65; font-size: 10.5px; }
  .jb-cat.is-sel { border-color: var(--jb-accent); background: var(--jb-accent-soft); color: var(--jb-ink); }
  .jb-kgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(114px, 1fr)); gap: 7px; }
  .jb-kitem { padding: 10px 6px; border-radius: 12px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .82); color: var(--jb-text); font: 13.5px/1.25 system-ui, sans-serif; text-align: center; cursor: pointer; word-break: break-word; white-space: pre-wrap; }
  .jb-kitem.is-wide { grid-column: span 2; font-family: ui-monospace, Menlo, sans-serif; font-size: 12.5px; }
  .jb-kitem:hover { border-color: var(--jb-accent); background: var(--jb-accent-soft); }
  .jb-cmd-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 12px; margin-bottom: 7px; border-radius: 14px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .82); }
  .jb-cmd-info { min-width: 0; flex: 1; cursor: pointer; }
  .jb-cmd-name { font-weight: 700; font-size: 13px; color: var(--jb-ink); }
  .jb-cmd-prev { font-size: 11.5px; color: var(--jb-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
  .jb-cmd-acts { display: flex; gap: 5px; flex: none; flex-wrap: wrap; }

  /* HỒ SƠ OC STUDIO */
  .jb-oc-subtabs { display: flex; gap: 6px; margin-bottom: 9px; flex-wrap: wrap; }
  .jb-oc-bar { position: sticky; top: -10px; z-index: 4; display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; padding: 7px 10px; margin-bottom: 8px; border-radius: 12px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-panel), .98); }
  .jb-oc-group { padding: 9px 10px; margin-bottom: 8px; border-radius: 14px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .76); }
  .jb-oc-ghd { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 5px; font: 700 12.5px var(--jb-font); color: var(--jb-ink); }
  .jb-oc-item { display: flex; align-items: flex-start; gap: 7px; padding: 6px 8px; margin-top: 5px; border-radius: 10px; border: 1px dashed var(--jb-border-model); background: rgba(var(--jb-panel), .58); font-size: 12.5px; line-height: 1.4; }
  .jb-oc-item input[type="checkbox"] { margin-top: 3px; flex: none; }
  .jb-oc-item label { flex: 1; min-width: 0; cursor: pointer; word-break: break-word; white-space: pre-wrap; }
  .jb-oc-tag { display: inline-block; padding: 1px 6px; margin-right: 5px; border-radius: 6px; background: var(--jb-accent-soft); color: var(--jb-ink); font-size: 11px; font-weight: 700; }
  .jb-oc-card { padding: 10px 12px; margin-bottom: 8px; border-radius: 14px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .82); }
  .jb-oc-card-hd { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
  .jb-oc-av { width: 28px; height: 28px; border-radius: 50%; object-fit: cover; flex: none; border: 1px solid var(--jb-border-model); background: rgba(255,255,255,.2); }
  .jb-oc-body { font-size: 12px; line-height: 1.48; color: var(--jb-text); white-space: pre-wrap; word-break: break-word; max-height: 120px; overflow-y: auto; padding: 7px 9px; border-radius: 10px; background: rgba(var(--jb-panel), .55); border: 1px dashed var(--jb-border-model); }
  .jb-oc-more[hidden] { display: none !important; }

  .jb-modal-bg, .jb-modal-bg * { box-sizing: border-box; }
.jb-modal-bg { position: fixed; inset: 0; z-index: 2147483000; background: rgba(10, 12, 20, .52); display: flex; align-items: center; justify-content: center; padding: 12px; }
  .jb-modal { width: min(560px, 100%); max-height: 88dvh; display: flex; flex-direction: column; border-radius: 22px; background: rgba(var(--jb-panel), .98); border: 1px solid var(--jb-border-model); box-shadow: 0 24px 60px rgba(0, 0, 0, .42); color: var(--jb-text); font-family: var(--jb-font); overflow: hidden; }
  .jb-modal-hd { display: flex; align-items: center; justify-content: space-between; padding: 13px 16px 10px; border-bottom: 1px solid var(--jb-border-model); }
  .jb-modal-hd h3 { margin: 0; font-size: 16px; color: var(--jb-ink); }
  .jb-modal-bd { padding: 12px 16px 18px; overflow-y: auto; flex: 1; overscroll-behavior: contain; }
  .jb-tabs { display: flex; gap: 6px; padding: 0 0 10px; overflow-x: auto; scrollbar-width: none; }
  .jb-tabs::-webkit-scrollbar { display: none; }
  .jb-tab { flex: none; padding: 7px 12px; border-radius: 12px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .7); color: var(--jb-muted); font: 600 12px var(--jb-font); cursor: pointer; }
  .jb-tab.is-on { background: var(--jb-accent-soft); border-color: var(--jb-accent); color: var(--jb-ink); }
  .jb-box { padding: 12px; margin-bottom: 10px; border-radius: 16px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .72); }
  .jb-box h4 { margin: 0 0 8px; font-size: 12.5px; color: var(--jb-ink); }
  .jb-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 0; font-size: 13px; }
  .jb-sl-row { display: grid; grid-template-columns: 1fr 120px 64px; align-items: center; gap: 8px; padding: 5px 0; font-size: 12.5px; }
  .jb-num { width: 100%; padding: 5px 6px; border-radius: 9px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-panel), .95); color: var(--jb-ink); font: 700 12px ui-monospace, Menlo, monospace; text-align: center; }
  .jb-inp { width: 100%; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-panel), .92); color: var(--jb-text); font: 13px var(--jb-font); }
  .jb-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 7px 12px; border-radius: 10px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .9); color: var(--jb-ink); font: 600 12px var(--jb-font); cursor: pointer; touch-action: manipulation; }
  .jb-btn.primary { background: var(--jb-run-bg); color: var(--jb-run-tx); border: 0; }
  .jb-btn.danger { background: rgba(239, 68, 68, .16); border-color: rgba(239, 68, 68, .55); color: #ef4444; }
  .jb-btn.sm { padding: 5px 9px; font-size: 11.5px; border-radius: 8px; }
  .jb-btn:disabled { opacity: .45; cursor: not-allowed; }
  .jb-seg { display: flex; flex-wrap: wrap; gap: 6px; }
  .jb-seg .jb-btn.is-on { background: var(--jb-accent-soft); border-color: var(--jb-accent); }
  .jb-hint { font-size: 11.5px; color: var(--jb-muted); line-height: 1.45; margin: 4px 0 0; }
  .jb-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .jb-hl-row { display: grid; grid-template-columns: auto 1fr auto auto; align-items: center; gap: 8px; padding: 7px 0; border-bottom: 1px dashed var(--jb-border-model); font-size: 12.5px; }
  .jb-hl-row:last-child { border-bottom: 0; }
  .jb-hl-sub { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 4px; grid-column: 1 / -1; }
  .jb-color { width: 28px; height: 28px; padding: 0; border: 1px solid var(--jb-border-model); border-radius: 8px; background: transparent; cursor: pointer; }
  .jb-sel { padding: 5px 8px; border-radius: 9px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-panel), .95); color: var(--jb-text); font: 12px var(--jb-font); }
  .jb-th-list { max-height: 220px; overflow-y: auto; border: 1px solid var(--jb-border-model); border-radius: 12px; padding: 6px; margin-top: 8px; }
  .jb-th-item { display: flex; align-items: center; gap: 8px; padding: 5px 6px; font-size: 12px; border-bottom: 1px dashed var(--jb-border-model); }
  .jb-th-item:last-child { border-bottom: 0; }
  .jb-prog { height: 7px; border-radius: 99px; background: var(--jb-accent-soft); overflow: hidden; margin-top: 8px; }
  .jb-prog i { display: block; height: 100%; width: 0%; background: var(--jb-accent); transition: width .2s ease; }
  .jb-quote-cv { display: block; max-width: 100%; max-height: 46vh; margin: 10px auto; border-radius: 14px; box-shadow: 0 12px 28px rgba(0,0,0,.35); }
  ms-chat-turn.jb-is-clamped > .chat-turn-container {
    max-height: 320px !important; overflow: hidden !important;
    -webkit-mask-image: linear-gradient(to bottom, #000 68%, transparent 100%);
    mask-image: linear-gradient(to bottom, #000 68%, transparent 100%);
  }
  .jb-more-btn {
    position: relative; z-index: 4; align-self: center;
    margin: 2px auto 6px; padding: 5px 16px; border-radius: 999px;
    border: 1px solid var(--jb-border-model); background: var(--jb-accent-soft);
    color: var(--jb-ink); font: 700 12px var(--jb-font); cursor: pointer; touch-action: manipulation;
  }
  .jb-more-btn:hover { border-color: var(--jb-accent); }
  #jb-toast { position: fixed; left: 50%; bottom: 94px; transform: translate(-50%, 12px); z-index: 2147483500; padding: 9px 16px; border-radius: 999px; background: var(--jb-ink); color: var(--jb-bg); font: 600 12.5px var(--jb-font); opacity: 0; pointer-events: none; transition: opacity .2s ease, transform .2s ease; box-shadow: 0 10px 26px rgba(0,0,0,.3); max-width: 90vw; text-align: center; }
  #jb-toast.is-show { opacity: 1; transform: translate(-50%, 0); }
  #jb-upd-bar {
    position: fixed; top: 12px; left: 50%; transform: translateX(-50%); z-index: 2147482450;
    display: flex; align-items: center; gap: 8px; padding: 6px 8px 6px 14px;
    max-width: calc(100vw - 24px); border-radius: 999px;
    background: rgba(var(--jb-panel), .96); border: 1.4px solid var(--jb-accent);
    box-shadow: 0 10px 26px -6px var(--jb-shadow); color: var(--jb-ink);
    font: 600 12.5px/1.3 var(--jb-font); box-sizing: border-box;
  }
  #jb-upd-bar span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  html[data-jb-zen="1"] #jb-upd-bar { display: none !important; }
  #jb-qp-fab {
    position: fixed; z-index: 2147482420; width: 40px; height: 40px; border-radius: 50%;
    border: 1.4px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .94);
    box-shadow: 0 8px 20px -6px var(--jb-shadow); color: var(--jb-ink); font-size: 17px;
    display: flex; align-items: center; justify-content: center;
    cursor: grab; touch-action: none; user-select: none; padding: 0; box-sizing: border-box;
  }
  #jb-qp-fab.is-open { border-color: var(--jb-accent); background: var(--jb-accent-soft); }
  #jb-qp-pop, #jb-qp-pop * { box-sizing: border-box !important; }
  #jb-qp-pop {
    position: fixed; z-index: 2147482520; width: min(312px, calc(100vw - 24px)); max-height: 330px;
    display: flex; flex-direction: column; border-radius: 18px;
    background: rgba(var(--jb-panel), .97); border: 1.2px solid var(--jb-border-model);
    box-shadow: 0 16px 38px -10px var(--jb-shadow); color: var(--jb-text); font-family: var(--jb-font);
    opacity: 0; pointer-events: none; transform: scale(.92); transition: opacity .15s ease, transform .16s ease; overflow: hidden;
  }
  #jb-qp-pop.is-open { opacity: 1; pointer-events: auto; transform: scale(1); }
  .jb-qp-hd { display: flex; align-items: center; justify-content: space-between; gap: 5px; padding: 7px 10px; border-bottom: 1px solid var(--jb-border-model); flex: none; }
  .jb-qp-hd b { font-size: 12px; color: var(--jb-ink); }
  .jb-qp-pro { display: flex; align-items: center; gap: 6px; padding: 5px 9px; border-bottom: 1px dashed var(--jb-border-model); flex: none; font-size: 11px; color: var(--jb-muted); }
  .jb-qp-pro label { display: inline-flex; align-items: center; gap: 4px; flex: 1; min-width: 0; }
  .jb-qp-pro select { flex: 1; min-width: 0; padding: 3px 5px; border-radius: 8px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .92); color: var(--jb-ink); font: 600 11px var(--jb-font); }
  .jb-qp-cats { display: flex; gap: 5px; overflow-x: auto; padding: 6px 8px 4px; scrollbar-width: none; flex: none; }
  .jb-qp-cats::-webkit-scrollbar { display: none; }
  .jb-qp-cat { flex: none; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--jb-border-model); background: rgba(var(--jb-card-model), .75); color: var(--jb-muted); font: 600 11px var(--jb-font); cursor: pointer; }
  .jb-qp-cat.is-on { border-color: var(--jb-accent); background: var(--jb-accent-soft); color: var(--jb-ink); }
  .jb-qp-list { flex: 1; min-height: 0; overflow-y: auto; padding: 6px 8px 10px; display: flex; flex-wrap: wrap; gap: 5px; align-content: flex-start; overscroll-behavior: contain; }
  .jb-qp-sub { width: 100%; font: 700 10.5px var(--jb-font); color: var(--jb-muted); margin: 4px 2px 1px; letter-spacing: .02em; }
  .jb-qp-chip {
    padding: 5px 9px; border-radius: 10px; border: 1px solid var(--jb-border-model);
    background: rgba(var(--jb-card-model), .86); color: var(--jb-text);
    font: 500 12px/1.3 var(--jb-font); cursor: pointer; touch-action: manipulation; text-align: left; max-width: 100%;
  }
  .jb-qp-chip:active { transform: scale(.96); }
  .jb-qp-chip:hover { border-color: var(--jb-accent); background: var(--jb-accent-soft); }
  .jb-qp-chip.is-del { border-color: rgba(239,68,68,.55); color: #ef4444; }
  html[data-jb-zen="1"] #jb-qp-fab, html[data-jb-zen="1"] #jb-qp-pop { display: none !important; }
  `;

  function injectStyle(css) {
    if (typeof GM_addStyle === "function") { try { GM_addStyle(css); return; } catch {} }
    const s = document.createElement("style"); s.textContent = css;
    (document.head || document.documentElement).append(s);
  }
  injectStyle(CSS);

  /* ======================== 6. ÁP DỤNG THEME + LOGO ======================== */
  function ensureBgCanvas() {
    if (!document.body) return;
    if (!$("#jb-bg-canvas")) {
      document.body.prepend(el("div", { id: "jb-bg-canvas", "data-jb": "1", "aria-hidden": "true" }));
    }
  }

  function hlLineStyle(type, color) {
    const c = color || "currentColor";
    switch (type) {
      case "underline": return { bg: "transparent", td: `underline 1.5px ${c}`, bl: "none", pd: "0" };
      case "dotted":    return { bg: "transparent", td: `underline dotted 1.5px ${c}`, bl: "none", pd: "0" };
      case "mark":      return { bg: `color-mix(in srgb, ${c} 22%, transparent)`, td: "none", bl: "none", pd: "0 4px" };
      case "subtle":    return { bg: `color-mix(in srgb, ${c} 12%, transparent)`, td: "none", bl: "none", pd: "0 3px" };
      case "bar":       return { bg: "transparent", td: "none", bl: `2.5px solid ${c}`, pd: "0 0 0 6px" };
      default:          return { bg: "transparent", td: "none", bl: "none", pd: "0" };
    }
  }

  function themeIconUrl() { return cfg.theme === "xi-xi" ? ASSETS.snake8 : ASSETS.chick1; }

  function hexToRgbStr(hex, fb = "255, 255, 255") {
    const m = String(hex || "").trim().match(/^#?([0-9a-f]{6})$/i);
    if (!m) return fb;
    const n = parseInt(m[1], 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }

  function rgbLum(rgbStr) {
    const p = rgbStr.split(",").map((x) => +x.trim() || 0);
    return p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114;
  }

  function shiftRgb(rgbStr, delta) {
    return rgbStr.split(",").map((x) => clamp(Math.round((+x.trim() || 0) + delta), 0, 255)).join(", ");
  }

  function buildCustomPalette() {
    const c = Object.assign({}, DEFAULT_CFG.custom, cfg.custom || {});
    const cm = hexToRgbStr(c.cardModel, "252, 253, 249");
    const cu = hexToRgbStr(c.cardUser, "235, 244, 229");
    const accRgb = hexToRgbStr(c.accent, "79, 138, 91");
    const dk = rgbLum(cm) < 130;
    const panelRgb = dk ? shiftRgb(cm, -6) : cm;
    const sideRgb = dk ? shiftRgb(cm, -10) : shiftRgb(cm, -4);
    const accLum = rgbLum(accRgb);

    let bgLayer = "none", bgSize = "cover";
    if (c.bgMode === "holo") {
      bgLayer = dk
        ? `radial-gradient(60% 50% at 15% 15%, rgba(168, 85, 247, .34) 0%, transparent 70%),
           radial-gradient(55% 48% at 88% 18%, rgba(56, 189, 248, .32) 0%, transparent 72%),
           radial-gradient(58% 50% at 80% 85%, rgba(244, 114, 182, .28) 0%, transparent 72%),
           radial-gradient(55% 45% at 18% 88%, rgba(52, 211, 153, .26) 0%, transparent 72%),
           linear-gradient(135deg, #090C18 0%, #131326 50%, #09131D 100%)`
        : `radial-gradient(58% 46% at 12% 10%, rgba(255, 182, 224, .68) 0%, transparent 72%),
           radial-gradient(60% 48% at 88% 12%, rgba(165, 224, 255, .68) 0%, transparent 74%),
           radial-gradient(56% 48% at 84% 86%, rgba(196, 181, 253, .65) 0%, transparent 74%),
           radial-gradient(54% 46% at 16% 88%, rgba(167, 243, 208, .64) 0%, transparent 74%),
           linear-gradient(135deg, #FFF6FB 0%, #F2F9FF 48%, #FFFBEB 100%)`;
      bgSize = "100% 100%, 100% 100%, 100% 100%, 100% 100%, 100% 100%";
    } else if (c.bgMode === "gradient") {
      bgLayer = `linear-gradient(145deg, ${c.c1} 0%, ${c.c2} 100%)`;
      bgSize = "100% 100%";
    }

    return {
      dark: dk,
      bg: c.bgMode === "holo" ? (dk ? "#0B0E1C" : "#F8F6FF") : (c.c1 || (dk ? "#120E1E" : "#F4F2EE")),
      bgLayer, bgSize,
      cardModel: cm, cardUser: cu, panel: panelRgb, sidebar: sideRgb, inputBg: cm,
      borderModel: `rgba(${accRgb}, ${dk ? .48 : .52})`,
      borderUser:  `rgba(${accRgb}, ${dk ? .60 : .68})`,
      pillModelBg: `rgba(${accRgb}, ${dk ? .26 : .18})`,
      pillModelTx: c.text,
      pillUserBg:  `rgba(${accRgb}, ${dk ? .34 : .25})`,
      pillUserTx:  c.text,
      text: c.text,
      muted: dk ? `color-mix(in srgb, ${c.text} 68%, #9AA4BF)` : `color-mix(in srgb, ${c.text} 60%, #8A8A8A)`,
      ink: c.text,
      accent: c.accent,
      accentSoft: `rgba(${accRgb}, ${dk ? .24 : .16})`,
      runBg: `linear-gradient(135deg, ${c.accent}, color-mix(in srgb, ${c.accent} 72%, ${dk ? "#FFFFFF" : "#000000"}))`,
      runTx: accLum > 165 ? "#1A1A24" : "#FFFFFF",
      logoColor: c.accent,
      dlgDef: c.accent,
      italicDef: dk ? `color-mix(in srgb, ${c.text} 76%, ${c.accent})` : `color-mix(in srgb, ${c.text} 68%, ${c.accent})`,
      boldDef: c.text,
      capsDef: c.accent,
      shadow: dk ? "rgba(0, 0, 0, 0.56)" : "rgba(40, 30, 50, 0.15)"
    };
  }

  function getCurrentPalette() {
    return cfg.theme === "custom" ? buildCustomPalette() : (PALETTES[cfg.theme] || PALETTES["ga-light"]);
  }

  function applyTheme(skipTurns = false) {
    const root = document.documentElement;
    const pal = getCurrentPalette();
    const font = loadFont(cfg.font);
    const st = root.style;
    if (cfg.theme === "custom") {
      const c = cfg.custom || DEFAULT_CFG.custom;
      st.setProperty("--jb-pt-col", c.promptCol || pal.accent);
      if (c.promptStyle === "serif") { st.setProperty("--jb-pt-font", "'Lora', Georgia, serif"); st.setProperty("--jb-pt-ls", ".06em"); st.setProperty("--jb-pt-st", "normal"); }
      else if (c.promptStyle === "italic") { st.setProperty("--jb-pt-font", "'Cormorant Garamond', Georgia, serif"); st.setProperty("--jb-pt-ls", ".06em"); st.setProperty("--jb-pt-st", "italic"); }
      else if (c.promptStyle === "normal") { st.setProperty("--jb-pt-font", "var(--jb-font)"); st.setProperty("--jb-pt-ls", ".03em"); st.setProperty("--jb-pt-st", "normal"); }
      else { st.setProperty("--jb-pt-font", "var(--jb-font)"); st.setProperty("--jb-pt-ls", ".16em"); st.setProperty("--jb-pt-st", "normal"); }
    }

    st.setProperty("--jb-bg", pal.bg);
    st.setProperty("--jb-bg-layer", pal.bgLayer);
    st.setProperty("--jb-bg-size", pal.bgSize);
    st.setProperty("--jb-card-model", pal.cardModel);
    st.setProperty("--jb-card-user", pal.cardUser);
    st.setProperty("--jb-panel", pal.panel);
    st.setProperty("--jb-sidebar", pal.sidebar);
    st.setProperty("--jb-input-bg", pal.inputBg);
    st.setProperty("--jb-border-model", pal.borderModel);
    st.setProperty("--jb-border-user", pal.borderUser);
    st.setProperty("--jb-pill-model-bg", pal.pillModelBg);
    st.setProperty("--jb-pill-model-tx", pal.pillModelTx);
    st.setProperty("--jb-pill-user-bg", pal.pillUserBg);
    st.setProperty("--jb-pill-user-tx", pal.pillUserTx);
    st.setProperty("--jb-text", pal.text);
    st.setProperty("--jb-muted", pal.muted);
    st.setProperty("--jb-ink", pal.ink);
    st.setProperty("--jb-accent", pal.accent);
    st.setProperty("--jb-accent-soft", pal.accentSoft);
    st.setProperty("--jb-run-bg", pal.runBg);
    st.setProperty("--jb-run-tx", pal.runTx);
    const logoFilters = {
      "ga-light": "brightness(0) saturate(100%) invert(52%) sepia(92%) saturate(1100%) hue-rotate(8deg) brightness(95%) contrast(104%)",
      "ga-dark":  "brightness(0) saturate(100%) invert(86%) sepia(64%) saturate(650%) hue-rotate(355deg) brightness(105%)",
      "xi-xi":    "brightness(0) saturate(100%) invert(82%) sepia(32%) saturate(580%) hue-rotate(95deg) brightness(102%)",
      "custom":   pal.dark ? "brightness(0) saturate(100%) invert(96%)" : "brightness(0) saturate(100%) invert(14%)"
    };
    st.setProperty("--jb-logo-color", cfg.theme === "ga-light" ? "#D68000" : pal.logoColor);
    st.setProperty("--jb-logo-filter", logoFilters[cfg.theme] || logoFilters["ga-light"]);
    st.setProperty("--jb-shadow", pal.shadow);
    st.setProperty("--jb-font", font.stack);
    st.setProperty("--jb-fs", cfg.fontSize + "px");
    st.setProperty("--jb-lh", String(cfg.lineHeight));
    st.setProperty("--jb-op", String(cfg.cardOpacity));
    st.setProperty("color-scheme", pal.dark ? "dark" : "light");

    root.setAttribute("data-jb-theme", cfg.theme);
    root.setAttribute("data-jb-zen", cfg.zen ? "1" : "0");
    root.setAttribute("data-jb-hide-th", cfg.hideThinking ? "1" : "0");
    root.setAttribute("data-jb-counts", cfg.showCounts ? "1" : "0");
    if (document.body) {
      document.body.classList.toggle("dark-theme", !!pal.dark);
      document.body.classList.toggle("light-theme", !pal.dark);
    }
    if (pal.dark) {
      $$("[data-jb-lfix]").forEach((n) => {
        n.removeAttribute("data-jb-lfix");
        n.style.removeProperty("background-color");
        n.style.removeProperty("border-color");
      });
    }

    for (const [k, defCol] of [["dlg", pal.dlgDef], ["italic", pal.italicDef], ["bold", pal.boldDef], ["caps", pal.capsDef]]) {
      const h = cfg.hl[k], col = h.color || defCol, ls = hlLineStyle(h.line, col);
      root.setAttribute(`data-jb-hl-${k}`, h.on ? "1" : "0");
      st.setProperty(`--jb-c-${k}`, col);
      st.setProperty(`--jb-w-${k}`, String(h.weight));
      st.setProperty(`--jb-bg-${k}`, ls.bg);
      st.setProperty(`--jb-td-${k}`, ls.td);
      st.setProperty(`--jb-bl-${k}`, ls.bl);
      st.setProperty(`--jb-pd-${k}`, ls.pd);
    }

    const fabImg = $("#jb-fab img");
    if (fabImg) fabImg.src = themeIconUrl();
    ensureBgCanvas();
    tintTopLeftLogo(true);
    renderAllStickers();
    applyAntiLag();
    if (!skipTurns) refreshAllTurns();
  }

  function tintTopLeftLogo(force = false) {
    if (!document.body) return;
    const curLogo = $("[data-jb-logo]");
    if (!force && curLogo && curLogo.isConnected) return;
    const nav = $("nav:has(ms-nav-items-v2)");
    if (!nav) return;
    const r = nav.getBoundingClientRect();
    if (r.width < 120 || r.right <= 8 || r.left > window.innerWidth * 0.5 || r.top < 44) return;
    const px = Math.max(r.left, 0) + Math.min(48, r.width * 0.3);
    const py = r.top - 30;

    let hit = null;
    for (const x of document.elementsFromPoint(px, py)) {
      if (nav.contains(x) || x.closest("[data-jb]") || /^(MS-NAVBAR|MAT-SIDENAV|MAT-SIDENAV-CONTAINER|MS-APP|APP-ROOT|MAT-DRAWER|MAT-DRAWER-CONTAINER|NAV|ASIDE|HTML|BODY)$/i.test(x.tagName)) continue;
      hit = x; break;
    }
    if (!hit) return;
    let s = hit.closest("svg");
    if (s) { while (s.parentElement && s.parentElement.closest("svg")) s = s.parentElement.closest("svg"); hit = s; }
    if (hit.closest("button, [role=button]")) return;
    const b = hit.getBoundingClientRect();
    if (b.height > 90 || b.width < 30 || b.width > r.width * 1.05) return;

    const cs = getComputedStyle(hit);
    const isImg = /^(IMG|SVG|CANVAS|VIDEO|PICTURE)$/i.test(hit.tagName) || (cs.backgroundImage !== "none" && !(hit.textContent || "").trim());
    if (!isImg) {
      const clean = (n) => (n.textContent || "").replace(/\s+/g, " ").trim();
      for (let i = 0; i < 3; i++) {
        const p = hit.parentElement;
        if (!p || p === document.body || p.getBoundingClientRect().height > 90 || clean(p) !== clean(hit)) break;
        hit = p;
      }
    }
    $$("[data-jb-logo]").forEach((old) => { if (old !== hit) old.removeAttribute("data-jb-logo"); });
    hit.setAttribute("data-jb-logo", isImg ? "i" : "t");

    let par = hit.parentElement;
    for (let k = 0; k < 4 && par && par !== document.body; k++, par = par.parentElement) {
      const pr = par.getBoundingClientRect();
      if (pr.width <= r.width + 20 && pr.height <= 90) par.setAttribute("data-jb-logo-bg", "1");
    }
  }

  function tagRightPanelCards() {
    const rp = $("ms-run-settings, ms-right-side-panel");
    if (!rp) return;
    const pr = rp.getBoundingClientRect();
    if (pr.width < 120) return;
    $$('button, [role="button"], mat-card', rp).forEach((e) => {
      if (e.dataset.jbRchk === "1" || e.hasAttribute("data-jb-rcard") || e.closest("[data-jb], mat-expansion-panel-header, .mat-mdc-icon-button, mat-slide-toggle, mat-select, .mat-mdc-form-field")) return;
      if (e.matches('[role="switch"], [role="tab"], .mat-mdc-icon-button, [mat-icon-button]')) { e.dataset.jbRchk = "1"; return; }
      const r = e.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) e.dataset.jbRchk = "1";
      if (r.width >= pr.width * 0.58 && r.height >= 36 && r.height <= 260) e.setAttribute("data-jb-rcard", "1");
    });
  }

  /* ======================== 7. 🪬 THU GỌN TIN NHẮN CŨ ======================== */
  let antiLagExtra = 0, antiLagPaused = false;

  function applyAntiLag() {
    const turns = $$(SEL.turn);
    let bar = $("#jb-antilag-bar");

    if (!cfg.antiLag || antiLagPaused || !turns.length) {
      turns.forEach((t) => t.classList.remove("jb-collapsed"));
      if (bar) bar.remove();
      return;
    }

    const mainIdx = [];
    turns.forEach((t, idx) => { if (!t.classList.contains("jb-thought")) mainIdx.push(idx); });
    const keepCount = cfg.antiLagKeep + antiLagExtra;
    if (mainIdx.length <= keepCount) {
      turns.forEach((t) => t.classList.remove("jb-collapsed"));
      if (bar) bar.remove();
      return;
    }

    const firstKeepMain = mainIdx[mainIdx.length - keepCount];
    const cutoff = (firstKeepMain > 0 && turns[firstKeepMain - 1].classList.contains("jb-thought")) ? firstKeepMain - 1 : firstKeepMain;
    let hiddenMain = 0;
    turns.forEach((t, idx) => {
      const hide = idx < cutoff;
      t.classList.toggle("jb-collapsed", hide);
      if (hide && !t.classList.contains("jb-thought")) hiddenMain++;
    });

    if (hiddenMain <= 0) { if (bar) bar.remove(); return; }
    const anchorTurn = turns[cutoff];
    if (!anchorTurn || !anchorTurn.parentNode) return;

    if (!bar) bar = el("div", { id: "jb-antilag-bar", "data-jb": "1" });
    if (bar.nextSibling !== anchorTurn) anchorTurn.parentNode.insertBefore(bar, anchorTurn);
    bar.replaceChildren(
      el("span", {}, `🪬 Đang thu gọn ${hiddenMain} tin cũ`),
      el("div", { class: "jb-seg" },
        el("button", { class: "jb-btn sm", type: "button", onclick: () => { antiLagExtra += 6; applyAntiLag(); schedulePass(60); } }, "📂 Hiện thêm 6"),
        el("button", { class: "jb-btn sm primary", type: "button", onclick: () => { antiLagExtra = 99999; applyAntiLag(); schedulePass(60); toast("📖 Đã mở toàn bộ tin tạm thời!"); } }, "📖 Mở tất cả")
      )
    );
  }

  /* ======================== 8. VẼ STICKER + BÁM SÁT Ô NHẬP 60FPS ======================== */
  function styleStickerNode(node, rec) {
    const st = node.style;
    st.left = st.right = st.top = st.bottom = "auto";
    st.width = (rec.size || 140) + "px";
    st.opacity = String(rec.opacity ?? 1);
    const x = rec.xPx || 0, y = rec.yPx || 0;
    const rotFlip = `rotate(${rec.rot || 0}deg)` + (rec.flip ? " scaleX(-1)" : "");

    switch (rec.anchor || "bottom-right") {
      case "top-left":     st.left = x + "px"; st.top = y + "px"; st.transform = rotFlip; break;
      case "top-right":    st.right = x + "px"; st.top = y + "px"; st.transform = rotFlip; break;
      case "bottom-left":  st.left = x + "px"; st.bottom = y + "px"; st.transform = rotFlip; break;
      case "center":       st.left = "50%"; st.top = "50%"; st.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) ${rotFlip}`; break;
      default:             st.right = x + "px"; st.bottom = y + "px"; st.transform = rotFlip; break;
    }
    node.classList.toggle("is-sly", rec.tint === "slytherin");
    const img = node.querySelector("img");
    if (img && img.src !== rec.img) img.src = rec.img;
  }

  let turnIO = null;
  function observeTurn(turn) {
    if (!turn || turn.dataset.jbObs === "1") return;
    turn.dataset.jbObs = "1";
    if (!window.IntersectionObserver) { turn.dataset.jbVis = "1"; return; }
    if (!turnIO) {
      turnIO = new IntersectionObserver((entries) => {
        let needWork = false;
        for (const ent of entries) {
          const t = ent.target;
          if (!t.isConnected) { turnIO.unobserve(t); continue; }
          if (ent.isIntersecting) {
            t.dataset.jbVis = "1";
            needWork = true;
          } else {
            t.dataset.jbVis = "0";
            t.querySelectorAll(":scope > .jb-stk-layer").forEach((l) => l.remove());
          }
        }
        if (needWork && !thBusy) schedulePass(220);
      }, { root: null, rootMargin: "450px 0px" });
    }
    turnIO.observe(turn);
  }

  function syncTurnStickers(turn, targetType) {
    observeTurn(turn);
    if (turn.dataset.jbVis !== "1") {
      turn.querySelectorAll(":scope > .jb-stk-layer").forEach((l) => l.remove());
      return;
    }
    const list = getActiveStickers().filter((r) => r.target === targetType);
    const syncLayer = (cls, items) => {
      let layer = turn.querySelector(`:scope > .jb-stk-layer.${cls}`);
      if (!items.length) { if (layer) layer.remove(); return; }
      if (!layer) { layer = el("div", { class: `jb-stk-layer ${cls}`, "data-jb": "1" }); turn.prepend(layer); }
      const existing = new Map(Array.from(layer.children).map((c) => [c.dataset.sid, c]));
      const keep = new Set(items.map((r) => r.id));
      for (const [id, c] of existing) if (!keep.has(id)) c.remove();
      for (const rec of items) {
        let node = existing.get(rec.id);
        if (!node) {
          node = el("div", { class: "jb-stk-node", "data-jb": "1", "data-sid": rec.id }, el("img", { src: rec.img, alt: "", loading: "lazy", decoding: "async" }));
          layer.append(node);
        }
        styleStickerNode(node, rec);
      }
    };
    syncLayer("is-under", list.filter((r) => r.layer === "under"));
    syncLayer("is-over",  list.filter((r) => r.layer !== "under"));
  }

  function getPromptBox() {
    const candidates = $$("ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper");
    for (const c of candidates) {
      const r = c.getBoundingClientRect();
      if (r.width >= 120 && r.height >= 30) return c;
    }
    const ta = getPromptInput();
    return ta ? (ta.closest("ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper") || ta) : null;
  }

  let promptRO = null, observedPromptBox = null, trackUntil = 0, trackRaf = 0;

  function syncPromptStickers() {
    let host = $("#jb-prompt-stk-host");
    const items = getActiveStickers().filter((r) => r.target === "prompt");
    const box = getPromptBox();
    if (!items.length || !box || cfg.zen) { if (host) host.style.display = "none"; return; }

    if (window.ResizeObserver && observedPromptBox !== box) {
      if (promptRO) promptRO.disconnect();
      observedPromptBox = box;
      promptRO = new ResizeObserver(() => { syncPromptStickers(); });
      promptRO.observe(box);
    }

    const rect = box.getBoundingClientRect();
    const rp = $("ms-right-side-panel, ms-run-settings");
    const rpR = rp ? rp.getBoundingClientRect() : null;
    const covered = !!$(".mat-drawer-backdrop.mat-drawer-shown") || !!(rpR && rpR.width > 40 && rpR.left < rect.right - 12 && rpR.right > rect.left + 12 && rpR.bottom > rect.top);
    if (rect.width < 60 || rect.height < 20 || covered) { if (host) host.style.display = "none"; return; }
    if (!host) { host = el("div", { id: "jb-prompt-stk-host", "data-jb": "1" }); document.body.append(host); }
    host.style.display = "block";

    const hostRect = host.getBoundingClientRect();
    let inner = host.firstElementChild;
    if (!inner) { inner = el("div", { style: "position:absolute;pointer-events:none" }); host.append(inner); }
    inner.style.left = (rect.left - hostRect.left) + "px";
    inner.style.top = (rect.top - hostRect.top) + "px";
    inner.style.width = rect.width + "px";
    inner.style.height = rect.height + "px";

    const existing = new Map(Array.from(inner.children).map((c) => [c.dataset.sid, c]));
    const keep = new Set(items.map((r) => r.id));
    for (const [id, c] of existing) if (!keep.has(id)) c.remove();
    for (const rec of items) {
      let node = existing.get(rec.id);
      if (!node) {
        node = el("div", { class: "jb-stk-node", "data-jb": "1", "data-sid": rec.id }, el("img", { src: rec.img, alt: "" }));
        inner.append(node);
      }
      styleStickerNode(node, rec);
    }
  }

  function kickPromptTrack(durationMs = 700) {
    if (!getActiveStickers().some((r) => r.target === "prompt")) return;
    trackUntil = Math.max(trackUntil, Date.now() + durationMs);
    if (trackRaf) return;
    const step = () => {
      syncPromptStickers();
      if (Date.now() < trackUntil) trackRaf = requestAnimationFrame(step);
      else trackRaf = 0;
    };
    trackRaf = requestAnimationFrame(step);
  }

  function renderAllStickers() {
    $$(SEL.turn).forEach((t) => {
      if (t.classList.contains("jb-thought")) syncTurnStickers(t, "thought");
      else if (t.classList.contains("jb-user")) syncTurnStickers(t, "user");
      else syncTurnStickers(t, "model");
      if (t.dataset.jbVis === "1") processHighlights(t);
    });
    syncPromptStickers();
  }

  /* ======================== 9. BỘ NÚT THAO TÁC (GEN CHỈ Ở USER!) ======================== */
  const SEL = {
    turn: "ms-chat-turn",
    scroller: "ms-autoscroll-container",
    user: '.chat-turn-container.user, [data-turn-role="User"]',
    thought: "ms-thought-chunk",
    text: "ms-text-chunk, ms-cmark-node",
    run: "run-button button, ms-run-button button, button.run-button",
    stop: "run-button button.stoppable, ms-run-button button.stoppable, button.run-button.stoppable, .stoppable-spinner",
    input: "ms-prompt-input-wrapper textarea, ms-prompt-box textarea, ms-prompt-input textarea, .prompt-input-wrapper textarea"
  };

  function isGenerating() {
    if ($(SEL.stop)) return true;
    if ($('ms-run-button button[aria-label*="Stop" i], ms-run-button button[aria-label*="Cancel" i], ms-run-button button[aria-label*="Dừng" i], button.stop-button, ms-run-button mat-progress-spinner, ms-run-button svg rect, .thinking-indicator, [class*="streaming" i]')) return true;
    const rb = $(SEL.run);
    if (rb) {
      const lbl = (rb.getAttribute("aria-label") || rb.getAttribute("mattooltip") || rb.textContent || "").toLowerCase();
      if (/\b(stop|cancel)\b|dừng/.test(lbl) && !/edit/.test(lbl)) return true;
      if (rb.querySelector('svg rect, .stoppable-spinner, mat-progress-spinner, [class*="stop" i], [class*="spin" i]')) return true;
    }
    return false;
  }

  function turnKey(turn) {
    if (turn.id) return turn.id;
    if (!turn.dataset.jbTurnKey) {
      const txt = (turn.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40);
      let h = 0;
      for (let i = 0; i < txt.length; i++) h = ((h << 5) - h + txt.charCodeAt(i)) | 0;
      turn.dataset.jbTurnKey = "turn-h-" + Math.abs(h).toString(36) + "-" + $$(SEL.turn).indexOf(turn);
    }
    return turn.dataset.jbTurnKey;
  }
  function wakeTurnNativeActions(turn) {
    const targets = [
      turn,
      turn.querySelector(".chat-turn-container"),
      turn.querySelector(".turn-container"),
      turn.querySelector(".actions-container"),
      turn.querySelector("ms-chat-turn-options")
    ].filter(Boolean);
    for (const elNode of targets) {
      for (const ev of ["pointerenter", "pointerover", "mouseenter", "mouseover", "mousemove"]) {
        try { elNode.dispatchEvent(new MouseEvent(ev, { bubbles: true, cancelable: true, view: window })); } catch {}
      }
    }
  }

  async function triggerTurnMenuAction(turn, itemRegex, fallbackMsg) {
    wakeTurnNativeActions(turn); await sleep(80);
    const moreBtn = turn.querySelector("ms-chat-turn-options button") ||
      $$("button", turn).find((b) => !b.closest("[data-jb]") && /more_vert|more options|more actions|tùy chọn/i.test((b.getAttribute("aria-label") || "") + " " + (b.textContent || "")));
    if (!moreBtn) { if (fallbackMsg) toast(fallbackMsg); return false; }
    moreBtn.click();
    let target = null;
    for (let i = 0; i < 24; i++) {
      await sleep(50);
      target = $$('.cdk-overlay-container [role="menuitem"], .cdk-overlay-container .mat-mdc-menu-item')
        .find((m) => itemRegex.test((m.textContent || "") + " " + (m.getAttribute("aria-label") || "")));
      if (target) break;
    }
    if (target) { target.click(); return true; }
    $(".cdk-overlay-backdrop")?.click();
    if (fallbackMsg) toast(fallbackMsg);
    return false;
  }

  async function actionRerun(turn, silent = false) {
    if (!turn) return false;
    wakeTurnNativeActions(turn); await sleep(90);
    const findBtn = () => turn.querySelector("button.rerun-button") ||
      $$("button", turn).find((b) => {
        if (b.closest("[data-jb], ms-code-block")) return false;
        const meta = ((b.getAttribute("aria-label") || "") + " " + (b.getAttribute("mattooltip") || "") + " " + (b.getAttribute("title") || "") + " " + (b.textContent || "")).trim();
        return /re-?run|regenerate|retry|tạo lại|chạy lại/i.test(meta) || /\b(refresh|replay|cached|autorenew)\b/i.test(b.textContent || "");
      });
    let btn = findBtn();
    if (!btn) { wakeTurnNativeActions(turn); await sleep(110); btn = findBtn(); }
    if (btn && !btn.disabled) {
      btn.click();
      if (!silent) toast("↻ Đang chạy lại (Gen)...");
      return true;
    }
    const ok = await triggerTurnMenuAction(turn, /re-?run|regenerate|retry|tạo lại|chạy lại/i, silent ? "" : "Không thấy nút Gen của lượt này.");
    if (ok && !silent) toast("↻ Đang chạy lại (Gen)...");
    return ok;
  }

  async function actionRerunFromUser(userTurn) {
    if (isGenerating()) { toast("AI đang trả lời — đợi xong rồi hãy Gen lại!"); return; }
    let cur = userTurn.nextElementSibling, targetModel = null, targetThought = null;
    while (cur) {
      if (cur.matches && cur.matches(SEL.turn)) {
        const inf = classifyTurn(cur);
        if (inf.isUser) break;
        if (inf.isThoughtOnly && !targetThought) targetThought = cur;
        if (!inf.isThoughtOnly) { targetModel = cur; break; }
      }
      cur = cur.nextElementSibling;
    }
    if (targetModel && await actionRerun(targetModel, true)) { toast("↻ Đang chạy lại (Gen)..."); return; }
    if (targetThought && await actionRerun(targetThought, true)) { toast("↻ Đang chạy lại (Gen)..."); return; }
    if (await actionRerun(userTurn, true)) { toast("↻ Đang chạy lại (Gen)..."); return; }

    wakeTurnNativeActions(userTurn); await sleep(80);
    const editBtn = userTurn.querySelector("button.toggle-edit-button") ||
      $$("button", userTurn).find((b) => !b.closest("[data-jb]") && /\bedit\b|chỉnh sửa/i.test((b.getAttribute("aria-label") || "") + " " + (b.textContent || "")));
    if (editBtn) {
      editBtn.click();
      await sleep(160);
      const runBtn = $(SEL.run);
      if (runBtn && !runBtn.disabled) { runBtn.click(); toast("↻ Đang tạo lại phản hồi..."); return; }
      editBtn.click();
    }
    toast("Không tìm thấy nút chạy lại cho lượt này!");
  }

  async function actionEdit(turn) {
    wakeTurnNativeActions(turn); await sleep(50);
    const btn = turn.querySelector("button.toggle-edit-button") ||
      $$("button", turn).find((b) => !b.closest("[data-jb]") && /\bedit\b|stop editing|chỉnh sửa/i.test((b.getAttribute("aria-label") || "") + " " + (b.textContent || "")));
    if (btn) { btn.click(); return; }
    await triggerTurnMenuAction(turn, /\bedit\b|chỉnh sửa/i, "Không mở được trình sửa.");
  }

  async function actionCopyMd(turn) {
    const md = extractTurnMarkdown(turn);
    if (md) { await copyText(md, "✓ Đã copy Markdown!"); return; }
    await triggerTurnMenuAction(turn, /copy as markdown|markdown|copy/i, "Không có nội dung để copy.");
  }

  async function actionDelete(turn, ask = true) {
    if (ask && !confirm("Xoá tin nhắn này khỏi cuộc trò chuyện?")) return;
    const ok = await triggerTurnMenuAction(turn, /\bdelete\b|xóa|xoá/i, "Không thấy nút Xoá.");
    if (ok) {
      await sleep(220);
      const cf = $$('.mat-mdc-dialog-container button, .cdk-overlay-container [role="dialog"] button')
        .find((b) => /\bdelete\b|confirm|xóa|xoá|đồng ý/i.test(b.textContent || "") && !/cancel|hủy/i.test(b.textContent || ""));
      if (cf) cf.click();
    }
  }

  async function actionBranch(turn) { await triggerTurnMenuAction(turn, /branch/i, "Không thấy mục Branch cho lượt này."); }

  function makeIcon(name) {
    const NS = "http://www.w3.org/2000/svg";
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    const add = (tag, attrs) => {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      s.appendChild(n);
    };
    if (name === "branch") {
      add("circle", { cx: "6", cy: "6", r: "2.5" });
      add("circle", { cx: "18", cy: "6", r: "2.5" });
      add("circle", { cx: "6", cy: "18", r: "2.5" });
      add("path", { d: "M6 8.5v7M18 8.5c0 4-3 5-12 5" });
    } else if (name === "rerun") {
      add("path", { d: "M21 12a9 9 0 1 1-2.64-6.36" });
      add("path", { d: "M21 3v6h-6" });
    } else if (name === "edit") {
      add("path", { d: "M4 20h4L19 9l-4-4L4 16v4z" });
      add("path", { d: "M13 7l4 4" });
    } else if (name === "copy") {
      add("rect", { x: "9", y: "9", width: "11", height: "11", rx: "2" });
      add("path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" });
    } else if (name === "trash") {
      add("path", { d: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" });
    }
    return s;
  }

  const THOUGHT_ALL_SEL = 'ms-thought-chunk, ms-thinking-chunk, ms-thought-summary, [class*="thought-chunk" i], [class*="thinking-chunk" i], [class*="thoughts-container" i], [class*="thought-container" i], [class*="thought-panel" i], [class*="thought-wrapper" i]';

  function getChatScroller() {
    const direct = $(SEL.scroller);
    if (direct && direct.scrollHeight > direct.clientHeight + 20) return direct;
    const sample = $(SEL.turn);
    let p = sample ? sample.parentElement : null;
    while (p && p !== document.body && p !== document.documentElement) {
      const ov = getComputedStyle(p).overflowY;
      if (/(auto|scroll|overlay)/.test(ov) && p.scrollHeight > p.clientHeight + 20) return p;
      p = p.parentElement;
    }
    return direct || document.scrollingElement || document.documentElement;
  }

  function hasNativeTurnRendered(turn) {
    if (!turn || !turn.isConnected) return false;
    if (getThoughtRoot(turn) || turn.querySelector("ms-chunk-editor, textarea:not([data-jb])")) return true;
    const chunks = $$(SEL.text + ", ms-prompt-chunk, ms-code-block, img, video, audio, ms-file-chunk, ms-media-chunk, ms-error-chunk, .turn-error", turn);
    for (const c of chunks) {
      if (c.closest("[data-jb]")) continue;
      if (/^(IMG|VIDEO|AUDIO)$/.test(c.tagName)) return true;
      if ((c.textContent || "").trim().length > 0) return true;
    }
    if (/\b(prohibited content|content blocked|blocked by safety|internal error|resource exhausted)\b/i.test(turn.textContent || "")) return true;
    return false;
  }

  function getThoughtRoot(turn) {
    if (!turn) return null;
    const direct = turn.querySelector(THOUGHT_ALL_SEL);
    if (direct && !direct.closest("[data-jb]")) return direct;
    const btns = $$("mat-expansion-panel-header, summary, button, [role='button']", turn);
    for (const b of btns) {
      if (b.closest("[data-jb], .actions-container, ms-code-block")) continue;
      const cleanT = (b.textContent || "")
        .replace(/\b(auto_awesome|spark|sparkles|psychology|lightbulb|tips_and_updates|keyboard_arrow_\w+|expand_\w+|chevron_\w+|arrow_drop_\w+)\b/gi, " ")
        .replace(/[✦✧⌄⌃▾▴▸◂▼▲]/g, " ")
        .replace(/\s+/g, " ").trim();
      if (cleanT.length <= 60 && /^(?:thoughts?(?:\s+for\b.*|\s+\d+(?:\.\d+)?\s*s)?|thinking(?:\s+process)?|(?:expand|show|hide)\s+.*thoughts?|suy nghĩ.*|đã suy nghĩ.*)$/i.test(cleanT)) {
        return b.closest('ms-thought-chunk, ms-thinking-chunk, mat-accordion, mat-expansion-panel, details, [class*="thought" i], [class*="thinking" i]') || b.parentElement;
      }
    }
    return null;
  }

  function classifyTurn(turn) {
    const isUser = turn.matches(SEL.user) || !!turn.querySelector(SEL.user);
    const thRoot = isUser ? null : getThoughtRoot(turn);
    const hasThought = !!thRoot;
    const hasText = $$(SEL.text + ", ms-code-block, img, video, audio, ms-file-chunk, ms-media-chunk, [class*='error' i], [class*='blocked' i]", turn).some((n) => {
      if (n.closest("[data-jb]") || n.closest(THOUGHT_ALL_SEL)) return false;
      if (thRoot && thRoot.contains(n)) return false;
      return /^(IMG|VIDEO|AUDIO)$/.test(n.tagName) || (n.textContent || "").trim().length > 0;
    });
    const isThoughtOnly = !isUser && !hasText && hasThought;
    turn.classList.toggle("jb-user", isUser);
    turn.classList.toggle("jb-model", !isUser && !isThoughtOnly);
    turn.classList.toggle("jb-thought", isThoughtOnly);
    return { isUser, isThoughtOnly, hasText, thRoot };
  }

  function countStats(turn) {
    const nodes = $$(SEL.text, turn).filter((n) => !n.closest(SEL.thought) && !n.closest("[data-jb]"));
    const txt = nodes.map((n) => n.textContent || "").join(" ").replace(/\s+/g, " ").trim();
    return { words: txt ? txt.split(/\s+/).length : 0, chars: txt.length, tok: Math.round(txt.length / 3.4), preview: txt.slice(0, 120) };
  }

  function ensureTurnChrome(turn, info) {
    if (info.isThoughtOnly) {
      if (!turn.querySelector(":scope > .jb-th-del")) {
        turn.append(el("button", {
          class: "jb-th-del", type: "button", "data-jb": "1", title: "Xoá khối Thinking này",
          onclick: (e) => { e.stopPropagation(); actionDelete(turn, false); toast("🗑️ Đang xoá khối Thinking..."); }
        }, "✕"));
      }
      syncTurnStickers(turn, "thought");
      return;
    }

    const prof = getProfile(), k = turnKey(turn), isBm = getBm().some((x) => x.k === k);

    let hd = turn.querySelector(":scope > .jb-head");
    if (!hd) {
      const av = el("span", { class: "jb-av" }), nm = el("span", { class: "jb-name" }), meta = el("span", { class: "jb-meta" });
      const bmBtn = el("button", { class: "jb-act-ic" + (isBm ? " is-on" : ""), type: "button", title: "Bookmark", onclick: (e) => { e.stopPropagation(); toggleBookmark(turn, bmBtn); } }, isBm ? "★" : "☆");
      const brBtn = el("button", { class: "jb-act-ic", type: "button", title: "Branch từ lượt này", onclick: (e) => { e.stopPropagation(); actionBranch(turn); } }, makeIcon("branch"));
      hd = el("div", { class: "jb-head", "data-jb": "1" },
        el("div", { class: "jb-who" }, el("span", { class: "jb-pill" }, av, nm)),
        el("div", { class: "jb-top-r" }, meta, bmBtn, brBtn)
      );
      turn.prepend(hd);
    }

    const avEl = hd.querySelector(".jb-av"), nmEl = hd.querySelector(".jb-name"), metaEl = hd.querySelector(".jb-meta"), bmBtn = hd.querySelector(".jb-top-r button");
    const nameVal = info.isUser ? (prof.u || "Bạn") : (prof.a || "Nhân vật");
    const avVal = info.isUser ? prof.uAv : prof.aAv;
    if (nmEl.textContent !== nameVal) nmEl.textContent = nameVal;
    if (avVal) { avEl.replaceChildren(); avEl.style.backgroundImage = `url("${avVal.replace(/"/g, '\\"')}")`; }
    else {
      avEl.style.backgroundImage = "";
      const wantSrc = themeIconUrl();
      if (avEl.dataset.src !== wantSrc) { avEl.dataset.src = wantSrc; avEl.replaceChildren(el("img", { class: "is-def", src: wantSrc, alt: "" })); }
    }
    bmBtn.classList.toggle("is-on", isBm); bmBtn.textContent = isBm ? "★" : "☆";
    if (cfg.showCounts && !isGenerating()) {
      const tLen = String((turn.textContent || "").length);
      if (turn.dataset.jbStatLen !== tLen) {
        turn.dataset.jbStatLen = tLen;
        const st = countStats(turn), lbl = st.chars ? `${st.words} từ · ~${st.tok} tok` : "";
        if (metaEl.textContent !== lbl) metaEl.textContent = lbl;
      }
    }

    let ft = turn.querySelector(":scope > .jb-foot");
    if (!ft) {
      const mkBtn = (iconName, label, title, cls, fn) =>
        el("button", { class: "jb-act-ic" + (cls ? " " + cls : ""), type: "button", title, onclick: (e) => { e.stopPropagation(); fn(); } }, makeIcon(iconName), el("span", {}, label));
      ft = el("div", { class: "jb-foot", "data-jb": "1" },
        el("div", { class: "jb-foot-acts" },
          info.isUser ? mkBtn("rerun", "Gen", "Gen lại phản hồi của AI", "", () => actionRerunFromUser(turn)) : null,
          mkBtn("edit",  "Sửa", "Chỉnh sửa (Edit)", "jb-edit-btn", () => actionEdit(turn)),
          mkBtn("copy",  "MD",  "Copy as Markdown", "", () => actionCopyMd(turn)),
          mkBtn("trash", "Xoá", "Xoá tin nhắn", "is-del", () => actionDelete(turn, true))
        )
      );
      turn.append(ft);
    }
    const isEditing = !!turn.querySelector("ms-chunk-editor, textarea:not([data-jb])");
    const editBtn = ft.querySelector(".jb-edit-btn");
    if (editBtn) { editBtn.classList.toggle("is-on", isEditing); const sp = editBtn.querySelector("span"); if (sp) sp.textContent = isEditing ? "Xong" : "Sửa"; }

    syncTurnStickers(turn, info.isUser ? "user" : "model");
    applyLongClamp(turn);
  }

  function scrollChat(dir) {
    const sc = getChatScroller();
    if (dir === "top") {
      try { sc.scrollTo({ top: 0, behavior: "smooth" }); } catch { sc.scrollTop = 0; }
      toast("⬆️ Đã tua lên đầu chat!");
    } else {
      const go = () => { const y = Math.max(0, sc.scrollHeight - sc.clientHeight); try { sc.scrollTo({ top: y, behavior: "smooth" }); } catch { sc.scrollTop = y; } };
      go(); setTimeout(go, 420);
      toast("⬇️ Đã tua xuống mới nhất!");
    }
  }

  function applyLongClamp(turn) {
    if (isGenerating()) return;
    const body = turn.querySelector(":scope > .chat-turn-container");
    let btn = turn.querySelector(":scope > .jb-more-btn");
    const editing = !!turn.querySelector("ms-chunk-editor, textarea:not([data-jb])");
    if (!cfg.collapseLong || editing || turn.classList.contains("jb-thought") || turn.classList.contains("jb-collapsed") || !body) {
      turn.classList.remove("jb-is-clamped");
      if (btn) btn.remove();
      return;
    }
    const isLong = body.scrollHeight > 380;
    if (!isLong) {
      turn.classList.remove("jb-is-clamped");
      if (btn) btn.remove();
      return;
    }
    const expanded = turn.dataset.jbExp === "1";
    turn.classList.toggle("jb-is-clamped", !expanded);
    if (!btn) {
      btn = el("button", {
        class: "jb-more-btn", type: "button", "data-jb": "1",
        onclick: (e) => {
          e.stopPropagation();
          const nowExp = turn.dataset.jbExp !== "1";
          turn.dataset.jbExp = nowExp ? "1" : "0";
          applyLongClamp(turn);
          if (!nowExp) turn.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
      const ft = turn.querySelector(":scope > .jb-foot");
      ft ? turn.insertBefore(btn, ft) : turn.append(btn);
    }
    btn.textContent = expanded ? "🔼 Thu gọn" : "🔽 Xem thêm";
  }

  function refreshAllTurns() { $$(SEL.turn).forEach((t) => { if (!hasNativeTurnRendered(t)) return; const info = classifyTurn(t); ensureTurnChrome(t, info); }); applyAntiLag(); }

  /* ======================== 10. TÔ MÀU VĂN BẢN ======================== */
  const RX_DLG = /("[^"\n]{2,}"|“[^”\n]{2,}”|「[^」\n]{1,}」)/g;
  const RX_CAPS = /(^|[^\p{L}\p{N}])([\p{Lu}]{2,}(?:[\s\-]+[\p{Lu}]{2,})*)(?=[^\p{L}\p{N}]|$)/gu;

  function highlightTextNode(node) {
    const wantDlg = !!cfg.hl.dlg.on, wantCaps = !!cfg.hl.caps.on;
    if (!wantDlg && !wantCaps) return;
    const text = node.nodeValue;
    if (!text || text.length < 2) return;
    const hasDlg = wantDlg && /["“「]/.test(text);
    const hasCaps = wantCaps && /[\p{Lu}]{2,}/u.test(text);
    if (!hasDlg && !hasCaps) return;
    const frag = document.createDocumentFragment();
    let last = 0, changed = false, m;
    const appendCaps = (str, target) => {
      if (!wantCaps) { target.append(document.createTextNode(str)); return; }
      let cLast = 0, cm; RX_CAPS.lastIndex = 0;
      while ((cm = RX_CAPS.exec(str))) {
        const start = cm.index + cm[1].length, word = cm[2];
        if (start > cLast) target.append(document.createTextNode(str.slice(cLast, start)));
        target.append(el("span", { class: "jb-hl-caps", "data-jb-hl": "1" }, word));
        cLast = start + word.length; changed = true;
      }
      if (cLast < str.length) target.append(document.createTextNode(str.slice(cLast)));
    };
    if (hasDlg) {
      RX_DLG.lastIndex = 0;
      while ((m = RX_DLG.exec(text))) {
        if (m.index > last) appendCaps(text.slice(last, m.index), frag);
        const sp = el("span", { class: "jb-hl-dlg", "data-jb-hl": "1" });
        appendCaps(m[0], sp); frag.append(sp);
        last = m.index + m[0].length; changed = true;
      }
    }
    if (last < text.length) appendCaps(text.slice(last), frag);
    if (changed && node.parentNode) node.parentNode.replaceChild(frag, node);
  }

  const CALLOUT_MAP = {
    NOTE:      { ic: "📘", col: "#3B82F6", def: "NOTE" },
    INFO:      { ic: "ℹ️", col: "#0EA5E9", def: "INFO" },
    TIP:       { ic: "💡", col: "#10B981", def: "TIP" },
    SUCCESS:   { ic: "✅", col: "#22C55E", def: "SUCCESS" },
    IMPORTANT: { ic: "❗", col: "#8B5CF6", def: "IMPORTANT" },
    QUESTION:  { ic: "❓", col: "#F59E0B", def: "QUESTION" },
    WARNING:   { ic: "⚠️", col: "#F97316", def: "WARNING" },
    CAUTION:   { ic: "🔥", col: "#EF4444", def: "CAUTION" },
    DANGER:    { ic: "☠️", col: "#DC2626", def: "DANGER" }
  };

  function processCallouts(turn) {
    for (const bq of $$("blockquote", turn)) {
      if (bq.dataset.jbCo === "1" || bq.closest("ms-thought-chunk, [data-jb]")) continue;
      const tw = document.createTreeWalker(bq, NodeFilter.SHOW_TEXT);
      let firstTn = null, cur;
      while ((cur = tw.nextNode())) { if (cur.nodeValue && cur.nodeValue.trim()) { firstTn = cur; break; } }
      if (!firstTn) continue;
      const m = firstTn.nodeValue.match(/^\s*\[!([A-Z]+)\]([+-])?(?:[ \t]+([^\r\n]*))?(\r?\n)?/i);
      if (!m) continue;
      const type = m[1].toUpperCase(), fold = m[2] || "", customTitle = (m[3] || "").trim();
      const meta = CALLOUT_MAP[type] || { ic: "📌", col: "#EC7FA3", def: type };

      firstTn.nodeValue = firstTn.nodeValue.slice(m[0].length);
      const pNode = firstTn.parentElement && firstTn.parentElement.closest("p");
      if (!firstTn.nodeValue.trim()) {
        let holder = firstTn;
        while (holder.parentNode && holder.parentNode !== bq && holder.parentNode !== pNode && !holder.parentNode.textContent.trim()) holder = holder.parentNode;
        if (holder.nextSibling && holder.nextSibling.nodeName === "BR") holder.nextSibling.remove();
        if (holder.parentNode && holder !== bq && holder !== pNode) holder.remove();
      }
      if (pNode && pNode.parentNode === bq && !pNode.textContent.trim() && !pNode.querySelector("img, svg")) pNode.remove();

      const bodyDiv = el("div", { class: "jb-co-bd" });
      while (bq.firstChild) bodyDiv.append(bq.firstChild);
      const hd = el("div", { class: "jb-co-hd", "data-jb-hl": "1", style: fold ? "cursor:pointer" : "" },
        el("span", { class: "jb-co-t" }, meta.ic + " " + (customTitle || meta.def)),
        fold ? el("span", { class: "jb-co-arr" }, "▾") : null
      );
      if (fold) hd.onclick = () => bq.classList.toggle("is-closed");

      bq.dataset.jbCo = "1";
      bq.dataset.jbCoRaw = `[!${type}]${fold}${customTitle ? " " + customTitle : ""}`;
      bq.classList.add("jb-callout");
      if (fold === "-") bq.classList.add("is-closed");
      bq.style.setProperty("--jb-co", meta.col);
      bq.append(hd, bodyDiv);
    }
  }

  function processMarks(node) {
    const txt = node.nodeValue;
    if (!txt || !txt.includes("==")) return false;
    const rx = /==([^=\n][^=\n]*?)==/g;
    let m, last = 0, changed = false;
    const frag = document.createDocumentFragment();
    while ((m = rx.exec(txt))) {
      if (m.index > last) frag.append(document.createTextNode(txt.slice(last, m.index)));
      frag.append(el("mark", { class: "jb-mark", "data-jb-hl": "1" }, m[1]));
      last = m.index + m[0].length;
      changed = true;
    }
    if (!changed) return false;
    if (last < txt.length) frag.append(document.createTextNode(txt.slice(last)));
    if (node.parentNode) node.parentNode.replaceChild(frag, node);
    return true;
  }

  function fixLightCallouts(turn) {
    if (cfg.theme !== "ga-light") return;
    for (const box of $$("blockquote, [class*='callout' i], [class*='alert' i], [class*='admonition' i]", turn)) {
      if (box.dataset.jbLfix === "1" || box.closest("ms-thought-chunk, [data-jb], pre, ms-code-block")) continue;
      const bg = getComputedStyle(box).backgroundColor;
      const m = bg && bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) continue;
      const r = +m[1], g = +m[2], b = +m[3], a = m[4] === undefined ? 1 : +m[4];
      if (a < 0.25) continue;
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      if (lum > 135) continue;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), span = Math.max(1, mx - mn);
      const lift = (v) => Math.round(224 + ((v - mn) / span) * 28);
      const lr = span < 8 ? 248 : lift(r), lg = span < 8 ? 242 : lift(g), lb = span < 8 ? 240 : lift(b);
      box.dataset.jbLfix = "1";
      box.style.setProperty("background-color", `rgb(${lr}, ${lg}, ${lb})`, "important");
      box.style.setProperty("border-color", `rgba(${Math.max(0, lr - 48)}, ${Math.max(0, lg - 48)}, ${Math.max(0, lb - 48)}, 0.55)`, "important");
    }
  }

  function processHighlights(turn) {
    if (isGenerating() || turn.classList.contains("jb-thought") || turn.classList.contains("jb-collapsed") || turn.querySelector("ms-chunk-editor, textarea")) return;
    observeTurn(turn);
    if (turn.dataset.jbVis !== "1") {
      const r = turn.getBoundingClientRect();
      if (r.height > 0 && r.bottom >= -300 && r.top <= window.innerHeight + 300) turn.dataset.jbVis = "1";
      else return;
    }
    const chunks = $$(SEL.text, turn).filter((c) => !c.closest(SEL.thought) && !c.closest("[data-jb]"));
    if (!chunks.length) return;
    const rawTxt = turn.textContent || "";
    const sig = `${cfg.theme}|${cfg.hl.dlg.on ? 1 : 0}|${cfg.hl.caps.on ? 1 : 0}|${cfg.hl.italic.on ? 1 : 0}|${rawTxt.length}`;
    if (chunks.every((c) => c.dataset.jbHlSig === sig)) return;

    const allTurns = $$(SEL.turn);
    const isRecent = allTurns.indexOf(turn) >= allTurns.length - 2;
    const lenStr = String(rawTxt.length);
    const now = Date.now();
    if (turn.dataset.jbLastLen !== lenStr) {
      turn.dataset.jbLastLen = lenStr;
      turn.dataset.jbMutTs = String(now);
      if (isRecent) { schedulePass(1300); return; }
    } else if (isRecent && now - (+turn.dataset.jbMutTs || 0) < 1200) {
      schedulePass(1300 - (now - (+turn.dataset.jbMutTs || 0)));
      return;
    }

    processCallouts(turn);
    fixLightCallouts(turn);
    for (const chunk of chunks) {
      if (chunk.dataset.jbHlSig !== sig) {
        if (cfg.hl.italic.on) {
          const toItalic = [];
          for (const sp of $$("span", chunk)) {
            if (sp.closest("[data-jb], [data-jb-hl], em, i, strong, b, code, pre, ms-code-block, ms-thought-chunk, .jb-hl-it")) continue;
            const fs = getComputedStyle(sp).fontStyle;
            if (fs !== "italic" && fs !== "oblique") continue;
            const blk = sp.closest("p, li, td, th, blockquote, div");
            if (blk && getComputedStyle(blk).fontStyle === fs) continue;
            toItalic.push(sp);
          }
          for (const sp of toItalic) sp.classList.add("jb-hl-it");
        }
        if (cfg.hl.dlg.on || cfg.hl.caps.on || rawTxt.includes("==")) { 
          const nodes = [];
          const tw = document.createTreeWalker(chunk, NodeFilter.SHOW_TEXT, {
            acceptNode(n) {
              const p = n.parentElement;
              return (!p || p.closest("[data-jb], [data-jb-hl], code, pre, ms-code-block, ms-thought-chunk, button, textarea, script, style"))
                ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            }
          });
          let cur; while ((cur = tw.nextNode())) nodes.push(cur);
          for (const n of nodes) { if (!processMarks(n)) highlightTextNode(n); }
        }
        chunk.dataset.jbHlSig = sig;
      }
    }
  }

  /* ======================== 11. BOOKMARK ======================== */
  function toggleBookmark(turn, btn) {
    const k = turnKey(turn), list = getBm().slice(), idx = list.findIndex((x) => x.k === k);
    if (idx >= 0) {
      list.splice(idx, 1); saveBm(list);
      if (btn) { btn.classList.remove("is-on"); btn.textContent = "☆"; }
      toast("Đã bỏ khỏi Bookmark"); return;
    }
    const st = countStats(turn), title = prompt("Đặt tên gợi nhớ cho đoạn hay này:", st.preview.slice(0, 38) || "Đoạn hay");
    if (title === null) return;
    list.unshift({ id: uid(), k, title: title.trim() || "Đoạn đánh dấu", preview: st.preview, ts: Date.now() });
    saveBm(list);
    if (btn) { btn.classList.add("is-on"); btn.textContent = "★"; }
    toast("★ Đã lưu vào Bookmark!");
  }

  function openBookmarkModal() {
    closeDrawer(); closeFabMenu();
    const body = el("div", {});
    const render = () => {
      const cur = getBm(); body.replaceChildren();
      if (!cur.length) {
        body.append(
          cfg.theme !== "xi-xi" ? el("img", { src: ASSETS.chick4, style: "display:block;width:96px;margin:10px auto 4px;object-fit:contain" }) : "",
          el("p", { class: "jb-hint", style: "text-align:center;padding:8px 0 18px" }, "Chưa có đoạn hay nào — bấm ☆ ở góc phải trên cùng tin nhắn để đánh dấu nhé!")
        );
        return;
      }
      for (const item of cur) {
        body.append(el("div", { class: "jb-cmd-row" },
          el("div", {
            class: "jb-cmd-info",
            onclick: () => {
              let target = document.getElementById(item.k) || $$(SEL.turn).find((t) => turnKey(t) === item.k);
              if (target && target.classList.contains("jb-collapsed")) { antiLagExtra = 99999; applyAntiLag(); }
              if (!target) { toast("Đoạn này ở xa, hãy cuộn lên gần đó rồi thử lại!"); return; }
              closeModal(); target.scrollIntoView({ behavior: "smooth", block: "center" });
              target.style.outline = "2px solid var(--jb-accent)";
              setTimeout(() => { target.style.outline = ""; }, 1800);
            }
          }, el("div", { class: "jb-cmd-name" }, "★ " + item.title), el("div", { class: "jb-cmd-prev" }, item.preview || "…")),
          el("div", { class: "jb-cmd-acts" },
            el("button", { class: "jb-btn sm", onclick: () => openQuoteStudio(item.preview) }, "✨ Quote"),
            el("button", { class: "jb-btn sm", onclick: () => copyText(item.preview, "✓ Đã copy trích đoạn!") }, "Copy"),
            el("button", { class: "jb-btn sm danger", onclick: () => { saveBm(getBm().filter((x) => x.id !== item.id)); refreshAllTurns(); render(); } }, "✕")
          )
        ));
      }
    };
    render();
    openModal("📑 Bookmark đoạn hay", body);
  }

  /* ======================== 11B. 📚 TỦ CHAR & WEB CREATOR ======================== */
  let charLibTab = "todo", crSubTab = "mine", charSearch = "", charCrFilter = "", charTagFilter = "", crSearch = "";

  function normUrl(raw) {
    const s = String(raw || "").trim();
    if (!s || /^javascript:/i.test(s)) return "";
    return /^https?:\/\//i.test(s) ? s : "https://" + s;
  }

  function extractCreatorUrl(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const mHttp = s.match(/https?:\/\/[^\s"'<>()]+/i);
    if (mHttp) return mHttp[0].replace(/[.,;!?]+$/, "");
    const mDom = s.match(/\b([a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s"'<>()]*)?)/i);
    if (mDom && !/^\d+(?:\.\d+)+$/.test(mDom[1])) return "https://" + mDom[1].replace(/[.,;!?]+$/, "");
    return "";
  }

  function unwrapGoogleUrl(href) {
    try {
      const u = new URL(href);
      if (/google\.com$/i.test(u.hostname) && u.pathname === "/url") {
        const q = u.searchParams.get("q") || u.searchParams.get("url");
        if (q) return q;
      }
    } catch {}
    return href;
  }

  function parseCreatorHtml(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const trs = Array.from(doc.querySelectorAll("table.waffle tbody tr, table tbody tr"));
    const out = [];
    for (const tr of trs) {
      const tds = Array.from(tr.querySelectorAll("td"));
      if (!tds.length) continue;
      const readCell = (td) => {
        if (!td) return { text: "", link: "" };
        const clone = td.cloneNode(true);
        clone.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
        let link = "";
        for (const a of clone.querySelectorAll("a[href]")) {
          const real = unwrapGoogleUrl(a.getAttribute("href") || "");
          if (/^https?:\/\//i.test(real)) { link = real; break; }
        }
        return { text: (clone.textContent || "").trim(), link };
      };
      const c0 = readCell(tds[0]), c1 = readCell(tds[1]), c2 = readCell(tds[2]);
      const name = c0.text;
      let url = c1.link || extractCreatorUrl(c1.text);
      let note = c2.text;
      if (!url && c0.link) url = c0.link;
      if (!url && (c2.link || extractCreatorUrl(c2.text))) {
        url = c2.link || extractCreatorUrl(c2.text);
        if (!c1.text || !url.includes(c1.text)) note = c1.text || "";
      }
      if (/^(tên|ten|name|creator|stt)\b/i.test(name) && /^(link|url|web|website|tên)\b/i.test(c1.text)) continue;
      if (name && url) out.push({ name, url: normUrl(url), note });
    }
    return out;
  }

  function parseCreatorSheet(csv) {
    if (/^\s*<!doctype html|^\s*<html/i.test(csv)) {
      const fromHtml = parseCreatorHtml(csv);
      if (fromHtml.length) return fromHtml;
      throw new Error("Link Google Sheets chưa mở công khai!");
    }
    const rows = parseCSV(csv).filter((r) => r.some((c) => c.trim())), out = [];
    for (let i = 0; i < rows.length; i++) {
      const name = (rows[i][0] || "").trim();
      const rawUrl = (rows[i][1] || "").trim();
      let note = (rows[i][2] || "").trim();
      if (i === 0 && /^(tên|ten|name|creator)\b/i.test(name) && /^(link|url|web|website)\b/i.test(rawUrl)) continue;
      let url = extractCreatorUrl(rawUrl);
      if (!url && note) {
        const u2 = extractCreatorUrl(note);
        if (u2) { url = u2; note = rawUrl; }
      }
      if (name && url) out.push({ name, url: normUrl(url), note });
    }
    return out;
  }

  async function syncCreatorHub(silent = false) {
    const rawUrl = normalizeSheetUrl(GA_CREATOR_SHEET_URL);
    if (!rawUrl) { if (!silent) toast("Chưa gắn link Google Sheet tổng hợp Creator trong code!"); return false; }
    try {
      if (!silent) toast("🔄 Đang tải danh sách Web Creator…");
      const m = String(rawUrl).match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
      const bust = Date.now();
      let parsed = [];
      if (m) {
        const id = m[1];
        const gid = (String(rawUrl).match(/gid=(\d+)/) || [])[1];
        const htmlUrl = `https://docs.google.com/spreadsheets/d/${id}/htmlview?${gid ? `gid=${gid}&` : ""}_t=${bust}`;
        const expUrl  = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&${gid ? `gid=${gid}&` : ""}_t=${bust}`;
        const getRaw = async (u) => {
          if (typeof GM_xmlhttpRequest === "function") {
            try {
              return await new Promise((res, rej) => {
                GM_xmlhttpRequest({
                  method: "GET", url: u, timeout: 15000, anonymous: true,
                  headers: { "Cache-Control": "no-cache", "Pragma": "no-cache" },
                  onload: (r) => (r.status >= 200 && r.status < 400 && r.responseText) ? res(r.responseText) : rej(new Error("HTTP " + r.status)),
                  onerror: () => rej(new Error("Lỗi mạng")),
                  ontimeout: () => rej(new Error("Timeout"))
                });
              });
            } catch {}
          }
          const r = await fetch(u, { credentials: "omit", cache: "no-store" });
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.text();
        };
        try { parsed = parseCreatorHtml(await getRaw(htmlUrl)); } catch {}
        if (!parsed.length) {
          try { parsed = parseCreatorSheet(await getRaw(expUrl)); } catch {}
        }
      }
      if (!parsed.length) parsed = parseCreatorSheet(await fetchText(rawUrl));
      hubCreators = parsed;
      Store.set("jb:hubCreators", hubCreators);
      if (!silent) toast(`✓ Đã cập nhật đủ ${hubCreators.length} Creator!`);
      return true;
    } catch (e) { if (!silent) toast("Lỗi đồng bộ: " + (e.message || e)); return false; }
  }

  function sameCreator(a, b) {
    return (a.name || "").trim().toLowerCase() === (b.name || "").trim().toLowerCase() &&
      normUrl(a.url || "").replace(/\/+$/, "").toLowerCase() === normUrl(b.url || "").replace(/\/+$/, "").toLowerCase();
  }

  function isHeartedCreator(item) {
    return charLib.myCreators.some((x) => sameCreator(x, item));
  }

  function openCharFormModal(editItem = null, defStatus = "todo") {
    const nameInp = el("input", { class: "jb-inp", placeholder: "Tên Char (VD: Khương Thiện...)", value: editItem ? editItem.name : "" });
    const urlInp = el("input", {
      class: "jb-inp", placeholder: "Dán link char trắng (hoặc link Share từ web Gà)…", value: editItem ? editItem.url : "",
      oninput: () => {
        const v = urlInp.value.trim();
        const m = v.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
        if (m) { if (!nameInp.value.trim()) nameInp.value = m[1].trim(); urlInp.value = m[2].trim(); return; }
        const hm = v.match(/^(https?:\/\/[^\s#]+)#jb=([^\s&]+)/i);
        if (hm) {
          try { if (!nameInp.value.trim()) nameInp.value = decodeURIComponent(hm[2]); } catch {}
          if (!crInp.value.trim()) { crInp.value = GA_CREATOR_NAME; renderCrChips(); }
          urlInp.value = hm[1];
        }
      }
    });

    // Gom toàn bộ Creator đã từng nhập ở Char trước + My Creator + Tổng hợp (không trùng lặp)
    const knownCreators = [];
    const seenCr = new Set();
    const pushCr = (rawName) => {
      const n = String(rawName || "").trim();
      if (!n) return;
      const low = n.toLowerCase();
      if (seenCr.has(low)) return;
      seenCr.add(low);
      knownCreators.push(n);
    };
    pushCr(GA_CREATOR_NAME);
    for (const c of charLib.chars) pushCr(c.creator);
    for (const c of charLib.myCreators) pushCr(c.name);

    const hubOnlyCreators = [];
    for (const c of hubCreators) {
      const n = String(c.name || "").trim();
      if (n && !seenCr.has(n.toLowerCase())) {
        seenCr.add(n.toLowerCase());
        hubOnlyCreators.push(n);
      }
    }

    const crInp = el("input", {
      class: "jb-inp",
      placeholder: "Nhập tên Creator mới hoặc chạm chọn bên dưới…",
      value: editItem ? (editItem.creator || "") : "",
      oninput: () => { crQuickSel.value = ""; renderCrChips(); }
    });

    const crQuickSel = el("select", {
      class: "jb-inp", style: "margin-top:6px",
      onchange: () => {
        if (!crQuickSel.value) return;
        crInp.value = crQuickSel.value;
        renderCrChips();
      }
    },
      el("option", { value: "" }, "▾ Chọn nhanh từ danh sách Creator đã lưu…"),
      ...knownCreators.map((n) => el("option", { value: n, selected: (editItem?.creator || "").toLowerCase() === n.toLowerCase() }, n === GA_CREATOR_NAME ? `🐤 ${n}` : `👤 ${n}`)),
      ...(hubOnlyCreators.length ? [
        el("optgroup", { label: "🌐 Từ Web Tổng hợp" },
          ...hubOnlyCreators.map((n) => el("option", { value: n }, `🌐 ${n}`))
        )
      ] : [])
    );

    const crChipsWrap = el("div", { class: "jb-seg", style: "margin-top:6px" });
    const renderCrChips = () => {
      crChipsWrap.replaceChildren();
      const curLow = crInp.value.trim().toLowerCase();
      for (const n of knownCreators) {
        const isGa = n.toLowerCase() === GA_CREATOR_NAME.toLowerCase();
        const isOn = curLow === n.toLowerCase();
        crChipsWrap.append(el("button", {
          class: "jb-ch-tag" + (isOn ? " is-on" : ""), type: "button",
          onclick: () => {
            crInp.value = isOn ? "" : n;
            crQuickSel.value = crInp.value;
            renderCrChips();
          }
        }, (isGa ? "🐤 " : "👤 ") + n));
      }
    };
    renderCrChips();

    let stVal = editItem ? editItem.status : defStatus;
    let rateVal = editItem ? (editItem.rate || 0) : 0;
    const pickedTags = new Set(editItem && Array.isArray(editItem.tags) ? editItem.tags : []);
    const extraTags = Array.from(pickedTags).filter((t) => !CHAR_TAGS.includes(t));
    const customTagInp = el("input", { class: "jb-inp", placeholder: "Tag thêm (cách nhau dấu phẩy, VD: Sủng, Xuyên không)…", value: extraTags.join(", ") });
    const noteInp = el("textarea", { class: "jb-inp", rows: 2, placeholder: "Ghi chú / cảm nhận ngắn (tùy chọn)…" }, editItem ? (editItem.note || "") : "");
    noteInp.value = editItem ? (editItem.note || "") : "";

    const stWrap = el("div", { class: "jb-seg" });
    const renderSt = () => {
      stWrap.replaceChildren(...[["todo", "📌 Chưa chơi"], ["playing", "🎮 Đang chơi"], ["done", "✅ Đã chơi"]].map(([id, lbl]) =>
        el("button", { class: "jb-btn sm" + (stVal === id ? " is-on" : ""), type: "button", onclick: () => { stVal = id; renderSt(); } }, lbl)
      ));
    };
    renderSt();

    const starWrap = el("div", { class: "jb-ch-stars" });
    const renderStars = () => {
      starWrap.replaceChildren(
        ...[1, 2, 3, 4, 5].map((n) => el("button", {
          class: "jb-ch-star" + (n <= rateVal ? " is-on" : ""), type: "button",
          onclick: () => { rateVal = rateVal === n ? 0 : n; renderStars(); }
        }, "★")),
        el("span", { class: "jb-hint", style: "margin:0 0 0 6px" }, rateVal ? `${rateVal}/5` : "Chưa chấm")
      );
    };
    renderStars();

    const tagWrap = el("div", { class: "jb-seg" });
    const renderTags = () => {
      tagWrap.replaceChildren(...CHAR_TAGS.map((tg) => el("button", {
        class: "jb-ch-tag" + (pickedTags.has(tg) ? " is-on" : ""), type: "button",
        onclick: () => { pickedTags.has(tg) ? pickedTags.delete(tg) : pickedTags.add(tg); renderTags(); }
      }, tg)));
    };
    renderTags();

    openModal(editItem ? "✏️ Sửa Char" : "+ Lưu Link Char mới", el("div", {},
      el("div", { class: "jb-box" },
        el("div", { class: "jb-hint", style: "margin:0 0 4px" }, "Tên Char:"), nameInp,
        el("div", { class: "jb-hint", style: "margin:8px 0 4px" }, "Link Char (link gốc trắng):"), urlInp,
        el("div", { class: "jb-hint", style: "margin:8px 0 4px" }, "Creator (chạm nút bên dưới để chọn nhanh hoặc tự gõ tên mới):"),
        crInp,
        crChipsWrap,
        (knownCreators.length > 5 || hubOnlyCreators.length > 0) ? crQuickSel : null,
        el("div", { class: "jb-row", style: "margin-top:6px" }, el("span", {}, "Ngăn lưu:"), stWrap),
        el("div", { class: "jb-row" }, el("span", {}, "Đánh giá:"), starWrap),
        el("div", { class: "jb-hint", style: "margin:6px 0 5px" }, "Tag thể loại (chạm để chọn):"), tagWrap,
        el("div", { style: "margin-top:6px" }, customTagInp),
        el("div", { class: "jb-hint", style: "margin:8px 0 4px" }, "Ghi chú / Review ngắn:"), noteInp
      ),
      el("div", { style: "display:flex;justify-content:flex-end;gap:8px" },
        el("button", { class: "jb-btn", type: "button", onclick: openCharLibModal }, "← Quay lại"),
        el("button", {
          class: "jb-btn primary", type: "button",
          onclick: () => {
            const name = nameInp.value.trim(), url = normUrl(urlInp.value);
            if (!name || !url) { toast("Hãy nhập đủ Tên và Link Char!"); return; }
            const customT = customTagInp.value.split(",").map((x) => x.trim()).filter(Boolean);
            const tags = Array.from(new Set([...Array.from(pickedTags).filter((t) => CHAR_TAGS.includes(t)), ...customT]));
            const creator = crInp.value.trim(), note = noteInp.value.trim();
            if (editItem) Object.assign(editItem, { name, url, creator, status: stVal, rate: rateVal, tags, note });
            else charLib.chars.unshift({ id: uid(), name, url, creator, status: stVal, rate: rateVal, tags, note, ts: Date.now() });
            saveCharLib();
            charLibTab = stVal;
            toast(editItem ? "✓ Đã cập nhật Char!" : `✓ Đã lưu “${name}”!`);
            openCharLibModal();
          }
        }, "💾 Lưu Char")
      )
    ));
  }

  function openCreatorFormModal(editItem = null) {
    const nameInp = el("input", { class: "jb-inp", placeholder: "Tên Creator…", value: editItem ? editItem.name : "" });
    const urlInp = el("input", { class: "jb-inp", placeholder: "Link web tổng hợp / Carrd / Notion…", value: editItem ? editItem.url : "" });
    const noteInp = el("input", { class: "jb-inp", placeholder: "Ghi chú ngắn (gu viết, thể loại…)", value: editItem ? (editItem.note || "") : "" });

    openModal(editItem ? "✏️ Sửa Web Creator" : "+ Thêm Web Creator", el("div", {},
      el("div", { class: "jb-box" },
        el("div", { class: "jb-hint", style: "margin:0 0 4px" }, "Tên Creator:"), nameInp,
        el("div", { class: "jb-hint", style: "margin:8px 0 4px" }, "Link Web:"), urlInp,
        el("div", { class: "jb-hint", style: "margin:8px 0 4px" }, "Ghi chú ngắn (tùy chọn):"), noteInp
      ),
      el("div", { style: "display:flex;justify-content:flex-end;gap:8px" },
        el("button", { class: "jb-btn", type: "button", onclick: openCharLibModal }, "← Quay lại"),
        el("button", {
          class: "jb-btn primary", type: "button",
          onclick: () => {
            const name = nameInp.value.trim(), url = normUrl(urlInp.value), note = noteInp.value.trim();
            if (!name || !url) { toast("Hãy nhập đủ Tên và Link Web!"); return; }
            if (editItem) Object.assign(editItem, { name, url, note });
            else charLib.myCreators.unshift({ id: uid(), name, url, note });
            saveCharLib();
            charLibTab = "creators"; crSubTab = "mine";
            toast("✓ Đã lưu vào My Creator!");
            openCharLibModal();
          }
        }, "💾 Lưu")
      )
    ));
  }

  function openCharBackupModal() {
    const impInp = el("textarea", { class: "jb-inp", rows: 6, placeholder: "Dán mã Backup Tủ Char vào đây để khôi phục khi đổi bản theme…" });
    const parseData = () => {
      try {
        const d = JSON.parse(impInp.value.trim());
        if (!d || typeof d !== "object") throw new Error();
        return { chars: Array.isArray(d.chars) ? d.chars : [], myCreators: Array.isArray(d.myCreators) ? d.myCreators : [] };
      } catch { toast("Mã Backup không hợp lệ — kiểm tra đã copy đủ chưa!"); return null; }
    };

    openModal("📦 Xuất / Nhập Tủ Char", el("div", {},
      el("div", { class: "jb-box" },
        el("h4", {}, `📤 Xuất mã (${charLib.chars.length} Char · ${charLib.myCreators.length} My Creator)`),
        el("p", { class: "jb-hint", style: "margin-bottom:8px" }, "Copy mã này cất vào Ghi chú trước khi update bản theme mới."),
        el("button", { class: "jb-btn primary", type: "button", onclick: () => copyText(JSON.stringify(charLib), "✓ Đã copy mã Backup Tủ Char!") }, "📋 Copy mã Xuất")
      ),
      el("div", { class: "jb-box" },
        el("h4", {}, "📥 Nhập mã khôi phục"),
        impInp,
        el("div", { style: "display:flex;justify-content:flex-end;gap:8px;margin-top:8px;flex-wrap:wrap" },
          el("button", { class: "jb-btn", type: "button", onclick: openCharLibModal }, "← Quay lại"),
          el("button", {
            class: "jb-btn", type: "button",
            onclick: () => {
              const d = parseData(); if (!d) return;
              for (const c of d.chars) {
                if (c && c.name && c.url && !charLib.chars.some((x) => x.url === c.url && x.name === c.name)) {
                  charLib.chars.push({ id: uid(), name: String(c.name), url: normUrl(c.url), creator: String(c.creator || ""), status: ["todo", "playing", "done"].includes(c.status) ? c.status : "todo", rate: clamp(+c.rate || 0, 0, 5), tags: Array.isArray(c.tags) ? c.tags.map(String) : [], note: String(c.note || ""), ts: c.ts || Date.now() });
                }
              }
              for (const m of d.myCreators) {
                if (m && m.name && m.url && !isHeartedCreator(m)) charLib.myCreators.push({ id: uid(), name: String(m.name), url: normUrl(m.url), note: String(m.note || "") });
              }
              saveCharLib(); toast("✓ Đã nhập gộp dữ liệu Tủ Char!"); openCharLibModal();
            }
          }, "➕ Nhập gộp"),
          el("button", {
            class: "jb-btn danger", type: "button",
            onclick: () => {
              const d = parseData(); if (!d) return;
              if (!confirm("Ghi đè toàn bộ Tủ Char & My Creator hiện tại?")) return;
              charLib.chars = d.chars.filter((c) => c && c.name && c.url).map((c) => ({ id: uid(), name: String(c.name), url: normUrl(c.url), creator: String(c.creator || ""), status: ["todo", "playing", "done"].includes(c.status) ? c.status : "todo", rate: clamp(+c.rate || 0, 0, 5), tags: Array.isArray(c.tags) ? c.tags.map(String) : [], note: String(c.note || ""), ts: c.ts || Date.now() }));
              charLib.myCreators = d.myCreators.filter((m) => m && m.name && m.url).map((m) => ({ id: uid(), name: String(m.name), url: normUrl(m.url), note: String(m.note || "") }));
              saveCharLib(); toast("✓ Đã khôi phục toàn bộ Tủ Char!"); openCharLibModal();
            }
          }, "♻️ Ghi đè")
        )
      )
    ));
  }

   /* 🐣 MỞ LINK CHAR LÀ TỰ CẤT VÀO TỦ CHAR */
  const linkArrive = (() => { // chụp lại link gốc ngay lúc vào trang, trước khi AI Studio đổi địa chỉ
    let nav = null;
    try { nav = performance.getEntriesByType("navigation")[0]; } catch {}
    const list = [location.href, nav && nav.name].filter(Boolean);
    const shared = list.find((u) => /[?&]state=|[?&]usp=/i.test(u));
    return { url: shared || list[0], shared: !!shared, fresh: !nav || nav.type === "navigate" };
  })();

  function promptIdOf(url) {
    let s = String(url || "");
    try { s = decodeURIComponent(decodeURIComponent(s)); } catch {}
    return (s.match(/"ids"\s*:\s*\[\s*"([\w-]{15,})"/) || s.match(/\/prompts\/([\w-]{20,})/) || [])[1] || "";
  }

  // Đọc lại Tủ từ bộ nhớ, để nhiều tab cùng mở không ghi đè mất char của nhau
  function reloadCharLib() {
    const raw = Store.get("jb:charLib", null);
    if (!raw || !Array.isArray(raw.chars)) return;
    const keep = (cur, next) => {
      const old = new Map(cur.map((x) => [x.id, x]));
      return next.map((x) => (old.has(x.id) ? Object.assign(old.get(x.id), x) : x));
    };
    charLib.chars = keep(charLib.chars, raw.chars);
    if (Array.isArray(raw.myCreators)) charLib.myCreators = keep(charLib.myCreators, raw.myCreators);
  }
  window.addEventListener("storage", (e) => { if (e.key === "jb:charLib") reloadCharLib(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) reloadCharLib(); });

  function showLinkBar(text, btns, ms) {
    $("#jb-link-bar")?.remove();
    const bar = el("div", {
      id: "jb-link-bar", "data-jb": "1",
      style: "position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:2147482460;display:flex;align-items:center;gap:6px;width:max-content;max-width:calc(100vw - 20px);box-sizing:border-box;padding:7px 8px 7px 13px;border-radius:16px;background:rgba(var(--jb-panel),.98);border:1.4px solid var(--jb-accent);color:var(--jb-ink);font:600 12.5px/1.35 var(--jb-font);box-shadow:0 8px 22px -6px var(--jb-shadow)"
    },
      el("span", { style: "min-width:0;overflow-wrap:anywhere" }, text),
      ...btns.map(([lbl, cls, fn]) => el("button", { class: "jb-btn sm" + cls, type: "button", style: "flex:none", onclick: () => { bar.remove(); fn(); } }, lbl))
    );
    document.body.append(bar);
    setTimeout(() => bar.remove(), ms);
  }

  async function catchCharLink() {
    const id = promptIdOf(linkArrive.url);
    if (!id || !linkArrive.fresh) return;
    const isSkipped = () => Store.get("jb:charSkip", []).includes(id);
    const skip = () => Store.set("jb:charSkip", [id, ...Store.get("jb:charSkip", []).filter((x) => x !== id)].slice(0, 200));
    const hasIt = (name) => {
      reloadCharLib();
      return charLib.chars.some((c) => {
        const cid = promptIdOf(c.url);
        return cid ? cid === id : (!!name && c.name.trim().toLowerCase() === name.toLowerCase());
      });
    };
    if (isSkipped() || hasIt("")) return;

    // Đợi chat tải xong rồi mới lấy tên
    let name = "", last = "";
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      if (document.hidden && i > 0) { i--; await sleep(500); continue; }
      const cur = getBaseChatTitle().replace(/^(?:copy of\s*)+/i, "").trim();
      const ok = cur && !/^(?:untitled|chat rp$|google ai studio|ai studio|playground|new chat|chat prompt|home$|loading)/i.test(cur);
      if (ok && cur === last) { name = cur; break; }
      last = ok ? cur : "";
    }
    if (hasIt(name)) return;

    const add = () => {
      reloadCharLib();
      let url = linkArrive.url;
      try {
        const u = new URL(url);
        u.hash = ""; u.pathname = u.pathname.replace(/^\/u\/\d+\//, "/");
        for (const k of ["authuser", "pli"]) u.searchParams.delete(k);
        url = u.toString();
      } catch {}
      const item = { id: uid(), name: name || "Char chưa có tên", url, creator: "", status: "playing", rate: 0, tags: [], note: "", ts: Date.now() };
      charLib.chars.unshift(item);
      saveCharLib();
      return item;
    };
    const undo = (item) => {
      reloadCharLib();
      charLib.chars = charLib.chars.filter((c) => c.id !== item.id);
      saveCharLib(); skip();
      toast("Đã bỏ khỏi Tủ Char, lần sau link này không tự cất nữa!");
    };

    if (linkArrive.shared && name) {
      const item = add();
      showLinkBar(`🐣 Đã cất “${item.name}” vào Tủ Char`, [["✏️ Sửa", " primary", () => openCharFormModal(item)], ["Bỏ", "", () => undo(item)]], 15000);
      return;
    }
    // Link không rõ là link share: chỉ hỏi, và bỏ qua phòng m đang chơi dở
    if (!linkArrive.shared && (profiles[id] || $$(SEL.turn).length > 4)) return;
    showLinkBar(`🐣 Cất “${name || "chat này"}” vào Tủ Char?`, [
      ["Cất", " primary", () => { const item = add(); if (name) toast(`✓ Đã cất “${name}” vào Tủ Char!`); else openCharFormModal(item); }],
      ["Không", "", skip]
    ], 20000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", catchCharLink, { once: true });
  else setTimeout(catchCharLink, 0);

  function openCharLibModal() {
    reloadCharLib();
    if (typeof pullGaWebQueue === "function") pullGaWebQueue();
    closeDrawer(); closeFabMenu();
    const wrap = el("div", {}), tabBar = el("div", { class: "jb-tabs" }), actRow = el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px" }), pane = el("div", {});
    const CONTRIB_SHEET_URL = "https://docs.google.com/spreadsheets/d/10DQN5ngfzbIThvpbwwLmt-v4dg7nP1PDM92UttJYsQ0/edit?usp=drivesdk";

    let hubOrder = [];
    let randPick = null;
    const reshuffleHub = () => {
      hubOrder = hubCreators.slice();
      for (let i = hubOrder.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [hubOrder[i], hubOrder[j]] = [hubOrder[j], hubOrder[i]];
      }
    };
    reshuffleHub();

    const jumpToCreatorChars = (crName) => {
      charCrFilter = crName; charTagFilter = ""; charSearch = ""; randPick = null;
      const match = charLib.chars.find((c) => (c.creator || "").toLowerCase() === crName.toLowerCase());
      charLibTab = match ? match.status : "todo";
      render();
    };

    const getFilteredChars = () => {
      const q = charSearch.trim().toLowerCase();
      return charLib.chars.filter((c) => {
        if (c.status !== charLibTab) return false;
        if (charCrFilter && (c.creator || "").toLowerCase() !== charCrFilter.toLowerCase()) return false;
        if (charTagFilter && !(c.tags || []).includes(charTagFilter)) return false;
        if (q && !(c.name.toLowerCase().includes(q) || (c.creator || "").toLowerCase().includes(q) || (c.note || "").toLowerCase().includes(q) || (c.tags || []).some((t) => t.toLowerCase().includes(q)))) return false;
        return true;
      });
    };

    const getFilteredCreators = () => {
      const q = crSearch.trim().toLowerCase();
      if (crSubTab === "mine") {
        const allMine = [{ name: GA_CREATOR_NAME, url: normUrl(GA_WEB_URL) || "#", note: GA_WEB_NOTE, isGaPin: true }, ...charLib.myCreators];
        return allMine.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.note || "").toLowerCase().includes(q));
      }
      return hubOrder.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.note || "").toLowerCase().includes(q));
    };

    const runRandom = (kind) => {
      const pool = kind === "char" ? getFilteredChars() : getFilteredCreators();
      if (!pool.length) {
        toast(kind === "char" ? "Không có Char nào trong mục này để random!" : "Không có Creator nào trong mục này để random!");
        return;
      }
      let cand = pool;
      if (pool.length > 1 && randPick && randPick.kind === kind) {
        cand = pool.filter((x) => x !== randPick.item);
        if (!cand.length) cand = pool;
      }
      randPick = { kind, item: cand[Math.floor(Math.random() * cand.length)] };
      renderSpot();
    };

    const spotWrap = el("div", {});
    const renderSpot = () => {
      spotWrap.replaceChildren();
      if (!randPick || !randPick.item) return;
      const it = randPick.item;
      if (randPick.kind === "char") {
        const isGaCr = (it.creator || "").trim().toLowerCase() === GA_CREATOR_NAME.toLowerCase();
        spotWrap.append(el("div", { class: "jb-ch-card is-pin", style: "margin-bottom:10px" },
          el("div", { class: "jb-ch-hd" },
            el("div", {},
              el("div", { class: "jb-hint", style: "margin:0 0 3px;font-weight:700;color:var(--jb-accent)" }, "🎲 Random Char hôm nay:"),
              el("a", { class: "jb-ch-link", href: it.url, target: "_blank", rel: "noopener noreferrer" }, `${it.name} ↗`)
            ),
            el("div", { class: "jb-cmd-acts" },
              el("a", { class: "jb-btn primary sm", href: it.url, target: "_blank", rel: "noopener noreferrer", style: "text-decoration:none" }, "🚀 Mở ↗"),
              el("button", { class: "jb-btn sm", type: "button", title: "Random lại", onclick: () => runRandom("char") }, "🎲"),
              el("button", { class: "jb-btn sm", type: "button", onclick: () => { randPick = null; renderSpot(); } }, "✕")
            )
          ),
          (it.creator || (it.tags && it.tags.length)) ? el("div", { class: "jb-ch-meta" },
            it.creator ? el("span", { class: "jb-ch-cr" + (isGaCr ? " is-ga" : ""), style: "cursor:default" }, isGaCr ? "🐤 " : "👤 ", isGaCr ? el("span", { class: "jb-ga-name" }, it.creator) : it.creator) : null,
            ...(it.tags || []).map((tg) => el("span", { class: "jb-ch-tag", style: "cursor:default" }, tg))
          ) : null,
          it.note ? el("div", { class: "jb-ch-note" }, it.note) : null
        ));
      } else {
        const isGa = (it.name || "").trim().toLowerCase() === GA_CREATOR_NAME.toLowerCase();
        spotWrap.append(el("div", { class: "jb-ch-card is-pin", style: "margin-bottom:10px" },
          el("div", { class: "jb-ch-hd" },
            el("div", {},
              el("div", { class: "jb-hint", style: "margin:0 0 3px;font-weight:700;color:var(--jb-accent)" }, "🎲 Random Creator hôm nay:"),
              el("a", { class: "jb-ch-link", href: it.url, target: "_blank", rel: "noopener noreferrer" }, isGa ? "🐤 " : "🌐 ", isGa ? el("span", { class: "jb-ga-name" }, it.name) : it.name, " ↗")
            ),
            el("div", { class: "jb-cmd-acts" },
              el("a", { class: "jb-btn primary sm", href: it.url, target: "_blank", rel: "noopener noreferrer", style: "text-decoration:none" }, "🌐 Mở ↗"),
              el("button", { class: "jb-btn sm", type: "button", title: "Random lại", onclick: () => runRandom("creator") }, "🎲"),
              el("button", { class: "jb-btn sm", type: "button", onclick: () => { randPick = null; renderSpot(); } }, "✕")
            )
          ),
          it.note ? el("div", { class: "jb-ch-note" }, it.note) : null
        ));
      }
    };

    const render = () => {
      const cnt = { todo: 0, playing: 0, done: 0 };
      for (const c of charLib.chars) cnt[c.status] = (cnt[c.status] || 0) + 1;

      tabBar.replaceChildren(
        ...[
          ["todo", `📌 Chưa chơi (${cnt.todo})`],
          ["playing", `🎮 Đang chơi (${cnt.playing})`],
          ["done", `✅ Đã chơi (${cnt.done})`],
          ["creators", "🌐 Web Creator"]
        ].map(([id, lbl]) => el("button", { class: "jb-tab" + (charLibTab === id ? " is-on" : ""), type: "button", onclick: () => { charLibTab = id; randPick = null; render(); } }, lbl))
      );

      actRow.replaceChildren(
        charLibTab === "creators"
          ? el("div", { class: "jb-seg" },
              el("button", { class: "jb-btn sm" + (crSubTab === "mine" ? " primary" : ""), type: "button", onclick: () => { crSubTab = "mine"; randPick = null; render(); } }, `❤️ My Creator (${charLib.myCreators.length + 1})`),
              el("button", {
                class: "jb-btn sm" + (crSubTab === "hub" ? " primary" : ""), type: "button",
                onclick: () => {
                  crSubTab = "hub"; randPick = null; render();
                  if (!hubCreators.length && GA_CREATOR_SHEET_URL) syncCreatorHub(true).then(() => { reshuffleHub(); render(); });
                }
              }, `🌐 Tổng hợp (${hubCreators.length})`)
            )
          : el("div", { class: "jb-seg" },
              el("button", { class: "jb-btn primary sm", type: "button", onclick: () => openCharFormModal(null, charLibTab) }, "+ Thêm Char"),
              el("button", { class: "jb-btn sm", type: "button", title: "Random chọn 1 Char trong mục này", onclick: () => runRandom("char") }, "🎲 Random")
            ),
        el("div", { class: "jb-seg" },
          charLibTab === "creators" ? el("button", { class: "jb-btn sm", type: "button", title: "Random chọn 1 Creator", onclick: () => runRandom("creator") }, "🎲 Random") : null,
          charLibTab === "creators" && crSubTab === "mine" ? el("button", { class: "jb-btn primary sm", type: "button", onclick: () => openCreatorFormModal(null) }, "+ Thêm Web") : null,
          charLibTab === "creators" && crSubTab === "hub" ? el("a", {
            class: "jb-btn primary sm", href: CONTRIB_SHEET_URL, target: "_blank", rel: "noopener noreferrer",
            style: "text-decoration:none"
          }, "➕ Đóng góp thêm ↗") : null,
          charLibTab === "creators" && crSubTab === "hub" ? el("button", { class: "jb-btn sm", type: "button", onclick: async () => { if (await syncCreatorHub(false)) { reshuffleHub(); render(); } } }, "🔄 Đồng bộ") : null,
                  )
      );

      pane.replaceChildren();
      renderSpot();

      if (charLibTab === "creators") {
        const sInp = el("input", { class: "jb-search", type: "search", placeholder: "Tìm tên Creator hoặc mô tả…", value: crSearch, oninput: (e) => { crSearch = e.target.value; fillCreators(); } });
        const listEl = el("div", {});

        const fillCreators = () => {
          listEl.replaceChildren();
          const q = crSearch.trim().toLowerCase();

          if (crSubTab === "mine") {
            const gaOk = !q || GA_CREATOR_NAME.toLowerCase().includes(q) || GA_WEB_NOTE.toLowerCase().includes(q);
            if (gaOk) {
              const gaUrl = normUrl(GA_WEB_URL);
              listEl.append(el("div", { class: "jb-ch-card is-pin" },
                el("div", { class: "jb-ch-hd" },
                  el("a", { class: "jb-ch-link", href: gaUrl || "#", target: "_blank", rel: "noopener noreferrer" }, "🐤 ", el("span", { class: "jb-ga-name" }, GA_CREATOR_NAME), " ↗"),
                  el("span", { class: "jb-oc-tag" }, "Ghim")
                ),
                GA_WEB_NOTE ? el("div", { class: "jb-ch-note" }, GA_WEB_NOTE) : null,
                el("div", { class: "jb-ch-foot" },
                  el("span", { class: "jb-hint", style: "margin:0" }, `${charLib.chars.filter((c) => (c.creator || "").toLowerCase() === GA_CREATOR_NAME.toLowerCase()).length} char đã lưu`),
                  el("button", { class: "jb-btn sm", type: "button", onclick: () => jumpToCreatorChars(GA_CREATOR_NAME) }, "🔍 Xem char")
                )
              ));
            }

            const mineList = charLib.myCreators.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.note || "").toLowerCase().includes(q));
            for (const c of mineList) {
              const cntC = charLib.chars.filter((x) => (x.creator || "").toLowerCase() === c.name.toLowerCase()).length;
              listEl.append(el("div", { class: "jb-ch-card" },
                el("div", { class: "jb-ch-hd" },
                  el("a", { class: "jb-ch-link", href: c.url, target: "_blank", rel: "noopener noreferrer" }, `🌐 ${c.name} ↗`),
                  el("div", { class: "jb-cmd-acts" },
                    el("button", { class: "jb-btn sm", type: "button", title: "Sửa", onclick: () => openCreatorFormModal(c) }, "✏️"),
                    el("button", { class: "jb-btn sm danger", type: "button", title: "Xoá", onclick: () => { if (!confirm(`Bỏ “${c.name}” khỏi My Creator?`)) return; charLib.myCreators = charLib.myCreators.filter((x) => x.id !== c.id); saveCharLib(); render(); } }, "✕")
                  )
                ),
                c.note ? el("div", { class: "jb-ch-note" }, c.note) : null,
                el("div", { class: "jb-ch-foot" },
                  el("span", { class: "jb-hint", style: "margin:0" }, `${cntC} char đã lưu`),
                  el("button", { class: "jb-btn sm", type: "button", onclick: () => jumpToCreatorChars(c.name) }, "🔍 Xem char")
                )
              ));
            }
            if (!mineList.length && !gaOk) listEl.append(el("p", { class: "jb-hint", style: "text-align:center;padding:14px 0" }, "Không tìm thấy Creator nào khớp!"));
          } else {
            if (!GA_CREATOR_SHEET_URL) {
              listEl.append(el("p", { class: "jb-hint", style: "text-align:center;padding:18px 8px" }, "Chưa gắn link Google Sheet tổng hợp Creator (GA_CREATOR_SHEET_URL)."));
              return;
            }
            if (hubOrder.length !== hubCreators.length) reshuffleHub();
            const list = hubOrder.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.note || "").toLowerCase().includes(q));
            if (!list.length) {
              listEl.append(el("p", { class: "jb-hint", style: "text-align:center;padding:18px 8px" }, hubCreators.length ? "Không thấy Creator nào khớp!" : "Đang trống — bấm “🔄 Đồng bộ” để tải danh sách tổng hợp!"));
              return;
            }
            for (const c of list) {
              const isGa = c.name.trim().toLowerCase() === GA_CREATOR_NAME.toLowerCase();
              const hearted = isGa || isHeartedCreator(c);
              listEl.append(el("div", { class: "jb-ch-card" },
                el("div", { class: "jb-ch-hd" },
                  el("a", { class: "jb-ch-link", href: c.url, target: "_blank", rel: "noopener noreferrer" }, isGa ? "🐤 " : "🌐 ", isGa ? el("span", { class: "jb-ga-name" }, c.name) : c.name, " ↗"),
                  isGa
                    ? el("span", { class: "jb-oc-tag" }, "🐤 Đã ghim")
                    : el("button", {
                        class: "jb-btn sm jb-ch-heart" + (hearted ? " is-on" : ""), type: "button",
                        title: hearted ? "Bỏ khỏi My Creator" : "Tim để lưu sang My Creator",
                        onclick: () => {
                          if (isHeartedCreator(c)) {
                            charLib.myCreators = charLib.myCreators.filter((x) => !sameCreator(x, c));
                            saveCharLib(); toast(`Đã bỏ “${c.name}” khỏi My Creator`);
                          } else {
                            charLib.myCreators.unshift({ id: uid(), name: c.name, url: c.url, note: c.note || "" });
                            saveCharLib(); toast(`❤️ Đã lưu “${c.name}” sang My Creator!`);
                          }
                          render();
                        }
                      }, hearted ? "❤️" : "🤍")
                ),
                c.note ? el("div", { class: "jb-ch-note" }, c.note) : null
              ));
            }
          }
        };

        pane.append(sInp, spotWrap, listEl);
        fillCreators();
        return;
      }

      const creatorsAll = Array.from(new Set([GA_CREATOR_NAME, ...charLib.chars.map((c) => c.creator).filter(Boolean)]));
      const tagsAll = Array.from(new Set([...CHAR_TAGS, ...charLib.chars.flatMap((c) => c.tags || [])]));

      const sInp = el("input", { class: "jb-search", type: "search", placeholder: "Tìm tên Char, Creator, ghi chú…", value: charSearch, oninput: (e) => { charSearch = e.target.value; fillChars(); } });
      const crSel = el("select", { class: "jb-sel", onchange: () => { charCrFilter = crSel.value; randPick = null; render(); } },
        el("option", { value: "" }, "👤 Tất cả Creator"),
        ...creatorsAll.map((n) => el("option", { value: n, selected: charCrFilter.toLowerCase() === n.toLowerCase() }, n))
      );
      const tagSel = el("select", { class: "jb-sel", onchange: () => { charTagFilter = tagSel.value; randPick = null; render(); } },
        el("option", { value: "" }, "🏷️ Tất cả Tag"),
        ...tagsAll.map((t) => el("option", { value: t, selected: charTagFilter === t }, t))
      );
      const listEl = el("div", {});

      const fillChars = () => {
        listEl.replaceChildren();
        const filtered = getFilteredChars();

        if (!filtered.length) {
          listEl.append(el("p", { class: "jb-hint", style: "text-align:center;padding:18px 8px" },
            (charSearch || charCrFilter || charTagFilter) ? "Không có Char nào khớp bộ lọc!" : "Ngăn này đang trống — bấm “+ Thêm Char” để lưu link nhé!"));
          return;
        }

        for (const c of filtered) {
          const starsEl = el("div", { class: "jb-ch-stars" },
            ...[1, 2, 3, 4, 5].map((n) => el("button", {
              class: "jb-ch-star" + (n <= (c.rate || 0) ? " is-on" : ""), type: "button", title: `Chấm ${n}/5 sao`,
              onclick: () => { c.rate = c.rate === n ? 0 : n; saveCharLib(); fillChars(); }
            }, "★")),
            c.rate ? el("span", { class: "jb-hint", style: "margin:0 0 0 4px;font-weight:700" }, `${c.rate}/5`) : null
          );

          const moveBtns = [];
          if (c.status === "todo") {
            moveBtns.push(el("button", { class: "jb-btn sm", type: "button", onclick: () => { c.status = "playing"; saveCharLib(); render(); } }, "🎮 Chơi"));
            moveBtns.push(el("button", { class: "jb-btn sm", type: "button", onclick: () => { c.status = "done"; saveCharLib(); render(); } }, "✅ Xong"));
          } else if (c.status === "playing") {
            moveBtns.push(el("button", { class: "jb-btn sm", type: "button", onclick: () => { c.status = "done"; saveCharLib(); render(); } }, "✅ Xong"));
          }

          listEl.append(el("div", { class: "jb-ch-card" },
            el("div", { class: "jb-ch-hd" },
              el("a", { class: "jb-ch-link", href: c.url, target: "_blank", rel: "noopener noreferrer" }, `${c.name} ↗`),
              el("div", { class: "jb-cmd-acts" },
                el("button", { class: "jb-btn sm", type: "button", title: "Sửa", onclick: () => openCharFormModal(c) }, "✏️"),
                el("button", { class: "jb-btn sm danger", type: "button", title: "Xoá", onclick: () => { if (!confirm(`Xoá Char “${c.name}”?`)) return; charLib.chars = charLib.chars.filter((x) => x.id !== c.id); saveCharLib(); render(); } }, "✕")
              )
            ),
            (c.creator || (c.tags && c.tags.length)) ? el("div", { class: "jb-ch-meta" },
              c.creator ? ((isGaCr) => el("button", { class: "jb-ch-cr" + (isGaCr ? " is-ga" : ""), type: "button", title: "Lọc theo Creator này", onclick: () => { charCrFilter = charCrFilter === c.creator ? "" : c.creator; randPick = null; render(); } }, isGaCr ? "🐤 " : "👤 ", isGaCr ? el("span", { class: "jb-ga-name" }, c.creator) : c.creator))(c.creator.trim().toLowerCase() === GA_CREATOR_NAME.toLowerCase()) : null,
              ...(c.tags || []).map((tg) => el("span", { class: "jb-ch-tag" + (charTagFilter === tg ? " is-on" : ""), onclick: () => { charTagFilter = charTagFilter === tg ? "" : tg; randPick = null; render(); } }, tg))
            ) : null,
            starsEl,
            c.note ? el("div", { class: "jb-ch-note" }, c.note) : null,
            moveBtns.length ? el("div", { class: "jb-ch-foot" }, el("div", { class: "jb-seg" }, ...moveBtns)) : null
          ));
        }
      };

      const filterBar = el("div", { class: "jb-ch-filters" }, crSel, tagSel,
        (charCrFilter || charTagFilter) ? el("button", { class: "jb-btn sm", type: "button", onclick: () => { charCrFilter = ""; charTagFilter = ""; randPick = null; render(); } }, "✕ Bỏ lọc") : null
      );
      pane.append(sInp, filterBar, spotWrap, listEl);
      fillChars();
    };

    render();
    wrap.append(tabBar, actRow, pane);
    openModal("📚 Tủ Char & Creator", wrap);
  }

  /* ======================== 12. THANH CHÈN DẤU NHANH ======================== */
  const SYMBOLS = [
    { id: "q",    label: '" "',   pre: '"',      post: '"' },
    { id: "star", label: "* *",   pre: "*",      post: "*" },
    { id: "par",  label: "( )",   pre: "(",      post: ")" },
    { id: "ooc",  label: "[OOC]", pre: "[OOC: ", post: "]" },
    { id: "jp",   label: "「 」", pre: "「",     post: "」" }
  ];
  const SYM_ALL = [
    ...SYMBOLS.map((s) => ({ id: s.id, label: s.label })),
    { id: "rp",  label: "💬 RP" },
    { id: "cmd", label: "⚡ Lệnh" },
    { id: "kao", label: "ʕ•ᴥ•ʔ" },
    { id: "pip", label: "📺 PiP" },
    { id: "top", label: "⬆️ Đầu" },
    { id: "bot", label: "⬇️ Cuối" }
  ];

  function getPromptInput() { return $$(SEL.input).find((x) => x.offsetParent || x.getClientRects().length) || null; }

  function insertIntoPrompt(pre, post = "") {
    const ta = getPromptInput();
    if (!ta) { toast("Chưa thấy ô nhập chat của AI Studio!"); return; }
    const s = ta.selectionStart ?? ta.value.length, e = ta.selectionEnd ?? ta.value.length, sel = ta.value.slice(s, e);
    const nextVal = ta.value.slice(0, s) + pre + sel + post + ta.value.slice(e);
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;
    if (nativeSetter) nativeSetter.call(ta, nextVal);
    else ta.value = nextVal;
    ta.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, data: pre + sel + post, inputType: "insertText" }));
    ta.dispatchEvent(new Event("change", { bubbles: true }));
    ta.focus({ preventScroll: true });
    const caret = sel ? s + pre.length + sel.length + post.length : s + pre.length;
    try { ta.setSelectionRange(caret, caret); } catch {}
  }

  let symBar = null;
  function syncSymBarItems() {
    if (!symBar) return;
    const hide = cfg.symHide || {};
    let anyOn = false;
    $$("[data-sym]", symBar).forEach((b) => {
      const off = !!hide[b.dataset.sym];
      b.style.display = off ? "none" : "";
      if (!off) anyOn = true;
    });
    symBar.style.display = anyOn ? "" : "none";
  }

  function syncPromptLabel(box) {
    let pLbl = $("#jb-prompt-label");
    let pRing = $("#jb-prompt-ring");
    const want = box && cfg.theme === "custom" && (cfg.custom.promptText || "").trim() && !cfg.zen;
    if (!want) {
      if (pLbl) pLbl.hidden = true;
      if (pRing) pRing.hidden = true;
      if (box) box.classList.remove("jb-has-plbl");
      return false;
    }
    if (!pRing) pRing = el("span", { id: "jb-prompt-ring", "data-jb": "1" });
    if (!pLbl) pLbl = el("span", { id: "jb-prompt-label", "data-jb": "1" });
    if (pRing.parentElement !== box) box.append(pRing);
    if (pLbl.parentElement !== box) box.append(pLbl);
    const txt = cfg.custom.promptText.trim();
    pLbl.textContent = cfg.custom.promptStyle === "caps" ? txt.toUpperCase() : txt;
    pLbl.hidden = false;
    pRing.hidden = false;
    box.classList.add("jb-has-plbl");
    const fitGap = () => {
      if (!pLbl.isConnected || pLbl.hidden) return;
      const w = Math.ceil(pLbl.offsetWidth || pLbl.getBoundingClientRect().width || 80);
      pRing.style.setProperty("--jb-gap-r", "26px");
      pRing.style.setProperty("--jb-gap-l", (26 + w) + "px");
    };
    fitGap();
    requestAnimationFrame(fitGap);
    return true;
  }

  function ensureSymBar(skipStk = false) {
    if (!skipStk) syncPromptStickers();
    const box = getPromptBox();
    const hasLbl = syncPromptLabel(box);
    if (!box || !cfg.showSymBar || cfg.zen) { if (symBar) symBar.hidden = true; return; }
    if (!symBar) {
      symBar = el("div", { id: "jb-sym-bar", "data-jb": "1" },
        ...SYMBOLS.map((s) => el("button", { class: "jb-sym-btn", type: "button", "data-sym": s.id, onmousedown: (e) => e.preventDefault(), onclick: () => insertIntoPrompt(s.pre, s.post) }, s.label)),
        el("button", { class: "jb-sym-btn is-tool", type: "button", "data-sym": "rp",  onmousedown: (e) => e.preventDefault(), onclick: toggleQpPop }, "💬 RP"),
        el("button", { class: "jb-sym-btn is-tool", type: "button", "data-sym": "cmd", onmousedown: (e) => e.preventDefault(), onclick: () => openDrawer("cmds") }, "⚡ Lệnh"),
        el("button", { class: "jb-sym-btn is-tool", type: "button", "data-sym": "kao", onmousedown: (e) => e.preventDefault(), onclick: () => openDrawer("kao") }, "ʕ•ᴥ•ʔ"),
        el("button", { class: "jb-sym-btn jb-pip-btn", type: "button", "data-sym": "pip", title: "Bật / tắt cửa sổ PiP chống ngắt mạng", onmousedown: (e) => e.preventDefault(), onclick: togglePiP }, "📺 PiP"),
el("button", { class: "jb-sym-btn", type: "button", "data-sym": "top", title: "Tua lên đầu đoạn chat", onmousedown: (e) => e.preventDefault(), onclick: () => scrollChat("top") }, "⬆️"),
        el("button", { class: "jb-sym-btn", type: "button", "data-sym": "bot", title: "Tua xuống tin nhắn mới nhất", onmousedown: (e) => e.preventDefault(), onclick: () => scrollChat("bottom") }, "⬇️")
      );
      updatePiPButtons();
    }
    if (symBar.parentElement !== box) box.append(symBar);
    let p = box;
    for (let i = 0; i < 3 && p && p !== document.body; i++, p = p.parentElement) {
      if (p.matches("main, ms-chat-session, ms-playground, ms-playground-page, mat-sidenav-content, .mat-drawer-content") || p.querySelector("ms-autoscroll-container, ms-chat-turn")) break;
      if (getComputedStyle(p).position === "static") p.style.setProperty("position", "relative", "important");
      p.style.setProperty("z-index", "2", "important");
    }
    symBar.hidden = false;
    syncSymBarItems();
    const hasPromptStk = getActiveStickers().some((d) => d.target === "prompt");
    symBar.style.maxWidth = hasPromptStk ? "calc(100% - 175px)" : (hasLbl ? "calc(100% - 145px)" : "calc(100% - 16px)");
  }

  /* ======================== 13. GOOGLE SHEETS, HỒ SƠ OC & DRAWER ======================== */
  function normalizeSheetUrl(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const m = s.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    if (m && !/\/pub\b/.test(s) && !/format=csv|output=csv/.test(s)) {
      const gid = (s.match(/gid=(\d+)/) || [])[1];
      return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv` + (gid ? `&gid=${gid}` : "");
    }
    return s;
  }

  function parseCSV(text) {
    const rows = []; let row = [], cell = "", inQ = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') inQ = false;
        else cell += ch;
      } else {
        if (ch === '"') inQ = true;
        else if (ch === ",") { row.push(cell); cell = ""; }
        else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
        else if (ch !== "\r") cell += ch;
      }
    }
    if (cell.length || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  function htmlTableToCsv(html) {
    try {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const trs = Array.from(doc.querySelectorAll("table.waffle tbody tr, table tbody tr"));
      if (!trs.length) return "";
      const out = [];
      for (const tr of trs) {
        const tds = Array.from(tr.querySelectorAll("td"));
        if (!tds.length) continue;
        const cells = tds.map((td) => {
          td.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
          return (td.textContent || "").trim();
        });
        if (cells.some(Boolean)) {
          out.push(cells.map((c) => `"${c.replace(/"/g, '""')}"`).join(","));
        }
      }
      return out.join("\n");
    } catch { return ""; }
  }

  async function fetchText(url) {
    const isHtml = (s) => !s || /^\s*<!doctype html|^\s*<html/i.test(s);
    const gmGet = (u, anon = true) => new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== "function") { reject(new Error("No GM")); return; }
      GM_xmlhttpRequest({
        method: "GET", url: u, timeout: 15000, anonymous: anon,
        headers: { "Cache-Control": "no-cache", "Pragma": "no-cache" },
        onload: (res) => (res.status >= 200 && res.status < 400 && res.responseText) ? resolve(res.responseText) : reject(new Error("Lỗi HTTP " + res.status)),
        onerror: () => reject(new Error("Lỗi mạng")),
        ontimeout: () => reject(new Error("Hết thời gian chờ"))
      });
    });
    const fetchNoCookie = (u) => fetch(u, { credentials: "omit", cache: "no-store" }).then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    });

    const m = String(url || "").match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    if (!m) {
      try { return await fetchNoCookie(url); } catch { return await gmGet(url, true); }
    }

    const id = m[1];
    const gid = (String(url).match(/gid=(\d+)/) || [])[1];
    const gvizUrl = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv` + (gid ? `&gid=${gid}` : "");
    const expUrl  = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv` + (gid ? `&gid=${gid}` : "");
    const htmlUrl = `https://docs.google.com/spreadsheets/d/${id}/htmlview` + (gid ? `?gid=${gid}` : "");

    for (const fn of [
      () => fetchNoCookie(gvizUrl),
      () => gmGet(gvizUrl, true),
      () => gmGet(expUrl, true),
      () => fetchNoCookie(expUrl)
    ]) {
      try {
        const txt = await fn();
        if (!isHtml(txt)) return txt;
        const fromTbl = htmlTableToCsv(txt);
        if (fromTbl) return fromTbl;
      } catch {}
    }

    for (const fn of [() => fetchNoCookie(htmlUrl), () => gmGet(htmlUrl, true), () => gmGet(htmlUrl, false)]) {
      try {
        const html = await fn();
        const csv = htmlTableToCsv(html);
        if (csv) return csv;
      } catch {}
    }

    throw new Error("Link Google Sheets chưa mở công khai hoặc sai link!");
  }

  function parseTwoColSheet(csv) {
    if (/^\s*<!doctype html/i.test(csv)) throw new Error("Link Google Sheets chưa mở công khai!");
    const rows = parseCSV(csv).filter((r) => r.some((c) => c.trim())), out = [];
    for (let i = 0; i < rows.length; i++) {
      const colA = (rows[i][0] || "").trim(), colB = (rows[i][1] || "").trim();
      if (i === 0 && /^(tên lệnh|ten lenh|name|title)$/i.test(colA) && /^(nội dung|noi dung|content|prompt)$/i.test(colB)) continue;
      if (colA && colB) out.push({ name: colA, text: colB });
    }
    return out;
  }

  async function syncSheet(which, silent = false) {
    const url = normalizeSheetUrl(which === "ga" ? GA_SHEET_URL : cfg.userSheetUrl);
    if (!url) { if (!silent) toast("Chưa dán link Google Sheets riêng!"); return false; }
    try {
      if (!silent) toast("🔄 Đang đồng bộ Google Sheets…");
      const parsed = parseTwoColSheet(await fetchText(url));
      if (which === "ga") { gaCmds = parsed; Store.set("jb:gaCmds", gaCmds); }
      else { userCmds = parsed; Store.set("jb:userCmds", userCmds); }
      if (!silent) toast(`✓ Đã cập nhật ${parsed.length} lệnh!`);
      if (activeDrawer === "cmds") renderCmdDrawer();
      return true;
    } catch (e) { if (!silent) toast("Lỗi đồng bộ: " + (e.message || e)); return false; }
  }

  /* ----- HỆ THỐNG HỒ SƠ OC (3 MỤC: THÔNG TIN LẺ / HỒ SƠ OC / PASTE NGOÀI) ----- */
  let ocSubTab = "traits";
  let ocShowMoreCats = false;
  const traitChecked = new Set();

  function allOcCats() {
    return [...OC_BASIC_CATS, ...OC_MORE_CATS, ...ocStudio.customCats.map((c) => ({ id: c.id, label: c.label, ph: "", multi: true, custom: true }))];
  }

  function getSelectedTraitLines() {
    const lines = [];
    let pickedName = "";
    for (const cat of allOcCats()) {
      const arr = ocStudio.traits[cat.id] || [];
      for (const item of arr) {
        if (traitChecked.has(item.id)) {
          lines.push(`- ${cat.label}: ${item.value}`);
          if (cat.id === "name" && !pickedName) pickedName = item.value;
        }
      }
    }
    return { text: lines.join("\n"), count: lines.length, pickedName };
  }

  function openTraitModal(cat, editItem = null) {
    const tagInp = el("input", { class: "jb-inp", placeholder: "Nhãn gợi nhớ (tùy chọn, VD: Cổ trang, Hiện đại...)", value: editItem ? (editItem.tag || "") : "" });
    const valInp = el("textarea", { class: "jb-inp", rows: cat.multi ? 4 : 2, placeholder: cat.ph || `Nhập nội dung cho mục ${cat.label}...` }, editItem ? editItem.value : "");
    valInp.value = editItem ? editItem.value : "";

    openModal(editItem ? `✏️ Sửa mẫu · ${cat.label}` : `+ Thêm mẫu · ${cat.label}`, el("div", {},
      el("div", { class: "jb-box" },
        el("div", { class: "jb-hint", style: "margin-bottom:4px" }, "Nhãn ngắn để phân biệt nhiều mẫu (bỏ trống cũng được):"),
        tagInp,
        el("div", { class: "jb-hint", style: "margin:10px 0 4px" }, `Nội dung ${cat.label}:`),
        valInp
      ),
      el("div", { style: "display:flex;justify-content:flex-end;gap:8px" },
        el("button", { class: "jb-btn", type: "button", onclick: closeModal }, "Hủy"),
        el("button", {
          class: "jb-btn primary", type: "button",
          onclick: () => {
            const v = valInp.value.trim();
            if (!v) { toast("Chưa nhập nội dung!"); return; }
            ocStudio.traits[cat.id] = ocStudio.traits[cat.id] || [];
            if (editItem) { editItem.tag = tagInp.value.trim(); editItem.value = v; }
            else {
              const ni = { id: uid(), tag: tagInp.value.trim(), value: v };
              ocStudio.traits[cat.id].push(ni);
            }
            saveOcStudio(); closeModal();
            if (activeDrawer === "cmds") renderCmdDrawer();
            toast(`✓ Đã lưu mẫu vào ${cat.label}!`);
          }
        }, "💾 Lưu mẫu")
      )
    ));
  }

  function openOcProfileModal(editOc = null, presetText = "", presetTitle = "") {
    let avData = editOc ? (editOc.av || "") : "";
    const titleInp = el("input", { class: "jb-inp", placeholder: "Tên hồ sơ OC (VD: Bé Gà Hiện Đại)", value: editOc ? editOc.title : presetTitle });
    const chatNameInp = el("input", { class: "jb-inp", placeholder: "Tên hiển thị trên chat (tùy chọn)", value: editOc ? (editOc.chatName || "") : presetTitle });
    const bodyText = editOc ? editOc.text : presetText;
    const textInp = el("textarea", { class: "jb-inp", rows: 9, placeholder: "Nội dung thông tin OC (gạch đầu dòng hoặc văn bản tự do)..." }, bodyText);
    textInp.value = bodyText;

    const avPrev = el("span", { class: "jb-av", style: "width:36px;height:36px;border:1px solid var(--jb-border-model)" });
    const syncAv = () => {
      if (avData) { avPrev.textContent = ""; avPrev.style.backgroundImage = `url("${avData.replace(/"/g, '\\"')}")`; }
      else { avPrev.style.backgroundImage = ""; avPrev.textContent = "👤"; }
    };
    syncAv();

    const avFile = el("input", {
      type: "file", accept: "image/*", style: "display:none",
      onchange: async () => {
        const f = avFile.files?.[0]; avFile.value = "";
        if (!f) return;
        try { avData = await compressAvatar(f); syncAv(); toast("✓ Đã gắn ảnh đại diện cho OC!"); }
        catch (e) { toast(e.message); }
      }
    });

    openModal(editOc ? "✏️ Sửa Hồ sơ OC" : "🪪 Lưu thành Hồ sơ OC", el("div", {},
      el("div", { class: "jb-box" },
        el("div", { class: "jb-grid2" },
          el("div", {}, el("div", { class: "jb-hint", style: "margin-bottom:3px" }, "Tên hồ sơ OC:"), titleInp),
          el("div", {}, el("div", { class: "jb-hint", style: "margin-bottom:3px" }, "Tên hiển thị khung chat:"), chatNameInp)
        ),
        el("div", { style: "display:flex;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap" },
          avPrev, avFile,
          el("button", { class: "jb-btn sm", type: "button", onclick: () => avFile.click() }, "🖼️ Chọn Avt OC"),
          el("button", { class: "jb-btn sm", type: "button", onclick: () => { avData = ""; syncAv(); } }, "↩ Bỏ Avt")
        ),
        el("p", { class: "jb-hint" }, "Avt & Tên chat chỉ áp dụng khi bạn chủ động bấm nút “👤 Áp Tên & Avt” ở thẻ OC.")
      ),
      el("div", { class: "jb-box" },
        el("div", { class: "jb-hint", style: "margin-bottom:4px" }, "Nội dung Hồ sơ OC:"),
        textInp
      ),
      el("div", { style: "display:flex;justify-content:flex-end;gap:8px" },
        el("button", { class: "jb-btn", type: "button", onclick: closeModal }, "Hủy"),
        el("button", {
          class: "jb-btn primary", type: "button",
          onclick: () => {
            const txt = textInp.value.trim();
            if (!txt) { toast("Chưa có nội dung hồ sơ OC!"); return; }
            const title = titleInp.value.trim() || "OC chưa đặt tên";
            const chatName = chatNameInp.value.trim();
            if (editOc) {
              editOc.title = title;
              editOc.chatName = chatName;
              editOc.av = avData;
              editOc.text = txt;
            } else {
              ocStudio.ocs.unshift({ id: uid(), title, chatName, av: avData, text: txt });
            }
            saveOcStudio(); closeModal();
            ocSubTab = "ocs";
            if (activeDrawer === "cmds") renderCmdDrawer();
            toast(`✓ Đã lưu Hồ sơ OC “${title}”!`);
          }
        }, "💾 Lưu Hồ sơ OC")
      )
    ));
  }

  function openOcBackupModal() {
    const impInp = el("textarea", { class: "jb-inp", rows: 6, placeholder: "Dán mã Backup vào đây để khôi phục..." });
    const parseData = () => {
      try {
        const d = JSON.parse(impInp.value.trim());
        if (!d || typeof d !== "object") throw new Error();
        return {
          traits: (d.traits && typeof d.traits === "object") ? d.traits : {},
          customCats: Array.isArray(d.customCats) ? d.customCats : [],
          ocs: Array.isArray(d.ocs) ? d.ocs : [],
          pastes: Array.isArray(d.pastes) ? d.pastes : []
        };
      } catch {
        toast("Mã Backup không hợp lệ — hãy kiểm tra đã copy đủ chưa!");
        return null;
      }
    };

    const traitCount = Object.values(ocStudio.traits).reduce((s, a) => s + (Array.isArray(a) ? a.length : 0), 0);
    openModal("📦 Backup Hồ sơ OC", el("div", {},
      el("div", { class: "jb-box" },
        el("h4", {}, `📤 Xuất mã (${traitCount} mẫu thông tin · ${ocStudio.ocs.length} hồ sơ OC · ${ocStudio.pastes.length} bản paste)`),
        el("p", { class: "jb-hint", style: "margin-bottom:8px" }, "Copy mã này cất vào Ghi chú (Notes) hoặc chuyển sang thiết bị khác."),
        el("button", { class: "jb-btn primary", onclick: () => copyText(JSON.stringify(ocStudio), "✓ Đã copy toàn bộ mã Backup OC!") }, "📋 Copy mã Backup")
      ),
      el("div", { class: "jb-box" },
        el("h4", {}, "📥 Nhập mã Backup"),
        impInp,
        el("div", { style: "display:flex;justify-content:flex-end;gap:8px;margin-top:8px;flex-wrap:wrap" },
          el("button", {
            class: "jb-btn",
            onclick: () => {
              const d = parseData(); if (!d) return;
              for (const c of d.customCats) {
                if (c && c.label && !ocStudio.customCats.some((x) => x.id === c.id)) ocStudio.customCats.push({ id: c.id || ("cc-" + uid()), label: String(c.label) });
              }
              for (const [k, arr] of Object.entries(d.traits)) {
                if (!Array.isArray(arr)) continue;
                ocStudio.traits[k] = ocStudio.traits[k] || [];
                for (const it of arr) if (it && it.value) ocStudio.traits[k].push({ id: uid(), tag: String(it.tag || ""), value: String(it.value) });
              }
              for (const o of d.ocs) if (o && o.text) ocStudio.ocs.unshift({ id: uid(), title: String(o.title || "OC"), chatName: String(o.chatName || ""), av: String(o.av || ""), text: String(o.text) });
              for (const p of d.pastes) if (p && p.text) ocStudio.pastes.unshift({ id: uid(), title: String(p.title || "Bản paste"), text: String(p.text) });
              saveOcStudio(); closeModal();
              if (activeDrawer === "cmds") renderCmdDrawer();
              toast("✓ Đã nhập gộp dữ liệu OC!");
            }
          }, "➕ Nhập gộp thêm"),
          el("button", {
            class: "jb-btn danger",
            onclick: () => {
              const d = parseData(); if (!d) return;
              if (!confirm("Ghi đè toàn bộ Kho Thông tin, Hồ sơ OC & Bản Paste hiện có?")) return;
              ocStudio.traits = d.traits;
              ocStudio.customCats = d.customCats;
              ocStudio.ocs = d.ocs;
              ocStudio.pastes = d.pastes;
              traitChecked.clear();
              saveOcStudio(); closeModal();
              if (activeDrawer === "cmds") renderCmdDrawer();
              toast("✓ Đã khôi phục toàn bộ dữ liệu OC!");
            }
          }, "♻️ Ghi đè tất cả")
        )
      )
    ));
  }

  function renderOcWorkspace(bd) {
    const subTabs = el("div", { class: "jb-oc-subtabs" },
      el("button", { class: "jb-btn sm" + (ocSubTab === "traits" ? " primary" : ""), type: "button", onclick: () => { ocSubTab = "traits"; renderCmdDrawer(); } }, "1. 🧩 Thông tin lẻ"),
      el("button", { class: "jb-btn sm" + (ocSubTab === "ocs" ? " primary" : ""), type: "button", onclick: () => { ocSubTab = "ocs"; renderCmdDrawer(); } }, `2. 🪪 Hồ sơ OC (${ocStudio.ocs.length})`),
      el("button", { class: "jb-btn sm" + (ocSubTab === "paste" ? " primary" : ""), type: "button", onclick: () => { ocSubTab = "paste"; renderCmdDrawer(); } }, `3. 📋 Paste ngoài (${ocStudio.pastes.length})`)
    );
    bd.append(subTabs);

    /* ----- MỤC 1: KHO THÔNG TIN LẺ (NHIỀU MẪU / PHÂN LOẠI) ----- */
    if (ocSubTab === "traits") {
      const selInfo = getSelectedTraitLines();
      const bar = el("div", { class: "jb-oc-bar" },
        el("span", { style: "font-size:12px;font-weight:700;color:var(--jb-ink)" }, `Đang tick: ${selInfo.count} mục`),
        el("div", { class: "jb-seg" },
          selInfo.count ? el("button", { class: "jb-btn sm", type: "button", onclick: () => { traitChecked.clear(); renderCmdDrawer(); } }, "☐ Bỏ tick") : null,
          el("button", {
            class: "jb-btn sm", type: "button",
            onclick: () => {
              const s = getSelectedTraitLines();
              if (!s.count) { toast("Hãy tick ít nhất 1 mẫu thông tin!"); return; }
              insertIntoPrompt(s.text + "\n"); toast(`✓ Đã chèn ${s.count} mục!`);
            }
          }, "↙ Chèn"),
          el("button", {
            class: "jb-btn sm", type: "button",
            onclick: () => {
              const s = getSelectedTraitLines();
              if (!s.count) { toast("Hãy tick ít nhất 1 mẫu thông tin!"); return; }
              copyText(s.text, `✓ Đã copy ${s.count} mục đã chọn!`);
            }
          }, "📋 Copy chọn"),
          el("button", {
            class: "jb-btn primary sm", type: "button",
            onclick: () => {
              const s = getSelectedTraitLines();
              if (!s.count) { toast("Hãy tick các mẫu muốn ghép thành Hồ sơ OC!"); return; }
              openOcProfileModal(null, s.text, s.pickedName);
            }
          }, "⬆️ Lưu thành OC")
        )
      );
      bd.append(bar);

      const renderCatGroup = (cat) => {
        const list = ocStudio.traits[cat.id] || [];
        const box = el("div", { class: "jb-oc-group" },
          el("div", { class: "jb-oc-ghd" },
            el("span", {}, `${cat.label}${list.length ? ` (${list.length})` : ""}`),
            el("div", { class: "jb-cmd-acts" },
              el("button", { class: "jb-btn sm", type: "button", onclick: () => openTraitModal(cat, null) }, "+ Thêm mẫu"),
              cat.custom ? el("button", {
                class: "jb-btn sm danger", type: "button", title: "Xoá phân loại này",
                onclick: () => {
                  if (!confirm(`Xoá phân loại “${cat.label}” và các mẫu bên trong?`)) return;
                  ocStudio.customCats = ocStudio.customCats.filter((x) => x.id !== cat.id);
                  delete ocStudio.traits[cat.id];
                  saveOcStudio(); renderCmdDrawer();
                }
              }, "✕") : null
            )
          )
        );
        if (!list.length) {
          box.append(el("div", { class: "jb-hint", style: "margin:0" }, "Chưa có mẫu nào."));
        } else {
          for (const item of list) {
            const cb = el("input", {
              type: "checkbox", checked: traitChecked.has(item.id),
              onchange: () => { cb.checked ? traitChecked.add(item.id) : traitChecked.delete(item.id); renderCmdDrawer(); }
            });
            box.append(el("div", { class: "jb-oc-item" },
              cb,
              el("label", { onclick: () => { cb.checked = !cb.checked; cb.dispatchEvent(new Event("change")); } },
                item.tag ? el("span", { class: "jb-oc-tag" }, item.tag) : null,
                item.value
              ),
              el("div", { class: "jb-cmd-acts" },
                el("button", { class: "jb-btn sm", type: "button", onclick: () => copyText(`- ${cat.label}: ${item.value}`, `✓ Đã copy ${cat.label}!`) }, "Copy"),
                el("button", { class: "jb-btn sm", type: "button", onclick: () => openTraitModal(cat, item) }, "✏️"),
                el("button", {
                  class: "jb-btn sm danger", type: "button",
                  onclick: () => {
                    ocStudio.traits[cat.id] = list.filter((x) => x.id !== item.id);
                    traitChecked.delete(item.id);
                    saveOcStudio(); renderCmdDrawer();
                  }
                }, "✕")
              )
            ));
          }
        }
        return box;
      };

      for (const c of OC_BASIC_CATS) bd.append(renderCatGroup(c));

      const moreFilled = OC_MORE_CATS.reduce((s, c) => s + ((ocStudio.traits[c.id] || []).length > 0 ? 1 : 0), 0);
      const moreBtn = el("button", {
        class: "jb-btn sm", type: "button", style: "margin:4px 0 8px",
        onclick: () => { ocShowMoreCats = !ocShowMoreCats; renderCmdDrawer(); }
      }, ocShowMoreCats ? "🔼 Thu gọn mục mở rộng" : `➕ Mở thêm (${moreFilled}/${OC_MORE_CATS.length} mục đã có mẫu)`);

      const addCatBtn = el("button", {
        class: "jb-btn sm", type: "button", style: "margin:4px 0 8px",
        onclick: () => {
          const name = prompt("Đặt tên phân loại mới (VD: Thú cưng, Rule OOC...):");
          if (!name || !name.trim()) return;
          ocStudio.customCats.push({ id: "cc-" + uid(), label: name.trim() });
          saveOcStudio(); renderCmdDrawer();
          toast(`✓ Đã thêm phân loại “${name.trim()}”!`);
        }
      }, "+ Thêm phân loại");

      bd.append(el("div", { class: "jb-seg" }, moreBtn, addCatBtn));
      if (ocShowMoreCats) {
        for (const c of OC_MORE_CATS) bd.append(renderCatGroup(c));
      }
      for (const c of ocStudio.customCats) bd.append(renderCatGroup({ id: c.id, label: c.label, ph: "", multi: true, custom: true }));
      return;
    }

    /* ----- MỤC 2: TỦ HỒ SƠ OC ĐÃ TẠO ----- */
    if (ocSubTab === "ocs") {
      if (!ocStudio.ocs.length) {
        bd.append(el("div", { class: "jb-oc-card", style: "text-align:center;padding:16px 12px" },
          el("p", { class: "jb-hint", style: "margin-bottom:10px" }, "Chưa có Hồ sơ OC nào — bạn có thể bấm “+ Tạo OC”, hoặc tick ghép ở mục “1. Thông tin lẻ”, hoặc đẩy từ mục “3. Paste ngoài” lên!"),
          el("button", { class: "jb-btn primary sm", type: "button", onclick: () => openOcProfileModal(null, "", "") }, "+ Tạo Hồ sơ OC")
        ));
        return;
      }
      for (const oc of ocStudio.ocs) {
        const copyBtn = el("button", {
          class: "jb-btn primary sm", type: "button",
          onclick: async () => { await copyText(oc.text, `✓ Đã copy OC: ${oc.title}`); copyBtn.textContent = "✓"; setTimeout(() => { copyBtn.textContent = "Copy"; }, 1000); }
        }, "Copy");
        bd.append(el("div", { class: "jb-oc-card" },
          el("div", { class: "jb-oc-card-hd" },
            el("div", { style: "display:flex;align-items:center;gap:7px;font-weight:700;font-size:13.5px;color:var(--jb-ink)" },
              oc.av ? el("img", { class: "jb-oc-av", src: oc.av, alt: "" }) : null,
              oc.title
            ),
            el("div", { class: "jb-cmd-acts" },
              el("button", {
                class: "jb-btn sm", type: "button", title: "Chủ động đổi Tên & Avt khung chat hiện tại theo OC này",
                onclick: () => {
                  const nm = oc.chatName || oc.title;
                  const patch = { u: nm };
                  if (oc.av) patch.uAv = oc.av;
                  setProfile(patch, false);
                  toast(oc.av ? `✓ Đã áp Tên “${nm}” & Avt vào chat này!` : `✓ Đã áp Tên “${nm}” vào chat này!`);
                }
              }, "👤 Áp Tên & Avt"),
              el("button", { class: "jb-btn sm", type: "button", title: "Chèn vào ô chat", onclick: () => { insertIntoPrompt(oc.text + "\n"); toast(`✓ Đã chèn OC: ${oc.title}`); } }, "↙"),
              copyBtn,
              el("button", { class: "jb-btn sm", type: "button", onclick: () => openOcProfileModal(oc) }, "✏️"),
              el("button", {
                class: "jb-btn sm danger", type: "button",
                onclick: () => {
                  if (!confirm(`Xoá Hồ sơ OC “${oc.title}”?`)) return;
                  ocStudio.ocs = ocStudio.ocs.filter((x) => x.id !== oc.id);
                  saveOcStudio(); renderCmdDrawer();
                }
              }, "✕")
            )
          ),
          el("div", { class: "jb-oc-body" }, oc.text)
        ));
      }
      return;
    }

    /* ----- MỤC 3: PASTE CẢ CỤM TỪ NGOÀI (LƯU NHÁP HOẶC ĐẨY LÊN HỒ SƠ OC) ----- */
    const pTitleInp = el("input", { class: "jb-inp", placeholder: "Tên gợi nhớ (tùy chọn, VD: Bản paste nhanh)..." });
    const pTextInp = el("textarea", { class: "jb-inp", rows: 4, placeholder: "Dán cả cụm thông tin từ Notes / Discord vào đây..." });
    bd.append(el("div", { class: "jb-oc-card" },
      pTitleInp,
      el("div", { style: "margin-top:6px" }, pTextInp),
      el("div", { class: "jb-seg", style: "margin-top:8px;justify-content:flex-end" },
        el("button", {
          class: "jb-btn sm", type: "button",
          onclick: () => {
            const t = pTextInp.value.trim(); if (!t) { toast("Chưa dán nội dung!"); return; }
            insertIntoPrompt(t + "\n"); toast("✓ Đã chèn vào ô chat!");
          }
        }, "↙ Chèn luôn"),
        el("button", {
          class: "jb-btn sm", type: "button",
          onclick: () => {
            const t = pTextInp.value.trim(); if (!t) { toast("Chưa dán nội dung!"); return; }
            ocStudio.pastes.unshift({ id: uid(), title: pTitleInp.value.trim() || "Bản paste ngoài", text: t });
            saveOcStudio(); renderCmdDrawer();
            toast("✓ Đã lưu nháp ở mục Paste ngoài!");
          }
        }, "💾 Lưu nháp tại đây"),
        el("button", {
          class: "jb-btn primary sm", type: "button",
          onclick: () => {
            const t = pTextInp.value.trim(); if (!t) { toast("Chưa dán nội dung!"); return; }
            openOcProfileModal(null, t, pTitleInp.value.trim());
          }
        }, "⬆️ Tạo thành Hồ sơ OC")
      )
    ));

    if (ocStudio.pastes.length) {
      for (const p of ocStudio.pastes) {
        const cBtn = el("button", {
          class: "jb-btn primary sm", type: "button",
          onclick: async () => { await copyText(p.text, `✓ Đã copy: ${p.title}`); cBtn.textContent = "✓"; setTimeout(() => { cBtn.textContent = "Copy"; }, 1000); }
        }, "Copy");
        bd.append(el("div", { class: "jb-oc-card" },
          el("div", { class: "jb-oc-card-hd" },
            el("b", { style: "font-size:13px;color:var(--jb-ink)" }, p.title),
            el("div", { class: "jb-cmd-acts" },
              el("button", { class: "jb-btn sm", type: "button", title: "Chèn vào ô chat", onclick: () => { insertIntoPrompt(p.text + "\n"); toast(`✓ Đã chèn: ${p.title}`); } }, "↙"),
              cBtn,
              el("button", { class: "jb-btn sm", type: "button", title: "Đẩy bản này lên thành Hồ sơ OC", onclick: () => openOcProfileModal(null, p.text, p.title) }, "⬆️ Lên OC"),
              el("button", {
                class: "jb-btn sm danger", type: "button",
                onclick: () => { ocStudio.pastes = ocStudio.pastes.filter((x) => x.id !== p.id); saveOcStudio(); renderCmdDrawer(); }
              }, "✕")
            )
          ),
          el("div", { class: "jb-oc-body" }, p.text)
        ));
      }
    }
  }

  function clampPanelPos(panel, x, y) {
    const pw = panel.offsetWidth || 312;
    const ph = panel.offsetHeight || 280;
    return {
      x: clamp(Math.round(x), 8, Math.max(8, window.innerWidth - pw - 8)),
      y: clamp(Math.round(y), 8, Math.max(8, window.innerHeight - ph - 8))
    };
  }

  function applySavedPos(panel, posKey, fallbackFn) {
    const saved = Store.get(posKey, null);
    if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
      const p = clampPanelPos(panel, saved.x, saved.y);
      panel.style.left = p.x + "px";
      panel.style.top = p.y + "px";
      panel.style.bottom = "auto";
      return true;
    }
    if (fallbackFn) fallbackFn();
    return false;
  }

  function enablePanelDrag(panel, handle, posKey) {
    if (!handle || handle.__jbDragBound) return;
    handle.__jbDragBound = true;
    handle.style.cursor = "grab";
    handle.style.touchAction = "none";
    handle.style.userSelect = "none";
    let d = null;
    handle.addEventListener("pointerdown", (e) => {
      if (e.target && e.target.closest("button, input, select, a")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const r = panel.getBoundingClientRect();
      d = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: r.left, y0: r.top };
      handle.style.cursor = "grabbing";
      try { handle.setPointerCapture(e.pointerId); } catch {}
      e.preventDefault();
    });
    handle.addEventListener("pointermove", (e) => {
      if (!d || e.pointerId !== d.id) return;
      const p = clampPanelPos(panel, d.x0 + (e.clientX - d.sx), d.y0 + (e.clientY - d.sy));
      panel.style.left = p.x + "px";
      panel.style.top = p.y + "px";
      panel.style.bottom = "auto";
    });
    const end = (e) => {
      if (!d || e.pointerId !== d.id) return;
      d = null;
      handle.style.cursor = "grab";
      try { handle.releasePointerCapture(e.pointerId); } catch {}
      const r = panel.getBoundingClientRect();
      Store.set(posKey, { x: Math.round(r.left), y: Math.round(r.top) });
    };
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }

  let drawerEl = null, activeDrawer = null, kaoCat = "all", kaoSearch = "", cmdSearch = "";
  function ensureDrawer() { if (drawerEl) return drawerEl; drawerEl = el("div", { class: "jb-drawer", "data-jb": "1" }); document.body.append(drawerEl); return drawerEl; }
  function closeDrawer() { if (!drawerEl) return; drawerEl.classList.remove("is-open"); activeDrawer = null; }
  function openDrawer(kind) {
    closeFabMenu();
    const d = ensureDrawer();
    if (activeDrawer === kind && d.classList.contains("is-open")) { closeDrawer(); return; }
    activeDrawer = kind;
    if (kind === "cmds") {
      d.classList.remove("is-kao-float");
      d.style.left = ""; d.style.top = ""; d.style.bottom = "";
      renderCmdDrawer();
      if (cfg.cmdTab === "ga" && !gaCmds.length) syncSheet("ga", true);
    } else {
      d.classList.add("is-kao-float");
      renderKaoDrawer();
      applySavedPos(d, "jb:kaoPopPos", () => {
        const p = clampPanelPos(d, (window.innerWidth - 356) / 2, (window.innerHeight - 330) / 2);
        d.style.left = p.x + "px"; d.style.top = p.y + "px"; d.style.bottom = "auto";
      });
    }
    requestAnimationFrame(() => d.classList.add("is-open"));
  }

  function renderCmdDrawer() {
    const d = ensureDrawer(), bd = el("div", { class: "jb-drawer-bd" });
    const tabBar = el("div", { class: "jb-tabs", style: "padding:0 0 8px" },
      el("button", { class: "jb-tab" + (cfg.cmdTab === "ga" ? " is-on" : ""), onclick: () => { cfg.cmdTab = "ga"; saveCfg(); renderCmdDrawer(); } }, `🐤 Lệnh của Gà (${gaCmds.length})`),
      el("button", { class: "jb-tab" + (cfg.cmdTab === "user" ? " is-on" : ""), onclick: () => { cfg.cmdTab = "user"; saveCfg(); renderCmdDrawer(); } }, `📁 Lệnh riêng (${userCmds.length})`),
      el("button", { class: "jb-tab" + (cfg.cmdTab === "oc" ? " is-on" : ""), onclick: () => { cfg.cmdTab = "oc"; saveCfg(); renderCmdDrawer(); } }, `🪪 Hồ sơ OC (${ocStudio.ocs.length})`)
    );
    bd.append(tabBar);

    if (cfg.cmdTab === "oc") {
      renderOcWorkspace(bd);
    } else {
      const listWrap = el("div", {});
      const searchInp = el("input", { class: "jb-search", type: "search", placeholder: "Tìm tên lệnh…", value: cmdSearch, oninput: (e) => { cmdSearch = e.target.value; fillList(); } });
      const curList = () => cfg.cmdTab === "ga" ? gaCmds : userCmds;

      const fillList = () => {
        listWrap.replaceChildren();
        const q = cmdSearch.trim().toLowerCase();
        const filtered = curList().filter((c) => !q || c.name.toLowerCase().includes(q) || c.text.toLowerCase().includes(q));
        if (!filtered.length) {
          listWrap.append(el("p", { class: "jb-hint", style: "text-align:center;padding:18px 0" },
            cfg.cmdTab === "ga" ? "Đang trống — bấm “🔄 Đồng bộ” để tải kho Lệnh của Gà!" : "Chưa có lệnh riêng — dán link Google Sheets 2 cột hoặc bấm “+ Thêm”!"));
          return;
        }
    for (const item of filtered) {
          const copyBtn = el("button", {
            class: "jb-btn primary sm", type: "button",
            onclick: async () => { await copyText(item.text, `✓ Đã copy: ${item.name}`); copyBtn.textContent = "✓ Đã copy"; setTimeout(() => { copyBtn.textContent = "Copy"; }, 1100); }
          }, "Copy");
          const insBtn = el("button", { class: "jb-btn sm", type: "button", title: "Chèn vào ô chat", onclick: () => { insertIntoPrompt(item.text + "\n"); toast(`✓ Đã chèn: ${item.name}`); } }, "↙");
          const editBtn = cfg.cmdTab === "user" ? el("button", {
            class: "jb-btn sm", type: "button", title: "Sửa lệnh này",
            onclick: () => {
              const n = prompt("Sửa tên lệnh:", item.name);
              if (n === null || !n.trim()) return;
              const t = prompt("Sửa nội dung lệnh:", item.text);
              if (t === null || !t.trim()) return;
              item.name = n.trim(); item.text = t.trim();
              Store.set("jb:userCmds", userCmds);
              renderCmdDrawer();
              toast("✓ Đã cập nhật lệnh!");
            }
          }, "✏️") : null;
          const delBtn = cfg.cmdTab === "user" ? el("button", {
            class: "jb-btn sm danger", type: "button", title: "Xoá lệnh này",
            onclick: () => {
              if (!confirm(`Xoá lệnh “${item.name}”?`)) return;
              const idx = userCmds.indexOf(item);
              if (idx >= 0) userCmds.splice(idx, 1);
              Store.set("jb:userCmds", userCmds);
              renderCmdDrawer();
              toast(`🗑️ Đã xoá lệnh “${item.name}”`);
            }
          }, "✕") : null;
          listWrap.append(el("div", { class: "jb-cmd-row" },
            el("div", { class: "jb-cmd-info", onclick: () => toast(item.text.slice(0, 150) + (item.text.length > 150 ? "…" : ""), 4200) },
              el("div", { class: "jb-cmd-name" }, item.name),
              el("div", { class: "jb-cmd-prev" }, item.text.replace(/\s+/g, " "))
            ),
            el("div", { class: "jb-cmd-acts" }, insBtn, copyBtn, editBtn, delBtn)
          ));
        }
      };

      if (cfg.cmdTab === "user") {
        const uInp = el("input", { class: "jb-inp", placeholder: "Dán link Google Sheets 2 cột (A: Tên | B: Nội dung)…", value: cfg.userSheetUrl || "", onchange: () => { cfg.userSheetUrl = uInp.value.trim(); saveCfg(); } });
        bd.append(el("div", { style: "display:flex;gap:6px;margin-bottom:8px" }, uInp, el("button", { class: "jb-btn primary sm", style: "flex:none", onclick: () => { cfg.userSheetUrl = uInp.value.trim(); saveCfg(); syncSheet("user", false); } }, "🔄 Tải")));
      }
      bd.append(searchInp, listWrap); fillList();
    }

    d.replaceChildren(
      el("div", { class: "jb-drawer-hd" },
        el("b", {}, cfg.cmdTab === "oc" ? "🪪 Hồ sơ OC" : "⚡ Kho Lệnh RP"),
        el("div", { class: "jb-drawer-tools" },
               cfg.cmdTab === "oc" ? el("button", { class: "jb-btn primary sm", onclick: () => openOcProfileModal(null, "", "") }, "+ Tạo OC") : null,
          cfg.cmdTab !== "oc" ? el("button", { class: "jb-btn sm", onclick: () => syncSheet(cfg.cmdTab, false) }, "🔄 Đồng bộ") : null,
          cfg.cmdTab === "user" ? el("button", { class: "jb-btn sm", onclick: () => { const name = prompt("Tên lệnh:"); if (!name) return; const text = prompt("Nội dung lệnh:"); if (!text) return; userCmds.unshift({ name: name.trim(), text: text.trim() }); Store.set("jb:userCmds", userCmds); renderCmdDrawer(); } }, "+ Thêm") : null,
          el("button", { class: "jb-btn sm", onclick: closeDrawer }, "✕")
        )
      ), bd
    );
  }

  let kaoDelMode = false;
  function renderKaoDrawer() {
    const d = ensureDrawer(), bd = el("div", { class: "jb-drawer-bd" });
    if (!myKao.length) kaoDelMode = false;
    const searchInp = el("input", { class: "jb-search", type: "search", placeholder: "Tìm kaomoji / divider…", value: kaoSearch, oninput: (e) => { kaoSearch = e.target.value; fillGrid(); } });
    const catsWrap = el("div", { class: "jb-cats" }), gridWrap = el("div", { class: "jb-kgrid" });
    const allItems = () => [...myKao.map((k, idx) => ["mine", k, k.includes("\n") || k.length > 16, idx]), ...BUILTIN_KAO];

    const fillCats = () => {
      catsWrap.replaceChildren();
      const items = allItems();
      const mk = (id, label, dot, cnt) => el("button", {
        class: "jb-cat" + (kaoCat === id ? " is-sel" : ""), type: "button",
        onclick: () => { kaoCat = id; if (id !== "mine" && id !== "all") kaoDelMode = false; renderKaoDrawer(); }
      }, dot ? el("i", { style: `background:${dot}` }) : null, label, el("em", {}, String(cnt)));
      catsWrap.append(mk("all", "Tất cả", null, items.length));
      for (const c of KAOMOJI_CATS) { const cnt = items.filter((x) => x[0] === c.id).length; if (c.id === "mine" && !cnt) continue; catsWrap.append(mk(c.id, c.label, c.dot, cnt)); }
    };
    const fillGrid = () => {
      gridWrap.replaceChildren();
      const q = kaoSearch.trim().toLowerCase(), kwMap = Object.fromEntries(KAOMOJI_CATS.map((c) => [c.id, c.kw + " " + c.label.toLowerCase()]));
      const items = allItems().filter(([cat, k]) => (kaoCat === "all" || cat === kaoCat) && (!q || k.toLowerCase().includes(q) || (kwMap[cat] || "").includes(q)));
      if (!items.length) { gridWrap.append(el("p", { class: "jb-hint", style: "grid-column:1/-1;text-align:center;padding:16px 0" }, "Không thấy mẫu nào khớp!")); return; }
      for (const [cat, k, wide, mineIdx] of items) {
        const isDel = kaoDelMode && cat === "mine";
        gridWrap.append(el("button", {
          class: "jb-kitem" + (wide ? " is-wide" : ""), type: "button",
          style: isDel ? "border-color:rgba(239,68,68,.65);color:#ef4444" : "",
          onmousedown: (e) => e.preventDefault(),
          onclick: () => {
            if (isDel) {
              myKao.splice(mineIdx, 1);
              Store.set("jb:myKao2", myKao);
              if (!myKao.length) { kaoDelMode = false; if (kaoCat === "mine") kaoCat = "all"; }
              renderKaoDrawer();
              toast("🗑️ Đã xoá mẫu Kaomoji!");
              return;
            }
            if (kaoDelMode) { toast("Chỉ xoá được các mẫu tự thêm trong mục ⭐ Của tôi!"); return; }
            cfg.kaoMode === "insert" ? (insertIntoPrompt(k), toast("✓ Đã chèn!")) : copyText(k, "✓ Đã copy!");
          }
        }, (isDel ? "✕ " : "") + k));
      }
    };
    fillCats(); fillGrid(); bd.append(searchInp, catsWrap, gridWrap);
    const modeBtn = el("button", { class: "jb-btn sm primary", type: "button", onclick: () => { cfg.kaoMode = cfg.kaoMode === "copy" ? "insert" : "copy"; saveCfg(); modeBtn.textContent = cfg.kaoMode === "copy" ? "📋 Copy" : "↙ Chèn"; } }, cfg.kaoMode === "copy" ? "📋 Copy" : "↙ Chèn");
    const kHd = el("div", { class: "jb-drawer-hd" },
      el("b", {}, "⠿ ʕ•ᴥ•ʔ Kaomoji"),
      el("div", { class: "jb-drawer-tools" },
        modeBtn,
        el("button", { class: "jb-btn sm", onclick: () => { const k = prompt("Dán Kaomoji / Divider riêng:"); if (!k || !k.trim()) return; myKao.unshift(k.trim()); Store.set("jb:myKao2", myKao); kaoCat = "mine"; kaoDelMode = false; renderKaoDrawer(); } }, "+ Thêm"),
        myKao.length ? el("button", {
          class: "jb-btn sm" + (kaoDelMode ? " danger" : ""), type: "button", title: "Xoá Kaomoji đã thêm",
          onclick: () => { kaoDelMode = !kaoDelMode; if (kaoDelMode) kaoCat = "mine"; renderKaoDrawer(); }
        }, kaoDelMode ? "Xong" : "🗑️") : null,
        el("button", { class: "jb-btn sm", onclick: closeDrawer }, "✕")
      )
    );
    d.replaceChildren(kHd, bd);
    enablePanelDrag(d, kHd, "jb:kaoPopPos");
  }

  /* ======================== 14. TẠO ẢNH QUOTE ======================== */
  let quotePopBtn = null, lastSelText = "";

  function setupQuoteSelection() {
    quotePopBtn = el("button", { id: "jb-quote-pop", type: "button", "data-jb": "1", onmousedown: (e) => e.preventDefault(), onclick: () => { const t = lastSelText; quotePopBtn.classList.remove("is-show"); if (t) openQuoteStudio(t); } }, "✨ Tạo ảnh Quote");
    document.body.append(quotePopBtn);
    const checkSel = () => {
      const sel = window.getSelection && window.getSelection();
      if (!sel || sel.isCollapsed) { quotePopBtn.classList.remove("is-show"); return; }
      const txt = sel.toString().trim();
      if (txt.length < 4) { quotePopBtn.classList.remove("is-show"); return; }
      const anchorEl = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
      if (!anchorEl || !anchorEl.closest(SEL.turn) || anchorEl.closest("[data-jb]")) { quotePopBtn.classList.remove("is-show"); return; }
      lastSelText = txt;
      try {
        const r = sel.getRangeAt(0).getBoundingClientRect();
        quotePopBtn.style.left = clamp(r.left + r.width / 2 - 64, 12, window.innerWidth - 150) + "px";
        quotePopBtn.style.top = clamp(r.top - 42, 12, window.innerHeight - 60) + "px";
        quotePopBtn.classList.add("is-show");
      } catch {}
    };
    let selTimer = 0;
    const schedSel = (ms) => {
      const ae = document.activeElement;
      if (ae && (ae.tagName === "TEXTAREA" || ae.tagName === "INPUT" || ae.isContentEditable)) return;
      clearTimeout(selTimer);
      selTimer = setTimeout(checkSel, ms);
    };
    document.addEventListener("selectionchange", () => schedSel(180));
    document.addEventListener("pointerup", () => schedSel(140));
  }

  function openQuoteStudio(initialText = "") {
    closeDrawer(); closeFabMenu();
    const prof = getProfile();
    const Q_STYLES = {
      auto:  { label: "Theo theme" },
      pink:  { label: "🌸 Hồng kem",  bg: ["#FFE0EC", "#FFF3CA", "#FFD7E5"], card: "rgba(255,252,248,0.92)", border: "rgba(238,168,190,0.7)", text: "#452F2B", accent: "#D9487B", muted: "#95716A" },
      night: { label: "🌙 Đêm xanh",  bg: ["#071228", "#112248", "#08142C"], card: "rgba(13,25,50,0.88)",    border: "rgba(124,184,255,0.45)", text: "#EDF4FF", accent: "#FFD470", muted: "#99B2D8" },
      green: { label: "🐍 Lục bảo",   bg: ["#050E0A", "#0C2118", "#06120D"], card: "rgba(11,29,22,0.9)",     border: "rgba(86,196,142,0.48)",  text: "#DFEFE6", accent: "#6EE7B7", muted: "#87A897" },
      dark:  { label: "🖤 Đen ngầu",  bg: ["#0B0B0F", "#171720", "#0E0E14"], card: "rgba(24,24,32,0.92)",    border: "rgba(255,255,255,0.16)", text: "#F4F4F6", accent: "#F472B6", muted: "#9CA3AF" },
      paper: { label: "🤍 Giấy sách", bg: ["#F5EFE6", "#EFE7DA", "#F7F2EA"], card: "rgba(255,253,249,0.96)", border: "rgba(180,160,138,0.5)",  text: "#2F2621", accent: "#A8553D", muted: "#8C7B6E" }
    };

    const getBaseStyle = (id) => {
      if (id !== "auto") return Q_STYLES[id];
      if (cfg.theme === "ga-light") return Q_STYLES.pink;
      if (cfg.theme === "xi-xi") return Q_STYLES.green;
      return Q_STYLES.night;
    };

    let qText = initialText || "“Hãy dán hoặc bôi đen một câu thoại tâm đắc để tạo ảnh Quote xinh nhé!”";
    let qAuthor = prof.a || "Nhân vật", qSub = "Joylibees", qRatio = "fit", qStyle = "auto";
    let qFont = cfg.font, qSize = qText.length > 260 ? 23 : 27, qAlign = "left", qHlMode = "text";
    let qTxtCol = "", qAccCol = "", curCanvas = null;

    const previewWrap = el("div", { style: "text-align:center" });
    const txtArea = el("textarea", { class: "jb-inp", rows: 4, oninput: () => { qText = txtArea.value; draw(); } }, qText);
    txtArea.value = qText;
    const authorInp = el("input", { class: "jb-inp", value: qAuthor, placeholder: "Tên nhân vật", oninput: () => { qAuthor = authorInp.value; draw(); } });
    const subInp = el("input", { class: "jb-inp", value: qSub, placeholder: "Chữ ký nhỏ", oninput: () => { qSub = subInp.value; draw(); } });

    const tokenizePara = (para) => {
      const runs = [], rx = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|"[^"\n]+"|“[^”\n]+”|「[^」\n]+」)/g;
      let last = 0, m;
      while ((m = rx.exec(para))) {
        if (m.index > last) runs.push({ text: para.slice(last, m.index), bold: false, italic: false, accent: false });
        const tok = m[0];
        if (tok.startsWith("**")) runs.push({ text: tok.slice(2, -2), bold: true, italic: false, accent: qHlMode !== "none" });
        else if (tok.startsWith("*")) runs.push({ text: tok.slice(1, -1), bold: false, italic: true, accent: false });
        else runs.push({ text: tok, bold: qHlMode !== "none", italic: false, accent: qHlMode !== "none" });
        last = m.index + tok.length;
      }
      if (last < para.length) runs.push({ text: para.slice(last), bold: false, italic: false, accent: false });
      return runs;
    };

    const wrapRichLines = (ctx, text, maxW, fs, fontStack) => {
      const out = [];
      const setF = (r) => { ctx.font = `${r.italic ? "italic " : ""}${r.bold ? "700 " : "500 "}${fs}px ${fontStack}`; };
      for (const para of text.replace(/\r/g, "").split("\n")) {
        if (!para.trim()) { out.push([]); continue; }
        const runs = tokenizePara(para);
        let line = [], lineW = 0;
        for (const r of runs) {
          setF(r);
          for (const part of r.text.split(/(\s+)/)) {
            if (!part) continue;
            const isSp = /^\s+$/.test(part);
            if (isSp && !line.length) continue;
            const w = ctx.measureText(part).width;
            if (lineW + w > maxW && line.length && !isSp) {
              while (line.length && /^\s+$/.test(line[line.length - 1].text)) line.pop();
              out.push(line);
              line = []; lineW = 0;
            }
            line.push({ text: part, bold: r.bold, italic: r.italic, accent: r.accent, w });
            lineW += w;
          }
        }
        while (line.length && /^\s+$/.test(line[line.length - 1].text)) line.pop();
        if (line.length) out.push(line);
      }
      return out;
    };

    const draw = () => {
      const st = getBaseStyle(qStyle);
      const txtCol = qTxtCol || st.text;
      const accCol = qAccCol || st.accent;
      const fontObj = loadFont(qFont);
      const fontStack = fontObj.stack;
      const W = 720, pad = 64, cardPad = 48, bodyW = W - (pad + cardPad) * 2;
      const fs = qSize, lh = Math.round(fs * 1.62);

      const tmp = document.createElement("canvas").getContext("2d");
      const lines = wrapRichLines(tmp, qText.trim() || "…", bodyW, fs, fontStack);
      const contentH = Math.max(120, lines.length * lh);
      let H = pad * 2 + cardPad * 2 + 120 + contentH;
      if (qRatio === "1:1") H = Math.max(W, H);
      if (qRatio === "9:16") H = Math.max(Math.round(W * 16 / 9), H);

      const S = 2, cv = document.createElement("canvas");
      cv.width = W * S; cv.height = H * S; cv.className = "jb-quote-cv";
      const ctx = cv.getContext("2d"); ctx.scale(S, S);

      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, st.bg[0]); g.addColorStop(0.5, st.bg[1]); g.addColorStop(1, st.bg[2]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      const cardH = Math.min(H - pad * 2, contentH + cardPad * 2 + 125), cardY = (H - cardH) / 2, cardX = pad, cardW = W - pad * 2;
      const rRect = (x, y, w, h, rad) => { ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath(); };
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.22)"; ctx.shadowBlur = 32; ctx.shadowOffsetY = 12;
      rRect(cardX, cardY, cardW, cardH, 28);
      ctx.fillStyle = st.card; ctx.fill(); ctx.restore();
      rRect(cardX, cardY, cardW, cardH, 28); ctx.strokeStyle = st.border; ctx.lineWidth = 2; ctx.stroke();

      ctx.font = "700 62px Georgia, serif"; ctx.fillStyle = accCol; ctx.globalAlpha = 0.72;
      ctx.textAlign = qAlign === "center" ? "center" : "left";
      ctx.fillText("❝", qAlign === "center" ? W / 2 : cardX + cardPad - 8, cardY + cardPad + 36);
      ctx.globalAlpha = 1; ctx.textAlign = "left";

      let ty = cardY + cardPad + 72;
      for (const line of lines) {
        const lineW = line.reduce((s, seg) => s + seg.w, 0);
        let x = qAlign === "center" ? cardX + cardPad + (bodyW - lineW) / 2 : cardX + cardPad;
        for (const seg of line) {
          ctx.font = `${seg.italic ? "italic " : ""}${seg.bold ? "700 " : "500 "}${fs}px ${fontStack}`;
          if (seg.accent && qHlMode === "mark" && seg.text.trim()) {
            ctx.save(); ctx.fillStyle = accCol; ctx.globalAlpha = 0.22;
            rRect(x - 3, ty - fs * 0.86, seg.w + 6, fs * 1.18, 6); ctx.fill(); ctx.restore();
          }
          ctx.fillStyle = (seg.accent && qHlMode !== "none") ? accCol : txtCol;
          ctx.fillText(seg.text, x, ty);
          x += seg.w;
        }
        ty += lh;
      }

      const footY = cardY + cardH - 34;
      ctx.textAlign = qAlign === "center" ? "center" : "left";
      const fx = qAlign === "center" ? W / 2 : cardX + cardPad;
      ctx.font = `700 18px ${fontStack}`; ctx.fillStyle = accCol;
      ctx.fillText("— " + (qAuthor.trim() || "Nhân vật"), fx, footY - 14);
      if (qSub.trim()) { ctx.font = `500 13px ${fontStack}`; ctx.fillStyle = st.muted; ctx.fillText(qSub.trim(), fx, footY + 8); }

      curCanvas = cv; previewWrap.replaceChildren(cv);
    };

    const mkSeg = (items, getCur, onPick) => {
      const box = el("div", { class: "jb-seg" });
      for (const [id, lbl] of items) {
        const b = el("button", {
          class: "jb-btn sm" + (getCur() === id ? " is-on" : ""), type: "button",
          onclick: () => { onPick(id); $$(".jb-btn", box).forEach((x) => x.classList.remove("is-on")); b.classList.add("is-on"); draw(); }
        }, lbl);
        box.append(b);
      }
      return box;
    };

    const fontSel = el("select", {
      class: "jb-inp",
      onchange: () => {
        qFont = fontSel.value;
        const f = loadFont(qFont);
        draw();
        if (document.fonts && document.fonts.load) document.fonts.load(`500 ${qSize}px ${f.stack}`).then(draw);
        setTimeout(draw, 450);
      }
    }, ...FONTS.map((f) => el("option", { value: f.id, selected: qFont === f.id }, f.name)));

    const txtColInp = el("input", { type: "color", class: "jb-color", value: getBaseStyle(qStyle).text, oninput: () => { qTxtCol = txtColInp.value; draw(); } });
    const accColInp = el("input", { type: "color", class: "jb-color", value: getBaseStyle(qStyle).accent, oninput: () => { qAccCol = accColInp.value; draw(); } });

    const syncDefCols = () => {
      const st = getBaseStyle(qStyle);
      if (!qTxtCol) txtColInp.value = st.text;
      if (!qAccCol) accColInp.value = st.accent;
    };

    openModal("✨ Tạo ảnh Quote", el("div", {},
      previewWrap,
      el("div", { class: "jb-box" },
        el("div", { class: "jb-row" }, el("span", {}, "Tỷ lệ ảnh:"), mkSeg([["fit", "Vừa chữ"], ["1:1", "Vuông 1:1"], ["9:16", "Story 9:16"]], () => qRatio, (v) => { qRatio = v; })),
        el("div", { style: "margin-top:6px" },
          el("div", { class: "jb-hint", style: "margin-bottom:5px" }, "Màu nền Quote:"),
          mkSeg(Object.entries(Q_STYLES).map(([k, v]) => [k, v.label]), () => qStyle, (v) => { qStyle = v; qTxtCol = ""; qAccCol = ""; syncDefCols(); })
        ),
        el("div", { style: "margin-top:8px" }, el("div", { class: "jb-hint", style: "margin-bottom:4px" }, "Font chữ Quote:"), fontSel),
        makeSmoothSlider("Cỡ chữ Quote (px)", 18, 36, 1, () => qSize, (v) => { qSize = v; draw(); }, (v) => { qSize = v; draw(); }),
        el("div", { class: "jb-row" }, el("span", {}, "Căn lề:"), mkSeg([["left", "⬅ Trái"], ["center", "⬌ Giữa"]], () => qAlign, (v) => { qAlign = v; })),
        el("div", { class: "jb-row" }, el("span", {}, "Nhấn thoại & **đậm**:"), mkSeg([["none", "Không"], ["text", "Nhấn màu chữ"], ["mark", "Tô nền sáng"]], () => qHlMode, (v) => { qHlMode = v; })),
        el("div", { class: "jb-row" },
          el("span", {}, "Màu chữ / Màu nhấn:"),
          el("div", { style: "display:flex;align-items:center;gap:6px" },
            txtColInp, accColInp,
            el("button", { class: "jb-btn sm", type: "button", title: "Về màu mặc định", onclick: () => { qTxtCol = ""; qAccCol = ""; syncDefCols(); draw(); } }, "↩")
          )
        ),
        el("div", { class: "jb-grid2", style: "margin-top:6px" },
          el("div", {}, el("div", { class: "jb-hint" }, "Tên nhân vật:"), authorInp),
          el("div", {}, el("div", { class: "jb-hint" }, "Chữ ký nhỏ:"), subInp)
        ),
        el("div", { style: "margin-top:8px" }, el("div", { class: "jb-hint" }, "Nội dung (dùng \"thoại\", **in đậm**, *in nghiêng* để nhấn đẹp):"), txtArea)
      ),
      el("div", { style: "display:flex;justify-content:flex-end;gap:8px" },
        el("button", { class: "jb-btn", onclick: async () => { if (!curCanvas) return; try { const b = await new Promise((r) => curCanvas.toBlob(r, "image/png")); await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); toast("✓ Đã chép ảnh Quote!"); } catch { toast("Hãy bấm Tải PNG nhé!"); } } }, "📋 Chép ảnh"),
        el("button", { class: "jb-btn primary", onclick: () => { if (!curCanvas) return; curCanvas.toBlob((b) => { if (!b) return; const u = URL.createObjectURL(b), a = el("a", { href: u, download: `joylibees-quote-${Date.now()}.png` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast("📥 Đã tải ảnh Quote PNG!"); }, "image/png"); } }, "📥 Tải ảnh PNG")
      )
    ));
    draw();
  }

  /* ======================== 15. 📺 PiP SÁNG ĐÈN TRẠNG THÁI ======================== */
  let pipCanvas = null, pipVideo = null, pipTimer = 0, pipGenStart = 0, pipPrimed = false;

  function isPiPActive() {
    return !!(document.pictureInPictureElement || (pipVideo && pipVideo.webkitPresentationMode === "picture-in-picture"));
  }
  function updatePiPButtons() {
    const on = isPiPActive();
    const wantTxt = on ? "📺 PiP ●" : "📺 PiP";
    $$(".jb-pip-btn").forEach((b) => {
      if (b.classList.contains("is-pip-on") !== on) b.classList.toggle("is-pip-on", on);
      if (b.classList.contains("jb-sym-btn") && b.textContent !== wantTxt) b.textContent = wantTxt;
    });
  }
   /* 🐤 PiP GÀ CON ĐUỔI TRÁI TIM (chỉ chạy hình khi PiP đang mở) */
  const pg = { gen: false, start: 0, seen: 0, count: 0, took: 0, party: 0, chk: 0, paint: 0, timer: 0, worker: null, tried: false };

  function pgHeart(c, x, y, s, col, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    c.beginPath(); c.moveTo(0, 9);
    c.bezierCurveTo(-14, -1, -9, -12, 0, -5); c.bezierCurveTo(9, -12, 14, -1, 0, 9);
    c.fillStyle = col; c.fill();
    c.beginPath(); c.arc(-4.5, -4, 1.7, 0, 7); c.fillStyle = "rgba(255,255,255,.75)"; c.fill();
    c.restore();
  }

  // mood: run = chạy, hug = ôm tim, nap = ngủ
  function pgChick(c, x, y, mood, ph) {
    const run = mood === "run", nap = mood === "nap", hop = run ? Math.abs(Math.sin(ph)) * 7 : (mood === "hug" ? Math.abs(Math.sin(ph)) * 5 : 0);
    const line = "#C98512";
    c.save(); c.translate(x, y);
    c.beginPath(); c.ellipse(0, 2, 24 - hop, 4, 0, 0, 7); c.fillStyle = "rgba(0,0,0,.16)"; c.fill();
    c.translate(0, -hop + (nap ? 6 : 0));
    c.lineCap = "round"; c.lineJoin = "round";
    if (!nap) {
      c.strokeStyle = "#F08A24"; c.lineWidth = 3.5;
      for (const sd of [-1, 1]) {
        const sw = run ? Math.sin(ph + (sd > 0 ? Math.PI : 0)) * 9 : 0;
        c.beginPath(); c.moveTo(sd * 6, -12); c.lineTo(sd * 6 + sw, -1); c.lineTo(sd * 6 + sw + 6, -1); c.stroke();
      }
    }
    if (run) c.rotate(0.12);
    c.fillStyle = "#FFD84D"; c.strokeStyle = line; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-21, -28); c.lineTo(-34, -38); c.lineTo(-25, -20); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, -30, 25, nap ? 21 : 23, 0, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-3, -52); c.quadraticCurveTo(-7, -62, 1, -61); c.moveTo(0, -52); c.quadraticCurveTo(4, -62, 9, -58); c.stroke();
    c.save(); c.translate(-8, -28); c.rotate(run ? -0.5 + Math.sin(ph * 2) * 0.55 : (nap ? 0.1 : -0.25));
    c.beginPath(); c.ellipse(-3, 3, 11, 7, 0.3, 0, 7); c.fillStyle = "#FFC21F"; c.fill(); c.stroke(); c.restore();
    c.fillStyle = "#3A2A1E"; c.strokeStyle = "#3A2A1E"; c.lineWidth = 2.6;
    if (run) {
      c.beginPath(); c.arc(11, -36, 3.8, 0, 7); c.fill();
      c.beginPath(); c.arc(12.3, -37.4, 1.3, 0, 7); c.fillStyle = "#fff"; c.fill();
    } else {
      const up = nap ? 1 : -1;
      for (const ex of [4, 16]) { c.beginPath(); c.moveTo(ex - 4, -36); c.quadraticCurveTo(ex, -36 + up * 5, ex + 4, -36); c.stroke(); }
    }
    c.beginPath(); c.ellipse(run ? 7 : 1, -27, 4.5, 2.8, 0, 0, 7); c.fillStyle = "rgba(255,110,130,.6)"; c.fill();
    const bx = run ? 23 : 10, by = run ? -33 : -29;
    c.beginPath(); c.moveTo(bx - 3, by - 4); c.lineTo(bx + 9, by); c.lineTo(bx - 3, by + 4); c.closePath();
    c.fillStyle = "#F08A24"; c.fill();
    c.restore();
  }

  function pgPaint() {
    if (!pipCanvas) return;
    const now = Date.now(), t = now / 1000, W = 320, H = 180, G = 142;
    pg.paint = now;
    const c = pipCanvas.getContext("2d");
    const pal = typeof getUiPalette === "function" ? getUiPalette() : getCurrentPalette();
    const pink = "#F2557F", party = now < pg.party;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    c.fillStyle = pal.bg; c.fillRect(0, 0, W, H);
    if (party && Math.floor(now / 300) % 2 === 0) { c.fillStyle = "rgba(242,85,127,.20)"; c.fillRect(0, 0, W, H); }

    // Trời: ban đêm có sao, ban ngày có mây
    const drift = pg.gen ? t * 14 : 0;
    c.fillStyle = pal.dark ? "rgba(255,240,190,.75)" : "rgba(242,140,170,.20)";
    for (let i = 0; i < 6; i++) {
      const x = ((i * 67 - drift) % 380 + 380) % 380 - 30, y = 56 + (i * 37) % 34;
      if (pal.dark) { c.beginPath(); c.arc(x, y, 1.2 + (i % 3) * 0.6, 0, 7); c.fill(); }
      else if (i % 2 === 0) { c.beginPath(); c.arc(x, y, 9, 0, 7); c.arc(x + 11, y - 4, 11, 0, 7); c.arc(x + 23, y, 9, 0, 7); c.fill(); }
    }
    // Mặt đất trôi về sau cho giống đang chạy
    c.strokeStyle = pal.accent; c.lineWidth = 2.5; c.lineCap = "round"; c.globalAlpha = 0.65;
    c.beginPath(); c.moveTo(0, G + 3); c.lineTo(W, G + 3); c.stroke();
    for (let i = 0; i < 9; i++) {
      const x = ((i * 42 - (pg.gen ? t * 95 : 0)) % 378 + 378) % 378 - 20;
      c.beginPath(); c.moveTo(x, G + 12 + (i % 3) * 7); c.lineTo(x + 12, G + 12 + (i % 3) * 7); c.stroke();
    }
    c.globalAlpha = 1;

    if (pg.gen) {
      const near = Math.sin(t * 1.1) * 16, ph = t * 11;
      c.fillStyle = pal.muted;
      for (let i = 0; i < 3; i++) {
        const k = (t * 2.2 + i / 3) % 1;
        c.globalAlpha = (1 - k) * 0.45; c.beginPath(); c.arc(76 + near - k * 40, G - 3 - k * 9, 3 + k * 5, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      pgChick(c, 108 + near, G, "run", ph);
      pgHeart(c, 226 - near * 0.5, G - 40 + Math.sin(t * 5) * 9, 1.75 + Math.sin(t * 8) * 0.12, pink, Math.sin(t * 5) * 0.18);
    } else if (pg.count) {
      if (party) for (let i = 0; i < 9; i++) {
        const k = (t * 0.7 + i * 0.137) % 1;
        c.globalAlpha = 1 - k; pgHeart(c, 30 + i * 33, G - 6 - k * 88, 0.55 + (i % 3) * 0.2, i % 2 ? pink : pal.accent, Math.sin(t * 3 + i) * 0.4);
      }
      c.globalAlpha = 1;
      pgChick(c, 152, G, "hug", party ? t * 8 : 0);
      pgHeart(c, 181, G - 22 - (party ? Math.abs(Math.sin(t * 8)) * 5 : 0), 1.7, pink, 0.12);
    } else {
      pgChick(c, 152, G, "nap", 0);
      c.fillStyle = pal.muted; c.textAlign = "left";
      const z = Math.floor(t) % 3;
      for (let i = 0; i <= z; i++) { c.font = `700 ${13 + i * 4}px system-ui, sans-serif`; c.fillText("z", 184 + i * 13, G - 46 - i * 12); }
    }

    c.textAlign = "center"; c.fillStyle = pal.text; c.font = "800 23px system-ui, sans-serif";
    c.fillText(pg.gen ? `Đang viết… ${Math.max(0, Math.floor((now - pg.start) / 1000))}s` : (pg.count ? `Gen ${pg.count} xong rồi! ${pg.took}s` : "Đang chờ tin nhắn"), W / 2, 34);
  }

  function pgCheck() {
    const now = Date.now(); pg.chk = now;
    if (isGenerating()) {
      if (!pg.gen) { pg.gen = true; pg.start = now; }
      pg.seen = now;
    } else if (pg.gen && now - pg.seen > 1800) { // đợi gần 2 giây cho chắc là xong thật
      pg.gen = false; pg.count++; pg.party = now + 6000;
      pg.took = Math.max(1, Math.round((pg.seen - pg.start) / 1000));
    }
  }

  function pgTick() {
    const now = Date.now();
    if (now - pg.paint < 90) return;
    if (now - pg.chk > 900) pgCheck();
    pgPaint();
    if (!isPiPActive() || (!pg.gen && now >= pg.party)) pgStop();
  }
  function pgStop() {
    clearInterval(pg.timer); pg.timer = 0;
    if (pg.worker) pg.worker.postMessage(0);
  }
  function pgRun() {
    if (pg.timer) return;
    pg.timer = setInterval(pgTick, 120);
    if (!pg.tried) { // nhịp phụ để gà vẫn chạy mượt khi m qua tab khác, trang không cho thì thôi
      pg.tried = true;
      try {
        const u = URL.createObjectURL(new Blob(["let i=0;onmessage=e=>{clearInterval(i);if(e.data)i=setInterval(()=>postMessage(1),e.data)}"], { type: "text/javascript" }));
        const w = new Worker(u);
        w.onmessage = () => { if (pg.timer) pgTick(); };
        w.onerror = () => { pg.worker = null; };
        pg.worker = w;
      } catch {}
    }
    if (pg.worker) pg.worker.postMessage(120);
  }

  function drawPiPFrame() {
    if (!pipCanvas) return;
    pgCheck(); pgPaint();
    if (isPiPActive() && (pg.gen || Date.now() < pg.party)) pgRun();
  }

  // Bản PiP cũ, giữ lại phòng khi muốn quay về
  function drawPiPFrameCu() {
    if (!pipCanvas) return;
    const ctx = pipCanvas.getContext("2d");
    const pal = PALETTES[cfg.theme] || PALETTES["ga-light"];
    const gen = isGenerating();
    if (gen && !pipGenStart) pipGenStart = Date.now();
    if (!gen) pipGenStart = 0;
    const sec = pipGenStart ? Math.floor((Date.now() - pipGenStart) / 1000) : 0;
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, 320, 180);
    ctx.strokeStyle = pal.accent; ctx.lineWidth = 4; ctx.strokeRect(8, 8, 304, 164);
    ctx.fillStyle = pal.muted; ctx.font = "700 15px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Joylibees · Keep-Alive", 160, 46);
    ctx.fillStyle = gen ? pal.accent : "#4ADE80"; ctx.font = "700 24px system-ui, sans-serif";
    ctx.fillText(gen ? `⏳ AI đang viết (${sec}s)` : "✅ Sẵn sàng / Đã xong!", 160, 104);
    ctx.fillStyle = pal.text; ctx.font = "500 13px system-ui, sans-serif";
    ctx.fillText(gen ? "Giữ ô này để không bị ngắt mạng" : "Chạm ô này để quay lại đọc", 160, 144);
  }
  function primePiP() {
    if (pipPrimed || !document.body) return;
    pipPrimed = true;
    try {
      pipCanvas = document.createElement("canvas"); pipCanvas.width = 320; pipCanvas.height = 180;
      drawPiPFrame();
      pipVideo = el("video", { muted: true, playsinline: true, style: "position:fixed;left:-9999px;bottom:0;width:16px;height:9px;opacity:.01;pointer-events:none" });
      pipVideo.muted = true; pipVideo.setAttribute("webkit-playsinline", "");
      if (pipCanvas.captureStream) pipVideo.srcObject = pipCanvas.captureStream(10);
      document.body.append(pipVideo);
      pipVideo.play().catch(() => {});
      const onChange = () => { if (!isPiPActive()) { clearInterval(pipTimer); pipTimer = 0; } updatePiPButtons(); };
      pipVideo.addEventListener("enterpictureinpicture", onChange);
      pipVideo.addEventListener("leavepictureinpicture", onChange);
      pipVideo.addEventListener("webkitpresentationmodechanged", onChange);
    } catch {}
  }
  function togglePiP() {
    if (!pipVideo) primePiP();
    if (!pipVideo) { toast("Trình duyệt không hỗ trợ PiP."); return; }
    drawPiPFrame();
    try {
      if (isPiPActive()) {
        if (document.pictureInPictureElement) document.exitPictureInPicture().finally(updatePiPButtons);
        else if (pipVideo.webkitSetPresentationMode) { pipVideo.webkitSetPresentationMode("inline"); setTimeout(updatePiPButtons, 100); }
        toast("Đã tắt cửa sổ PiP"); return;
      }
      if (pipVideo.paused) pipVideo.play().catch(() => {});
      if (pipVideo.webkitSupportsPresentationMode && pipVideo.webkitSupportsPresentationMode("picture-in-picture")) {
        pipVideo.webkitSetPresentationMode("picture-in-picture");
        clearInterval(pipTimer); pipTimer = setInterval(() => { drawPiPFrame(); updatePiPButtons(); }, 1000);
        setTimeout(updatePiPButtons, 120); toast("📺 Đã bật PiP! Đèn xanh đang sáng!");
      } else if (pipVideo.requestPictureInPicture) {
        pipVideo.requestPictureInPicture()
          .then(() => { clearInterval(pipTimer); pipTimer = setInterval(() => { drawPiPFrame(); updatePiPButtons(); }, 1000); updatePiPButtons(); toast("📺 Đã bật PiP!"); })
          .catch(() => toast("Chạm lại nút 📺 PiP thêm 1 lần nữa nhé!"));
      } else toast("Trình duyệt này chưa hỗ trợ PiP.");
    } catch { toast("Chạm lại nút 📺 PiP thêm 1 lần nữa nhé!"); }
  }

/* ======================== 16. ⚠️ THINKING ======================== */
  let thBusy = false, thStop = false;
  let lastScanMerged = 0;

  async function scanAllTurns(onProg) {
    const scroller = getChatScroller();
    if (!scroller) return [];

    const prevBusy = thBusy;
    thBusy = true;
    antiLagPaused = true;
    applyAntiLag();
    const root = document.documentElement;
    const prevHideTh = root.getAttribute("data-jb-hide-th");
    root.setAttribute("data-jb-hide-th", "0");

    const oldTop = scroller.scrollTop;
    const foundMap = new Map();
    const mergedSet = new Set();
    const checkedEls = new Set();

    const recordTurn = (t, idx, scrollY) => {
      if (!hasNativeTurnRendered(t)) return false;
      checkedEls.add(t);
      const info = classifyTurn(t);
      const key = turnKey(t);
      if (info.isThoughtOnly) {
        const raw = ((info.thRoot || t).textContent || "")
          .replace(/\s+/g, " ")
          .replace(/^(?:thoughts?(?:\s+for\s+[^a-z]*s(?:econds?)?)?|thinking(?:\s+process)?|suy nghĩ)\s*/i, "")
          .trim();
        if (!foundMap.has(key)) {
          foundMap.set(key, {
            el: t,
            id: t.id || "",
            key,
            no: idx + 1,
            scrollY,
            preview: raw.slice(0, 64) || "(Thinking)",
            chars: raw.length
          });
        }
      } else if (!info.isUser && info.thRoot && info.hasText) {
        mergedSet.add(key);
      }
      return true;
    };

    const isDocScroll = scroller === document.scrollingElement || scroller === document.documentElement || scroller === document.body;
    const waitVisibleRendered = async () => {
      const sr = isDocScroll ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
      const topB = sr.top - 120, botB = sr.bottom + 120;
      for (let w = 0; w < 9; w++) {
        const vis = $$(SEL.turn).filter((t) => {
          const r = t.getBoundingClientRect();
          return r.height > 0 && r.bottom >= topB && r.top <= botB;
        });
        if (vis.length > 0 && vis.every((t) => hasNativeTurnRendered(t))) break;
        await sleep(50);
      }
    };

    try {
      scroller.scrollTop = 0;
      await sleep(140);

      let y = 0;
      for (let stepIdx = 0; stepIdx < 500; stepIdx++) {
        if (thStop) break;
        let maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        const targetY = Math.min(y, maxScroll);
        scroller.scrollTop = targetY;
        await waitVisibleRendered();

        const curTurns = $$(SEL.turn);
        const curY = scroller.scrollTop;
        for (let i = 0; i < curTurns.length; i++) {
          recordTurn(curTurns[i], i, curY);
        }

        maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
        if (onProg) {
          const ratio = maxScroll > 0 ? clamp(curY / maxScroll, 0, 1) : 1;
          onProg(Math.round(ratio * curTurns.length), curTurns.length, foundMap.size);
        }

        if (maxScroll <= 2 || targetY >= maxScroll - 2) break;
        const step = Math.max(220, Math.round((scroller.clientHeight || window.innerHeight) * 0.65));
        y = Math.min(maxScroll, targetY + step);
      }

      const allTurns = $$(SEL.turn);
      for (let i = 0; i < allTurns.length; i++) {
        if (thStop) break;
        const t = allTurns[i];
        if (checkedEls.has(t)) continue;
        t.scrollIntoView({ block: "center" });
        for (let w = 0; w < 9; w++) {
          await sleep(50);
          if (hasNativeTurnRendered(t)) break;
        }
        recordTurn(t, i, scroller.scrollTop);
        if (onProg) onProg(i + 1, allTurns.length, foundMap.size);
      }
    } finally {
      scroller.scrollTop = oldTop;
      if (prevHideTh != null) root.setAttribute("data-jb-hide-th", prevHideTh);
      antiLagPaused = false;
      applyAntiLag();
      thBusy = prevBusy;
      schedulePass(250);
    }

    lastScanMerged = mergedSet.size;
    const finalTurns = $$(SEL.turn);
    const orderMap = new Map(finalTurns.map((t, idx) => [turnKey(t), idx]));
    return Array.from(foundMap.values()).sort((a, b) => {
      const oa = orderMap.has(a.key) ? orderMap.get(a.key) : a.no;
      const ob = orderMap.has(b.key) ? orderMap.get(b.key) : b.no;
      return oa - ob;
    });
  }

  async function deleteOneThought(item) {
    antiLagPaused = true;
    applyAntiLag();
    const root = document.documentElement;
    const prevHide = root.getAttribute("data-jb-hide-th");
    root.setAttribute("data-jb-hide-th", "0");
    try {
      const scroller = getChatScroller();
      const findTurn = () =>
        (item.id && document.getElementById(item.id)) ||
        (item.el && item.el.isConnected ? item.el : null) ||
        $$(SEL.turn).find((t) => turnKey(t) === item.key) ||
        null;

      let turn = findTurn();
      if (!turn && scroller && typeof item.scrollY === "number") {
        scroller.scrollTop = item.scrollY;
        for (let w = 0; w < 10; w++) {
          await sleep(60);
          turn = findTurn();
          if (turn) break;
        }
      }
      if (!turn) return { ok: false, gone: true };

      turn.scrollIntoView({ block: "center" });
      for (let w = 0; w < 14; w++) {
        await sleep(55);
        if (hasNativeTurnRendered(turn)) break;
      }
      await sleep(90);

      const info = classifyTurn(turn);
      if (!info.isThoughtOnly || info.hasText) return { ok: false, reason: "Không phải khối chỉ-Thinking" };
      const nextId = turn.nextElementSibling && turn.nextElementSibling.id;
      const okClick = await triggerTurnMenuAction(turn, /\bdelete\b|xóa|xoá/i);
      if (!okClick) return { ok: false, reason: "Không thấy mục Delete" };
      await sleep(220);
      const cf = $$('.mat-mdc-dialog-container button, .cdk-overlay-container [role="dialog"] button')
        .find((b) => /\bdelete\b|confirm|xóa|xoá|đồng ý/i.test(b.textContent || "") && !/cancel|hủy/i.test(b.textContent || ""));
      if (cf) cf.click();
      for (let k = 0; k < 35; k++) { await sleep(80); if (!turn.isConnected || (item.id && !document.getElementById(item.id))) break; }
      if (turn.isConnected) return { ok: false, reason: "Chưa xoá được" };
      if (nextId && !document.getElementById(nextId)) return { ok: false, fatal: true, reason: "Tự dừng an toàn!" };
      return { ok: true };
    } finally {
      if (prevHide != null) root.setAttribute("data-jb-hide-th", prevHide);
    }
  }

  function openThinkingModal() {
    closeDrawer(); closeFabMenu();
    let mode = "keepN", keepN = 2, items = [];
    const keepManual = new Set();
    const statusEl = el("p", { class: "jb-hint" }, "Bấm “Quét Thinking” để kiểm tra toàn bộ cuộc trò chuyện.");
    const progWrap = el("div", { class: "jb-prog", style: "display:none" }, el("i", {}));
    const listBox = el("div", {});
    const summaryEl = el("p", { class: "jb-hint", style: "font-weight:700;color:var(--jb-ink);margin-top:8px" });
    const delBtn = el("button", { class: "jb-btn danger", disabled: true }, "🗑️ Xoá thật Thinking");
    const stopBtn = el("button", { class: "jb-btn sm", style: "display:none", onclick: () => { thStop = true; } }, "⏹ Dừng");
    const getTargets = () => mode === "keepN" ? items.slice(0, Math.max(0, items.length - keepN)) : items.filter((x) => !keepManual.has(x.key));

    const updateUI = () => {
      const targets = getTargets(), kept = items.length - targets.length;
      const estTok = Math.round(targets.reduce((s, x) => s + x.chars, 0) / 3.4);
      summaryEl.textContent = items.length ? `Thấy ${items.length} Thinking → Sẽ XOÁ THẬT ${targets.length} khối (giữ lại ${kept}${estTok ? `, giảm ~${estTok.toLocaleString()} tok` : ""}).` : "Chưa thấy khối Thinking nào.";
      delBtn.disabled = thBusy || targets.length === 0;
      delBtn.textContent = `🗑️ Xoá thật (${targets.length} khối)`;
      listBox.replaceChildren();
      if (mode === "keepN") {
        const inp = el("input", { class: "jb-num", type: "number", min: 0, max: 99, value: String(keepN), style: "width:74px", oninput: (e) => { keepN = clamp(parseInt(e.target.value, 10) || 0, 0, 99); updateUI(); } });
        listBox.append(el("div", { class: "jb-row" }, el("span", {}, "Số Thinking gần nhất muốn GIỮ:"), inp),
          el("div", { class: "jb-seg" }, ...[0, 1, 2, 3].map((n) => el("button", { class: "jb-btn sm" + (keepN === n ? " is-on" : ""), onclick: () => { keepN = n; updateUI(); } }, n === 0 ? "Xoá hết (0)" : `Giữ ${n}`))));
      } else {
        if (!items.length) listBox.append(el("p", { class: "jb-hint" }, "Hãy bấm Quét Thinking để hiện danh sách chọn."));
        else {
          const wrap = el("div", { class: "jb-th-list" });
          for (const it of items) {
            const cb = el("input", { type: "checkbox", checked: keepManual.has(it.key), onchange: () => { cb.checked ? keepManual.add(it.key) : keepManual.delete(it.key); updateUI(); } });
            wrap.append(el("label", { class: "jb-th-item" }, cb, el("span", { style: "font-weight:700;flex:none" }, `Giữ #${it.no}`), el("span", { style: "color:var(--jb-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap" }, it.preview)));
          }
          listBox.append(el("p", { class: "jb-hint" }, "Tick vào các khối muốn GIỮ LẠI:"), wrap);
        }
      }
    };

    const runScan = async () => {
      if (thBusy) return;
      if (isGenerating()) { toast("AI đang trả lời — đợi xong rồi quét!"); return; }
      thBusy = true; thStop = false; stopBtn.style.display = ""; progWrap.style.display = "";
      try {
        items = await scanAllTurns((c, tot, foundCnt = 0) => {
          progWrap.firstChild.style.width = Math.round((c / Math.max(1, tot)) * 100) + "%";
          statusEl.textContent = `Đang quét: ${c}/${tot} lượt (đã thấy ${foundCnt} Thinking)…`;
        });
        statusEl.textContent = `Quét xong: ${items.length} Thinking xoá được` + (lastScanMerged ? ` (bỏ qua ${lastScanMerged} khối gộp chung truyện để giữ an toàn).` : ".");
      } catch (e) {
        statusEl.textContent = "⚠️ Lỗi khi quét — hãy thử lại!";
      } finally {
        thBusy = false; stopBtn.style.display = "none"; progWrap.style.display = "none";
        updateUI();
      }
    };

    delBtn.onclick = async () => {
      const targets = getTargets(); if (!targets.length || thBusy) return;
      if (!confirm(`⚠️ XOÁ THẬT ${targets.length} KHỐI THINKING?\nGiữ lại ${items.length - targets.length} Thinking & giữ nguyên 100% truyện.`)) return;
      thBusy = true; thStop = false; stopBtn.style.display = ""; progWrap.style.display = "";
      let okN = 0, failN = 0;
      const rev = targets.slice().reverse();
      const removedKeys = new Set();
      try {
        for (let i = 0; i < rev.length; i++) {
          if (thStop) break;
          progWrap.firstChild.style.width = Math.round(((i + 1) / rev.length) * 100) + "%";
          statusEl.textContent = `Đang xoá thật ${i + 1}/${rev.length} (Lượt #${rev[i].no})…`;
          const res = await deleteOneThought(rev[i]);
          if (res.ok) { okN++; removedKeys.add(rev[i].key); }
          else if (res.gone) { removedKeys.add(rev[i].key); }
          else { failN++; if (res.fatal) { statusEl.textContent = "⚠️ " + res.reason; break; } }
          await sleep(120);
        }
        items = items.filter((x) => !removedKeys.has(x.key));
        statusEl.textContent = `Xong! Đã xoá thật ${okN} khối` + (failN ? ` (${failN} lỗi).` : ".");
        toast(`⚠️ Đã xoá thật ${okN} Thinking!`);
      } finally {
        antiLagPaused = false; applyAntiLag();
        thBusy = false; stopBtn.style.display = "none"; progWrap.style.display = "none";
        updateUI();
        schedulePass(250);
      }
    };

    const hideCb = el("input", { type: "checkbox", checked: cfg.hideThinking, onchange: () => { cfg.hideThinking = hideCb.checked; saveCfg(); applyTheme(true); } });
    const mA = el("button", { class: "jb-btn sm is-on", onclick: () => { mode = "keepN"; mA.classList.add("is-on"); mB.classList.remove("is-on"); updateUI(); } }, "Giữ X cái gần nhất");
    const mB = el("button", { class: "jb-btn sm", onclick: () => { mode = "manual"; mB.classList.add("is-on"); mA.classList.remove("is-on"); updateUI(); } }, "Tự tick chọn giữ");

    const quick = $$(SEL.turn).filter((t) => hasNativeTurnRendered(t)).map((t, i) => ({ t, i, info: classifyTurn(t) })).filter((x) => x.info.isThoughtOnly);
    if (quick.length) {
      items = quick.map((x) => ({ el: x.t, id: x.t.id || "", key: turnKey(x.t), no: x.i + 1, preview: ((x.info.thRoot || x.t).textContent || "").replace(/\s+/g, " ").replace(/^thoughts?\s*/i, "").trim().slice(0, 64) || "(Thinking)", chars: ((x.info.thRoot || x.t).textContent || "").length }));
      statusEl.textContent = `Thấy sẵn ${items.length} Thinking trên màn hình — bấm “Quét Thinking” để quét cả đoạn chat ở trên.`;
    }
    updateUI();
    openModal("⚠️ Thinking", el("div", {},
      el("div", { class: "jb-box" }, el("label", { class: "jb-row", style: "cursor:pointer" }, el("span", {}, "👁️ Ẩn tạm tất cả Thinking cho đẹp"), hideCb)),
      el("div", { class: "jb-box" },
        el("h4", {}, "🗑️ Xoá thật Thinking để giảm Token"),
        el("div", { class: "jb-seg", style: "margin-bottom:8px" }, el("button", { class: "jb-btn primary sm", onclick: runScan }, "🔍 Quét Thinking"), mA, mB, stopBtn),
        progWrap, statusEl, listBox, summaryEl,
        el("div", { style: "margin-top:10px;display:flex;justify-content:flex-end" }, delBtn)
      )
    ));
  }

  /* ======================== 16B. 🔔 KIỂM TRA PHIÊN BẢN MỚI ======================== */
  const UPD_CHECK_MS = 24 * 60 * 60 * 1000;
  const updState = (() => {
    const raw = Store.get("jb:updState", null);
    return {
      lastCheck: (raw && +raw.lastCheck) || 0,
      latest: (raw && raw.latest && typeof raw.latest === "object") ? raw.latest : null,
      dismissedVer: (raw && raw.dismissedVer) ? String(raw.dismissedVer) : ""
    };
  })();
  const saveUpdState = () => Store.set("jb:updState", updState);

  function isNewerVer(remote, cur) {
    const a = String(remote || "").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
    const b = String(cur || "").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
    }
    return false;
  }

  function parseUpdateSheet(csv) {
    if (/^\s*<!doctype html/i.test(csv)) throw new Error("Link Sheet Update chưa mở công khai!");
    const rows = parseCSV(csv).filter((r) => r.some((c) => c.trim()));
    const info = { version: "", url: "", note: "" };
    for (const r of rows) {
      const k = (r[0] || "").trim().toLowerCase(), v = (r[1] || "").trim();
      if (!v) continue;
      if (/^(version|ver|phiên bản|phien ban)$/.test(k)) info.version = v.replace(/^v/i, "");
      else if (/^(url|link|web)$/.test(k)) info.url = normUrl(v);
      else if (/^(note|changelog|mô tả|mo ta|nội dung|noi dung)$/.test(k)) info.note = v;
    }
    return info;
  }

  function hideUpdateBar() { const b = $("#jb-upd-bar"); if (b) b.remove(); }

  function showUpdateBar(info) {
    if (!info || !isNewerVer(info.version, APP_VER)) { hideUpdateBar(); return; }
    if (updState.dismissedVer === info.version) { hideUpdateBar(); return; }
    hideUpdateBar();
    const bar = el("div", { id: "jb-upd-bar", "data-jb": "1" },
      el("span", {}, `✨ Joylibees đã có bản mới v${info.version}`),
      el("button", { class: "jb-btn primary sm", type: "button", onclick: () => openUpdateModal(info) }, "Xem"),
      el("button", {
        class: "jb-btn sm", type: "button", title: "Tắt thông báo bản này",
        onclick: () => { updState.dismissedVer = info.version; saveUpdState(); hideUpdateBar(); }
      }, "✕")
    );
    document.body.append(bar);
  }

  function openUpdateModal(info) {
    const link = info.url || normUrl(GA_WEB_URL);
    openModal(`✨ Có bản mới v${info.version}`, el("div", {},
      el("div", { class: "jb-box" },
        el("div", { style: "font-size:13px;font-weight:700;color:var(--jb-ink);margin-bottom:6px" }, `Phiên bản mới: v${info.version} (Đang cài: v${APP_VER})`),
        info.note ? el("div", { style: "font-size:12.5px;line-height:1.5;white-space:pre-wrap;color:var(--jb-text);padding:8px 10px;border-radius:10px;background:rgba(var(--jb-panel),.6);border:1px dashed var(--jb-border-model)" }, info.note) : null,
        el("p", { class: "jb-hint", style: "margin-top:8px" }, "📦 Lưu ý: Nhớ vào Hồ sơ OC & Tủ Char bấm Xuất mã cất vào Ghi chú trước khi đổi sang bản mới nhé!")
      ),
      el("div", { style: "display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap" },
        el("button", {
          class: "jb-btn", type: "button",
          onclick: () => { updState.dismissedVer = info.version; saveUpdState(); hideUpdateBar(); closeModal(); }
        }, "Để sau"),
        link ? el("a", {
          class: "jb-btn primary", href: link, target: "_blank", rel: "noopener noreferrer", style: "text-decoration:none",
          onclick: () => closeModal()
        }, "📥 Lấy bản mới ↗") : null
      )
    ));
  }

  async function checkThemeUpdate(silent = false) {
    const url = normalizeSheetUrl(GA_UPDATE_SHEET_URL);
    if (!url) { if (!silent) toast("Chưa gắn link Google Sheet kiểm tra bản mới!"); return; }
    try {
      if (!silent) toast("🔄 Đang kiểm tra bản mới…");
      const info = parseUpdateSheet(await fetchText(url));
      updState.lastCheck = Date.now();
      if (info.version) updState.latest = info;
      saveUpdState();
      if (info.version && isNewerVer(info.version, APP_VER)) {
        if (!silent) openUpdateModal(info);
        else showUpdateBar(info);
      } else {
        hideUpdateBar();
        if (!silent) toast(`✓ Bạn đang dùng bản mới nhất (v${APP_VER})!`);
      }
    } catch (e) {
      if (!silent) toast("Không kiểm tra được: " + (e.message || e));
    }
  }

  function initUpdateCheck() {
    if (updState.latest && isNewerVer(updState.latest.version, APP_VER)) showUpdateBar(updState.latest);
    if (GA_UPDATE_SHEET_URL && Date.now() - updState.lastCheck >= UPD_CHECK_MS) checkThemeUpdate(true);
  }

  /* ======================== 17. MODAL CÀI ĐẶT ======================== */
  let modalWrap = null;
  function closeModal() { if (modalWrap) { modalWrap.remove(); modalWrap = null; } }
  function openModal(title, bodyNode) {
    closeModal();
    modalWrap = el("div", { class: "jb-modal-bg", "data-jb": "1", onclick: (e) => { if (e.target === modalWrap) closeModal(); } },
      el("div", { class: "jb-modal", role: "dialog" },
        el("div", { class: "jb-modal-hd" }, el("h3", {}, title), el("button", { class: "jb-btn sm", onclick: closeModal }, "Đóng ✕")),
        el("div", { class: "jb-modal-bd" }, bodyNode)
      )
    );
    document.body.append(modalWrap);
  }

  function makeSmoothSlider(label, min, max, step, getVal, applyLive, onCommit) {
    const rng = el("input", { type: "range", min, max, step, value: String(getVal()), style: "width:100%" });
    const num = el("input", { type: "number", class: "jb-num", min, max, step, value: String(getVal()) });
    rng.addEventListener("input", () => { const v = +rng.value; num.value = String(v); applyLive(v); });
    rng.addEventListener("change", () => onCommit(+rng.value));
    num.addEventListener("change", () => { const v = clamp(+num.value || min, min, max); num.value = String(v); rng.value = String(v); applyLive(v); onCommit(v); });
    return el("div", { class: "jb-sl-row" }, el("span", {}, label), rng, num);
  }

  function compressAvatar(file) {
    return new Promise((resolve, reject) => {
      const u = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(u);
        const s = Math.min(img.width, img.height), cv = document.createElement("canvas");
        cv.width = cv.height = 192;
        cv.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 192, 192);
        resolve(cv.toDataURL("image/webp", 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(u); reject(new Error("Không đọc được ảnh!")); };
      img.src = u;
    });
  }

  let settingsTab = "theme";
function renderBackupTab(pane) {
    const traitCnt = Object.values(ocStudio.traits || {}).reduce((s, a) => s + (Array.isArray(a) ? a.length : 0), 0);
    const qpCnt = (qpUser.groups || []).reduce((s, g) => s + (Array.isArray(g.items) ? g.items.length : 0), 0);
    const accCnt = (Store.get("jb:savedAccs", []) || []).length;
    const mixCnt = (Store.get("jb:liteMixes", []) || []).length + (Store.get("jb:customMixes", []) || []).length;
    const profCnt = Object.keys(profiles || {}).length;

    const MODS = [
      { id: "charLib",   label: `📚 Tủ Char & Creator (${charLib.chars.length} char · ${charLib.myCreators.length} web)` },
      { id: "ocStudio",  label: `🪪 Hồ sơ OC (${ocStudio.ocs.length} OC · ${traitCnt} mẫu lẻ)` },
      { id: "qpUser",    label: `💬 Câu nhanh RP tự thêm (${qpCnt} câu)` },
      { id: "userCmds",  label: `📁 Lệnh riêng (${userCmds.length} lệnh)` },
      { id: "myKao",     label: `ʕ•ᴥ•ʔ Kaomoji tự thêm (${myKao.length} mẫu)` },
      { id: "savedAccs", label: `🔄 List Acc đổi nhanh (${accCnt} acc)` },
      { id: "styleCfg",  label: `🎨 Cài đặt & Bộ màu (${mixCnt} bộ màu)` },
      { id: "profiles",  label: `👤 Tên & Avt phòng chat (${profCnt} phòng)` },
{ id: "ytAudio",   label: `💿 Audio (${(ytData.customSources || []).length} kênh · ${(ytData.singles || []).length} clip · ${Object.keys(ytData.prog || {}).length} lịch sử)` }
    ];

    const picked = new Set(MODS.map((m) => m.id));
    const cbList = [];

    const buildExportObj = () => {
      const data = {};
      if (picked.has("charLib")) data.charLib = { chars: charLib.chars, myCreators: charLib.myCreators };
      if (picked.has("ocStudio")) data.ocStudio = { traits: ocStudio.traits, customCats: ocStudio.customCats, ocs: ocStudio.ocs, pastes: ocStudio.pastes };
      if (picked.has("qpUser")) data.qpUser = { groups: qpUser.groups };
      if (picked.has("userCmds")) data.userCmds = { list: userCmds, sheetUrl: cfg.userSheetUrl || "" };
      if (picked.has("myKao")) data.myKao = myKao.slice();
      if (picked.has("savedAccs")) data.savedAccs = Store.get("jb:savedAccs", []);
      if (picked.has("styleCfg")) data.styleCfg = { cfg: Object.assign({}, cfg), liteMixes: Store.get("jb:liteMixes", []), customMixes: Store.get("jb:customMixes", []) };
      if (picked.has("profiles")) data.profiles = { profiles: Object.assign({}, profiles), defProfile: Object.assign({}, defProfile), bookmarks: Store.get("jb:bm2", {}) };
 if (picked.has("ytAudio")) data.ytAudio = { discOn: ytData.discOn, userSheetUrl: ytData.userSheetUrl, userSheetTracks: ytData.userSheetTracks, customSources: ytData.customSources, singles: ytData.singles, playlists: ytData.playlists, prog: ytData.prog, rate: ytData.rate };
      return { __jbBackup: 1, ver: APP_VER, ts: Date.now(), data };
    };

    const modGrid = el("div", { class: "jb-grid2", style: "gap:6px;margin:6px 0 10px" });
    for (const m of MODS) {
      const cb = el("input", {
        type: "checkbox", checked: true,
        onchange: () => { cb.checked ? picked.add(m.id) : picked.delete(m.id); }
      });
      cbList.push({ id: m.id, cb });
      modGrid.append(el("label", {
        style: "display:flex;align-items:flex-start;gap:6px;font-size:11.5px;line-height:1.35;cursor:pointer;padding:6px 8px;border-radius:10px;border:1px dashed var(--jb-border, var(--jb-border-model));background:rgba(var(--jb-panel),.65)"
      }, cb, el("span", {}, m.label)));
    }

    const expBox = el("div", { class: "jb-box" },
      el("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px" },
        el("h4", { style: "margin:0" }, "📤 Xuất dữ liệu (Tất cả hoặc chọn riêng)"),
        el("button", {
          class: "jb-btn sm", type: "button",
          onclick: () => {
            const allOn = picked.size === MODS.length;
            picked.clear();
            for (const x of cbList) {
              x.cb.checked = !allOn;
              if (!allOn) picked.add(x.id);
            }
          }
        }, "☑️ Chọn / Bỏ hết")
      ),
      modGrid,
      el("div", { class: "jb-seg" },
        el("button", {
          class: "jb-btn primary sm", type: "button",
          onclick: () => {
            if (!picked.size) { toast("Hãy tick ít nhất 1 mục để xuất!"); return; }
            const json = JSON.stringify(buildExportObj());
            const d = new Date();
            const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
            const blob = new Blob([json], { type: "application/json" });
            const u = URL.createObjectURL(blob);
            const a = el("a", { href: u, download: `joylibees-backup-${stamp}.json` });
            document.body.append(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(u), 4000);
            toast(`📥 Đã tải file Backup (${picked.size} mục)!`);
          }
        }, "📥 Tải file .json"),
        el("button", {
          class: "jb-btn sm", type: "button",
          onclick: () => {
            if (!picked.size) { toast("Hãy tick ít nhất 1 mục để xuất!"); return; }
            copyText(JSON.stringify(buildExportObj()), `✓ Đã copy mã Backup (${picked.size} mục)!`);
          }
        }, "📋 Copy mã text")
      ),
      el("p", { class: "jb-hint" }, "💡 Khuyên dùng “Tải file .json” trên iPad/điện thoại nếu có lưu nhiều ảnh Avatar để không bị cắt mất mã.")
    );

    const impInp = el("textarea", { class: "jb-inp", rows: 5, placeholder: "Dán mã Backup vào đây — hoặc bấm “📂 Chọn file .json” ở trên (hỗ trợ cả mã Backup Tủ Char / OC cũ)…" });
    const fileInp = el("input", {
      type: "file", accept: ".json,.txt,application/json,text/plain", style: "display:none",
      onchange: async () => {
        const f = fileInp.files?.[0]; fileInp.value = "";
        if (!f) return;
        try {
          impInp.value = await f.text();
          toast(`✓ Đã đọc file “${f.name}” — bấm Nhập gộp hoặc Ghi đè để áp dụng!`);
        } catch { toast("Không đọc được file này!"); }
      }
    });

    const parseImportPayload = () => {
      try {
        const raw = JSON.parse(impInp.value.trim());
        if (!raw || typeof raw !== "object") throw new Error();
        if (raw.__jbBackup && raw.data && typeof raw.data === "object") return raw.data;
        // Tự nhận diện mã Backup Tủ Char hoặc OC cũ từ các bản trước
        if (Array.isArray(raw.chars) || Array.isArray(raw.myCreators)) return { charLib: raw };
        if (raw.traits || raw.ocs || raw.pastes) return { ocStudio: raw };
        throw new Error();
      } catch {
        toast("Mã hoặc file Backup không hợp lệ — hãy kiểm tra lại!");
        return null;
      }
    };

    const applyImport = (overwrite) => {
      const d = parseImportPayload();
      if (!d) return;
      const keys = Object.keys(d);
      if (!keys.length) { toast("Bản Backup này đang trống!"); return; }
      if (overwrite && !confirm("⚠️ GHI ĐÈ các mục có trong bản Backup này?\n(Các mục KHÔNG có trong bản Backup sẽ vẫn được giữ nguyên).")) return;

      const doneNames = [];

      if (d.charLib && typeof d.charLib === "object") {
        const inChars = Array.isArray(d.charLib.chars) ? d.charLib.chars : [];
        const inCrs = Array.isArray(d.charLib.myCreators) ? d.charLib.myCreators : [];
        const cleanChar = (c) => ({ id: uid(), name: String(c.name), url: normUrl(c.url), creator: String(c.creator || ""), status: ["todo", "playing", "done"].includes(c.status) ? c.status : "todo", rate: clamp(+c.rate || 0, 0, 5), tags: Array.isArray(c.tags) ? c.tags.map(String) : [], note: String(c.note || ""), ts: c.ts || Date.now() });
        if (overwrite) {
          charLib.chars = inChars.filter((c) => c && c.name && c.url).map(cleanChar);
          charLib.myCreators = inCrs.filter((m) => m && m.name && m.url).map((m) => ({ id: uid(), name: String(m.name), url: normUrl(m.url), note: String(m.note || "") }));
        } else {
          for (const c of inChars) {
            if (c && c.name && c.url && !charLib.chars.some((x) => x.url === normUrl(c.url) && x.name === c.name)) charLib.chars.push(cleanChar(c));
          }
          for (const m of inCrs) {
            if (m && m.name && m.url && !isHeartedCreator(m)) charLib.myCreators.push({ id: uid(), name: String(m.name), url: normUrl(m.url), note: String(m.note || "") });
          }
        }
        saveCharLib();
        doneNames.push("Tủ Char");
      }

      if (d.ocStudio && typeof d.ocStudio === "object") {
        const oc = d.ocStudio;
        const tObj = (oc.traits && typeof oc.traits === "object") ? oc.traits : {};
        const cCats = Array.isArray(oc.customCats) ? oc.customCats : [];
        const ocs = Array.isArray(oc.ocs) ? oc.ocs : [];
        const pastes = Array.isArray(oc.pastes) ? oc.pastes : [];
        if (overwrite) {
          ocStudio.traits = tObj;
          ocStudio.customCats = cCats;
          ocStudio.ocs = ocs;
          ocStudio.pastes = pastes;
          traitChecked.clear();
        } else {
          for (const c of cCats) if (c && c.label && !ocStudio.customCats.some((x) => x.id === c.id || x.label === c.label)) ocStudio.customCats.push({ id: c.id || ("cc-" + uid()), label: String(c.label) });
          for (const [k, arr] of Object.entries(tObj)) {
            if (!Array.isArray(arr)) continue;
            ocStudio.traits[k] = ocStudio.traits[k] || [];
            for (const it of arr) if (it && it.value && !ocStudio.traits[k].some((x) => x.value === it.value)) ocStudio.traits[k].push({ id: uid(), tag: String(it.tag || ""), value: String(it.value) });
          }
          for (const o of ocs) if (o && o.text && !ocStudio.ocs.some((x) => x.title === o.title && x.text === o.text)) ocStudio.ocs.unshift({ id: uid(), title: String(o.title || "OC"), chatName: String(o.chatName || ""), av: String(o.av || ""), text: String(o.text) });
          for (const p of pastes) if (p && p.text && !ocStudio.pastes.some((x) => x.title === p.title && x.text === p.text)) ocStudio.pastes.unshift({ id: uid(), title: String(p.title || "Bản paste"), text: String(p.text) });
        }
        saveOcStudio();
        doneNames.push("Hồ sơ OC");
      }

      if (d.qpUser && Array.isArray(d.qpUser.groups)) {
        if (overwrite) {
          qpUser.groups = d.qpUser.groups.filter((g) => g && g.label).map((g) => ({ id: g.id || ("u-" + uid()), label: String(g.label), items: Array.isArray(g.items) ? g.items.map(String) : [] }));
          if (!qpUser.groups.length) qpUser.groups = [{ id: "u-mine", label: "⭐ Của tôi", items: [] }];
        } else {
          for (const g of d.qpUser.groups) {
            if (!g || !g.label || !Array.isArray(g.items)) continue;
            let dst = qpUser.groups.find((x) => x.id === g.id || x.label === g.label);
            if (!dst) { dst = { id: g.id || ("u-" + uid()), label: String(g.label), items: [] }; qpUser.groups.push(dst); }
            for (const it of g.items) if (it && !dst.items.includes(String(it))) dst.items.push(String(it));
          }
        }
        saveQpUser();
        doneNames.push("Câu nhanh RP");
      }

      if (d.userCmds && typeof d.userCmds === "object") {
        const list = Array.isArray(d.userCmds.list) ? d.userCmds.list : [];
        if (overwrite) {
          userCmds.splice(0, userCmds.length, ...list.filter((c) => c && c.name && c.text).map((c) => ({ name: String(c.name), text: String(c.text) })));
          if (typeof d.userCmds.sheetUrl === "string") cfg.userSheetUrl = d.userCmds.sheetUrl;
        } else {
          for (const c of list) if (c && c.name && c.text && !userCmds.some((x) => x.name === c.name && x.text === c.text)) userCmds.push({ name: String(c.name), text: String(c.text) });
          if (d.userCmds.sheetUrl && !cfg.userSheetUrl) cfg.userSheetUrl = d.userCmds.sheetUrl;
        }
        Store.set("jb:userCmds", userCmds);
        saveCfg();
        doneNames.push("Lệnh riêng");
      }

      if (Array.isArray(d.myKao)) {
        if (overwrite) {
          myKao.splice(0, myKao.length, ...d.myKao.filter(Boolean).map(String));
        } else {
          for (const k of d.myKao) if (k && !myKao.includes(String(k))) myKao.push(String(k));
        }
        Store.set("jb:myKao2", myKao);
        doneNames.push("Kaomoji");
      }

      if (Array.isArray(d.savedAccs)) {
        const cur = overwrite ? [] : Store.get("jb:savedAccs", []);
        for (const a of d.savedAccs) {
          const s = String(a || "").trim().toLowerCase();
          if (s && !cur.some((x) => String(x).toLowerCase() === s)) cur.push(s);
        }
        Store.set("jb:savedAccs", cur);
        doneNames.push("List Acc");
      }

      if (d.styleCfg && typeof d.styleCfg === "object") {
        if (d.styleCfg.cfg && typeof d.styleCfg.cfg === "object") {
          const src = d.styleCfg.cfg;
          if (overwrite) {
            const oldHl = cfg.hl || {}, newHl = src.hl || {};
            Object.assign(cfg, src);
            cfg.hl = Object.assign({}, oldHl, newHl);
            for (const k of Object.keys(DEFAULT_CFG.hl)) cfg.hl[k] = Object.assign({}, DEFAULT_CFG.hl[k], oldHl[k], newHl[k]);
            if (cfg.theme && !["ga-light", "ga-dark", "xi-xi", "custom"].includes(cfg.theme)) cfg.theme = "ga-light";
          } else {
            if (src.font) cfg.font = src.font;
            if (src.fontSize) cfg.fontSize = src.fontSize;
            if (src.lineHeight) cfg.lineHeight = src.lineHeight;
            if (src.liteCol && cfg.liteCol) Object.assign(cfg.liteCol, src.liteCol);
            if (src.custom && cfg.custom) Object.assign(cfg.custom, src.custom);
          }
          saveCfg();
        }
        const mergeMixes = (key, arr) => {
          if (!Array.isArray(arr)) return;
          if (overwrite) { Store.set(key, arr); return; }
          const cur = Store.get(key, []);
          for (const m of arr) if (m && m.name && m.data && !cur.some((x) => x.name === m.name)) cur.push(m);
          Store.set(key, cur);
        };
        mergeMixes("jb:liteMixes", d.styleCfg.liteMixes);
        mergeMixes("jb:customMixes", d.styleCfg.customMixes);
        doneNames.push("Cài đặt & Màu");
      }

      if (d.profiles && typeof d.profiles === "object") {
        if (d.profiles.profiles && typeof d.profiles.profiles === "object") {
          if (overwrite) {
            for (const k of Object.keys(profiles)) delete profiles[k];
          }
          Object.assign(profiles, d.profiles.profiles);
          Store.set("jb:profiles2", profiles);
        }
        if (d.profiles.defProfile && typeof d.profiles.defProfile === "object") {
          Object.assign(defProfile, d.profiles.defProfile);
          Store.set("jb:defProf2", defProfile);
        }
        if (d.profiles.bookmarks && typeof d.profiles.bookmarks === "object") {
          const curBm = overwrite ? {} : Store.get("jb:bm2", {});
          Object.assign(curBm, d.profiles.bookmarks);
          Store.set("jb:bm2", curBm);
        }
        doneNames.push("Tên & Avt");
      }
if (d.ytAudio && typeof d.ytAudio === "object") {
        const ya = d.ytAudio;
        if (overwrite) {
          if (typeof ya.discOn === "boolean") ytData.discOn = ya.discOn;
          if (typeof ya.userSheetUrl === "string") ytData.userSheetUrl = ya.userSheetUrl;
          if (Array.isArray(ya.userSheetTracks)) ytData.userSheetTracks = ya.userSheetTracks;
          if (Array.isArray(ya.customSources)) ytData.customSources = ya.customSources;
          if (Array.isArray(ya.singles)) ytData.singles = ya.singles;
          if (Array.isArray(ya.playlists)) ytData.playlists = ya.playlists;
          if (ya.prog && typeof ya.prog === "object") ytData.prog = ya.prog;
          if (+ya.rate) ytData.rate = +ya.rate;
        } else {
          if (ya.userSheetUrl && !ytData.userSheetUrl) ytData.userSheetUrl = ya.userSheetUrl;
          if (Array.isArray(ya.userSheetTracks)) {
            for (const v of ya.userSheetTracks) if (v && v.id && !ytData.userSheetTracks.some((x) => x.id === v.id)) ytData.userSheetTracks.push(v);
          }
          if (Array.isArray(ya.customSources)) {
            for (const s of ya.customSources) if (s && s.url && !ytData.customSources.some((x) => x.url === s.url)) ytData.customSources.push(s);
          }
          if (Array.isArray(ya.singles)) {
            for (const v of ya.singles) if (v && v.id && !ytData.singles.some((x) => x.id === v.id)) ytData.singles.unshift(v);
          }
          if (Array.isArray(ya.playlists)) {
            ytData.playlists = ytData.playlists || [];
            for (const pl of ya.playlists) {
              if (!pl || !pl.name) continue;
              const ex = ytData.playlists.find((x) => x.id === pl.id || x.name.toLowerCase() === pl.name.toLowerCase());
              if (!ex) ytData.playlists.push({ id: pl.id || ("mypl-" + uid()), name: String(pl.name), loop: !!pl.loop, items: Array.isArray(pl.items) ? pl.items : [] });
              else if (Array.isArray(pl.items)) {
                for (const it of pl.items) if (it && it.id && !ex.items.some((z) => z.id === it.id)) ex.items.push(it);
              }
            }
          }
          if (ya.prog && typeof ya.prog === "object") {
            for (const [vid, p] of Object.entries(ya.prog)) {
              const curP = ytData.prog[vid];
              if (!curP || (p && ((p.done && !curP.done) || ((p.ts || 0) > (curP.ts || 0))))) ytData.prog[vid] = p;
            }
          }
        }
        saveYtData();
        if (typeof updateDiscVisual === "function") updateDiscVisual();
        doneNames.push("Audio");
      }
      if (typeof applyTheme === "function") applyTheme();
      else if (typeof syncUiScheme === "function") syncUiScheme(true);
      if (typeof refreshAllTurns === "function") refreshAllTurns();
      else if (typeof refreshAllTurnBadges === "function") refreshAllTurnBadges();
      ensureSymBar();
      syncSymBarItems();

      toast(`✓ Đã khôi phục: ${doneNames.join(", ")}!`, 3500);
      pane.replaceChildren();
      renderBackupTab(pane);
    };

    const impBox = el("div", { class: "jb-box" },
      el("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap" },
        el("h4", { style: "margin:0" }, "📥 Nhập / Khôi phục dữ liệu"),
        fileInp,
        el("button", { class: "jb-btn sm", type: "button", onclick: () => fileInp.click() }, "📂 Chọn file .json")
      ),
      impInp,
      el("div", { style: "display:flex;justify-content:flex-end;gap:8px;margin-top:8px;flex-wrap:wrap" },
        el("button", { class: "jb-btn", type: "button", onclick: () => applyImport(false) }, "➕ Nhập gộp thêm"),
        el("button", { class: "jb-btn danger", type: "button", onclick: () => applyImport(true) }, "♻️ Ghi đè mục đã chọn")
      )
    );

    pane.append(expBox, impBox);
  }
/* ======================== 👆 CHẾ ĐỘ CHỌN TIN: THU NGẮN KHUNG + CHẠM ĐÂU CŨNG CHỌN ======================== */
  let pickCssDone = false;
  function ensurePickStyles() {
    if (pickCssDone) return;
    pickCssDone = true;
    injectStyle(`
      html[data-jb-pick="1"] ms-chat-turn { cursor: pointer !important; height: auto !important; min-height: 0 !important; }
      html[data-jb-pick="1"] ms-chat-turn > .chat-turn-container,
      html[data-jb-pick="1"] ms-chat-turn > .turn-container {
        height: auto !important; min-height: 0 !important; margin-bottom: 4px !important;
      }
      html[data-jb-pick="1"] ms-chat-turn:not(.jb-pick-open) > .chat-turn-container > :not([data-jb], .actions-container),
      html[data-jb-pick="1"] ms-chat-turn:not(.jb-pick-open) > .turn-container > :not([data-jb], .actions-container) {
        max-height: 78px !important; min-height: 0 !important; overflow: hidden !important;
        -webkit-mask-image: linear-gradient(#000 60%, transparent); mask-image: linear-gradient(#000 60%, transparent);
      }
      html[data-jb-pick="1"] ms-chat-turn :is(.jb-foot, .jb-more-btn, .jb-th-del, .jb-stk-layer) { display: none !important; }
      html[data-jb-pick="1"] ms-chat-turn.jb-pick-open :is(.jb-del-pickbar, .jb-cs-pickbar) { position: sticky !important; top: 6px !important; z-index: 9 !important; }
      ms-chat-turn.jb-cs-sel > .chat-turn-container,
      ms-chat-turn.jb-cs-sel > .turn-container {
        outline: 2.5px solid var(--jb-accent) !important; outline-offset: 1px !important; border-radius: 16px !important;
      }
    `);
  }

  // Tin đang nằm giữa màn hình, để thu/bung xong không bị nhảy mất chỗ
  function getPickAnchor() {
    const mid = window.innerHeight / 2;
    let best = null, bestD = Infinity;
    for (const t of $$(SEL.turn)) {
      const r = t.getBoundingClientRect();
      if (r.height <= 0) continue;
      const d = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
      if (d < bestD) { best = t; bestD = d; }
      if (!d) break;
    }
    return best;
  }

  function syncPickCompact(anchor) {
    const root = document.documentElement;
    const on = !!(delMode || csPickMode);
    if ((root.getAttribute("data-jb-pick") === "1") === on) return;
    ensurePickStyles();
    if (on) {
      root.setAttribute("data-jb-pick", "1");
      document.addEventListener("click", onPickTap, true);
    } else {
      root.removeAttribute("data-jb-pick");
      document.removeEventListener("click", onPickTap, true);
      $$("ms-chat-turn.jb-pick-open, ms-chat-turn.jb-cs-sel").forEach((t) => t.classList.remove("jb-pick-open", "jb-cs-sel"));
    }
    const back = () => { if (anchor && anchor.isConnected && !anchor.classList.contains("jb-collapsed")) anchor.scrollIntoView({ block: on ? "center" : "start" }); };
    back();
    requestAnimationFrame(back);
  }

  function makePickPeekBtn(turn) {
    const isOpen = turn.classList.contains("jb-pick-open");
    return el("button", {
      class: "jb-btn sm", type: "button", title: "Bung tin này ra đọc / thu gọn lại",
      onclick: (e) => {
        e.stopPropagation();
        const nowOpen = turn.classList.toggle("jb-pick-open");
        e.currentTarget.textContent = nowOpen ? "🔼 Gọn" : "🔽 Đọc";
        if (!nowOpen) turn.scrollIntoView({ block: "nearest" });
      }
    }, isOpen ? "🔼 Gọn" : "🔽 Đọc");
  }

  function onPickTap(e) {
    // Chỉ nhận cú chạm thật của người dùng, không chặn nút do script tự bấm (Delete / Branch)
    if (!e.isTrusted || delBusy || !(delMode || csPickMode)) return;
    const tg = e.target;
    const turn = tg && tg.closest ? tg.closest(SEL.turn) : null;
    if (!turn) return;
    const ctl = tg.closest("button, a, input, select, label");
    if (ctl && ctl.closest("[data-jb]")) return;
    if (tg.closest("textarea, ms-chunk-editor")) return;
    e.preventDefault(); e.stopPropagation();
    const sync = delMode ? syncDelPickBars : syncCsPickBars;
    let btn = turn.querySelector("[data-jb-tap]");
    if (!btn) { sync(); btn = turn.querySelector("[data-jb-tap]"); }
    if (btn) btn.click();
    else toast(turn.classList.contains("jb-thought") ? "💭 Khối Thinking không chọn được ở đây nhé!" : "Tin này chưa tải xong — đợi xíu rồi chạm lại nhé!");
  }

/* ======================== 🧹 CHỌN & XOÁ TIN NHẮN (ĐẦU → ĐÍT / TICK TỪNG TIN) ======================== */
  let delMode = null, delStartEl = null, delEndEl = null, delFloatBar = null;
  let delScrollT = 0, delBusy = false, delStop = false, delConfirmWait = false, delCssDone = false;
  const delPickedEls = new Set();

  function ensureDelStyles() {
    if (delCssDone) return;
    delCssDone = true;
    injectStyle(`
      ms-chat-turn.jb-del-sel > .chat-turn-container,
      ms-chat-turn.jb-del-sel > .turn-container {
        outline: 2.5px solid #ef4444 !important;
        outline-offset: 1px !important;
        background-color: rgba(239, 68, 68, 0.13) !important;
        border-radius: 16px !important;
      }
      ms-chat-turn.jb-del-anchor > .chat-turn-container,
      ms-chat-turn.jb-del-anchor > .turn-container {
        outline: 2.5px dashed #f59e0b !important;
        outline-offset: 1px !important;
        background-color: rgba(245, 158, 11, 0.13) !important;
        border-radius: 16px !important;
      }
      .jb-del-pickbar {
        display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap;
        width: fit-content; max-width: 100%;
        margin: 2px 0 8px; padding: 4px 9px; border-radius: 999px;
        background: rgba(var(--jb-panel), .96);
        border: 1.4px dashed var(--jb-border, var(--jb-border-model));
        z-index: 8; position: relative; font-family: var(--jb-font);
      }
      ms-chat-turn.jb-del-sel .jb-del-pickbar {
        border: 1.5px solid #ef4444;
        background: rgba(239, 68, 68, 0.18);
      }
      ms-chat-turn.jb-del-anchor .jb-del-pickbar {
        border: 1.5px solid #f59e0b;
        background: rgba(245, 158, 11, 0.2);
      }
      .jb-del-tag {
        padding: 2px 7px; border-radius: 999px; font: 700 10.5px var(--jb-font);
        background: #f59e0b; color: #16191F;
      }
      .jb-del-tag.is-red { background: #ef4444; color: #fff; }
    `);
  }

  function applyDelRange(aEl, bEl) {
    const turns = $$(SEL.turn);
    const iA = turns.indexOf(aEl), iB = turns.indexOf(bEl);
    if (iA < 0 || iB < 0) return 0;
    const lo = Math.min(iA, iB), hi = Math.max(iA, iB);
    for (let i = lo; i <= hi; i++) delPickedEls.add(turns[i]);
    return hi - lo + 1;
  }

  function syncDelPickBars() {
    const turns = $$(SEL.turn);
    if (!delMode) {
      $$(".jb-del-pickbar").forEach((n) => n.remove());
      turns.forEach((t) => t.classList.remove("jb-del-sel", "jb-del-anchor"));
      return;
    }
    const prof = getProfile();
    for (let i = 0; i < turns.length; i++) {
      const t = turns[i];
      const isSel = delPickedEls.has(t);
      const isStart = delStartEl === t;
      const isEnd = delEndEl === t;
      t.classList.toggle("jb-del-sel", isSel);
      t.classList.toggle("jb-del-anchor", isStart && !isSel);

      if (!hasNativeTurnRendered(t)) {
        t.querySelector(".jb-del-pickbar")?.remove();
        continue;
      }
      const info = classifyTurn(t);
      if (info.isThoughtOnly && cfg.hideThinking) {
        t.querySelector(".jb-del-pickbar")?.remove();
        continue;
      }
      const box = t.querySelector(":scope > .chat-turn-container, :scope > .turn-container") || t;
      let bar = box.querySelector(":scope > .jb-del-pickbar");
      if (!bar) {
        bar = el("div", { class: "jb-del-pickbar", "data-jb": "1" });
        box.prepend(bar);
      }

      const roleLbl = info.isThoughtOnly ? "💭 Think" : (info.isUser ? `👤 ${prof.u || "Bạn"}` : `🤖 ${prof.a || "Char"}`);
      const kids = [];
      if (isStart) kids.push(el("span", { class: "jb-del-tag" + (isSel ? " is-red" : "") }, "🅰️ ĐẦU"));
      if (isEnd && delEndEl !== delStartEl) kids.push(el("span", { class: "jb-del-tag is-red" }, "🅱️ CUỐI"));

      if (delMode === "range") {
        if (!delStartEl) {
          kids.push(el("button", {
            class: "jb-btn sm primary", type: "button", "data-jb-tap": "1",
            onclick: (e) => {
              e.stopPropagation();
              delStartEl = t; delEndEl = null; delConfirmWait = false;
              syncDelPickBars(); renderDelFloatBar();
              toast(`🅰️ Đã đặt Điểm đầu (#${i + 1}) — cuộn chọn [🏁 Điểm cuối] hoặc bấm [✂️ Xuống cuối]!`);
            }
          }, `🅰️ Chọn Điểm đầu (#${i + 1} · ${roleLbl})`));
        } else if (!delEndEl) {
          if (isStart) {
            kids.push(
              el("button", {
                class: "jb-btn sm danger", type: "button",
                onclick: (e) => {
                  e.stopPropagation();
                  delEndEl = turns[turns.length - 1]; delConfirmWait = false;
                  const n = applyDelRange(delStartEl, delEndEl);
                  syncDelPickBars(); renderDelFloatBar();
                  toast(`🔴 Đã tô đỏ ${n} tin từ #${i + 1} xuống cuối chat!`);
                }
              }, "✂️ Chọn từ đây xuống cuối"),
              el("button", {
                class: "jb-btn sm", type: "button", "data-jb-tap": "1",
                onclick: (e) => { e.stopPropagation(); delStartEl = null; syncDelPickBars(); renderDelFloatBar(); }
              }, "✕ Huỷ đầu")
            );
          } else {
            kids.push(el("button", {
              class: "jb-btn sm danger", type: "button", "data-jb-tap": "1",
              onclick: (e) => {
                e.stopPropagation();
                delEndEl = t; delConfirmWait = false;
                const n = applyDelRange(delStartEl, delEndEl);
                syncDelPickBars(); renderDelFloatBar();
                toast(`🔴 Đã tô đỏ ${n} tin trong khoảng! (Chạm từng tin nếu muốn bỏ bớt)`);
              }
            }, `🏁 Chọn Điểm cuối (#${i + 1} · ${roleLbl})`));
          }
        } else {
          kids.push(el("button", {
            class: "jb-btn sm" + (isSel ? " danger" : ""), type: "button", "data-jb-tap": "1",
            onclick: (e) => {
              e.stopPropagation(); delConfirmWait = false;
              if (delPickedEls.has(t)) delPickedEls.delete(t);
              else delPickedEls.add(t);
              syncDelPickBars(); renderDelFloatBar();
            }
          }, isSel ? `✅ Sẽ xoá (#${i + 1}) · Bấm giữ lại` : `☐ Chọn thêm (#${i + 1})`));
        }
      } else {
        kids.push(el("button", {
          class: "jb-btn sm" + (isSel ? " danger" : ""), type: "button", "data-jb-tap": "1",
          onclick: (e) => {
            e.stopPropagation(); delConfirmWait = false;
            if (delPickedEls.has(t)) delPickedEls.delete(t);
            else delPickedEls.add(t);
            syncDelPickBars(); renderDelFloatBar();
          }
        }, isSel ? `✅ Sẽ xoá (#${i + 1} · ${roleLbl})` : `☐ Chọn xoá (#${i + 1} · ${roleLbl})`));
      }

      kids.push(makePickPeekBtn(t));
      bar.replaceChildren(...kids);
    }
  }

  async function deleteOnePickedTurn(turn) {
    if (!turn || !turn.isConnected) return true;
    const root = document.documentElement;
    const prevHide = root.getAttribute("data-jb-hide-th");
    root.setAttribute("data-jb-hide-th", "0");
    try {
      turn.scrollIntoView({ block: "center" });
      for (let w = 0; w < 14; w++) {
        await sleep(55);
        if (hasNativeTurnRendered(turn)) break;
      }
      await sleep(90);
      const okClick = await triggerTurnMenuAction(turn, /\bdelete\b|xóa|xoá/i);
      if (!okClick) return false;
      await sleep(200);
      const cf = $$('.mat-mdc-dialog-container button, .cdk-overlay-container [role="dialog"] button, mat-dialog-container button')
        .find((b) => /\b(delete|confirm|ok|yes)\b|xóa|xoá|đồng ý/i.test((b.textContent || "") + " " + (b.getAttribute("aria-label") || "")) && !/cancel|hủy|no/i.test(b.textContent || ""));
      if (cf) cf.click();
      for (let k = 0; k < 35; k++) {
        await sleep(75);
        if (!turn.isConnected) return true;
      }
      return !turn.isConnected;
    } finally {
      if (prevHide != null) root.setAttribute("data-jb-hide-th", prevHide);
    }
  }

  function renderDelFloatBar() {
    if (!delMode) { if (delFloatBar) { delFloatBar.remove(); delFloatBar = null; } return; }
    for (const t of Array.from(delPickedEls)) if (!t.isConnected) delPickedEls.delete(t);
    const cnt = delPickedEls.size;
    if (!cnt) delConfirmWait = false;

    if (!delFloatBar) {
      delFloatBar = el("div", {
        id: "jb-del-float", "data-jb": "1",
        style: "position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147482920;max-width:calc(100vw - 14px);padding:5px 9px;border-radius:999px;background:rgba(var(--jb-panel),.98);border:1.5px solid #ef4444;box-shadow:0 10px 28px rgba(0,0,0,.42);display:flex;align-items:center;gap:5px;overflow-x:auto;white-space:nowrap;scrollbar-width:none;font-family:var(--jb-font)"
      });
      document.body.append(delFloatBar);
    }

    delFloatBar.replaceChildren(
      el("button", {
        class: "jb-btn sm" + (delMode === "range" ? " primary" : ""), type: "button", style: "border-radius:999px",
        disabled: delBusy,
        onclick: () => {
          delMode = "range";
          if (delStartEl && delEndEl) { delStartEl = null; delEndEl = null; }
          delConfirmWait = false;
          syncDelPickBars(); renderDelFloatBar();
          toast("🎯 Chế độ Đầu → Đít: chọn điểm đầu rồi chọn điểm cuối!");
        }
      }, "🎯 Đầu→Đít"),
      el("button", {
        class: "jb-btn sm" + (delMode === "single" ? " primary" : ""), type: "button", style: "border-radius:999px",
        disabled: delBusy,
        onclick: () => {
          delMode = "single"; delConfirmWait = false;
          syncDelPickBars(); renderDelFloatBar();
          toast("☑️ Chế độ Từng tin: chạm từng tin bạn muốn xoá!");
        }
      }, "☑️ Từng tin"),
      el("button", {
        class: "jb-btn sm", type: "button", style: "border-radius:999px", title: "Lên đầu chat",
        disabled: delBusy,
        onclick: async () => { const sc = getChatScroller(); if (sc) sc.scrollTop = 0; await sleep(300); syncDelPickBars(); }
      }, "⬆️"),
      el("button", {
        class: "jb-btn sm", type: "button", style: "border-radius:999px", title: "Xuống cuối chat",
        disabled: delBusy,
        onclick: async () => { const sc = getChatScroller(); if (sc) sc.scrollTop = sc.scrollHeight; await sleep(300); syncDelPickBars(); }
      }, "⬇️"),
      (cnt > 0 || delStartEl) && !delBusy ? el("button", {
        class: "jb-btn sm", type: "button", style: "border-radius:999px",
        onclick: () => { delPickedEls.clear(); delStartEl = null; delEndEl = null; delConfirmWait = false; syncDelPickBars(); renderDelFloatBar(); }
      }, "Bỏ chọn") : "",
      el("button", {
        class: "jb-btn danger sm", type: "button",
        style: "border-radius:999px;" + (delConfirmWait ? "background:#ef4444;color:#fff;font-weight:800" : ""),
        disabled: delBusy || cnt === 0,
        onclick: async () => {
          if (delBusy || !cnt) return;
          if (!delConfirmWait) {
            delConfirmWait = true;
            renderDelFloatBar();
            toast(`⚠️ Bấm nút đỏ thêm 1 lần nữa để XOÁ THẬT ${cnt} tin đã tô đỏ!`);
            return;
          }
          delConfirmWait = false;
          const targets = $$(SEL.turn).filter((t) => delPickedEls.has(t)).reverse();
          if (!targets.length) return;
          delBusy = true; delStop = false; thBusy = true;
          renderDelFloatBar();
          let okN = 0;
          try {
            for (let i = 0; i < targets.length; i++) {
              if (delStop) break;
              toast(`🗑️ Đang xoá ${i + 1}/${targets.length}…`);
              if (await deleteOnePickedTurn(targets[i])) {
                okN++;
                delPickedEls.delete(targets[i]);
              }
              await sleep(140);
            }
            toast(`✓ Đã xoá xong ${okN}/${targets.length} tin nhắn!`);
          } finally {
            delBusy = false; thBusy = false;
            if (!delPickedEls.size) stopDelPickMode();
            else { syncDelPickBars(); renderDelFloatBar(); }
          }
        }
      }, delBusy ? "⏳ Đang xoá…" : (delConfirmWait ? `⚠️ Bấm lại để XOÁ (${cnt})` : `🗑️ Xoá (${cnt})`)),
      delBusy
        ? el("button", { class: "jb-btn sm", type: "button", style: "border-radius:999px", onclick: () => { delStop = true; } }, "⏹ Dừng")
        : el("button", { class: "jb-btn sm", type: "button", style: "border-radius:999px", onclick: stopDelPickMode }, "✕")
    );
  }

  function onDelScroll() {
    clearTimeout(delScrollT);
    delScrollT = setTimeout(() => { if (delMode && !delBusy) syncDelPickBars(); }, 180);
  }

  function startDelPickMode(mode = "range") {
    if (isGenerating()) { toast("AI đang trả lời — đợi xong rồi hãy chọn xoá!"); return; }
    closeModal(); closeDrawer(); closeFabMenu();
    if (typeof stopCsPickMode === "function") stopCsPickMode();
    ensureDelStyles();
    delMode = mode;
    delStartEl = null; delEndEl = null; delConfirmWait = false;
    delPickedEls.clear();
    const anchor = getPickAnchor();
    antiLagPaused = true; applyAntiLag();
    renderDelFloatBar();
    syncDelPickBars();
    syncPickCompact(anchor);
    document.addEventListener("scroll", onDelScroll, { capture: true, passive: true });
    toast(mode === "range"
      ? "🎯 Chạm vào khung tin đầu, rồi chạm khung tin cuối (hoặc bấm ☑️ Từng tin trên thanh đỏ)!"
      : "☑️ Chạm vào từng tin muốn xoá (tin đã chọn sẽ sáng viền đỏ)!");
  }

  function stopDelPickMode() {
    const anchor = delMode ? getPickAnchor() : null;
    delMode = null; delStartEl = null; delEndEl = null; delConfirmWait = false;
    delPickedEls.clear();
    clearTimeout(delScrollT);
    document.removeEventListener("scroll", onDelScroll, { capture: true });
    if (delFloatBar) { delFloatBar.remove(); delFloatBar = null; }
    syncDelPickBars();
    antiLagPaused = false; applyAntiLag();
    syncPickCompact(anchor);
    schedulePass(180);
  }

  function openToolsModal() {
    closeDrawer(); closeFabMenu();
    const isFull = typeof applyTheme === "function";
    const pane = el("div", {});

    const renderTools = () => {
      pane.replaceChildren();
      const mkSw = (lbl, key, cbFn) => {
        const cb = el("input", {
          type: "checkbox", checked: cfg[key],
          onchange: () => {
            cfg[key] = cb.checked; saveCfg();
            if (cbFn) cbFn();
            else { isFull ? applyTheme(true) : syncUiScheme(true); ensureSymBar(); }
          }
        });
        return el("label", { class: "jb-row", style: "cursor:pointer" }, el("span", {}, lbl), cb);
      };
      const keepInp = el("input", {
        type: "number", class: "jb-num", style: "width:70px", min: 2, max: 100, value: String(cfg.antiLagKeep),
        onchange: () => { cfg.antiLagKeep = clamp(parseInt(keepInp.value, 10) || 5, 2, 100); keepInp.value = String(cfg.antiLagKeep); antiLagExtra = 0; saveCfg(); applyAntiLag(); }
      });

      pane.append(
        el("div", { class: "jb-box", style: "border:1.3px dashed rgba(239,68,68,.55)" },
          el("h4", {}, "🧹 Chọn & Xoá nhanh tin nhắn trong phòng chat"),
          el("p", { class: "jb-hint", style: "margin:0 0 8px" }, "Ra ngoài đọc trực tiếp từng tin để chọn xoá — tin được chọn sẽ sáng viền đỏ cực rõ, không lo xoá nhầm:"),
          el("div", { class: "jb-seg" },
            el("button", { class: "jb-btn danger sm", type: "button", onclick: () => startDelPickMode("range") }, "🎯 Chọn Đầu → Đít"),
            el("button", { class: "jb-btn sm", type: "button", onclick: () => startDelPickMode("single") }, "☑️ Tick từng tin")
          )
        ),
        el("div", { class: "jb-box" },
          mkSw(isFull ? "🪬 Thu gọn tin nhắn cũ (nhẹ & tiết kiệm pin)" : "🪬 Ẩn chat cũ (Anti-lag, nhẹ & tiết kiệm pin)", "antiLag", () => {
            antiLagExtra = 0; applyAntiLag();
            toast(cfg.antiLag ? `🪬 Đã thu gọn, giữ mở ${cfg.antiLagKeep} tin mới nhất!` : "Đã tắt ẩn chat cũ");
          }),
          el("div", { class: "jb-row" }, el("span", {}, "Số tin mới nhất giữ mở (X):"), keepInp),
          el("div", { class: "jb-seg", style: "margin-top:4px" },
            ...[4, 5, 8, 12].map((n) => el("button", { class: "jb-btn sm" + (cfg.antiLagKeep === n ? " is-on" : ""), onclick: () => { cfg.antiLagKeep = n; antiLagExtra = 0; saveCfg(); applyAntiLag(); renderTools(); } }, `${n} tin`)),
            el("button", { class: "jb-btn sm primary", onclick: () => { cfg.antiLag = true; antiLagExtra = 0; saveCfg(); applyAntiLag(); renderTools(); toast(`🪬 Đã thu gọn còn ${cfg.antiLagKeep} tin!`); } }, "Thu gọn ngay"),
            el("button", { class: "jb-btn sm", onclick: () => { antiLagExtra = 99999; applyAntiLag(); toast("📖 Đã mở tất cả tin!"); } }, "Mở tất cả")
          )
        ),
        el("div", { class: "jb-box" },
          el("h4", {}, "⚙️ Thanh công cụ & Tiện ích khác"),
          isFull ? mkSw("🔢 Hiện đếm từ / ước lượng token", "showCounts") : null,
          mkSw("⌨️ Hiện thanh chèn dấu nhanh trên ô chat", "showSymBar"),
          el("div", { style: "padding:4px 0 8px" },
            el("div", { class: "jb-hint", style: "margin:0 0 6px" }, "Tùy chỉnh nút trên thanh (chạm để bật / ẩn từng nút):"),
            el("div", { class: "jb-seg" },
              ...SYM_ALL.map((it) => {
                const isOn = !(cfg.symHide && cfg.symHide[it.id]);
                return el("button", {
                  class: "jb-btn sm" + (isOn ? " is-on" : ""), type: "button",
                  style: isOn ? "" : "opacity:.45;text-decoration:line-through",
                  onclick: () => {
                    cfg.symHide = cfg.symHide || {};
                    if (cfg.symHide[it.id]) delete cfg.symHide[it.id];
                    else cfg.symHide[it.id] = true;
                    saveCfg(); syncSymBarItems(); renderTools();
                  }
                }, it.label);
              })
            )
          ),
          isFull ? mkSw("✂️ Thu gọn tin nhắn dài (nút Xem thêm)", "collapseLong", () => refreshAllTurns()) : null,
          el("div", { style: "margin-top:8px;display:flex;gap:8px;flex-wrap:wrap" },
            el("button", { class: "jb-btn sm jb-pip-btn", onclick: () => { closeModal(); togglePiP(); } }, "📺 Bật / Tắt PiP"),
            isFull ? el("button", { class: "jb-btn sm", onclick: () => { closeModal(); cfg.zen = !cfg.zen; saveCfg(); applyTheme(true); ensureSymBar(); } }, cfg.zen ? "🧘 Tắt Zen" : "🧘 Bật Zen Mode") : null,
            el("button", { class: "jb-btn sm", onclick: () => { closeModal(); scrollChat("top"); } }, "⬆️ Lên đầu chat"),
            el("button", { class: "jb-btn sm", onclick: () => { closeModal(); scrollChat("bottom"); } }, "⬇️ Xuống mới nhất")
          ),
          el("div", { class: "jb-row", style: "margin-top:8px;padding-top:8px;border-top:1px dashed var(--jb-border, var(--jb-border-model))" },
            el("span", {}, `✨ ${isFull ? "Joylibees" : "Joylibees Lite"} v${APP_VER}`),
            el("button", { class: "jb-btn sm", type: "button", onclick: () => checkThemeUpdate(false) }, "🔄 Kiểm tra bản mới")
          )
        )
      );
      updatePiPButtons();
    };

    renderTools();
    openModal("⚙️ Tiện ích", pane);
  }

  function openBackupModal() {
    closeDrawer(); closeFabMenu();
    const pane = el("div", {});
    renderBackupTab(pane);
    openModal("📦 Xuất / Nhập dữ liệu", pane);
  }
  function openSettingsModal() {
    closeDrawer(); closeFabMenu();
    const wrap = el("div", {}), tabBar = el("div", { class: "jb-tabs" }), pane = el("div", {});
    const TABS = [["theme", "🎨 Theme"], ["profile", "👤 Tên & Avt"], ["text", "✒️ Chữ & Tô màu"]];
    if (!TABS.some((t) => t[0] === settingsTab)) settingsTab = "theme";

    const renderPane = () => {
      tabBar.replaceChildren();
      for (const [id, lbl] of TABS) tabBar.append(el("button", { class: "jb-tab" + (settingsTab === id ? " is-on" : ""), onclick: () => { settingsTab = id; renderPane(); } }, lbl));
      pane.replaceChildren();

      if (settingsTab === "theme") {
        const stkCb = el("input", { type: "checkbox", checked: cfg.showStickers, onchange: () => { cfg.showStickers = stkCb.checked; saveCfg(); renderAllStickers(); ensureSymBar(); } });
        pane.append(
          el("div", { class: "jb-box" },
            el("h4", {}, "Chọn Theme Joylibees"),
            el("div", { class: "jb-seg" },
              ...[["ga-light", "🐤 gà con (Sáng)"], ["ga-dark", "🌙 gà con (Tối)"], ["xi-xi", "🐍 xì xì"], ["custom", "🎨 Tự chỉnh"]].map(([id, lbl]) =>
                el("button", { class: "jb-btn" + (cfg.theme === id ? " is-on" : ""), onclick: () => { cfg.theme = id; saveCfg(); applyTheme(); ensureSymBar(); renderPane(); } }, lbl)
              )
            ),
            cfg.theme !== "custom"
              ? el("label", { class: "jb-row", style: "cursor:pointer;margin-top:8px" }, el("span", {}, "✨ Hiện bộ Sticker trang trí (Gà / Rắn)"), stkCb)
              : el("p", { class: "jb-hint", style: "margin-top:6px" }, "Chế độ Tự chỉnh không gắn sticker để luôn siêu mượt — chỉ giữ nút tròn menu con gà.")
          )
        );

       if (cfg.theme === "custom") {
          const c = cfg.custom;
          const up = (re = false) => { saveCfg(); applyTheme(true); ensureSymBar(); if (re) renderPane(); };
          const savedMixes = Store.get("jb:customMixes", []);
          const PRESETS = [
            ["🍵 Matcha Kem", { bgMode: "gradient", c1: "#E4F1E0", c2: "#F7F3E3", cardModel: "#FCFDF9", cardUser: "#EBF4E5", text: "#2B3A2C", accent: "#4F8A5B", promptCol: "#3B6E47" }],
            ["🤍 Tối Giản",   { bgMode: "solid",    c1: "#F4F2EE", c2: "#F4F2EE", cardModel: "#FFFFFF", cardUser: "#EFEAE1", text: "#222222", accent: "#111111", promptCol: "#8B1E1E" }],
            ["💜 Tím Mộng",   { bgMode: "gradient", c1: "#161029", c2: "#2A1846", cardModel: "#1B1630", cardUser: "#2B1E45", text: "#EFEAFF", accent: "#C084FC", promptCol: "#E9D5FF" }],
            ["🍷 Đêm Rượu",   { bgMode: "gradient", c1: "#16090D", c2: "#2C1018", cardModel: "#1F1116", cardUser: "#331720", text: "#F9EAEF", accent: "#F43F5E", promptCol: "#FB7185" }]
          ];
          const mkCol = (lbl, key) => {
            const inp = el("input", { type: "color", class: "jb-color", value: c[key] || "#FFFFFF", oninput: () => { c[key] = inp.value; applyTheme(true); ensureSymBar(); }, onchange: () => saveCfg() });
            return el("label", { style: "display:inline-flex;align-items:center;gap:6px;font-size:12px" }, inp, lbl);
          };

          const bgBox = el("div", { class: "jb-box" },
            el("h4", {}, "🎨 Tự pha màu & Lưu bộ màu riêng"),
            el("div", { class: "jb-hint", style: "margin:0 0 6px" }, "Gợi ý nhanh:"),
            el("div", { class: "jb-seg", style: "margin-bottom:8px" },
              ...PRESETS.map(([lbl, p]) => el("button", { class: "jb-btn sm", type: "button", onclick: () => { Object.assign(c, p); up(true); } }, lbl))
            ),
            el("div", { class: "jb-row" },
              el("span", {}, "Kiểu nền:"),
              el("div", { class: "jb-seg" },
                ...[["solid", "Đơn sắc"], ["gradient", "Gradient"], ["holo", "🌈 Holo"]].map(([m, lbl]) =>
                  el("button", { class: "jb-btn sm" + (c.bgMode === m ? " is-on" : ""), type: "button", onclick: () => { c.bgMode = m; up(true); } }, lbl)
                )
              )
            )
          );

          if (c.bgMode === "solid") {
            bgBox.append(el("div", { class: "jb-seg", style: "margin-top:6px" }, mkCol("Màu nền", "c1")));
          } else if (c.bgMode === "gradient") {
            bgBox.append(el("div", { class: "jb-seg", style: "margin-top:6px;gap:12px" }, mkCol("Màu nền 1", "c1"), mkCol("Màu nền 2", "c2")));
          }

          bgBox.append(
            el("div", { class: "jb-hint", style: "margin:10px 0 6px;font-weight:700;color:var(--jb-ink)" }, "Màu khung chat & chữ:"),
            el("div", { class: "jb-seg", style: "gap:12px" },
              mkCol("Khung AI", "cardModel"),
              mkCol("Khung Bạn", "cardUser"),
              mkCol("Màu chữ", "text"),
              mkCol("Màu nhấn", "accent")
            ),
            el("div", { style: "margin-top:10px;display:flex;justify-content:flex-end" },
              el("button", {
                class: "jb-btn primary sm", type: "button",
                onclick: () => {
                  const name = prompt("Đặt tên cho bộ màu bạn vừa pha:");
                  if (!name || !name.trim()) return;
                  const list = Store.get("jb:customMixes", []);
                  list.unshift({ id: uid(), name: name.trim(), data: Object.assign({}, c) });
                  Store.set("jb:customMixes", list);
                  renderPane();
                  toast(`✓ Đã lưu bộ màu “${name.trim()}”!`);
                }
              }, "💾 Lưu bộ màu này")
            )
          );

          if (savedMixes.length) {
            bgBox.append(
              el("div", { class: "jb-hint", style: "margin:10px 0 6px;font-weight:700;color:var(--jb-ink)" }, "⭐ Bộ màu bạn đã pha:"),
              el("div", { class: "jb-seg" },
                ...savedMixes.map((m) => el("div", { style: "display:inline-flex;align-items:center;gap:3px" },
                  el("button", { class: "jb-btn sm", type: "button", onclick: () => { Object.assign(c, m.data); up(true); toast(`✓ Đã dùng: ${m.name}`); } }, m.name),
                  el("button", {
                    class: "jb-btn sm danger", type: "button", title: "Xoá bộ màu này",
                    onclick: () => {
                      const next = Store.get("jb:customMixes", []).filter((x) => x.id !== m.id);
                      Store.set("jb:customMixes", next);
                      renderPane();
                    }
                  }, "✕")
                ))
              )
            );
          }

          const pTxtInp = el("input", {
            class: "jb-inp", placeholder: "VD: TEXT, Love Me please... (bỏ trống = viền liền)",
            value: c.promptText || "",
            oninput: () => { c.promptText = pTxtInp.value; applyTheme(true); ensureSymBar(); },
            onchange: () => saveCfg()
          });
          const pBox = el("div", { class: "jb-box" },
            el("h4", {}, "✒️ Chữ ngắt viền trên ô nhập chat"),
            pTxtInp,
            el("div", { class: "jb-row", style: "margin-top:6px" },
              mkCol("Màu chữ viền", "promptCol"),
              el("div", { class: "jb-seg" },
                ...[["caps", "IN HOA"], ["serif", "Sách"], ["italic", "Nghiêng"], ["normal", "Thường"]].map(([stId, lbl]) =>
                  el("button", { class: "jb-btn sm" + ((c.promptStyle || "caps") === stId ? " is-on" : ""), type: "button", onclick: () => { c.promptStyle = stId; up(true); } }, lbl)
                )
              )
            )
          );

          pane.append(bgBox, pBox);
        }
      }

      if (settingsTab === "profile") {
        const prof = getProfile();
        const uInp = el("input", { class: "jb-inp", value: prof.u, placeholder: "Tên bạn" });
        const aInp = el("input", { class: "jb-inp", value: prof.a, placeholder: "Tên nhân vật (Model)" });
        const defCb = el("input", { type: "checkbox" });
        const avBtn = (field, lbl) => {
          const fi = el("input", { type: "file", accept: "image/*", style: "display:none", onchange: async () => { const f = fi.files?.[0]; fi.value = ""; if (!f) return; try { setProfile({ [field]: await compressAvatar(f) }, defCb.checked); toast(`✓ Đã đổi avatar ${lbl}!`); } catch (e) { toast(e.message); } } });
          return el("div", { class: "jb-seg" }, fi, el("button", { class: "jb-btn sm", onclick: () => fi.click() }, `🖼️ Avt ${lbl}`), el("button", { class: "jb-btn sm", onclick: () => { setProfile({ [field]: "" }, defCb.checked); toast("Về icon mặc định!"); } }, "↩"));
        };
        pane.append(
          el("div", { class: "jb-box" },
            el("h4", {}, "👤 Tên & Avatar (lưu riêng từng cuộc trò chuyện)"),
            el("div", { class: "jb-grid2" },
              el("div", {}, el("div", { class: "jb-hint" }, "Tên bạn (User):"), uInp),
              el("div", {}, el("div", { class: "jb-hint" }, "Tên nhân vật (Model):"), aInp)
            ),
            el("label", { class: "jb-row", style: "cursor:pointer;margin-top:6px" }, el("span", {}, "Đặt làm mặc định cho các chat mới"), defCb),
            el("div", { style: "display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-top:6px" },
              avBtn("uAv", "bạn"), avBtn("aAv", "char"),
              el("button", { class: "jb-btn primary sm", onclick: () => { setProfile({ u: uInp.value.trim() || "Bạn", a: aInp.value.trim() || "Nhân vật" }, defCb.checked); toast("✓ Đã lưu!"); } }, "💾 Lưu tên")
            )
          )
        );
      }

      if (settingsTab === "text") {
        const fontSel = el("select", { class: "jb-inp", onchange: () => { cfg.font = fontSel.value; saveCfg(); applyTheme(true); } },
          ...FONTS.map((f) => el("option", { value: f.id, selected: cfg.font === f.id }, f.name))
        );
        const pal = PALETTES[cfg.theme] || PALETTES["ga-light"];
        const hlBox = el("div", { class: "jb-box" }, el("h4", {}, "🎨 Tô màu tự động & Line đậm nhạt"));
        const LINES = [["none","Không line"],["mark","Nền đậm"],["subtle","Nền nhạt"],["underline","Gạch liền"],["dotted","Gạch chấm"],["bar","Vạch dọc trái"]];
        const WEIGHTS = [[400,"Thường"],[550,"Hơi đậm"],[650,"Đậm vừa"],[750,"Rất đậm"]];
        for (const [k, lbl, defCol] of [["dlg",'"Lời thoại"',pal.dlgDef],["italic","*In nghiêng*",pal.italicDef],["bold","**In đậm**",pal.boldDef],["caps","CAPSLOCK",pal.capsDef]]) {
          const h = cfg.hl[k];
          const cb = el("input", { type: "checkbox", checked: h.on, onchange: () => { h.on = cb.checked; saveCfg(); applyTheme(true); } });
          const col = el("input", { type: "color", class: "jb-color", value: h.color || defCol, oninput: () => { h.color = col.value; saveCfg(); applyTheme(true); }, onchange: saveCfg });
          const lSel = el("select", { class: "jb-sel", onchange: () => { h.line = lSel.value; saveCfg(); applyTheme(true); } }, ...LINES.map(([v, t]) => el("option", { value: v, selected: h.line === v }, t)));
          const wSel = el("select", { class: "jb-sel", onchange: () => { h.weight = +wSel.value; saveCfg(); applyTheme(true); } }, ...WEIGHTS.map(([v, t]) => el("option", { value: v, selected: h.weight === v }, t)));
          const rst = el("button", { class: "jb-btn sm", onclick: () => { h.color = ""; col.value = defCol; saveCfg(); applyTheme(true); } }, "↩");
          hlBox.append(el("div", { class: "jb-hl-row" }, cb, el("b", {}, lbl), col, rst, el("div", { class: "jb-hl-sub" }, lSel, wSel)));
        }
        const prevBox = el("div", {
          class: "jb-box",
          style: "background:rgba(var(--jb-card-model),var(--jb-op));font-family:var(--jb-font);font-size:var(--jb-fs);line-height:var(--jb-lh);color:var(--jb-text)"
        },
          el("div", { class: "jb-hint", style: "margin:0 0 6px;font-family:var(--jb-font);font-size:11px" }, "👁️ Xem thử trực tiếp:"),
          el("div", {},
            el("span", { style: "color:var(--jb-c-dlg);font-weight:var(--jb-w-dlg,650);background:var(--jb-bg-dlg,transparent);text-decoration:var(--jb-td-dlg,none);border-left:var(--jb-bl-dlg,none);padding:var(--jb-pd-dlg,0);border-radius:4px" }, "“Cậu đang nhìn gì thế?”"),
            " ",
            el("em", { style: "color:var(--jb-c-italic);font-weight:var(--jb-w-italic,400);background:var(--jb-bg-italic,transparent);text-decoration:var(--jb-td-italic,none);padding:var(--jb-pd-italic,0);border-radius:4px" }, "Hắn khẽ nghiêng đầu"),
            ", giọng nói mang theo chút ",
            el("strong", { style: "color:var(--jb-c-bold);font-weight:var(--jb-w-bold,700);background:var(--jb-bg-bold,transparent);text-decoration:var(--jb-td-bold,none);padding:var(--jb-pd-bold,0);border-radius:4px" }, "trêu chọc"),
            " khiến mặt đỏ bừng ",
            el("span", { style: "color:var(--jb-c-caps);font-weight:var(--jb-w-caps,700);background:var(--jb-bg-caps,transparent);text-decoration:var(--jb-td-caps,none);padding:var(--jb-pd-caps,0 2px);border-radius:4px;letter-spacing:.03em" }, "NGAY LẬP TỨC"),
            "."
          )
        );
        pane.append(
          prevBox,
          el("div", { class: "jb-box" },
            el("h4", {}, "✒️ Font & Cỡ chữ"),
            fontSel,
            makeSmoothSlider("Cỡ chữ (px)", 12, 24, 1, () => cfg.fontSize, (v) => document.documentElement.style.setProperty("--jb-fs", v + "px"), (v) => { cfg.fontSize = v; saveCfg(); }),
            makeSmoothSlider("Giãn dòng", 1.35, 2.2, 0.05, () => cfg.lineHeight, (v) => document.documentElement.style.setProperty("--jb-lh", String(v)), (v) => { cfg.lineHeight = v; saveCfg(); })
          ), hlBox
        );
      }

      if (settingsTab === "tools") {
        const mkSw = (lbl, key, cbFn) => {
          const cb = el("input", { type: "checkbox", checked: cfg[key], onchange: () => { cfg[key] = cb.checked; saveCfg(); if (cbFn) cbFn(); else { applyTheme(true); ensureSymBar(); } } });
          return el("label", { class: "jb-row", style: "cursor:pointer" }, el("span", {}, lbl), cb);
        };
        const keepInp = el("input", { type: "number", class: "jb-num", style: "width:70px", min: 2, max: 100, value: String(cfg.antiLagKeep), onchange: () => { cfg.antiLagKeep = clamp(parseInt(keepInp.value, 10) || 5, 2, 100); keepInp.value = String(cfg.antiLagKeep); antiLagExtra = 0; saveCfg(); applyAntiLag(); } });

        pane.append(
          el("div", { class: "jb-box" },
            mkSw("🪬 Thu gọn tin nhắn cũ (nhẹ & tiết kiệm pin)", "antiLag", () => { antiLagExtra = 0; applyAntiLag(); toast(cfg.antiLag ? `🪬 Đã thu gọn, giữ mở ${cfg.antiLagKeep} tin mới nhất!` : "Đã tắt thu gọn tin cũ"); }),
            el("div", { class: "jb-row" }, el("span", {}, "Số tin mới nhất giữ mở (X):"), keepInp),
            el("div", { class: "jb-seg", style: "margin-top:4px" },
              ...[4, 5, 8, 12].map((n) => el("button", { class: "jb-btn sm" + (cfg.antiLagKeep === n ? " is-on" : ""), onclick: () => { cfg.antiLagKeep = n; antiLagExtra = 0; saveCfg(); applyAntiLag(); renderPane(); } }, `${n} tin`)),
              el("button", { class: "jb-btn sm primary", onclick: () => { cfg.antiLag = true; antiLagExtra = 0; saveCfg(); applyAntiLag(); renderPane(); toast(`🪬 Đã thu gọn còn ${cfg.antiLagKeep} tin!`); } }, "Thu gọn ngay"),
              el("button", { class: "jb-btn sm", onclick: () => { antiLagExtra = 99999; applyAntiLag(); toast("📖 Đã mở tất cả tin!"); } }, "Mở tất cả")
            )
          ),
          el("div", { class: "jb-box" },
            el("h4", {}, "⚙️ Tiện ích khác"),
            mkSw("🔢 Hiện đếm từ / ước lượng token", "showCounts"),
            mkSw("⌨️ Hiện thanh chèn dấu nhanh trên ô chat", "showSymBar"),
            el("div", { style: "padding:4px 0 8px" },
              el("div", { class: "jb-hint", style: "margin:0 0 6px" }, "Tùy chỉnh nút trên thanh (chạm để bật / ẩn từng nút):"),
              el("div", { class: "jb-seg" },
                ...SYM_ALL.map((it) => {
                  const isOn = !(cfg.symHide && cfg.symHide[it.id]);
                  return el("button", {
                    class: "jb-btn sm" + (isOn ? " is-on" : ""),
                    type: "button",
                    style: isOn ? "" : "opacity:.45;text-decoration:line-through",
                    onclick: () => {
                      cfg.symHide = cfg.symHide || {};
                      if (cfg.symHide[it.id]) delete cfg.symHide[it.id];
                      else cfg.symHide[it.id] = true;
                      saveCfg();
                      syncSymBarItems();
                      renderPane();
                    }
                  }, it.label);
                })
              )
            ),
            mkSw("✂️ Thu gọn tin nhắn dài (nút Xem thêm)", "collapseLong", () => refreshAllTurns()),
            el("div", { style: "margin-top:8px;display:flex;gap:8px;flex-wrap:wrap" },
              el("button", { class: "jb-btn sm jb-pip-btn", onclick: () => { closeModal(); togglePiP(); } }, "📺 Bật / Tắt PiP"),
              el("button", { class: "jb-btn sm", onclick: () => { closeModal(); cfg.zen = !cfg.zen; saveCfg(); applyTheme(true); ensureSymBar(); } }, cfg.zen ? "🧘 Tắt Zen" : "🧘 Bật Zen Mode"),
              el("button", { class: "jb-btn sm", onclick: () => { closeModal(); scrollChat("top"); } }, "⬆️ Lên đầu chat"),
              el("button", { class: "jb-btn sm", onclick: () => { closeModal(); scrollChat("bottom"); } }, "⬇️ Xuống mới nhất")
            ),
            el("div", { class: "jb-row", style: "margin-top:8px;padding-top:8px;border-top:1px dashed var(--jb-border-model)" },
              el("span", {}, `✨ Phiên bản: v${APP_VER}`),
              el("button", { class: "jb-btn sm", type: "button", onclick: () => checkThemeUpdate(false) }, "🔄 Kiểm tra bản mới")
            )
          )
        );
        updatePiPButtons();
      }
      if (settingsTab === "backup") renderBackupTab(pane);
    };
    renderPane(); wrap.append(tabBar, pane);
    openModal("🎨 Joylibees · Giao diện", wrap);
  }

  /* ======================== 18. NÚT NỔI ASSISTIVE TOUCH (4x2) ======================== */
/* ======================== 🌀 TRẠM CHUYỂN SINH & SYSTEM PROMPT ======================== */
  const csCart = { p1: [], p2: [], branch: null };
  let csCustomTitle = "", csPickMode = null, csFloatBar = null, csScrollT = 0;

  function findSysPromptInput() {
    const direct = $(
      'ms-system-instructions textarea, [class*="system-instruction" i] textarea, textarea[aria-label*="System instruction" i], textarea[placeholder*="System instruction" i], textarea[placeholder*="tone and style" i], .system-instructions-card textarea'
    );
    if (direct) return direct;
    for (const ta of $$("textarea:not([data-jb])")) {
      if (ta.closest("ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper, ms-chat-turn")) continue;
      return ta;
    }
    return null;
  }

  async function ensureSysPromptInput() {
    let ta = findSysPromptInput();
    if (ta) return ta;
    const clickSysHeader = () => {
      const btn =
        $('ms-system-instructions button, [class*="system-instruction" i] button, [aria-label*="System instructions" i], [mattooltip*="System instructions" i]') ||
        $$('button, mat-expansion-panel-header, [role="button"], mat-card').find((b) => !b.closest("[data-jb], ms-chat-turn") && /system\s*instructions?|hướng\s*dẫn\s*hệ\s*thống/i.test((b.textContent || "") + " " + (b.getAttribute("aria-label") || "")));
      if (btn) { btn.click(); return true; }
      return false;
    };
    if (clickSysHeader()) {
      for (let i = 0; i < 10; i++) { await sleep(80); ta = findSysPromptInput(); if (ta) return ta; }
    }
    const runSetBtn =
      $('button[aria-label*="Run settings" i], button[mattooltip*="Run settings" i]') ||
      $$("ms-toolbar button, header button").find((b) => !b.closest("[data-jb]") && /\b(tune|settings|sliders)\b/i.test((b.textContent || "") + " " + (b.getAttribute("aria-label") || "")));
    if (runSetBtn) {
      runSetBtn.click();
      await sleep(220);
      ta = findSysPromptInput();
      if (ta) return ta;
      if (clickSysHeader()) {
        for (let i = 0; i < 10; i++) { await sleep(80); ta = findSysPromptInput(); if (ta) return ta; }
      }
    }
    return findSysPromptInput();
  }

  function setSysPromptValue(ta, text) {
    if (!ta) return false;
    ta.focus();
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;
    if (setter) setter.call(ta, text);
    else ta.value = text;
    ta.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, data: text, inputType: "insertReplacementText" }));
    ta.dispatchEvent(new Event("change", { bubbles: true }));
    ta.blur();
    return true;
  }

  function extractCleanTurnMd(turn) {
    if (typeof extractTurnMarkdown === "function") {
      const m = extractTurnMarkdown(turn);
      if (m) return m;
    }
    const chunks = $$(SEL.text, turn).filter((n) => !n.closest(THOUGHT_ALL_SEL) && !n.closest("[data-jb]"));
    const top = chunks.filter((n) => !chunks.some((o) => o !== n && o.contains(n)));
    const nodeTxt = (nd) => {
      if (nd.nodeType === 3) return nd.nodeValue;
      if (nd.nodeType !== 1) return "";
      const tg = nd.tagName.toLowerCase();
      if (nd.hasAttribute("data-jb") || /^(button|svg|mat-icon|style|script|ms-thought-chunk)$/.test(tg)) return "";
      const inn = Array.from(nd.childNodes).map(nodeTxt).join("");
      if (tg === "br") return "\n";
      if (tg === "p" || tg === "div" || tg === "li") return "\n" + inn.trim() + "\n";
      if (tg === "strong" || tg === "b") return inn.trim() ? `**${inn.trim()}**` : "";
      if (tg === "em" || tg === "i") return inn.trim() ? `*${inn.trim()}*` : "";
      return inn;
    };
    return top.map(nodeTxt).join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  function getRawToolbarTitle() {
    for (const sel of [
      "ms-prompt-title", ".prompt-title", "[class*='prompt-title' i]",
      "ms-toolbar h1", "header h1", ".toolbar h1",
      "[class*='playground-header' i] h1", "[class*='header' i] h1"
    ]) {
      const elNode = $(sel);
      if (elNode && !elNode.closest("[data-jb], ms-right-side-panel, ms-navbar")) {
        const t = (elNode.textContent || "").trim();
        if (t) return t;
      }
    }
    return (document.title || "").replace(/\s*[-|–·]\s*Google AI Studio.*$/i, "").trim();
  }

  function getBaseChatTitle() {
    let raw = getRawToolbarTitle();
    raw = raw
      .replace(/\s*\d[\d,._]*\s*tokens?\b[\s\S]*$/i, "")
      .replace(/\b(?:edit|more_vert|content_copy|share)\b/gi, "")
      .replace(/^(?:\s*(?:branch of|\[chuyển sinh\])\s*)+/i, "")
      .replace(/\s+/g, " ")
      .trim();
    return raw || "Chat RP";
  }

  async function autoRenameChatTitle(newTitle) {
    const clean = String(newTitle || "").trim();
    if (!clean) return false;

    const findTitleInput = () =>
      $('ms-toolbar input, header input, .toolbar input, [class*="header" i] input, [class*="title" i] input, .mat-mdc-dialog-container input, .cdk-overlay-container input') ||
      $$("input[type='text'], input:not([type])").find((i) => !i.closest("[data-jb], ms-right-side-panel, ms-navbar, ms-chat-turn") && (i.offsetParent || i.getClientRects().length));

    let inp = findTitleInput();
    if (!inp) {
      const topBtns = $$("button").filter((b) => {
        if (b.closest("[data-jb], ms-chat-turn, ms-right-side-panel, ms-navbar, ms-prompt-box")) return false;
        const r = b.getBoundingClientRect();
        return r.height > 0 && r.top >= 0 && r.top < 140;
      });
      const editBtn =
        topBtns.find((b) => /(?:rename|edit.*title|edit.*name|prompt.*title|đổi tên)/i.test((b.getAttribute("aria-label") || "") + " " + (b.getAttribute("mattooltip") || "") + " " + (b.getAttribute("title") || ""))) ||
        topBtns.find((b) => /^\s*edit\s*$/i.test(b.textContent || "") || (b.querySelector("mat-icon, .material-symbols-outlined") && /\bedit\b/i.test(b.textContent || ""))) ||
        $("ms-prompt-title, .prompt-title, [class*='prompt-title' i], ms-toolbar h1, header h1");

      if (editBtn) {
        editBtn.click();
        for (let w = 0; w < 12; w++) {
          await sleep(60);
          inp = findTitleInput();
          if (inp) break;
        }
      }
    }

    if (inp) {
      inp.focus();
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
      if (setter) setter.call(inp, clean);
      else inp.value = clean;
      inp.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, composed: true, data: clean, inputType: "insertText" }));
      inp.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }));
      for (const evType of ["keydown", "keypress", "keyup"]) {
        inp.dispatchEvent(new KeyboardEvent(evType, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
      }
      const fm = inp.closest("form");
      if (fm) { try { fm.requestSubmit ? fm.requestSubmit() : fm.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); } catch {} }
      await sleep(100);
      const saveBtn = $$('.mat-mdc-dialog-container button, .cdk-overlay-container button, ms-toolbar button, header button, [class*="header" i] button')
        .find((b) => !b.closest("[data-jb]") && /\b(save|done|ok|confirm|check|lưu)\b/i.test((b.textContent || "") + " " + (b.getAttribute("aria-label") || "")));
      if (saveBtn) saveBtn.click();
      else inp.blur();
      document.title = `${clean} | Google AI Studio`;
      return true;
    }
    document.title = `${clean} | Google AI Studio`;
    return false;
  }

  function buildReincarnateText() {
    const blocks = [];
    if (csCart.p1.length) {
      blocks.push("[KÝ ỨC & SỰ KIỆN ĐÃ CHẮT LỌC]\n" + csCart.p1.map((x) => x.text).join("\n\n"));
    }
    if (csCart.p2.length) {
      blocks.push("[CÁC LƯỢT ROLEPLAY GẦN NHẤT — GIỮ NGUYÊN VĂN PHONG & VIẾT TIẾP TỪ ĐÂY]\n" + csCart.p2.map((x) => `${x.role}: ${x.text}`).join("\n\n---\n\n"));
    }
    return blocks.join("\n\n══════════════════════════════\n\n").trim();
  }

  function saveReincarnatePkg(autoLand = false) {
    const fullTxt = buildReincarnateText();
    if (!fullTxt) { toast("Hãy tick chọn ít nhất 1 tin nhắn ở Part 1 hoặc Part 2 trước nhé!"); return null; }
    const defTitle = `[chuyển sinh] ${getBaseChatTitle()}`;
    const finalTitle = (csCustomTitle || "").trim() || defTitle;
    const pkg = {
      text: fullTxt,
      title: finalTitle,
      prof: getProfile(),
      fromChatId: chatId(),
      autoLand,
      ts: Date.now()
    };
    Store.set("jb:reincarnatePkg", pkg);
    copyText(fullTxt, "✓ Đã gộp & copy Gói Chuyển Sinh!");
    return pkg;
  }

  let landingInProgress = false;
  async function landReincarnatePkg(pkg, isAuto = false) {
    if (!pkg || !pkg.text || landingInProgress) return;
    landingInProgress = true;
    try {
      pkg.autoLand = false;
      Store.set("jb:reincarnatePkg", pkg);

      for (let w = 0; w < 30; w++) {
        if (getPromptInput()) break;
        await sleep(150);
      }
      if (pkg.prof) setProfile(pkg.prof, false);

      const ta = getPromptInput();
      if (ta) {
        insertIntoPrompt(pkg.text + "\n");
      } else if (!isAuto) {
        await copyText(pkg.text, "✓ Đã copy Gói Chuyển Sinh!");
      }

      if (pkg.title) {
        for (let attempt = 0; attempt < 5; attempt++) {
          await sleep(attempt === 0 ? 450 : 900);
          const curRaw = getRawToolbarTitle();
          if (curRaw && curRaw.includes(pkg.title)) break;
          await autoRenameChatTitle(pkg.title);
        }
      }
      toast(`🌀 Đã tự động hạ cánh & đổi tên: ${pkg.title || "Chuyển Sinh"}!`);
    } finally {
      landingInProgress = false;
    }
  }

  function checkReincarnateLanding() {
    if (landingInProgress) return;
    const pkg = Store.get("jb:reincarnatePkg", null);
    if (!pkg || !pkg.autoLand || !pkg.text) return;
    const curId = chatId();
    if (pkg.fromChatId && curId !== pkg.fromChatId && curId !== "default") {
      if (Date.now() - (pkg.ts || 0) < 5 * 60 * 1000) {
        landReincarnatePkg(pkg, true);
      }
    }
  }


  async function executeBranchOnPickedTurn(bItem) {
    try { return await branchPickedTurn(bItem); }
    finally { antiLagPaused = false; applyAntiLag(); }
  }

  async function branchPickedTurn(bItem) {
    const scroller = getChatScroller();
    const findTurn = () =>
      (bItem.id && document.getElementById(bItem.id)) ||
      (bItem.el && bItem.el.isConnected ? bItem.el : null) ||
      $$(SEL.turn).find((t) => turnKey(t) === bItem.key) ||
      null;

    antiLagPaused = true; applyAntiLag();
    let turn = findTurn();
    if (!turn && scroller && typeof bItem.scrollY === "number") {
      scroller.scrollTop = bItem.scrollY;
      for (let w = 0; w < 12; w++) {
        await sleep(70);
        turn = findTurn();
        if (turn) break;
      }
    }
    if (!turn) {
      toast("Không tìm thấy lượt Branch — hãy cuộn tới gần lượt đó rồi bấm lại nhé!");
      return false;
    }
    turn.scrollIntoView({ block: "center" });
    await sleep(160);
    toast(`🌿 Đang Branch từ Lượt #${bItem.no} & tự động chuyển tên sang chat mới…`);
    return await triggerTurnMenuAction(turn, /branch/i, "Không thấy nút Branch ở tin này!");
  }

  function toggleTurnInCart(part, turn, idx) {
    const key = turnKey(turn);
    if (part === "branch") {
      if (csCart.branch && csCart.branch.key === key) {
        csCart.branch = null;
        toast("Đã bỏ chọn điểm Branch");
      } else {
        const rawMd = extractCleanTurnMd(turn) || (turn.textContent || "").trim();
        const sc = getChatScroller();
        csCart.branch = {
          el: turn,
          id: turn.id || "",
          key,
          no: idx + 1,
          scrollY: sc ? sc.scrollTop : 0,
          preview: rawMd.replace(/\s+/g, " ").slice(0, 65) || `Lượt #${idx + 1}`
        };
        toast(`✓ Đã đánh dấu Branch tại Lượt #${idx + 1}! Bấm “✅ Xong” để vào Menu Chuyển Sinh!`);
      }
      renderCsFloatBar();
      syncCsPickBars();
      return;
    }

    const arr = part === 1 ? csCart.p1 : csCart.p2;
    const other = part === 1 ? csCart.p2 : csCart.p1;
    const existIdx = arr.findIndex((x) => x.key === key);
    if (existIdx >= 0) {
      arr.splice(existIdx, 1);
      toast(`Đã bỏ khỏi Part ${part}`);
    } else {
      const oIdx = other.findIndex((x) => x.key === key);
      if (oIdx >= 0) other.splice(oIdx, 1);
      const info = classifyTurn(turn);
      const rawMd = extractCleanTurnMd(turn) || (turn.textContent || "").trim();
      if (!rawMd) { toast("Tin nhắn này chưa có nội dung chữ!"); return; }
      const prof = getProfile();
      const role = info.isUser ? (prof.u || "Bạn") : (prof.a || "Nhân vật");
      arr.push({ key, role, text: rawMd });
      toast(`✓ Đã tick vào Part ${part} (${arr.length} đoạn)`);
    }
    renderCsFloatBar();
    syncCsPickBars();
  }

  function syncCsPickBars() {
    if (!csPickMode) {
      $$(".jb-cs-pickbar").forEach((n) => n.remove());
      return;
    }
    const turns = $$(SEL.turn);
    for (let i = 0; i < turns.length; i++) {
      const t = turns[i];
      const box = t.querySelector(":scope > .chat-turn-container, :scope > .turn-container") || t;
      if (!hasNativeTurnRendered(t) || classifyTurn(t).isThoughtOnly) {
        t.querySelector(".jb-cs-pickbar")?.remove();
        continue;
      }
      const k = turnKey(t);
      const idx1 = csCart.p1.findIndex((x) => x.key === k);
      const idx2 = csCart.p2.findIndex((x) => x.key === k);
      const isBr = !!(csCart.branch && csCart.branch.key === k);

      let bar = box.querySelector(":scope > .jb-cs-pickbar");
      if (!bar) {
        bar = el("div", {
          class: "jb-cs-pickbar", "data-jb": "1",
          style: "display:inline-flex;align-items:center;gap:6px;width:fit-content;height:auto;margin:2px 0 8px;padding:3px 8px;border-radius:999px;background:rgba(var(--jb-panel),.95);border:1px dashed var(--jb-accent);z-index:6;position:relative"
        });
        box.prepend(bar);
      }

      let mainBtn = null;
      if (csPickMode === "p1") {
        mainBtn = el("button", {
          class: "jb-btn sm" + (idx1 >= 0 ? " primary" : ""), type: "button", "data-jb-tap": "1",
          onclick: (e) => { e.stopPropagation(); toggleTurnInCart(1, t, i); }
        }, idx1 >= 0 ? `✅ Đã chọn Part 1 (#${idx1 + 1})` : `☐ Tick Part 1 (Lượt #${i + 1})`);
      } else if (csPickMode === "p2") {
        mainBtn = el("button", {
          class: "jb-btn sm" + (idx2 >= 0 ? " primary" : ""), type: "button", "data-jb-tap": "1",
          onclick: (e) => { e.stopPropagation(); toggleTurnInCart(2, t, i); }
        }, idx2 >= 0 ? `✅ Đã chọn Part 2 (#${idx2 + 1})` : `☐ Tick Part 2 (Lượt #${i + 1})`);
      } else {
        mainBtn = el("button", {
          class: "jb-btn sm" + (isBr ? " primary" : ""), type: "button", "data-jb-tap": "1",
          onclick: (e) => { e.stopPropagation(); toggleTurnInCart("branch", t, i); }
        }, isBr ? `✅ Đã chọn Branch (Lượt #${i + 1})` : `☐ Chọn Branch tại Lượt #${i + 1}`);
      }

      t.classList.toggle("jb-cs-sel", csPickMode === "p1" ? idx1 >= 0 : (csPickMode === "p2" ? idx2 >= 0 : isBr));
      bar.replaceChildren(mainBtn, makePickPeekBtn(t));
    }
  }

  function renderCsFloatBar() {
    if (!csPickMode) { if (csFloatBar) { csFloatBar.remove(); csFloatBar = null; } return; }
    if (!csFloatBar) {
      csFloatBar = el("div", {
        id: "jb-cs-float", "data-jb": "1",
        style: "position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147482900;max-width:calc(100vw - 16px);padding:5px 8px;border-radius:999px;background:rgba(var(--jb-panel),.98);border:1.5px solid var(--jb-accent);box-shadow:0 8px 24px rgba(0,0,0,.35);display:flex;align-items:center;gap:5px;overflow-x:auto;white-space:nowrap;scrollbar-width:none;font-family:var(--jb-font)"
      });
      document.body.append(csFloatBar);
    }
    const modeTab = (m, lbl) => el("button", {
      class: "jb-btn sm" + (csPickMode === m ? " primary" : ""), type: "button", style: "border-radius:999px",
      onclick: () => { csPickMode = m; renderCsFloatBar(); syncCsPickBars(); }
    }, lbl);

    csFloatBar.replaceChildren(
      modeTab("p1", `📌 P1 (${csCart.p1.length})`),
      modeTab("p2", `💬 P2 (${csCart.p2.length})`),
      modeTab("branch", csCart.branch ? `🌿 Branch (#${csCart.branch.no})` : "🌿 Branch"),
      el("button", {
        class: "jb-btn sm", type: "button", style: "border-radius:999px", title: "Lên đầu chat",
        onclick: async () => {
          antiLagPaused = true; applyAntiLag();
          const sc = getChatScroller(); if (sc) sc.scrollTop = 0;
          await sleep(300); syncCsPickBars();
        }
      }, "⬆️"),
      el("button", {
        class: "jb-btn sm", type: "button", style: "border-radius:999px", title: "Xuống cuối chat",
        onclick: async () => {
          const sc = getChatScroller(); if (sc) sc.scrollTop = sc.scrollHeight;
          await sleep(300); syncCsPickBars();
        }
      }, "⬇️"),
      el("button", {
        class: "jb-btn primary sm", type: "button", style: "border-radius:999px",
        onclick: () => { stopCsPickMode(); openReincarnateModal(); }
      }, "✅ Xong"),
      el("button", {
        class: "jb-btn sm danger", type: "button", style: "border-radius:999px",
        onclick: () => stopCsPickMode()
      }, "✕")
    );
  }

  function onCsScroll() {
    clearTimeout(csScrollT);
    csScrollT = setTimeout(() => { if (csPickMode) syncCsPickBars(); }, 180);
  }

  function startCsPickMode(mode) {
    closeModal();
    if (delMode) stopDelPickMode();
    const anchor = getPickAnchor();
    csPickMode = mode;
    antiLagPaused = true; applyAntiLag();
    renderCsFloatBar();
    syncCsPickBars();
    syncPickCompact(anchor);
    document.addEventListener("scroll", onCsScroll, { capture: true, passive: true });
    toast(mode === "p1" ? "📌 Chạm vào khung tin để tick Part 1, bấm 🔽 Đọc để bung ra xem!" : (mode === "p2" ? "💬 Chạm vào khung tin để tick Part 2, bấm 🔽 Đọc để bung ra xem!" : "🌿 Chạm vào khung tin muốn Branch, xong bấm “✅ Xong”!"));
  }

  function stopCsPickMode() {
    const anchor = csPickMode ? getPickAnchor() : null;
    csPickMode = null;
    clearTimeout(csScrollT);
    document.removeEventListener("scroll", onCsScroll, { capture: true });
    if (csFloatBar) { csFloatBar.remove(); csFloatBar = null; }
    $$(".jb-cs-pickbar").forEach((n) => n.remove());
    antiLagPaused = false; applyAntiLag();
    syncPickCompact(anchor);
  }

  function openReincarnateModal() {
    stopCsPickMode();
    closeDrawer(); closeFabMenu();
    const baseName = getBaseChatTitle();
    const defTitle = `[chuyển sinh] ${baseName}`;
    if (!csCustomTitle || /\btokens?\b/i.test(csCustomTitle)) csCustomTitle = defTitle;

    const wrap = el("div", {});
    const pkgSig = () => ["jb:reincarnatePkg", "jb:sysPromptPkg"].map((k) => (Store.get(k, null) || {}).ts || 0).join("|");
    let lastPkgSig = "";

    const render = () => {
      wrap.replaceChildren();
      const savedPkg = Store.get("jb:reincarnatePkg", null);
      const savedSys = Store.get("jb:sysPromptPkg", null);
      lastPkgSig = pkgSig();

      /* --- HỘP HẠ CÁNH NHANH Ở CHAT MỚI (DỰ PHÒNG) --- */
      if (savedPkg && savedPkg.text) {
        wrap.append(el("div", { class: "jb-box", style: "border:1.4px dashed var(--jb-accent)" },
          el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap" },
            el("b", { style: "font-size:12.5px;color:var(--jb-ink)" }, `✨ Gói gần nhất: ${savedPkg.title || defTitle}`),
            el("div", { class: "jb-seg" },
              el("button", { class: "jb-btn primary sm", type: "button", onclick: () => { closeModal(); landReincarnatePkg(Store.get("jb:reincarnatePkg", null) || savedPkg, false); } }, "🚀 Dán gói & Đổi tên lại"),
              el("button", { class: "jb-btn sm", type: "button", onclick: () => copyText(savedPkg.text, "✓ Đã copy lại Gói Chuyển Sinh!") }, "📋 Copy lại"),
              el("button", { class: "jb-btn sm danger", type: "button", onclick: () => { Store.set("jb:reincarnatePkg", null); render(); } }, "✕")
            )
          )
        ));
      }

      /* --- HỘP 0: HÚT & THAY SYSTEM PROMPT 1 CHẠM --- */
      wrap.append(el("div", { class: "jb-box" },
        el("h4", {}, "🔄 Cập nhật System Prompt 1 chạm (Khi Creator update link mới)"),
        el("p", { class: "jb-hint", style: "margin:0 0 8px" },
          "1. Mở link mới của Creator → bấm “📤 Hút System Prompt”.\n2. Quay về phòng chat đang chơi dở → bấm “📥 Thay vào chat này” (khỏi cần bôi đen kéo tay)!"
        ),
        el("div", { class: "jb-seg" },
          el("button", {
            class: "jb-btn primary sm", type: "button",
            onclick: async () => {
              const ta = await ensureSysPromptInput();
              if (!ta) { toast("Không tìm thấy ô System Instructions trên trang này!"); return; }
              const val = (ta.value || ta.textContent || "").trim();
              if (!val) { toast("Ô System Instructions hiện đang trống!"); return; }
              Store.set("jb:sysPromptPkg", { text: val, title: getBaseChatTitle(), ts: Date.now() });
              await copyText(val, `✓ Đã hút & copy System Prompt (${val.length.toLocaleString()} ký tự)!`);
              render();
            }
          }, "📤 Hút System Prompt trang này"),
          el("button", {
            class: "jb-btn sm" + (savedSys && savedSys.text ? " is-on" : ""), type: "button",
            onclick: async () => {
              const savedSys = Store.get("jb:sysPromptPkg", null); // đọc bản mới nhất, kể cả vừa hút ở tab khác
              if (!savedSys || !savedSys.text) { toast("Chưa hút System Prompt nào cả!"); return; }
              if (!confirm(`Thay toàn bộ System Prompt của phòng chat này bằng bản đã hút từ “${savedSys.title || "link mới"}” (${savedSys.text.length.toLocaleString()} ký tự)?`)) return;
              const ta = await ensureSysPromptInput();
              if (!ta) { toast("Không mở được ô System Instructions — hãy mở bảng System Instructions rồi bấm lại!"); return; }
              setSysPromptValue(ta, savedSys.text);
              toast("✓ Đã thay toàn bộ System Prompt mới thành công!");
            }
          }, savedSys && savedSys.text ? `📥 Thay vào chat này (${savedSys.text.length.toLocaleString()} chữ)` : "📥 Thay vào chat này (Chưa hút)"),
          savedSys && savedSys.text ? el("button", {
            class: "jb-btn sm", type: "button",
            onclick: () => {
              const ta = el("textarea", { class: "jb-inp", rows: 9 }, savedSys.text);
              ta.value = savedSys.text;
              openModal(`👁️ System Prompt đã hút (${savedSys.title || ""})`, el("div", {},
                el("div", { class: "jb-box" }, ta),
                el("div", { style: "display:flex;justify-content:flex-end;gap:8px" },
                  el("button", { class: "jb-btn", type: "button", onclick: openReincarnateModal }, "← Quay lại"),
                  el("button", {
                    class: "jb-btn primary", type: "button",
                    onclick: () => {
                      Store.set("jb:sysPromptPkg", { text: ta.value, title: savedSys.title, ts: Date.now() });
                      copyText(ta.value, "✓ Đã lưu & copy System Prompt!");
                      openReincarnateModal();
                    }
                  }, "💾 Lưu & Copy")
                )
              ));
            }
          }, "👁️ Xem") : null,
          el("button", {
            class: "jb-btn sm danger", type: "button",
            onclick: async () => {
              if (!confirm("Xoá trắng toàn bộ chữ trong ô System Instructions của phòng chat hiện tại?")) return;
              const ta = await ensureSysPromptInput();
              if (!ta) { toast("Không tìm thấy ô System Instructions!"); return; }
              setSysPromptValue(ta, "");
              toast("🧹 Đã xoá trắng ô System Instructions!");
            }
          }, "🧹 Xoá trắng System cũ")
        )
      ));

      /* --- BƯỚC 1: RA NGOÀI CHAT ĐỌC & TICK ĐÁNH DẤU --- */
      const titleInp = el("input", {
        class: "jb-inp",
        value: csCustomTitle,
        placeholder: defTitle,
        oninput: () => { csCustomTitle = titleInp.value; }
      });

      wrap.append(
        el("div", { class: "jb-box" },
          el("h4", {}, "1️⃣ Ra ngoài Chat đọc & Tick đánh dấu thông tin"),
          el("p", { class: "jb-hint", style: "margin:0 0 10px" },
            "Bấm vào từng mục để ra ngoài đoạn chat đọc và Tick đánh dấu. Chọn xong bấm “✅ Xong” trên thanh nổi để quay lại bảng này kiểm tra tên chat rồi bấm nút Chuyển Sinh ở dưới cùng!"
          ),
          el("div", { class: "jb-seg", style: "gap:8px" },
            el("button", {
              class: "jb-btn" + (csCart.p1.length ? " primary" : ""), type: "button",
              onclick: () => startCsPickMode("p1")
            }, `📌 Chọn Part 1 (Đã tick: ${csCart.p1.length})`),
            el("button", {
              class: "jb-btn" + (csCart.p2.length ? " primary" : ""), type: "button",
              onclick: () => startCsPickMode("p2")
            }, `💬 Chọn Part 2 (Đã tick: ${csCart.p2.length})`),
            el("button", {
              class: "jb-btn" + (csCart.branch ? " primary" : ""), type: "button",
              onclick: () => startCsPickMode("branch")
            }, csCart.branch ? `🌿 Đã chọn Branch: Lượt #${csCart.branch.no}` : "🌿 Chọn tin để Branch")
          ),
          csCart.branch ? el("div", { class: "jb-hint", style: "margin-top:8px;color:var(--jb-ink);font-weight:600" },
            `🌿 Điểm Branch đã đánh dấu: Lượt #${csCart.branch.no} (“${csCart.branch.preview}…”)`
          ) : null,
          (csCart.p1.length || csCart.p2.length || csCart.branch) ? el("div", { style: "margin-top:10px;padding-top:8px;border-top:1px dashed var(--jb-border, var(--jb-border-model));display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap" },
            el("span", { style: "font-size:12px;font-weight:700;color:var(--jb-ink)" }, `Giỏ: ${csCart.p1.length} Part 1 · ${csCart.p2.length} Part 2 · ${csCart.branch ? "1 điểm Branch" : "Chưa chọn Branch"}`),
            el("div", { class: "jb-seg" },
              el("button", { class: "jb-btn sm", type: "button", onclick: () => { csCart.p1 = []; csCart.p2 = []; csCart.branch = null; render(); } }, "🗑️ Xoá chọn hết"),
              (csCart.p1.length || csCart.p2.length) ? el("button", {
                class: "jb-btn sm", type: "button",
                onclick: () => {
                  const ta = el("textarea", { class: "jb-inp", rows: 10 }, buildReincarnateText());
                  ta.value = buildReincarnateText();
                  openModal("👁️ Xem / Chỉnh sửa Gói Chuyển Sinh", el("div", {},
                    el("div", { class: "jb-box" }, ta),
                    el("div", { style: "display:flex;justify-content:flex-end;gap:8px" },
                      el("button", { class: "jb-btn", type: "button", onclick: openReincarnateModal }, "← Quay lại"),
                      el("button", {
                        class: "jb-btn primary", type: "button",
                        onclick: () => {
                          const txt = ta.value.trim();
                          if (txt) {
                            Store.set("jb:reincarnatePkg", { text: txt, title: (csCustomTitle || "").trim() || defTitle, prof: getProfile(), fromChatId: chatId(), autoLand: false, ts: Date.now() });
                            copyText(txt, "✓ Đã lưu & copy nội dung đã sửa!");
                          }
                          openReincarnateModal();
                        }
                      }, "💾 Lưu & Copy")
                    )
                  ));
                }
              }, "👁️ Xem / Sửa bản gộp") : null
            )
          ) : null
        ),
        el("div", { class: "jb-box" },
          el("h4", {}, "2️⃣ Đặt tên cho phòng chat mới (Tự động đổi ngay khi sang chat mới)"),
          el("div", { style: "display:flex;gap:6px" },
            titleInp,
            el("button", { class: "jb-btn sm", type: "button", style: "flex:none", onclick: () => { csCustomTitle = defTitle; titleInp.value = defTitle; } }, "↩ Mặc định")
          ),
          el("p", { class: "jb-hint" }, "Tên mặc định sẽ tự đặt là: " + defTitle)
        ),
        el("div", { style: "display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap" },
          el("button", {
            class: "jb-btn", type: "button",
            onclick: () => {
              if (saveReincarnatePkg(false)) toast("✓ Đã gộp & copy gói vào bộ nhớ tạm!");
              render();
            }
          }, "📋 Chỉ Gộp & Copy gói"),
          el("button", {
            class: "jb-btn primary", type: "button",
            onclick: async () => {
              const pkg = saveReincarnatePkg(!!csCart.branch);
              if (!pkg) return;
              if (!csCart.branch) {
                toast("⚠️ Bạn chưa tick chọn tin để Branch! Hãy bấm “🌿 Chọn tin để Branch” trước nhé!");
                return;
              }
              const targetBr = csCart.branch;
              closeModal();
              if (!(await executeBranchOnPickedTurn(targetBr))) {
                pkg.autoLand = false;
                Store.set("jb:reincarnatePkg", pkg);
              }
            }
          }, csCart.branch ? `🌀 Gộp & Chuyển Sinh sang Chat mới (Branch #${csCart.branch.no})` : "🌀 Gộp & Chuyển Sinh sang Chat mới")
        )
      );
    };

    render();
    openModal("🌀 Trạm Chuyển Sinh & System Prompt", wrap);

    // Hút ở tab khác xong quay lại là bảng tự cập nhật, khỏi tải lại trang
    const onTabBack = () => {
      if (!wrap.isConnected) {
        window.removeEventListener("focus", onTabBack);
        window.removeEventListener("storage", onTabBack);
        document.removeEventListener("visibilitychange", onTabBack);
        return;
      }
      if (!document.hidden && pkgSig() !== lastPkgSig) render();
    };
    window.addEventListener("focus", onTabBack);
    window.addEventListener("storage", onTabBack);
    document.addEventListener("visibilitychange", onTabBack);
  }

/* ======================== 🗂️ TICK CHỌN XOÁ NHANH HISTORY ======================== */
  let histModeOn = false, histBusy = false, histStop = false, histBar = null;
  const histPicked = new Set();

  function isHistoryPage() {
    if (/\/(?:history|library)\b/i.test(location.pathname) || /\/prompts\/?$/i.test(location.pathname)) return true;
    if (/^\s*history\b/i.test(document.title || "")) return true;
    const act = $('ms-navbar a.active, nav a[aria-current="page"]');
    if (act && /\bhistory\b|lịch sử/i.test(act.textContent || "")) return true;
    return false;
  }

  function getHistoryRows() {
    const out = [];
    const seen = new Set();
    const root = $("main, ms-history, [class*='history' i]") || document.body;
    const btns = $$("button", root).filter((b) => {
      if (b.closest("[data-jb], ms-navbar, header, ms-toolbar, ms-right-side-panel, ms-prompt-box")) return false;
      const txt = ((b.textContent || "") + " " + (b.getAttribute("aria-label") || "") + " " + (b.getAttribute("mattooltip") || "") + " " + (b.getAttribute("title") || "")).toLowerCase();
      if (/\b(more_vert|more|options|actions|menu|tùy chọn)\b/.test(txt)) return true;
      const ic = b.querySelector("mat-icon, .material-symbols-outlined, .material-icons");
      if (ic && /more_vert|more_horiz/.test((ic.textContent || "") + " " + (ic.getAttribute("fonticon") || ""))) return true;
      return false;
    });
    for (const b of btns) {
      const row = b.closest("tr, mat-row, [role='row'], [role='listitem'], li, .history-item, .prompt-row") || b.parentElement?.parentElement;
      if (!row || seen.has(row)) continue;
      seen.add(row);
      const titleEl = row.querySelector("a, [class*='name' i], [class*='title' i], td:nth-child(2), [role='cell']:nth-child(2)");
      const rawTitle = ((titleEl ? titleEl.textContent : row.textContent) || "")
        .replace(/\b(?:Created by you|Shared with you|more_vert|chat_bubble\w*)\b/gi, "")
        .replace(/\s+/g, " ").trim().slice(0, 90) || "Đoạn chat";
      out.push({ row, moreBtn: b, title: rawTitle });
    }
    return out;
  }

  function syncHistoryCheckboxes(forceUpdate = false) {
    if (!isHistoryPage() || !histModeOn) {
      $$(".jb-hist-cb-wrap").forEach((n) => n.remove());
      return;
    }
    const items = getHistoryRows();
    for (const it of items) {
      const checked = histPicked.has(it.row);
      it.row.style.outline = checked ? "1.5px dashed var(--jb-accent)" : "";
      let wrap = it.row.querySelector(".jb-hist-cb-wrap");
      if (wrap && !forceUpdate) {
        const oldCb = wrap.querySelector("input");
        if (oldCb && oldCb.checked !== checked) oldCb.checked = checked;
        continue;
      }
      if (!wrap) {
        wrap = el("label", {
          class: "jb-hist-cb-wrap", "data-jb": "1",
          style: "display:inline-flex;align-items:center;justify-content:center;padding:4px 10px;margin-right:6px;cursor:pointer;user-select:none;z-index:10",
          onclick: (e) => e.stopPropagation()
        });
        const firstCell = it.row.querySelector("td, mat-cell, [role='cell']") || it.row;
        firstCell.prepend(wrap);
      }
      const cb = el("input", {
        type: "checkbox",
        checked,
        style: "width:18px;height:18px;cursor:pointer;accent-color:var(--jb-accent)",
        onchange: () => {
          if (cb.checked) histPicked.add(it.row);
          else histPicked.delete(it.row);
          it.row.style.outline = cb.checked ? "1.5px dashed var(--jb-accent)" : "";
          renderHistoryBar();
        }
      });
      wrap.replaceChildren(cb);
    }
  }

  let histConfirmWait = false;

  async function deleteOneHistoryRow(it) {
    if (!it.row.isConnected || !it.moreBtn.isConnected) return true;
    it.row.scrollIntoView({ block: "center" });
    await sleep(100);
    for (const ev of ["pointerenter", "mouseover", "pointerdown", "mousedown", "mouseup"]) {
      try { it.moreBtn.dispatchEvent(new MouseEvent(ev, { bubbles: true, cancelable: true, view: window })); } catch {}
    }
    it.moreBtn.click();

    let delItem = null;
    for (let i = 0; i < 24; i++) {
      await sleep(60);
      delItem = $$('.cdk-overlay-container [role="menuitem"], .cdk-overlay-container .mat-mdc-menu-item, .cdk-overlay-container button')
        .find((m) => !m.closest("[data-jb]") && /\b(delete|remove)\b|xóa|xoá/i.test((m.textContent || "") + " " + (m.getAttribute("aria-label") || "")));
      if (delItem) break;
    }
    if (!delItem) {
      $(".cdk-overlay-backdrop")?.click();
      return false;
    }
    delItem.click();

    let cf = null;
    for (let i = 0; i < 24; i++) {
      await sleep(65);
      cf = $$('.mat-mdc-dialog-container button, .cdk-overlay-container [role="dialog"] button, mat-dialog-container button')
        .find((b) => /\b(delete|confirm|ok|yes)\b|xóa|xoá|đồng ý/i.test((b.textContent || "") + " " + (b.getAttribute("aria-label") || "")) && !/cancel|hủy|no/i.test(b.textContent || ""));
      if (cf) break;
    }
    if (cf) cf.click();

    for (let w = 0; w < 35; w++) {
      await sleep(75);
      if (!it.row.isConnected) return true;
    }
    return !it.row.isConnected;
  }

  function renderHistoryBar() {
    if (!isHistoryPage()) {
      histModeOn = false;
      histConfirmWait = false;
      histPicked.clear();
      if (histBar) { histBar.remove(); histBar = null; }
      $$(".jb-hist-cb-wrap").forEach((n) => n.remove());
      return;
    }
    if (!histBar) {
      histBar = el("div", {
        id: "jb-hist-bar", "data-jb": "1",
        style: "position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147482850;max-width:calc(100vw - 16px);padding:6px 10px;border-radius:999px;background:rgba(var(--jb-panel),.98);border:1.5px solid var(--jb-accent);box-shadow:0 8px 24px rgba(0,0,0,.35);display:flex;align-items:center;gap:6px;overflow-x:auto;white-space:nowrap;scrollbar-width:none;font-family:var(--jb-font)"
      });
      document.body.append(histBar);
    }

    if (!histModeOn) {
      histBar.replaceChildren(
        el("button", {
          class: "jb-btn primary sm", type: "button", style: "border-radius:999px",
          onclick: () => { histModeOn = true; histConfirmWait = false; syncHistoryCheckboxes(true); renderHistoryBar(); toast("☑️ Đã hiện ô vuông Tick chọn ở đầu mỗi dòng History!"); }
        }, "🗂️ Tick chọn xoá nhanh History")
      );
      return;
    }

    for (const r of Array.from(histPicked)) if (!r.isConnected) histPicked.delete(r);
    const cnt = histPicked.size;
    if (!cnt) histConfirmWait = false;

    histBar.replaceChildren(
      el("span", { style: "font-size:12px;font-weight:700;color:var(--jb-ink);padding:0 4px" }, `Đã chọn: ${cnt}`),
      el("button", {
        class: "jb-btn sm", type: "button", style: "border-radius:999px",
        title: "Tự động tick các bản Branch of, Copy of, Untitled",
        onclick: () => {
          histConfirmWait = false;
          let added = 0;
          for (const it of getHistoryRows()) {
            if (/^(?:branch of|copy of|untitled)\b/i.test(it.title)) {
              histPicked.add(it.row);
              added++;
            }
          }
          syncHistoryCheckboxes(true);
          renderHistoryBar();
          toast(added ? `✓ Đã tự tick ${added} bản Branch / Copy / Untitled!` : "Không thấy bản Branch of / Copy of nào trên màn hình!");
        }
      }, "🌿 Tick Branch/Copy"),
      el("button", {
        class: "jb-btn sm", type: "button", style: "border-radius:999px",
        onclick: () => {
          histConfirmWait = false;
          const all = getHistoryRows();
          const allChecked = all.length > 0 && all.every((x) => histPicked.has(x.row));
          if (allChecked) histPicked.clear();
          else all.forEach((x) => histPicked.add(x.row));
          syncHistoryCheckboxes(true);
          renderHistoryBar();
        }
      }, "☑️ Chọn hết"),
      cnt ? el("button", {
        class: "jb-btn sm", type: "button", style: "border-radius:999px",
        onclick: () => {
          histConfirmWait = false;
          histPicked.clear();
          getHistoryRows().forEach((x) => { x.row.style.outline = ""; });
          syncHistoryCheckboxes(true);
          renderHistoryBar();
        }
      }, "Bỏ chọn") : "",
      el("button", {
        class: "jb-btn danger sm", type: "button",
        style: "border-radius:999px;" + (histConfirmWait ? "background:#ef4444;color:#fff;font-weight:800" : ""),
        disabled: histBusy || cnt === 0,
        onclick: async () => {
          if (histBusy || !cnt) return;
          if (!histConfirmWait) {
            histConfirmWait = true;
            renderHistoryBar();
            toast(`⚠️ Bấm vào nút đỏ thêm 1 lần nữa để XOÁ THẬT ${cnt} đoạn chat!`);
            return;
          }
          histConfirmWait = false;
          const targets = getHistoryRows().filter((x) => histPicked.has(x.row) || x.row.querySelector(".jb-hist-cb-wrap input:checked"));
          if (!targets.length) { toast("Không tìm thấy dòng đã chọn!"); return; }
          histBusy = true; histStop = false;
          renderHistoryBar();
          let okN = 0;
          for (let i = 0; i < targets.length; i++) {
            if (histStop) break;
            toast(`🗑️ Đang xoá ${i + 1}/${targets.length}: ${targets[i].title.slice(0, 26)}…`);
            if (await deleteOneHistoryRow(targets[i])) {
              okN++;
              histPicked.delete(targets[i].row);
            }
            await sleep(150);
          }
          histBusy = false;
          syncHistoryCheckboxes(true);
          renderHistoryBar();
          toast(`✓ Đã xoá xong ${okN}/${targets.length} đoạn chat khỏi History!`);
        }
      }, histBusy ? "⏳ Đang xoá…" : (histConfirmWait ? `⚠️ Bấm lần nữa để XOÁ (${cnt})` : `🗑️ Xoá (${cnt})`)),
      histBusy ? el("button", {
        class: "jb-btn sm", type: "button", style: "border-radius:999px",
        onclick: () => { histStop = true; }
      }, "⏹ Dừng") : el("button", {
        class: "jb-btn sm", type: "button", style: "border-radius:999px",
        onclick: () => {
          histModeOn = false;
          histConfirmWait = false;
          histPicked.clear();
          getHistoryRows().forEach((x) => { x.row.style.outline = ""; });
          $$(".jb-hist-cb-wrap").forEach((n) => n.remove());
          renderHistoryBar();
        }
      }, "✕")
    );
  }

  function checkHistoryPage() {
    if (isHistoryPage()) {
      if (!histBar) renderHistoryBar();
      if (histModeOn && !histBusy) syncHistoryCheckboxes(false);
    } else if (histBar) {
      renderHistoryBar();
    }
  }
  
  let fabEl = null, fabMenu = null, fabOpen = false;
  const fabPos = Store.get("jb:fab2", { side: "r", y: 0.45 });
  function closeFabMenu() { fabOpen = false; if (fabMenu) fabMenu.classList.remove("is-open"); }

  function placeFab() {
    if (!fabEl) return;
    const x = fabPos.side === "l" ? 8 : Math.max(8, window.innerWidth - 58);
    const y = clamp(Math.round(fabPos.y * window.innerHeight), 58, Math.max(58, window.innerHeight - 130));
    fabEl.style.left = x + "px"; fabEl.style.top = y + "px";
    if (fabMenu) {
      const mw = fabMenu.offsetWidth || Math.min(296, window.innerWidth - 24);
      const mx = fabPos.side === "r" ? clamp(x - mw - 10, 12, window.innerWidth - mw - 12) : clamp(x + 58, 12, window.innerWidth - mw - 12);
      const mh = fabMenu.offsetHeight || 310;
      const my = clamp(y - Math.round(mh / 2), 12, Math.max(12, window.innerHeight - mh - 12));
      fabMenu.style.left = mx + "px"; fabMenu.style.top = my + "px";
    }
  }

  function initSubAccountShareHelper() {
    try {
      const getActiveEmail = () => {
        for (const n of $$('[aria-label*="@"], [title*="@"], [data-email*="@"], img[alt*="@"]')) {
          const txt = (n.getAttribute("aria-label") || "") + " " + (n.getAttribute("title") || "") + " " + (n.getAttribute("data-email") || "") + " " + (n.getAttribute("alt") || "");
          const m = txt.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
          if (m && !/@(?:google|gstatic|example)\./i.test(m[0])) return m[0].toLowerCase();
        }
        for (const n of $$("ms-account-switcher, ms-navbar, header, ms-toolbar")) {
          const m = (n.textContent || "").match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
          if (m && !/@(?:google|gstatic|example)\./i.test(m[0])) return m[0].toLowerCase();
        }
        for (const sc of $$("script")) {
          const m = (sc.textContent || "").match(/\b([a-zA-Z0-9._%+-]+@(?:gmail|googlemail)\.com)\b/i);
          if (m) return m[1].toLowerCase();
        }
        return "";
      };

      const getSavedAccs = () => {
        const list = Store.get("jb:savedAccs", []);
        return Array.isArray(list) ? list : [];
      };

      const rememberActiveEmail = () => {
        const em = getActiveEmail();
        if (!em) return "";
        const list = getSavedAccs();
        if (!list.some((x) => x.toLowerCase() === em)) {
          list.push(em);
          Store.set("jb:savedAccs", list);
        }
        return em;
      };
      setTimeout(rememberActiveEmail, 2200);

      const switchToAccNow = (acc) => {
        toast(`🚀 Đang chuyển thẳng sang ${acc}…`);
        const cleanPath = location.pathname.replace(/^\/u\/\d+\//, "/");
        const u = new URL(location.origin + cleanPath + location.search);
        u.searchParams.set("authuser", acc);
        location.href = u.toString();
      };

      const triggerNativeSwitchAccount = async () => {
        // Đóng bảng Share nếu đang mở
        const doneBtn = $$("button").find((b) => !b.closest("[data-jb]") && /^(?:done|xong)$/i.test((b.textContent || "").trim()));
        if (doneBtn) doneBtn.click();
        $(".cdk-overlay-backdrop")?.click();
        await sleep(120);

        const accBtn =
          $("ms-account-switcher button, ms-account-switcher [role='button']") ||
          $$("button, a").find((b) => !b.closest("[data-jb], ms-chat-turn") && /(?:google account|tài khoản google|account switcher)/i.test((b.getAttribute("aria-label") || "") + " " + (b.getAttribute("title") || "")));
        if (!accBtn) {
          toast("Hãy bấm vào Avatar góc màn hình để chọn Switch Account nhé!");
          return;
        }
        accBtn.click();
        for (let i = 0; i < 16; i++) {
          await sleep(60);
          const swItem = $$('.cdk-overlay-container [role="menuitem"], .cdk-overlay-container button, .cdk-overlay-container a')
            .find((m) => !m.closest("[data-jb]") && /switch account|chuyển đổi tài khoản|đổi tài khoản/i.test((m.textContent || "") + " " + (m.getAttribute("aria-label") || "")));
          if (swItem) {
            swItem.click();
            toast("🔄 Đã mở bảng chọn tài khoản!");
            return;
          }
        }
      };

      let accDelMode = false, hideBarTimer = 0;
      const showAccSwitchBar = () => {
        clearTimeout(hideBarTimer);
        const curEmail = rememberActiveEmail();
        let bar = $("#jb-acc-switch-bar");
        if (!bar) {
          bar = el("div", {
            id: "jb-acc-switch-bar", "data-jb": "1",
            style: "position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:2147483640;display:flex;align-items:center;gap:6px;padding:7px 11px;border-radius:999px;background:rgba(var(--jb-panel),.98);border:1.5px solid var(--jb-accent);box-shadow:0 12px 32px rgba(0,0,0,.45);font:600 12px var(--jb-font);color:var(--jb-ink);max-width:calc(100vw - 16px);overflow-x:auto;white-space:nowrap;scrollbar-width:none"
          });
          document.body.append(bar);
        }

        const renderBar = () => {
          const allAccs = getSavedAccs();
          const otherAccs = allAccs.filter((x) => x.toLowerCase() !== curEmail);
          if (!allAccs.length) accDelMode = false;

          bar.replaceChildren(
            el("button", {
              class: "jb-btn primary sm", type: "button", style: "border-radius:999px;flex:none",
              onclick: () => { bar.remove(); triggerNativeSwitchAccount(); }
            }, "🔄 Mở Switch Account"),
            ...otherAccs.map((acc) => {
              const shortLbl = acc.replace(/@gmail\.com$/i, "");
              return el("button", {
                class: "jb-btn sm" + (accDelMode ? " danger" : ""), type: "button",
                style: "border-radius:999px;flex:none",
                title: accDelMode ? `Xoá ${acc} khỏi danh sách` : `Chuyển thẳng sang ${acc}`,
                onclick: () => {
                  if (accDelMode) {
                    Store.set("jb:savedAccs", getSavedAccs().filter((x) => x !== acc));
                    renderBar();
                    return;
                  }
                  bar.remove();
                  switchToAccNow(acc);
                }
              }, (accDelMode ? "✕ " : "🚀 ") + shortLbl);
            }),
            el("button", {
              class: "jb-btn sm", type: "button", style: "border-radius:999px;flex:none",
              title: "Lưu sẵn các email Gmail của bạn để chuyển 1 chạm",
              onclick: () => {
                const raw = prompt("Nhập email Gmail muốn thêm (có thể nhập nhiều email cách nhau dấu phẩy, VD: acc2@gmail.com, acc3@gmail.com):");
                if (!raw || !raw.trim()) return;
                const list = getSavedAccs();
                for (let part of raw.split(/[,\s]+/)) {
                  part = part.trim().toLowerCase();
                  if (!part) continue;
                  if (!part.includes("@") && !/^\d+$/.test(part)) part += "@gmail.com";
                  if (!list.some((x) => x.toLowerCase() === part)) list.push(part);
                }
                Store.set("jb:savedAccs", list);
                accDelMode = false;
                renderBar();
                toast("✓ Đã lưu vào danh sách đổi Acc nhanh!");
              }
            }, "+ Acc"),
            otherAccs.length ? el("button", {
              class: "jb-btn sm" + (accDelMode ? " danger" : ""), type: "button", style: "border-radius:999px;flex:none",
              title: "Xoá bớt Acc đã lưu",
              onclick: () => { accDelMode = !accDelMode; renderBar(); }
            }, accDelMode ? "Xong" : "🗑️") : "",
            el("button", {
              class: "jb-btn sm", type: "button", style: "border-radius:999px;flex:none",
              onclick: () => bar.remove()
            }, "✕")
          );
        };

        renderBar();
        hideBarTimer = setTimeout(() => { if (bar.isConnected) bar.remove(); }, 45000);
      };

      const patchShareIframes = () => {
        try {
          // Có bảng Share thật thì mới đi tìm email (trước đây quét cả trang mỗi lần chat nhúc nhích)
          const isShareSrc = (u) => /(?:drive|docs)\.google\.com/i.test(u) && /sharing|picker|share/i.test(u);
          if (!$$("iframe").some((f) => isShareSrc(f.getAttribute("src") || f.src || ""))) return;
          const email = rememberActiveEmail();
          const uIdx = (location.pathname.match(/\/u\/(\d+)\//) || [])[1] || new URLSearchParams(location.search).get("authuser");
          const authVal = email || uIdx;
          for (const f of $$("iframe")) {
            const cur = f.getAttribute("src") || f.src || "";
            if (!cur || !/(?:drive|docs)\.google\.com/i.test(cur) || !/sharing|picker|share/i.test(cur)) continue;
            if (!f.dataset.jbBarShown) {
              f.dataset.jbBarShown = "1";
              showAccSwitchBar();
            }
            if (!authVal || f.dataset.jbShareFixed === cur) continue;
            const u = new URL(cur, location.origin);
            if (u.searchParams.get("authuser") === String(authVal) && !/^\/u\/\d+\//.test(u.pathname)) continue;
            u.pathname = u.pathname.replace(/^\/u\/\d+\//, "/");
            u.searchParams.set("authuser", String(authVal));
            if (u.searchParams.has("user")) u.searchParams.set("user", String(authVal));
            const nextUrl = u.toString();
            f.dataset.jbShareFixed = nextUrl;
            f.src = nextUrl;
            toast("🔓 Đã đồng bộ bảng Share theo Acc đang dùng!");
          }
        } catch {}
      };

      document.addEventListener("click", (e) => {
        const btn = e.target && e.target.closest ? e.target.closest("button") : null;
        if (!btn || btn.closest("[data-jb], ms-chat-turn")) return;
        const sig = ((btn.getAttribute("aria-label") || "") + " " + (btn.getAttribute("mattooltip") || "") + " " + (btn.textContent || "")).toLowerCase();
        if (/\bshare\b|chia sẻ/.test(sig)) setTimeout(showAccSwitchBar, 150);
      }, true);

      if (document.body) {
        new MutationObserver(patchShareIframes).observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["src"]
        });
      }
    } catch {}
  }
/* ======================== 💿 ĐĨA TRÒN AUDIO (SHEET GÀ + SHEET RIÊNG + 2 KÊNH · 0% LAG) ======================== */
  const GA_AUDIO_SHEET_URL = "https://docs.google.com/spreadsheets/d/118Oob_0o9njLnDh9GPArJ4vexG3jHv9rkA5-p_48ylc/export?format=csv";

  const DEFAULT_YT_CHANNELS = [
    { id: "ch-muny", name: "Muny Lấp Lánh", url: "https://www.youtube.com/@munylaplanh", builtin: true },
    { id: "ch-lyly", name: "LyLy Audio",    url: "https://www.youtube.com/@lylyaudio-s1u", builtin: true }
  ];

  const ytData = (() => {
    const raw = Store.get("jb:ytAudioV1", null);
    return {
      discOn: !!(raw && raw.discOn),
      userSheetUrl: (raw && typeof raw.userSheetUrl === "string") ? raw.userSheetUrl : "",
      userSheetTracks: (raw && Array.isArray(raw.userSheetTracks)) ? raw.userSheetTracks : [],
      gaSheetTracks: (raw && raw.gaSheetTracks && typeof raw.gaSheetTracks === "object") ? raw.gaSheetTracks : {},
      gaExtraSources: (raw && Array.isArray(raw.gaExtraSources)) ? raw.gaExtraSources : [],
      gaSheetTs: (raw && +raw.gaSheetTs) || 0,
      customSources: (raw && Array.isArray(raw.customSources)) ? raw.customSources : [],
      singles: (raw && Array.isArray(raw.singles)) ? raw.singles : [],
playlists: (raw && Array.isArray(raw.playlists)) ? raw.playlists : [],
      cache: (raw && raw.cache && typeof raw.cache === "object") ? raw.cache : {},
      prog: (raw && raw.prog && typeof raw.prog === "object") ? raw.prog : {},
      last: (raw && raw.last && typeof raw.last === "object") ? raw.last : null,
      rate: (raw && +raw.rate) || 1
    };
  })();
  const saveYtData = () => Store.set("jb:ytAudioV1", ytData);

  let discFab = null, discPop = null, discHead = null, ytWrap = null, discCtrl = null, ytIfr = null;
  let discOpen = false, ytPlaying = false, ytShowVid = false;
  let ytCur = null, ytCurT = 0, ytCurD = 0, ytLastSaveTs = 0, ytGotInfo = false;
  let ytListenT = 0, ytAutoPeekT = 0, ytSleepTimer = 0, ytSleepEnd = 0, ytSleepTick = 0;
  let ytLibTab = "ch-muny", ytFilter = "unplayed", ytSearch = "", ytUserSheetCh = "", ytCurPlId = "";
  const ytResumedIds = new Set();
  const discPos = Store.get("jb:discPos", { side: "l", y: 0.72 });

  const ytThumb = (id) => id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : "";

  function ytFmtTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const p2 = (n) => String(n).padStart(2, "0");
    return h > 0 ? `${h}:${p2(m)}:${p2(s)}` : `${m}:${p2(s)}`;
  }

  function ytExtractVidId(str) {
    const m = String(str || "").match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/live\/|\/embed\/|yt:video:)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : "";
  }

  function ytAllSources() {
    const out = [...DEFAULT_YT_CHANNELS];
    const seenIds = new Set(out.map((s) => s.id));
    const seenNames = new Set(out.map((s) => s.name.trim().toLowerCase()));
    for (const s of (ytData.gaExtraSources || [])) {
      if (s && s.id && !seenIds.has(s.id) && !seenNames.has((s.name || "").trim().toLowerCase())) {
        seenIds.add(s.id); seenNames.add((s.name || "").trim().toLowerCase());
        out.push(s);
      }
    }
    for (const s of (ytData.customSources || [])) {
      if (s && s.id && !seenIds.has(s.id)) {
        seenIds.add(s.id);
        out.push(s);
      }
    }
    return out;
  }

  async function ytHttpGet(url) {
    let lastErr = "Lỗi mạng";
    if (typeof GM_xmlhttpRequest === "function") {
      try {
        return await new Promise((resolve, reject) => {
          GM_xmlhttpRequest({
            method: "GET", url, timeout: 15000,
            onload: (r) => (r.status >= 200 && r.status < 400 && r.responseText) ? resolve(r.responseText) : reject(new Error("HTTP " + r.status)),
            onerror: () => reject(new Error("GM lỗi")),
            ontimeout: () => reject(new Error("Timeout"))
          });
        });
      } catch (e) { lastErr = e.message || lastErr; }
    }
    try {
      const r = await fetch(url, { credentials: "omit", cache: "no-store" });
      if (r.ok) return await r.text();
      lastErr = "HTTP " + r.status;
    } catch (e) { lastErr = e.message || lastErr; }
    throw new Error(lastErr);
  }

  /* ----- ĐỌC GOOGLE SHEET AUDIO (HỖ TRỢ 3 CỘT: KÊNH | TÊN | LINK & 2 CỘT: TÊN | LINK + LINK ẨN CTRL+K) ----- */
  function ytUnwrapGoogleHref(href) {
    try {
      const u = new URL(href);
      if (/google\.com$/i.test(u.hostname) && u.pathname === "/url") return u.searchParams.get("q") || u.searchParams.get("url") || href;
    } catch {}
    return href;
  }

  function ytParseAudioSheetHtml(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const trs = Array.from(doc.querySelectorAll("table.waffle tbody tr, table tbody tr"));
    const out = [], seen = new Set();
    for (const tr of trs) {
      const tds = Array.from(tr.querySelectorAll("td"));
      if (tds.length < 2) continue;
      const readTd = (td) => {
        if (!td) return { text: "", link: "" };
        const cl = td.cloneNode(true);
        cl.querySelectorAll("br").forEach((br) => br.replaceWith(" "));
        let link = "";
        for (const a of cl.querySelectorAll("a[href]")) {
          const u = ytUnwrapGoogleHref(a.getAttribute("href") || "");
          if (ytExtractVidId(u)) { link = u; break; }
        }
        return { text: (cl.textContent || "").replace(/\s+/g, " ").trim(), link };
      };
      const c0 = readTd(tds[0]), c1 = readTd(tds[1]), c2 = readTd(tds[2]);
      let ch = "", title = "", id = "";
      const id2 = ytExtractVidId(c2.link || c2.text);
      const id1 = ytExtractVidId(c1.link || c1.text);
      const id0 = ytExtractVidId(c0.link || c0.text);
      if (id2) { ch = c0.text; title = c1.text || c0.text; id = id2; }
      else if (id1) { title = c0.text; id = id1; }
      else if (id0) { title = c0.text || c1.text; id = id0; }
      if (!id || !title || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, title, ch: ch.trim() });
    }
    return out;
  }

  function ytParseAudioSheetCsv(csv) {
    const rows = parseCSV(csv).filter((r) => r.some((c) => c.trim()));
    const out = [], seen = new Set();
    for (const r of rows) {
      const c0 = (r[0] || "").trim(), c1 = (r[1] || "").trim(), c2 = (r[2] || "").trim();
      let ch = "", title = "", id = "";
      if (ytExtractVidId(c2)) { ch = c0; title = c1 || c0; id = ytExtractVidId(c2); }
      else if (ytExtractVidId(c1)) { title = c0; id = ytExtractVidId(c1); }
      else if (ytExtractVidId(c0)) { title = c1 || c0; id = ytExtractVidId(c0); }
      if (!id || !title || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, title, ch });
    }
    return out;
  }

  async function ytFetchSheetRows(sheetUrl) {
    const rawUrl = normalizeSheetUrl(sheetUrl);
    if (!rawUrl) throw new Error("Chưa dán link Google Sheets!");
    const m = String(rawUrl).match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    const bust = Date.now();
    if (m) {
      const id = m[1], gid = (String(rawUrl).match(/gid=(\d+)/) || [])[1];
      const htmlUrl = `https://docs.google.com/spreadsheets/d/${id}/htmlview?${gid ? `gid=${gid}&` : ""}_t=${bust}`;
      const expUrl  = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&${gid ? `gid=${gid}&` : ""}_t=${bust}`;
      try {
        const list = ytParseAudioSheetHtml(await ytHttpGet(htmlUrl));
        if (list.length) return list;
      } catch {}
      try {
        const txt = await ytHttpGet(expUrl);
        if (!/^\s*<!doctype html|^\s*<html/i.test(txt)) {
          const list = ytParseAudioSheetCsv(txt);
          if (list.length) return list;
        }
      } catch {}
    }
    const fallbackTxt = await fetchText(rawUrl);
    return /^\s*<!doctype html|^\s*<html/i.test(fallbackTxt) ? ytParseAudioSheetHtml(fallbackTxt) : ytParseAudioSheetCsv(fallbackTxt);
  }

  function ytMatchGaChannelId(chName) {
    const low = String(chName || "").trim().toLowerCase();
    if (!low) return "ch-muny";
    if (low.includes("muny")) return "ch-muny";
    if (low.includes("lyly") || low.includes("ly ly")) return "ch-lyly";
    return "ga-ch-" + low.replace(/[^a-z0-9\u00C0-\u1EF9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 28);
  }

  async function ytSyncGaAudioSheet(silent = false) {
    if (!GA_AUDIO_SHEET_URL) return 0;
    try {
      if (!silent) toast("🔄 Đang đồng bộ Kho Audio từ Sheet của Gà…");
      const rows = await ytFetchSheetRows(GA_AUDIO_SHEET_URL);
      const map = { "ch-muny": [], "ch-lyly": [] };
      const extraMap = new Map();
      for (const r of rows) {
        const cid = ytMatchGaChannelId(r.ch);
        if (!map[cid]) {
          map[cid] = [];
          extraMap.set(cid, { id: cid, name: r.ch || "Kho Gà", url: "", fromGaSheet: true, builtin: true });
        }
        map[cid].push({ id: r.id, title: r.title });
      }
      ytData.gaSheetTracks = map;
      ytData.gaExtraSources = Array.from(extraMap.values());
      ytData.gaSheetTs = Date.now();
      saveYtData();
      if (!silent) toast(`✓ Đã đồng bộ ${rows.length} tập từ Sheet của Gà!`);
      return rows.length;
    } catch (e) {
      if (!silent) toast("Lỗi tải Sheet Gà: " + (e.message || e));
      return 0;
    }
  }

  async function ytSyncUserAudioSheet(silent = false) {
    const url = (ytData.userSheetUrl || "").trim();
    if (!url) { if (!silent) toast("Chưa dán link Google Sheet Audio riêng!"); return 0; }
    try {
      if (!silent) toast("🔄 Đang tải Sheet Audio riêng của bạn…");
      const rows = await ytFetchSheetRows(url);
      ytData.userSheetTracks = rows;
      saveYtData();
      if (!silent) toast(`✓ Đã tải ${rows.length} tập từ Sheet riêng!`);
      return rows.length;
    } catch (e) {
      if (!silent) toast("Lỗi tải Sheet riêng: " + (e.message || e));
      return 0;
    }
  }

  function ytParseRssJson(txt) {
    try {
      const d = JSON.parse(txt);
      if (!d || d.status !== "ok" || !Array.isArray(d.items)) return { videos: [], feedTitle: "" };
      const out = [], seen = new Set();
      for (const it of d.items) {
        const id = ytExtractVidId(it.link || it.guid || "");
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const title = String(it.title || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
        if (title) out.push({ id, title });
      }
      return { videos: out, feedTitle: String((d.feed && d.feed.title) || "").trim() };
    } catch { return { videos: [], feedTitle: "" }; }
  }

  async function ytSyncSource(src, silent = false) {
    if (!src) return [];
    if (src.fromGaSheet) { await ytSyncGaAudioSheet(silent); return ytGetTracks(src.id); }
    if (!src.url) return ytGetTracks(src.id);
    if (!silent) toast(`🔄 Đang cập nhật tập mới của ${src.name}…`);
    const cleanUrl = src.url.replace(/[?&]si=[^&]*/gi, "").replace(/[?&]+$/, "");
    const plM = cleanUrl.match(/[?&]list=([a-zA-Z0-9_-]+)/i);
    const chM = cleanUrl.match(/\/channel\/(UC[a-zA-Z0-9_-]{20,})/);
    const rssTarget = plM
      ? `https://www.youtube.com/feeds/videos.xml?playlist_id=${plM[1]}`
      : (chM ? `https://www.youtube.com/feeds/videos.xml?channel_id=${chM[1]}` : cleanUrl);
    try {
      const rj = ytParseRssJson(await ytHttpGet(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssTarget)}`));
      if (rj.videos.length) {
        const oldList = (ytData.cache[src.id] && ytData.cache[src.id].videos) || [];
        const seen = new Set(rj.videos.map((x) => x.id));
        const merged = [...rj.videos, ...oldList.filter((x) => x && x.id && !seen.has(x.id))];
        ytData.cache[src.id] = { ts: Date.now(), videos: merged };
        saveYtData();
      }
    } catch {}
    if (src.builtin) await ytSyncGaAudioSheet(true);
    const all = ytGetTracks(src.id);
    if (!silent) toast(`✓ ${src.name}: hiện có ${all.length} tập!`);
    return all;
  }

  function ytGetTracks(srcId) {
if (String(srcId || "").startsWith("mypl-")) {
      const pl = (ytData.playlists || []).find((x) => x.id === srcId);
      return pl && Array.isArray(pl.items) ? pl.items : [];
    }
    if (srcId === "__usersheet__") {
      const list = ytData.userSheetTracks || [];
      return ytUserSheetCh ? list.filter((x) => (x.ch || "").toLowerCase() === ytUserSheetCh.toLowerCase()) : list;
    }
    if (srcId === "__singles__") return ytData.singles || [];
    if (srcId === "__history__") {
      return Object.entries(ytData.prog || {})
        .filter(([, p]) => p && p.title && (p.done || p.t > 5))
        .sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0))
        .map(([id, p]) => ({ id, title: p.title, srcId: p.srcId || "__singles__", srcName: p.srcName || "YouTube" }));
    }
    // Gộp: Tập mới nhất từ RSS / Hút tay + toàn bộ tập của kênh đó trên Sheet của Gà (chống trùng ID)
    const rssOrHarv = (ytData.cache[srcId] && ytData.cache[srcId].videos) || [];
    const fromSheet = (ytData.gaSheetTracks && ytData.gaSheetTracks[srcId]) || [];
    const out = [], seen = new Set();
    for (const v of [...rssOrHarv, ...fromSheet]) {
      if (v && v.id && !seen.has(v.id)) { seen.add(v.id); out.push(v); }
    }
    return out;
  }

  function ytCmd(func, args = []) {
    if (!ytIfr || !ytIfr.contentWindow) return;
    try { ytIfr.contentWindow.postMessage(JSON.stringify({ event: "command", func, args }), "*"); } catch {}
  }

  function ytSetVideoVisible(show) {
    ytShowVid = !!show && !!ytIfr;
    if (ytWrap) ytWrap.classList.toggle("is-show", ytShowVid);
    const vBtn = discCtrl && $("#jb-dp-vidbtn", discCtrl);
    if (vBtn) vBtn.classList.toggle("is-on", ytShowVid);
    if (discOpen) placeDisc();
  }

  function ytDestroyPlayer() {
    clearInterval(ytListenT); ytListenT = 0;
    clearTimeout(ytAutoPeekT); ytAutoPeekT = 0;
    ytPlaying = false; ytGotInfo = false; ytShowVid = false;
    if (ytWrap) { ytWrap.replaceChildren(); ytWrap.classList.remove("is-show"); }
    ytIfr = null;
    updateDiscVisual();
  }

  function ytSaveProgress(force = false) {
    if (!ytCur || !ytCur.id) return;
    const now = Date.now();
    if (!force && now - ytLastSaveTs < 2500) return;
    ytLastSaveTs = now;
    const prev = ytData.prog[ytCur.id] || {};
    const d = ytCurD || prev.d || 0;
    const done = prev.done || (d > 30 && ytCurT / d >= 0.95);
    ytData.prog[ytCur.id] = {
      t: Math.floor(ytCurT || 0), d: Math.floor(d), done,
      title: ytCur.title, srcId: ytCur.srcId, srcName: ytCur.srcName, ts: now
    };
    saveYtData();
  }

  function updateDiscVisual() {
    if (discFab) {
      discFab.classList.toggle("is-spin", ytPlaying);
      const pct = ytCurD > 0 ? clamp(Math.round((ytCurT / ytCurD) * 100), 0, 100) : 0;
      discFab.style.setProperty("--jb-disc-p", pct + "%");
      discFab.style.display = ytData.discOn ? "flex" : "none";
    }
    $$(".jb-disc-menu-btn").forEach((b) => {
      b.style.borderColor = ytData.discOn ? "var(--jb-accent)" : "";
      b.style.background = ytData.discOn ? "var(--jb-accent-soft)" : "";
    });
    if (discPop && discOpen) updateDiscLive();
  }

  function ytMountEmbed(embUrl) {
    ytDestroyPlayer();
    if (!ytWrap) return;
    ytIfr = el("iframe", {
      id: "jb-yt-ifr", src: embUrl,
      allow: "autoplay; encrypted-media; picture-in-picture",
      allowfullscreen: true, referrerpolicy: "strict-origin-when-cross-origin"
    });
    ytWrap.replaceChildren(
      el("div", { class: "jb-yt-tip" }, "👆 Chạm ▶️ 1 lần để có tiếng (tự cuộn gọn khi đang phát)"),
      ytIfr
    );
    const pingListen = () => {
      if (!ytIfr || !ytIfr.contentWindow) return;
      try {
        ytIfr.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");
        ytIfr.contentWindow.postMessage(JSON.stringify({ event: "command", func: "addEventListener", args: ["onStateChange"] }), "*");
      } catch {}
    };
    ytIfr.onload = () => { pingListen(); setTimeout(pingListen, 450); };
    let tries = 0;
    ytListenT = setInterval(() => {
      if (ytGotInfo || ++tries > 16) { clearInterval(ytListenT); ytListenT = 0; return; }
      pingListen();
    }, 550);
    ytAutoPeekT = setTimeout(() => {
      if (!ytPlaying && ytIfr && ytIfr.isConnected) { openDiscPopUI(true); ytSetVideoVisible(true); }
    }, 1800);
  }

  function ytPlayTrack(track, srcId, srcName, forceStart0 = false) {
    if (!track || !track.id) return;
    ytData.discOn = true;
    const prevP = ytData.prog[track.id] || {};
    const startSec = forceStart0 ? 0 : (prevP.done ? 0 : Math.max(0, Math.floor(prevP.t || 0)));
    if (prevP.done) { prevP.done = false; prevP.t = 0; ytData.prog[track.id] = prevP; }

    ytCur = { id: track.id, title: track.title || "YouTube", srcId: srcId || "__singles__", srcName: srcName || "YouTube", isPlaylist: false };
    ytCurT = startSec;
    ytCurD = prevP.d || 0;
    ytData.last = { id: ytCur.id, title: ytCur.title, srcId: ytCur.srcId, srcName: ytCur.srcName };
    ytResumedIds.add(track.id);
    ytSaveProgress(true);

    const embUrl = `https://www.youtube.com/embed/${track.id}?enablejsapi=1&playsinline=1&autoplay=1&rel=0&start=${startSec}&origin=${encodeURIComponent(location.origin)}`;
    ytMountEmbed(embUrl);
    renderDiscHeadAndCtrl();
    openDiscPopUI(true);
    updateDiscVisual();
    toast(startSec > 5 ? `💿 Phát tiếp từ ${ytFmtTime(startSec)}` : `💿 Đang mở: ${track.title.slice(0, 34)}…`);
  }

  function ytSkipStep(dir, fromAuto = false) {
    if (!ytCur) { toast("Chưa chọn tập nào!"); return; }
    const list = ytGetTracks(ytCur.srcId);
    if (!list.length) { toast("Danh sách này đang trống hoặc chỉ có 1 bài!"); return; }
    const idx = list.findIndex((x) => x.id === ytCur.id);

    if (String(ytCur.srcId || "").startsWith("mypl-")) {
      const pl = (ytData.playlists || []).find((x) => x.id === ytCur.srcId);
      if (dir < 0) {
        ytPlayTrack(list[idx > 0 ? idx - 1 : list.length - 1], ytCur.srcId, ytCur.srcName);
        return;
      }
      if (idx >= 0 && idx + 1 < list.length) {
        ytPlayTrack(list[idx + 1], ytCur.srcId, ytCur.srcName);
        return;
      }
      if (!fromAuto || (pl && pl.loop)) {
        ytPlayTrack(list[0], ytCur.srcId, ytCur.srcName);
        return;
      }
      toast("🎉 Đã phát hết toàn bộ Danh sách phát!");
      return;
    }

    if (dir < 0) {
      ytPlayTrack(list[idx > 0 ? idx - 1 : list.length - 1], ytCur.srcId, ytCur.srcName);
      return;
    }
    for (let step = 1; step <= list.length; step++) {
      const cand = list[(Math.max(0, idx) + step) % list.length];
      if (!ytData.prog[cand.id]?.done) {
        ytPlayTrack(cand, ytCur.srcId, ytCur.srcName);
        return;
      }
    }
    toast("🎉 Bạn đã nghe hết tập chưa nghe trong mục này rồi!");
  }
  async function ytPlayRandom(specificSrcId = null) {
    let pool = [];
    if (specificSrcId && specificSrcId !== "__history__") {
      const srcObj = ytAllSources().find((s) => s.id === specificSrcId);
      let list = ytGetTracks(specificSrcId);
      if (!list.length && srcObj) list = await ytSyncSource(srcObj, true);
      const sNm = specificSrcId === "__usersheet__" ? "Sheet riêng" : (srcObj ? srcObj.name : "Clip lẻ");
      pool = list.filter((v) => !ytData.prog[v.id]?.done).map((v) => ({ v, srcId: specificSrcId, srcName: v.ch || sNm }));
    } else {
      for (const s of ytAllSources()) {
        for (const v of ytGetTracks(s.id)) if (!ytData.prog[v.id]?.done) pool.push({ v, srcId: s.id, srcName: s.name });
      }
      for (const v of (ytData.userSheetTracks || [])) if (!ytData.prog[v.id]?.done) pool.push({ v, srcId: "__usersheet__", srcName: v.ch || "Sheet riêng" });
      for (const v of ytData.singles) if (!ytData.prog[v.id]?.done) pool.push({ v, srcId: "__singles__", srcName: "Clip lẻ" });
      if (!pool.length) {
        await ytSyncGaAudioSheet(true);
        for (const s of ytAllSources()) {
          for (const v of ytGetTracks(s.id)) if (!ytData.prog[v.id]?.done) pool.push({ v, srcId: s.id, srcName: s.name });
        }
      }
    }
    if (!pool.length) { toast("Chưa có tập chưa nghe nào — bấm 🔄 Đồng bộ hoặc dán link nhé!"); return; }
    let cands = pool.length > 1 && ytCur ? pool.filter((x) => x.v.id !== ytCur.id) : pool;
    if (!cands.length) cands = pool;
    const pick = cands[Math.floor(Math.random() * cands.length)];
    ytPlayTrack(pick.v, pick.srcId, pick.srcName);
  }

  const SLEEP_STEPS = [0, 15, 30, 60];
  let ytSleepMins = 0;
  function ytCycleSleep() {
    ytSleepMins = SLEEP_STEPS[(SLEEP_STEPS.indexOf(ytSleepMins) + 1) % SLEEP_STEPS.length];
    clearTimeout(ytSleepTimer); ytSleepTimer = 0;
    clearInterval(ytSleepTick); ytSleepTick = 0;
    if (!ytSleepMins) { ytSleepEnd = 0; toast("🌙 Đã tắt hẹn giờ ngủ"); }
    else {
      ytSleepEnd = Date.now() + ytSleepMins * 60000;
      ytSleepTimer = setTimeout(() => {
        ytSleepMins = 0; ytSleepEnd = 0;
        clearInterval(ytSleepTick); ytSleepTick = 0;
        ytCmd("pauseVideo"); ytPlaying = false; ytSaveProgress(true);
        updateDiscVisual(); toast("🌙 Hết giờ ngủ — đã tự dừng Audio!");
      }, ytSleepMins * 60000);
      ytSleepTick = setInterval(() => { if (discOpen) updateDiscLive(); }, 15000);
      toast(`🌙 Hẹn tự tắt sau ${ytSleepMins} phút!`);
    }
    updateDiscLive();
  }

  const SPEED_STEPS = [1, 1.25, 1.5, 1.75, 2];
  function ytCycleSpeed() {
    ytData.rate = SPEED_STEPS[(SPEED_STEPS.indexOf(ytData.rate) + 1) % SPEED_STEPS.length];
    saveYtData();
    ytCmd("setPlaybackRate", [ytData.rate]);
    updateDiscLive();
    toast(`⚡ Tốc độ phát: ${ytData.rate}x`);
  }

  function ytMarkCurrentDone(autoAdvance = true) {
    if (!ytCur || !ytCur.id) return;
    ytData.prog[ytCur.id] = Object.assign(ytData.prog[ytCur.id] || {}, {
      t: Math.floor(ytCurT || 0), d: Math.floor(ytCurD || 0), done: true,
      title: ytCur.title, srcId: ytCur.srcId, srcName: ytCur.srcName, ts: Date.now()
    });
    saveYtData();
    if (autoAdvance) { toast("✅ Đã đánh dấu Đã nghe! Chuyển tập kế…"); ytSkipStep(1, true); }
  }

  function ytApplyHarvestBatch(batch) {
    if (!batch || !Array.isArray(batch.videos) || !batch.videos.length) return 0;
    const cleanVids = batch.videos.filter((v) => v && /^[a-zA-Z0-9_-]{11}$/.test(v.id) && v.title).map((v) => ({ id: v.id, title: String(v.title).trim(), dur: String(v.dur || "").trim() }));
    if (!cleanVids.length) return 0;
    if (batch.kind === "single" && cleanVids.length === 1) {
      const v = cleanVids[0];
      if (!ytData.singles.some((x) => x.id === v.id)) {
        ytData.singles.unshift({ id: v.id, title: v.title, dur: v.dur, ts: Date.now() });
        saveYtData(); return 1;
      }
      return 0;
    }
    const normKey = (u) => String(u || "").toLowerCase().replace(/[?&]si=[^&]*/g, "").replace(/\/(?:videos|featured|playlists|shorts|streams)\/?$/i, "").replace(/\/+$/, "");
    const bKey = normKey(batch.url);
    let target = ytAllSources().find((s) => (s.url && normKey(s.url) === bKey) || (s.name && batch.name && s.name.trim().toLowerCase() === batch.name.trim().toLowerCase()));
    if (!target) {
      target = { id: (batch.kind === "playlist" ? "pl-" : "ch-") + uid(), name: batch.name || "Kênh YouTube", url: batch.url || "", kind: batch.kind === "playlist" ? "playlist" : "channel" };
      ytData.customSources.unshift(target);
    }
    const curCache = ytData.cache[target.id] || { ts: 0, videos: [] };
    const oldList = Array.isArray(curCache.videos) ? curCache.videos : [];
    const seen = new Set(cleanVids.map((x) => x.id));
    ytData.cache[target.id] = { ts: Date.now(), videos: [...cleanVids, ...oldList.filter((x) => x && x.id && !seen.has(x.id))] };
    ytLibTab = target.id;
    saveYtData();
    return cleanVids.length;
  }

  function pullYtBridgeQueue() {
    try {
      if (typeof GM_getValue !== "function" || typeof GM_setValue !== "function") return 0;
      const raw = GM_getValue("jb:ytBridgeQueue", "[]");
      const q = Array.isArray(raw) ? raw : JSON.parse(raw || "[]");
      if (!Array.isArray(q) || !q.length) return 0;
      GM_setValue("jb:ytBridgeQueue", "[]");
      let total = 0, lastName = "";
      for (const b of q) { const n = ytApplyHarvestBatch(b); if (n > 0) { total += n; lastName = b.name || lastName; } }
      if (total > 0) toast(`💿 Đã tự nạp ${total} tập của “${lastName || "YouTube"}” vào Tủ Audio!`);
      return total;
    } catch { return 0; }
  }
  window.addEventListener("focus", pullYtBridgeQueue);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pullYtBridgeQueue(); });
  setTimeout(pullYtBridgeQueue, 1200);

  async function ytQuickPasteAndPlay(onDone) {
    let raw = "";
    try { if (navigator.clipboard && navigator.clipboard.readText) raw = (await navigator.clipboard.readText()) || ""; } catch {}
    if (!raw || (!/youtu\.?be/i.test(raw) && !raw.includes("__jbYtHarv"))) {
      raw = prompt("Dán link Clip / Kênh / Playlist YouTube (hoặc mã Hút):") || "";
    }
    raw = raw.trim();
    if (!raw) return;
    if (raw.startsWith("{") && raw.includes("__jbYtHarv")) {
      try {
        const d = JSON.parse(raw);
        const n = ytApplyHarvestBatch(d.batch);
        if (n > 0) { toast(`💿 Đã nạp ${n} tập của “${d.batch.name}” vào Tủ Audio!`); if (onDone) onDone(); return; }
      } catch {}
    }
    if (!/youtu\.?be/i.test(raw)) { toast("Link này không phải link YouTube!"); return; }

    const clean = normUrl(raw).replace(/[?&]si=[^&]*/gi, "").replace(/[?&]+$/, "");
    const plM = clean.match(/[?&]list=([a-zA-Z0-9_-]+)/i);
    const vid = ytExtractVidId(clean);
    const isPlaylist = plM && (/\/playlist\b/i.test(clean) || !vid);

    if (vid && !isPlaylist) {
      toast("⏳ Đang lấy tên clip…");
      let title = "";
      try {
        const oe = JSON.parse(await ytHttpGet(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${vid}&format=json`));
        title = oe.title || "";
      } catch {}
      title = title || `Clip YouTube (${vid})`;
      const item = { id: vid, title, ts: Date.now() };
      if (!ytData.singles.some((x) => x.id === vid)) { ytData.singles.unshift(item); saveYtData(); }
      if (onDone) onDone();
      ytPlayTrack(item, "__singles__", "Clip lẻ");
      return;
    }

    const newSrc = { id: (isPlaylist ? "pl-" : "ch-") + uid(), name: isPlaylist ? "Playlist riêng" : "Kênh riêng", url: clean, kind: isPlaylist ? "playlist" : "channel" };
    ytData.customSources.unshift(newSrc);
    saveYtData();
    ytLibTab = newSrc.id;
    const rssTarget = isPlaylist ? `https://www.youtube.com/feeds/videos.xml?playlist_id=${plM[1]}` : clean;
    try {
      const rj = ytParseRssJson(await ytHttpGet(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssTarget)}`));
      if (rj.feedTitle) newSrc.name = rj.feedTitle;
      if (rj.videos.length) ytData.cache[newSrc.id] = { ts: Date.now(), videos: rj.videos };
      saveYtData();
    } catch {}
    toast(`✓ Đã thêm “${newSrc.name}”! (Mở web YouTube bấm 💿 Hút để lấy full tập cũ)`);
    if (onDone) onDone();
  }

  function openAddToPlaylistModal(track, srcName, onBack) {
    ytData.playlists = ytData.playlists || [];
    const wrap = el("div", {});
    const newInp = el("input", { class: "jb-inp", placeholder: "Đặt tên danh sách phát mới (VD: Nghe tối nay)…" });

    const render = () => {
      wrap.replaceChildren();
      const box = el("div", { class: "jb-box" },
        el("div", { style: "font-weight:700;font-size:13px;color:var(--jb-ink);margin-bottom:8px" }, `💿 ${track.title}`)
      );

      if (!ytData.playlists.length) {
        box.append(el("p", { class: "jb-hint", style: "margin-bottom:8px" }, "Chưa có Danh sách phát nào — gõ tên bên dưới để tạo & thêm luôn nhé!"));
      } else {
        for (const pl of ytData.playlists) {
          pl.items = pl.items || [];
          const has = pl.items.some((x) => x.id === track.id);
          box.append(el("div", { class: "jb-cmd-row", style: "margin-bottom:6px" },
            el("div", { class: "jb-cmd-info" },
              el("div", { class: "jb-cmd-name" }, `🎶 ${pl.name}`),
              el("div", { class: "jb-cmd-prev" }, `${pl.items.length} tập${pl.loop ? " · 🔁 Lặp" : ""}`)
            ),
            el("button", {
              class: "jb-btn sm" + (has ? " danger" : " primary"), type: "button",
              onclick: () => {
                if (has) {
                  pl.items = pl.items.filter((x) => x.id !== track.id);
                  toast(`Đã gỡ khỏi “${pl.name}”`);
                } else {
                  pl.items.push({ id: track.id, title: track.title, dur: track.dur || "", srcName: srcName || "YouTube" });
                  toast(`🎶 Đã thêm vào “${pl.name}” (vị trí #${pl.items.length})!`);
                }
                saveYtData(); render();
              }
            }, has ? "✅ Đã có · Gỡ" : "➕ Thêm")
          ));
        }
      }

      const createRow = el("div", { style: "display:flex;gap:6px;margin-top:8px" },
        newInp,
        el("button", {
          class: "jb-btn primary sm", type: "button", style: "flex:none",
          onclick: () => {
            const nm = newInp.value.trim();
            if (!nm) { toast("Hãy nhập tên Danh sách phát!"); return; }
            const pl = {
              id: "mypl-" + uid(), name: nm, loop: false,
              items: [{ id: track.id, title: track.title, dur: track.dur || "", srcName: srcName || "YouTube" }]
            };
            ytData.playlists.unshift(pl);
            ytCurPlId = pl.id;
            saveYtData();
            newInp.value = "";
            toast(`🎶 Đã tạo “${nm}” và thêm tập vào #1!`);
            render();
          }
        }, "+ Tạo & Thêm")
      );
      box.append(createRow);

      wrap.append(
        box,
        el("div", { style: "display:flex;justify-content:flex-end;gap:8px" },
          el("button", { class: "jb-btn primary", type: "button", onclick: () => { if (onBack) onBack(); else openYtLibraryModal(); } }, "← Quay lại Kho Audio")
        )
      );
    };

    render();
    openModal("🎶 Thêm vào Danh sách phát", wrap);
  }

  function openYtLibraryModal() {
    pullYtBridgeQueue();
    closeDrawer(); closeFabMenu();
    openDiscPopUI(false);
    ytData.playlists = ytData.playlists || [];

    const wrap = el("div", {}), srcBar = el("div", { class: "jb-tabs" }), actRow = el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px" }), pane = el("div", {});

    const render = () => {
      const sources = ytAllSources();
      if (!["__playlists__", "__usersheet__", "__singles__", "__history__"].includes(ytLibTab) && !sources.some((s) => s.id === ytLibTab)) ytLibTab = sources[0]?.id || "__playlists__";
      const curSrc = sources.find((s) => s.id === ytLibTab) || null;
      const histCnt = Object.values(ytData.prog || {}).filter((p) => p && (p.done || p.t > 5)).length;

      srcBar.replaceChildren(
        ...sources.map((s) => el("button", {
          class: "jb-tab" + (ytLibTab === s.id ? " is-on" : ""), type: "button",
          onclick: async () => {
            ytLibTab = s.id; render();
            if (!ytGetTracks(s.id).length) { await ytSyncSource(s, true); if (modalWrap) render(); }
          }
        }, (s.kind === "playlist" ? "📑 " : "🎙️ ") + s.name)),
        el("button", { class: "jb-tab" + (ytLibTab === "__playlists__" ? " is-on" : ""), type: "button", onclick: () => { ytLibTab = "__playlists__"; render(); } }, `🎶 Danh sách phát (${ytData.playlists.length})`),
        el("button", { class: "jb-tab" + (ytLibTab === "__usersheet__" ? " is-on" : ""), type: "button", onclick: () => { ytLibTab = "__usersheet__"; render(); } }, `📁 Sheet riêng (${(ytData.userSheetTracks || []).length})`),
        el("button", { class: "jb-tab" + (ytLibTab === "__singles__" ? " is-on" : ""), type: "button", onclick: () => { ytLibTab = "__singles__"; render(); } }, `⭐ Clip lẻ (${ytData.singles.length})`),
        el("button", { class: "jb-tab" + (ytLibTab === "__history__" ? " is-on" : ""), type: "button", onclick: () => { ytLibTab = "__history__"; render(); } }, `🕒 Lịch sử (${histCnt})`)
      );

      /* ----- TAB RIÊNG: 🎶 DANH SÁCH PHÁT TỰ TẠO (PHÁT THEO THỨ TỰ Ý MÌNH) ----- */
      if (ytLibTab === "__playlists__") {
        if (ytData.playlists.length && !ytData.playlists.some((p) => p.id === ytCurPlId)) ytCurPlId = ytData.playlists[0].id;
        const curPl = ytData.playlists.find((p) => p.id === ytCurPlId) || null;

        actRow.replaceChildren(
          el("div", { class: "jb-seg" },
            el("button", {
              class: "jb-btn primary sm", type: "button",
              onclick: () => {
                const nm = prompt("Đặt tên Danh sách phát mới (VD: Nghe trước khi ngủ):");
                if (!nm || !nm.trim()) return;
                const pl = { id: "mypl-" + uid(), name: nm.trim(), loop: false, items: [] };
                ytData.playlists.unshift(pl);
                ytCurPlId = pl.id;
                saveYtData(); render();
                toast(`🎶 Đã tạo “${pl.name}”! Vào các kênh bấm nút ➕ để thêm tập nhé!`);
              }
            }, "+ Tạo Danh sách"),
            curPl && curPl.items.length ? el("button", {
              class: "jb-btn primary sm", type: "button",
              onclick: () => { closeModal(); ytPlayTrack(curPl.items[0], curPl.id, `🎶 ${curPl.name}`, true); }
            }, "▶️ Phát từ #1") : null
          ),
          curPl ? el("div", { class: "jb-seg" },
            el("button", {
              class: "jb-btn sm" + (curPl.loop ? " is-on" : ""), type: "button",
              title: "Hết bài cuối tự quay lại bài #1",
              onclick: () => { curPl.loop = !curPl.loop; saveYtData(); render(); toast(curPl.loop ? "🔁 Đã bật lặp danh sách!" : "Đã tắt lặp danh sách"); }
            }, curPl.loop ? "🔁 Lặp: Bật" : "🔁 Lặp"),
            el("button", {
              class: "jb-btn sm", type: "button", title: "Dán link clip YouTube thêm thẳng vào cuối danh sách này",
              onclick: async () => {
                let raw = "";
                try { if (navigator.clipboard && navigator.clipboard.readText) raw = (await navigator.clipboard.readText()) || ""; } catch {}
                if (!raw || !ytExtractVidId(raw)) raw = prompt(`Dán link clip YouTube muốn thêm vào “${curPl.name}”:`) || "";
                const vid = ytExtractVidId(raw);
                if (!vid) { if (raw) toast("Không thấy link clip YouTube hợp lệ!"); return; }
                if (curPl.items.some((x) => x.id === vid)) { toast("Tập này đã có sẵn trong danh sách rồi!"); return; }
                toast("⏳ Đang lấy tên clip…");
                let title = "";
                try {
                  const oe = JSON.parse(await ytHttpGet(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${vid}&format=json`));
                  title = oe.title || "";
                } catch {}
                curPl.items.push({ id: vid, title: title || `Clip YouTube (${vid})`, dur: "", srcName: "YouTube" });
                saveYtData(); render();
                toast(`🎶 Đã thêm vào vị trí #${curPl.items.length}!`);
              }
            }, "+ Dán link"),
            el("button", {
              class: "jb-btn sm", type: "button", title: "Đổi tên danh sách",
              onclick: () => {
                const n = prompt("Đổi tên danh sách phát:", curPl.name);
                if (!n || !n.trim()) return;
                curPl.name = n.trim(); saveYtData(); render();
              }
            }, "✏️"),
            el("button", {
              class: "jb-btn sm danger", type: "button", title: "Xoá danh sách này",
              onclick: () => {
                if (!confirm(`Xoá Danh sách phát “${curPl.name}”?`)) return;
                ytData.playlists = ytData.playlists.filter((x) => x.id !== curPl.id);
                ytCurPlId = ytData.playlists[0]?.id || "";
                saveYtData(); render();
              }
            }, "🗑️")
          ) : ""
        );

        pane.replaceChildren();
        if (!ytData.playlists.length) {
          pane.append(el("p", { class: "jb-hint", style: "text-align:center;padding:22px 10px" },
            "Chưa có Danh sách phát nào — bấm “+ Tạo Danh sách” hoặc bấm nút ➕ ở bất kỳ tập truyện nào để tạo và sắp xếp thứ tự nghe theo ý bạn!"
          ));
          return;
        }

        const plChips = el("div", { class: "jb-seg", style: "margin-bottom:10px" },
          ...ytData.playlists.map((pl) => el("button", {
            class: "jb-btn sm" + (pl.id === ytCurPlId ? " is-on" : ""), type: "button",
            onclick: () => { ytCurPlId = pl.id; render(); }
          }, `🎶 ${pl.name} (${(pl.items || []).length})`))
        );
        pane.append(plChips);

        if (!curPl || !curPl.items.length) {
          pane.append(el("p", { class: "jb-hint", style: "text-align:center;padding:18px 8px" },
            `Danh sách “${curPl?.name || ""}” đang trống — qua tab Muny / LyLy / Sheet riêng / Clip lẻ bấm nút ➕ ở tập bạn thích (hoặc bấm “+ Dán link”) để thêm vào nhé!`
          ));
          return;
        }

        const moveItem = (idx, delta) => {
          const to = idx + delta;
          if (to < 0 || to >= curPl.items.length) return;
          const [it] = curPl.items.splice(idx, 1);
          curPl.items.splice(to, 0, it);
          saveYtData(); render();
        };

        curPl.items.forEach((v, idx) => {
          const p = ytData.prog[v.id] || {};
          const isNow = ytCur && ytCur.id === v.id && ytCur.srcId === curPl.id;
          const pct = (p.d > 0 && p.t > 0) ? clamp(Math.round((p.t / p.d) * 100), 2, 100) : (p.done ? 100 : 0);
          const durTxt = v.dur || (p.d ? ytFmtTime(p.d) : "");
          const subTxt = p.done ? `✅ Đã nghe${durTxt ? " · " + durTxt : ""}` : (p.t > 5 ? `🕒 Dở ${ytFmtTime(p.t)}${durTxt ? " / " + durTxt : ""}` : (durTxt ? `⏱️ ${durTxt}` : "🆕 Chưa nghe"));

          pane.append(el("div", {
            class: "jb-yt-row" + (isNow ? " is-now" : ""),
            onclick: () => { closeModal(); ytPlayTrack(v, curPl.id, `🎶 ${curPl.name}`); }
          },
            el("span", { style: "font:800 12px ui-monospace,Menlo,monospace;color:var(--jb-accent);min-width:22px;text-align:center;flex:none" }, `#${idx + 1}`),
            el("div", { class: "jb-yt-th" },
              el("img", { src: ytThumb(v.id), alt: "", loading: "lazy" }),
              pct > 0 ? el("span", { class: "jb-yt-thbar" }, el("i", { style: `width:${pct}%` })) : null
            ),
            el("div", { class: "jb-yt-info" },
              el("div", { class: "jb-yt-tit" }, (isNow ? "💿 " : "") + v.title),
              el("div", { class: "jb-yt-sub" }, `${v.srcName || "YouTube"} · ${subTxt}`)
            ),
            el("div", { class: "jb-cmd-acts", onclick: (e) => e.stopPropagation() },
              el("button", { class: "jb-btn sm", type: "button", title: "Đẩy lên trước", disabled: idx === 0, onclick: () => moveItem(idx, -1) }, "⬆️"),
              el("button", { class: "jb-btn sm", type: "button", title: "Đẩy xuống sau", disabled: idx === curPl.items.length - 1, onclick: () => moveItem(idx, 1) }, "⬇️"),
              el("button", {
                class: "jb-btn sm danger", type: "button", title: "Gỡ khỏi danh sách phát",
                onclick: () => { curPl.items.splice(idx, 1); saveYtData(); render(); }
              }, "✕")
            )
          ));
        });
        return;
      }

      actRow.replaceChildren(
        el("div", { class: "jb-seg" },
          el("button", { class: "jb-btn primary sm", type: "button", onclick: () => ytQuickPasteAndPlay(() => { if (modalWrap) render(); }) }, "📋 Dán link / Thêm"),
          ytLibTab !== "__history__" ? el("button", { class: "jb-btn sm", type: "button", onclick: () => { closeModal(); ytPlayRandom(ytLibTab); } }, "🎲 Random") : null
        ),
        el("div", { class: "jb-seg" },
          curSrc && curSrc.url ? el("a", { class: "jb-btn sm", href: curSrc.url, target: "_blank", rel: "noopener noreferrer", style: "text-decoration:none" }, "Mở Kênh ↗") : null,
          curSrc ? el("button", { class: "jb-btn sm", type: "button", onclick: async () => { await ytSyncSource(curSrc, false); render(); } }, "🔄 Đồng bộ") : null,
          ytLibTab === "__usersheet__" ? el("button", { class: "jb-btn sm", type: "button", onclick: async () => { await ytSyncUserAudioSheet(false); render(); } }, "🔄 Đồng bộ") : null,
          curSrc && !curSrc.builtin ? el("button", {
            class: "jb-btn sm danger", type: "button",
            onclick: () => {
              if (!confirm(`Xoá “${curSrc.name}”?`)) return;
              ytData.customSources = ytData.customSources.filter((x) => x.id !== curSrc.id);
              delete ytData.cache[curSrc.id];
              saveYtData(); ytLibTab = sources[0]?.id || "__playlists__"; render();
            }
          }, "🗑️") : null
        )
      );

      pane.replaceChildren();

      if (ytLibTab === "__usersheet__") {
        const uInp = el("input", {
          class: "jb-inp",
          placeholder: "Dán link Google Sheet Audio riêng (3 cột: Kênh | Tên | Link YT, hoặc 2 cột: Tên | Link YT)…",
          value: ytData.userSheetUrl || "",
          onchange: () => { ytData.userSheetUrl = uInp.value.trim(); saveYtData(); }
        });
        pane.append(el("div", { style: "display:flex;gap:6px;margin-bottom:8px" },
          uInp,
          el("button", {
            class: "jb-btn primary sm", type: "button", style: "flex:none",
            onclick: async () => { ytData.userSheetUrl = uInp.value.trim(); saveYtData(); await ytSyncUserAudioSheet(false); render(); }
          }, "🔄 Tải")
        ));
        const chNames = Array.from(new Set((ytData.userSheetTracks || []).map((x) => x.ch).filter(Boolean)));
        if (chNames.length > 1) {
          const chSel = el("select", { class: "jb-sel", style: "width:100%;margin-bottom:8px", onchange: () => { ytUserSheetCh = chSel.value; render(); } },
            el("option", { value: "" }, `🎙️ Tất cả kênh trong Sheet riêng (${(ytData.userSheetTracks || []).length})`),
            ...chNames.map((n) => el("option", { value: n, selected: ytUserSheetCh === n }, n))
          );
          pane.append(chSel);
        }
      }

      const allInTab = ytGetTracks(ytLibTab);
      const doneCnt = ytLibTab === "__history__"
        ? Object.values(ytData.prog || {}).filter((p) => p && p.done).length
        : allInTab.filter((v) => ytData.prog[v.id]?.done).length;
      const unpCnt = allInTab.filter((v) => !ytData.prog[v.id]?.done).length;

      if (ytLibTab === "__history__" && ytFilter === "unplayed") ytFilter = "inprog";

      const fBar = el("div", { class: "jb-seg", style: "margin-bottom:8px;align-items:center" },
        ...(ytLibTab === "__history__"
          ? [["inprog", "🕒 Nghe dở"], ["done", `✅ Đã nghe (${doneCnt})`], ["all", "Tất cả"]]
          : [["unplayed", `🆕 Chưa nghe (${unpCnt})`], ["inprog", "🕒 Nghe dở"], ["done", `✅ Đã nghe (${doneCnt})`], ["all", "Tất cả"]]
        ).map(([id, lbl]) => el("button", { class: "jb-btn sm" + (ytFilter === id ? " is-on" : ""), type: "button", onclick: () => { ytFilter = id; render(); } }, lbl)),
        ytFilter === "done" && doneCnt > 0 ? el("button", {
          class: "jb-btn sm danger", type: "button",
          onclick: () => {
            if (!confirm(`Xoá dấu Đã nghe (${doneCnt} tập) để nghe lại từ đầu?`)) return;
            for (const p of Object.values(ytData.prog || {})) {
              if (p && p.done && (ytLibTab === "__history__" || p.srcId === ytLibTab)) { p.done = false; p.t = 0; }
            }
            saveYtData(); render(); toast("🧹 Đã đặt lại trạng thái chưa nghe!");
          }
        }, "🧹 Reset") : null
      );

      const sInp = el("input", { class: "jb-search", type: "search", placeholder: "Tìm tên truyện…", value: ytSearch, oninput: (e) => { ytSearch = e.target.value; fillList(); } });
      const listEl = el("div", {});

      const fillList = () => {
        listEl.replaceChildren();
        const tracks = ytGetTracks(ytLibTab);
        const q = ytSearch.trim().toLowerCase();
        const filtered = tracks.filter((v) => {
          const p = ytData.prog[v.id] || {};
          if (ytFilter === "unplayed" && p.done) return false;
          if (ytFilter === "inprog" && (p.done || !(p.t > 5))) return false;
          if (ytFilter === "done" && !p.done) return false;
          if (q && !(v.title || "").toLowerCase().includes(q) && !(v.ch || "").toLowerCase().includes(q)) return false;
          return true;
        });

        if (!tracks.length) {
          listEl.append(el("p", { class: "jb-hint", style: "text-align:center;padding:18px 8px" },
            ytLibTab === "__usersheet__"
              ? "Chưa có truyện — hãy dán link Google Sheet riêng (mở công khai) vào ô trên rồi bấm “🔄 Tải”!"
              : (ytLibTab === "__singles__"
                ? "Chưa có clip lẻ — copy link YouTube rồi bấm “📋 Dán link / Thêm”!"
                : (ytLibTab === "__history__" ? "Chưa có lịch sử nghe nào!" : "Đang tải từ Sheet của Gà & YouTube… bấm 🔄 nếu thấy trống!"))));
          return;
        }
        if (!filtered.length) {
          listEl.append(el("p", { class: "jb-hint", style: "text-align:center;padding:16px 8px" }, "Không có tập nào trong mục lọc này!"));
          return;
        }

        for (const v of filtered) {
          const p = ytData.prog[v.id] || {};
          const isNow = ytCur && ytCur.id === v.id;
          const pct = (p.d > 0 && p.t > 0) ? clamp(Math.round((p.t / p.d) * 100), 2, 100) : (p.done ? 100 : 0);
          const sId = v.srcId || ytLibTab;
          const sNm = v.srcName || v.ch || (curSrc ? curSrc.name : (ytLibTab === "__usersheet__" ? "Sheet riêng" : "Clip lẻ"));
          const durTxt = v.dur || (p.d ? ytFmtTime(p.d) : "");
          const subTxt = p.done
            ? `✅ Đã nghe${durTxt ? " · " + durTxt : ""}`
            : (p.t > 5 ? `🕒 Dở ${ytFmtTime(p.t)}${durTxt ? " / " + durTxt : ""}` : (durTxt ? `⏱️ ${durTxt}` : "🆕 Chưa nghe"));
          const inAnyPl = ytData.playlists.some((pl) => (pl.items || []).some((x) => x.id === v.id));

          listEl.append(el("div", {
            class: "jb-yt-row" + (isNow ? " is-now" : ""),
            onclick: () => { closeModal(); ytPlayTrack(v, sId, sNm); }
          },
            el("div", { class: "jb-yt-th" },
              el("img", { src: ytThumb(v.id), alt: "", loading: "lazy" }),
              pct > 0 ? el("span", { class: "jb-yt-thbar" }, el("i", { style: `width:${pct}%` })) : null
            ),
            el("div", { class: "jb-yt-info" },
              el("div", { class: "jb-yt-tit" }, (isNow ? "💿 " : "") + v.title),
              el("div", { class: "jb-yt-sub" }, (ytLibTab === "__history__" || (ytLibTab === "__usersheet__" && v.ch)) ? `${sNm} · ${subTxt}` : subTxt)
            ),
            el("div", { class: "jb-cmd-acts", onclick: (e) => e.stopPropagation() },
              el("button", {
                class: "jb-btn sm" + (inAnyPl ? " is-on" : ""), type: "button",
                title: "Thêm vào Danh sách phát của tôi",
                onclick: () => openAddToPlaylistModal(v, sNm, openYtLibraryModal)
              }, "➕"),
              el("button", {
                class: "jb-btn sm" + (p.done ? " is-on" : ""), type: "button",
                title: p.done ? "Bỏ Đã nghe" : "Đánh dấu Đã nghe (không phát lại)",
                onclick: () => {
                  ytData.prog[v.id] = Object.assign({}, p, { done: !p.done, title: v.title, srcId: sId, srcName: sNm, ts: Date.now() });
                  saveYtData(); render();
                }
              }, p.done ? "✅" : "✓"),
              ytLibTab === "__singles__" ? el("button", {
                class: "jb-btn sm danger", type: "button",
                onclick: () => { ytData.singles = ytData.singles.filter((x) => x.id !== v.id); saveYtData(); render(); }
              }, "✕") : null
            )
          ));
        }

        if (ytLibTab === "__singles__" && ytData.singles.some((x) => ytData.prog[x.id]?.done)) {
          listEl.append(el("button", {
            class: "jb-btn danger sm", type: "button", style: "width:100%;margin-top:8px",
            onclick: () => {
              if (!confirm("Xoá hẳn các Clip lẻ đã nghe xong khỏi mục Clip lẻ?")) return;
              ytData.singles = ytData.singles.filter((x) => !ytData.prog[x.id]?.done);
              saveYtData(); render(); toast("🧹 Đã dọn sạch clip lẻ đã nghe!");
            }
          }, "🧹 Dọn sạch Clip lẻ đã nghe xong"));
        }
      };

      pane.append(fBar, sInp, listEl);
      fillList();
    };

    render();
    wrap.append(srcBar, actRow, pane);
    openModal("💿 Kho Truyện Audio YouTube", wrap);

    if (Date.now() - (ytData.gaSheetTs || 0) > 6 * 3600 * 1000 || !Object.values(ytData.gaSheetTracks || {}).some((a) => a.length)) {
      ytSyncGaAudioSheet(true).then(() => { if (modalWrap) render(); });
    }
    const curS = ytAllSources().find((s) => s.id === ytLibTab);
    if (curS && curS.url && !(ytData.cache[curS.id]?.videos?.length)) {
      ytSyncSource(curS, true).then(() => { if (modalWrap) render(); });
    }
  }

  function openDiscPopUI(open) {
    discOpen = !!open;
    if (discPop) {
      if (discOpen) placeDisc();
      discPop.classList.toggle("is-open", discOpen);
    }
  }

  function placeDisc() {
    if (!discFab) return;
    const x = discPos.side === "l" ? 8 : Math.max(8, window.innerWidth - 52);
    const y = clamp(Math.round(discPos.y * window.innerHeight), 58, Math.max(58, window.innerHeight - 120));
    discFab.style.left = x + "px"; discFab.style.top = y + "px";
    if (discPop) {
      const pw = discPop.offsetWidth || Math.min(316, window.innerWidth - 20);
      const ph = discPop.offsetHeight || (ytShowVid ? 390 : 225);
      const px = discPos.side === "r" ? clamp(x - pw - 10, 10, window.innerWidth - pw - 10) : clamp(x + 54, 10, window.innerWidth - pw - 10);
      const py = clamp(y - Math.round(ph * 0.45), 10, Math.max(10, window.innerHeight - ph - 10));
      discPop.style.left = px + "px"; discPop.style.top = py + "px";
    }
  }

  function updateDiscLive() {
    if (!discPop) return;
    const cur = ytCur || ytData.last;
    const tEl = $("#jb-dp-time", discPop);
    if (tEl) tEl.textContent = `${ytFmtTime(ytCurT)} / ${ytCurD ? ytFmtTime(ytCurD) : "--:--"}`;
    const fill = $("#jb-dp-fill", discPop);
    if (fill) fill.style.width = (ytCurD > 0 ? clamp((ytCurT / ytCurD) * 100, 0, 100) : 0) + "%";
    const playB = $("#jb-dp-play", discPop);
    if (playB) playB.textContent = ytPlaying ? "⏸" : "▶️";
    const spdB = $("#jb-dp-spd", discPop);
    if (spdB) spdB.textContent = `⚡${ytData.rate}x`;
    const slpB = $("#jb-dp-slp", discPop);
    if (slpB) {
      const leftM = ytSleepEnd > Date.now() ? Math.ceil((ytSleepEnd - Date.now()) / 60000) : 0;
      slpB.textContent = leftM ? `🌙${leftM}p` : "🌙";
      slpB.classList.toggle("is-on", leftM > 0);
    }
    const ytL = $("#jb-dp-ytlink", discPop);
    if (ytL && cur && cur.id) ytL.href = `https://www.youtube.com/watch?v=${cur.id}&t=${Math.floor(ytCurT)}s`;
    const tit = $("#jb-dp-title", discPop);
    if (tit && cur) tit.textContent = cur.title || "YouTube";
  }

  function renderDiscHeadAndCtrl() {
    if (!discHead || !discCtrl) return;
    const cur = ytCur || ytData.last;

    discHead.replaceChildren(
      cur && cur.id ? el("img", { class: "jb-dp-th", src: ytThumb(cur.id), alt: "" }) : el("span", { class: "jb-dp-th jb-dp-th-ic" }, "💿"),
      el("div", { style: "min-width:0;flex:1" },
        el("div", { id: "jb-dp-title", class: "jb-dp-tit" }, cur ? cur.title : "Chưa chọn tập — bấm 📋 Kho để chọn!"),
        el("div", { class: "jb-dp-sub" }, cur ? `🎙️ ${cur.srcName || "YouTube"}` : "Muny · LyLy · Sheet riêng")
      ),
      el("button", { class: "jb-btn sm", type: "button", style: "flex:none", onclick: () => openDiscPopUI(false) }, "✕")
    );

    const barTrack = el("div", {
      class: "jb-dp-bar",
      onclick: (e) => {
        if (!ytCur || !ytCurD) return;
        const r = barTrack.getBoundingClientRect();
        ytCurT = Math.floor(clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1) * ytCurD);
        ytCmd("seekTo", [ytCurT, true]);
        ytSaveProgress(true);
        updateDiscLive();
      }
    }, el("i", { id: "jb-dp-fill" }));

    const togglePlay = () => {
      if (!ytCur && ytData.last && ytData.last.id) { ytPlayTrack(ytData.last, ytData.last.srcId, ytData.last.srcName); return; }
      if (!ytCur) { openYtLibraryModal(); return; }
      if (ytPlaying) ytCmd("pauseVideo");
      else ytCmd("playVideo");
    };

    const seekBy = (sec) => {
      if (!ytCur) return;
      ytCurT = clamp(ytCurT + sec, 0, ytCurD || (ytCurT + Math.max(0, sec)));
      ytCmd("seekTo", [ytCurT, true]);
      ytSaveProgress(true);
      updateDiscLive();
    };

    discCtrl.replaceChildren(
      barTrack,
      el("div", { style: "display:flex;justify-content:space-between;align-items:center;font:600 11px ui-monospace,Menlo,monospace;color:var(--jb-muted);margin:4px 0 8px" },
        el("span", { id: "jb-dp-time" }, "0:00 / --:--"),
        cur && cur.id ? el("a", { id: "jb-dp-ytlink", href: `https://www.youtube.com/watch?v=${cur.id}`, target: "_blank", rel: "noopener noreferrer", style: "color:var(--jb-accent);text-decoration:none;font-family:var(--jb-font)" }, "Mở YT ↗") : null
      ),
      el("div", { style: "display:flex;align-items:center;justify-content:center;gap:6px;margin-bottom:9px" },
        el("button", { class: "jb-btn sm", type: "button", title: "Tập trước", onclick: () => ytSkipStep(-1) }, "⏮"),
        el("button", { class: "jb-btn sm", type: "button", title: "Lùi 15s", onclick: () => seekBy(-15) }, "⏪15s"),
        el("button", { id: "jb-dp-play", class: "jb-btn primary", type: "button", style: "min-width:48px;border-radius:999px", onclick: togglePlay }, ytPlaying ? "⏸" : "▶️"),
        el("button", { class: "jb-btn sm", type: "button", title: "Tua 15s", onclick: () => seekBy(15) }, "⏩15s"),
        el("button", { class: "jb-btn sm", type: "button", title: "Tập chưa nghe kế tiếp", onclick: () => ytSkipStep(1) }, "⏭")
      ),
      el("div", { class: "jb-seg", style: "justify-content:center;gap:5px;margin-bottom:7px" },
        el("button", { class: "jb-btn primary sm", type: "button", onclick: openYtLibraryModal }, "📋 Kho"),
        el("button", { class: "jb-btn sm", type: "button", title: "Dán link YouTube nghe ngay", onclick: () => ytQuickPasteAndPlay() }, "📋 Dán"),
        el("button", { class: "jb-btn sm", type: "button", title: "Random 1 tập chưa nghe", onclick: () => ytPlayRandom(null) }, "🎲"),
        el("button", { id: "jb-dp-spd", class: "jb-btn sm", type: "button", title: "Bấm để đổi tốc độ", onclick: ytCycleSpeed }, `⚡${ytData.rate}x`),
        el("button", { id: "jb-dp-slp", class: "jb-btn sm", type: "button", title: "Hẹn giờ tắt (15p / 30p / 60p)", onclick: ytCycleSleep }, "🌙"),
        el("button", {
          id: "jb-dp-vidbtn", class: "jb-btn sm" + (ytShowVid ? " is-on" : ""), type: "button",
          title: "Hiện / Ẩn khung video ngay trong hộp",
          onclick: () => { if (!ytIfr) { toast("Chưa phát tập nào!"); return; } ytSetVideoVisible(!ytShowVid); }
        }, "📺")
      ),
      el("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:6px;border-top:1px dashed var(--jb-border, var(--jb-border-model))" },
        ytCur ? el("button", { class: "jb-btn sm", type: "button", onclick: () => ytMarkCurrentDone(true) }, "✅ Đã nghe & Qua tập") : el("span", { class: "jb-hint", style: "margin:0" }, "Kéo đĩa để dời góc"),
        el("button", { class: "jb-btn sm danger", type: "button", onclick: () => toggleDiscFab(false) }, "Tắt 💿")
      )
    );
    updateDiscLive();
  }

  function toggleDiscFab(forceState) {
    const next = typeof forceState === "boolean" ? forceState : !ytData.discOn;
    ytData.discOn = next;
    saveYtData();
    if (!next) {
      openDiscPopUI(false);
      ytDestroyPlayer();
      toast("💿 Đã tắt & ẩn Đĩa Audio (0% lag)!");
    } else {
      updateDiscVisual();
      renderDiscHeadAndCtrl();
      openDiscPopUI(true);
      toast("💿 Đã bật Đĩa Audio!");
    }
  }

  function initYtAudioModule() {
    if (discFab) return;
    injectStyle(`
      @keyframes jb-disc-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      #jb-disc-fab {
        position: fixed; z-index: 2147482410; width: 44px; height: 44px; border-radius: 50%;
        padding: 2.5px; border: 0; cursor: grab; touch-action: none; user-select: none;
        background: conic-gradient(var(--jb-accent) var(--jb-disc-p, 0%), var(--jb-border, var(--jb-border-model)) 0%);
        box-shadow: 0 6px 18px -5px var(--jb-shadow);
        display: none; align-items: center; justify-content: center; box-sizing: border-box;
      }
      #jb-disc-fab .jb-disc-core {
        width: 100%; height: 100%; border-radius: 50%;
        background: radial-gradient(circle at 50% 50%, var(--jb-accent) 0 16%, #181B24 17% 32%, #262B38 33% 68%, #161922 69% 100%);
        display: flex; align-items: center; justify-content: center; font-size: 13px; color: #fff;
        box-shadow: inset 0 0 0 1px rgba(255,255,255,.18);
      }
      #jb-disc-fab.is-spin .jb-disc-core { animation: jb-disc-spin 8s linear infinite; }
      #jb-disc-pop, #jb-disc-pop * { box-sizing: border-box !important; }
      #jb-disc-pop {
        position: fixed; z-index: 2147482510; width: min(318px, calc(100vw - 20px)); padding: 11px 12px;
        border-radius: 18px; background: rgba(var(--jb-panel), .98);
        border: 1.2px solid var(--jb-border, var(--jb-border-model));
        box-shadow: 0 16px 38px -10px var(--jb-shadow); color: var(--jb-text); font-family: var(--jb-font);
        opacity: 0; pointer-events: none; transform: scale(.93); transition: opacity .15s ease, transform .16s ease;
      }
      #jb-disc-pop.is-open { opacity: 1; pointer-events: auto; transform: scale(1); }
      .jb-dp-hd { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
      .jb-dp-th { width: 44px; height: 34px; border-radius: 8px; object-fit: cover; flex: none; background: rgba(128,128,128,.2); border: 1px solid var(--jb-border, var(--jb-border-model)); }
      .jb-dp-th-ic { display: inline-flex; align-items: center; justify-content: center; font-size: 18px; }
      .jb-dp-tit { font-weight: 700; font-size: 12px; color: var(--jb-ink); line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .jb-dp-sub { font-size: 10.5px; color: var(--jb-muted); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .jb-yt-wrap { height: 1px; opacity: 0.01; pointer-events: none; overflow: hidden; border-radius: 12px; background: #000; transition: height .18s ease, opacity .15s ease; }
      .jb-yt-wrap.is-show { height: 188px; opacity: 1; pointer-events: auto; margin-bottom: 8px; border: 1px solid var(--jb-accent); }
      .jb-yt-tip { padding: 4px 8px; font-size: 10.5px; font-weight: 600; color: var(--jb-ink); background: rgba(var(--jb-card, var(--jb-card-model)), .96); text-align: center; }
      #jb-yt-ifr { display: block; width: 100%; height: 164px; border: 0; background: #000; }
      .jb-dp-bar { width: 100%; height: 7px; border-radius: 999px; background: var(--jb-accent-soft); overflow: hidden; cursor: pointer; }
      .jb-dp-bar i { display: block; height: 100%; width: 0%; background: var(--jb-accent); transition: width .25s linear; }
      .jb-yt-row { display: flex; align-items: center; gap: 9px; padding: 7px 9px; margin-bottom: 7px; border-radius: 12px; border: 1px solid var(--jb-border, var(--jb-border-model)); background: rgba(var(--jb-card, var(--jb-card-model)), .88); cursor: pointer; }
      .jb-yt-row.is-now { border-color: var(--jb-accent); background: var(--jb-accent-soft); }
      .jb-yt-th { position: relative; width: 68px; height: 42px; border-radius: 8px; overflow: hidden; flex: none; background: #111; }
      .jb-yt-th img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .jb-yt-thbar { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: rgba(0,0,0,.55); }
      .jb-yt-thbar i { display: block; height: 100%; background: var(--jb-accent); }
      .jb-yt-info { min-width: 0; flex: 1; }
      .jb-yt-tit { font-weight: 700; font-size: 12.5px; color: var(--jb-ink); line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .jb-yt-sub { font-size: 11px; color: var(--jb-muted); margin-top: 2px; }
    `);

    discHead = el("div", { class: "jb-dp-hd" });
    ytWrap = el("div", { class: "jb-yt-wrap" });
    discCtrl = el("div", {});
    discPop = el("div", { id: "jb-disc-pop", "data-jb": "1" }, discHead, ytWrap, discCtrl);
    discFab = el("button", { id: "jb-disc-fab", type: "button", "data-jb": "1", title: "Đĩa Audio YouTube (Kéo để dời)" },
      el("span", { class: "jb-disc-core" }, "♪")
    );

    let drag = null;
    discFab.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const r = discFab.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: r.left, y0: r.top, moved: false };
      try { discFab.setPointerCapture(e.pointerId); } catch {}
    });
    discFab.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true; openDiscPopUI(false); e.preventDefault();
      discFab.style.left = clamp(drag.x0 + dx, 4, window.innerWidth - 50) + "px";
      discFab.style.top = clamp(drag.y0 + dy, 40, window.innerHeight - 54) + "px";
    });
    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved; drag = null;
      try { discFab.releasePointerCapture(e.pointerId); } catch {}
      if (moved) {
        const r = discFab.getBoundingClientRect();
        discPos.side = r.left + 22 < window.innerWidth / 2 ? "l" : "r";
        discPos.y = clamp(r.top / window.innerHeight, 0.08, 0.86);
        Store.set("jb:discPos", discPos); placeDisc();
      } else {
        if (!discOpen) renderDiscHeadAndCtrl();
        openDiscPopUI(!discOpen);
      }
    };
    discFab.addEventListener("pointerup", endDrag);
    discFab.addEventListener("pointercancel", endDrag);

    document.addEventListener("pointerdown", (e) => {
      if (discOpen && !e.target.closest("#jb-disc-fab, #jb-disc-pop")) openDiscPopUI(false);
    }, true);
    window.addEventListener("resize", placeDisc);

    window.addEventListener("message", (e) => {
      if (!ytIfr || !ytCur || !e.data || typeof e.data !== "string" || e.data[0] !== "{") return;
      if (!/youtube(?:-nocookie)?\.com$/i.test((() => { try { return new URL(e.origin).hostname; } catch { return ""; } })())) return;
      try {
        const d = JSON.parse(e.data);
        if (d.event === "infoDelivery" && d.info) {
          ytGotInfo = true;
          if (d.info.videoData && d.info.videoData.video_id) {
            const vd = d.info.videoData;
            const changed = ytCur.id !== vd.video_id;
            ytCur.id = vd.video_id;
            if (vd.title) ytCur.title = vd.title;
            if (changed) {
              const p = ytData.prog[vd.video_id];
              if (p && !p.done && p.t > 10 && !ytResumedIds.has(vd.video_id)) {
                ytResumedIds.add(vd.video_id);
                setTimeout(() => { ytCmd("seekTo", [p.t, true]); toast(`🕒 Tiếp tục từ ${ytFmtTime(p.t)}!`); }, 400);
              }
              renderDiscHeadAndCtrl();
            }
          }
          if (typeof d.info.currentTime === "number") { ytCurT = d.info.currentTime; ytSaveProgress(false); }
          if (typeof d.info.duration === "number" && d.info.duration > 0) ytCurD = d.info.duration;
          if (typeof d.info.playerState === "number") {
            const st = d.info.playerState;
            if (st === 1) {
              ytPlaying = true;
              clearTimeout(ytAutoPeekT);
              if (ytShowVid) ytSetVideoVisible(false);
              if (ytData.rate && ytData.rate !== 1) ytCmd("setPlaybackRate", [ytData.rate]);
            } else if (st === 2 || st === -1) {
              ytPlaying = false;
              ytSaveProgress(true);
            } else if (st === 0) {
              ytPlaying = false;
              ytMarkCurrentDone(true);
              return;
            }
          }
          updateDiscVisual();
        }
      } catch {}
    });

    document.body.append(discPop, discFab);
    renderDiscHeadAndCtrl();
    placeDisc();
    updateDiscVisual();
    // Tự đồng bộ ngầm Sheet Audio của Gà sau 2.5s nếu chưa tải hoặc quá 6 tiếng
    setTimeout(() => {
      if (Date.now() - (ytData.gaSheetTs || 0) > 6 * 3600 * 1000 || !Object.values(ytData.gaSheetTracks || {}).some((a) => a.length)) {
        ytSyncGaAudioSheet(true);
      }
    }, 2500);
  }
  function mountFab() {
    if (fabEl) return;
initYtAudioModule();
    initSubAccountShareHelper();
    const zenExit = el("button", { id: "jb-zen-exit", "data-jb": "1", onclick: () => { cfg.zen = false; saveCfg(); applyTheme(true); ensureSymBar(); } }, "✕ Thoát Zen");
    fabMenu = el("div", { id: "jb-fab-menu", "data-jb": "1" },
      el("button", { class: "jb-fm-btn", onclick: openSettingsModal }, el("span", { class: "ic" }, "🎨"), "Giao diện"),
      el("button", { class: "jb-fm-btn", onclick: openToolsModal }, el("span", { class: "ic" }, "⚙️"), "Tiện ích"),
      el("button", { class: "jb-fm-btn", onclick: openBackupModal }, el("span", { class: "ic" }, "📦"), "Xuất/Nhập"),
      el("button", { class: "jb-fm-btn", onclick: () => openDrawer("cmds") }, el("span", { class: "ic" }, "⚡"), "Lệnh RP"),
      el("button", { class: "jb-fm-btn", onclick: openReincarnateModal }, el("span", { class: "ic" }, "🌀"), "Chuyển sinh"),
      el("button", { class: "jb-fm-btn", onclick: openCharLibModal }, el("span", { class: "ic" }, "📚"), "Tủ Char"),
      el("button", { class: "jb-fm-btn", onclick: () => { closeFabMenu(); openQuoteStudio(""); } }, el("span", { class: "ic" }, "✒️"), "Quote"),
      el("button", { class: "jb-fm-btn", onclick: openBookmarkModal }, el("span", { class: "ic" }, "📑"), "Lưu trữ"),
      el("button", { class: "jb-fm-btn", onclick: openThinkingModal }, el("span", { class: "ic" }, "⚠️"), "Thinking"),
      el("button", { class: "jb-fm-btn jb-disc-menu-btn", onclick: () => { closeFabMenu(); toggleDiscFab(); } }, el("span", { class: "ic" }, "💿"), "Audio"),
      el("button", { class: "jb-fm-btn jb-pip-btn", onclick: () => { closeFabMenu(); togglePiP(); } }, el("span", { class: "ic" }, "📺"), "PiP"),
      el("button", { class: "jb-fm-btn", onclick: () => { closeFabMenu(); cfg.zen = !cfg.zen; saveCfg(); applyTheme(true); ensureSymBar(); toast(cfg.zen ? "🧘 Đã bật Zen Mode" : "Đã tắt Zen Mode"); } }, el("span", { class: "ic" }, "🧘"), "Zen")
    );
    fabEl = el("button", { id: "jb-fab", type: "button", "data-jb": "1", title: "Joylibees Menu (Kéo để dời)" }, el("img", { src: themeIconUrl(), alt: "Joylibees" }));

    let drag = null;
    fabEl.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const r = fabEl.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: r.left, y0: r.top, moved: false };
      try { fabEl.setPointerCapture(e.pointerId); } catch {}
    });
    fabEl.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true; closeFabMenu(); e.preventDefault();
      fabEl.style.left = clamp(drag.x0 + dx, 4, window.innerWidth - 54) + "px";
      fabEl.style.top = clamp(drag.y0 + dy, 40, window.innerHeight - 60) + "px";
    });
    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved; drag = null;
      try { fabEl.releasePointerCapture(e.pointerId); } catch {}
      if (moved) {
        const r = fabEl.getBoundingClientRect();
        fabPos.side = r.left + 25 < window.innerWidth / 2 ? "l" : "r";
        fabPos.y = clamp(r.top / window.innerHeight, 0.08, 0.86);
        Store.set("jb:fab2", fabPos); placeFab();
      } else {
        fabOpen = !fabOpen; placeFab(); fabMenu.classList.toggle("is-open", fabOpen); updatePiPButtons();
      }
    };
    fabEl.addEventListener("pointerup", endDrag);
    fabEl.addEventListener("pointercancel", endDrag);
    document.addEventListener("pointerdown", (e) => { primePiP(); if (fabOpen && !e.target.closest("#jb-fab, #jb-fab-menu")) closeFabMenu(); }, true);
    window.addEventListener("resize", () => { placeFab(); kickPromptTrack(400); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", () => kickPromptTrack(600));
      window.visualViewport.addEventListener("scroll", () => kickPromptTrack(400));
    }
    document.addEventListener("focusin", (e) => { if (e.target && e.target.closest("ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper")) setTimeout(() => ensureSymBar(), 180); });
    document.addEventListener("focusout", (e) => { if (e.target && e.target.closest("ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper")) setTimeout(() => ensureSymBar(), 180); });
    const fitTurnTa = (ta, fast = false) => {
      if (!ta || ta.closest("[data-jb]")) return;
      const turn = ta.closest(SEL.turn);
      if (!turn) return;
      const isTa = ta.tagName === "TEXTAREA";
      if (!isTa) return;
      const doFit = () => {
        if (!ta.isConnected) return;
        const sc = getChatScroller();
        const prevTop = sc ? sc.scrollTop : 0;
        ta.style.setProperty("max-height", "none", "important");
        ta.style.setProperty("overflow-y", "hidden", "important");
        ta.style.setProperty("height", "auto", "important");
        const h = Math.max(48, ta.scrollHeight + 36);
        ta.style.setProperty("height", h + "px", "important");
        if (sc) sc.scrollTop = prevTop;
      };
      if (fast) { doFit(); setTimeout(doFit, 100); setTimeout(doFit, 280); return; }
      clearTimeout(ta.__jbFitT);
      ta.__jbFitT = setTimeout(doFit, 50);
    };
    if (document.body) {
      new MutationObserver(() => {
        for (const ta of $$("ms-chat-turn textarea:not([data-jb])")) {
          if (ta.dataset.jbFitInit === "1") continue;
          ta.dataset.jbFitInit = "1";
          fitTurnTa(ta, true);
        }
      }).observe(document.body, { childList: true, subtree: true });
    }
    const onTurnEditEv = (e) => {
      const t = e.target;
      if (!t || t.nodeType !== 1) return;
      if (t.tagName === "TEXTAREA" || t.isContentEditable) fitTurnTa(t);
    };
    document.addEventListener("input", onTurnEditEv);
    document.addEventListener("focusin", onTurnEditEv);
    document.addEventListener("cut", onTurnEditEv);
    document.addEventListener("paste", onTurnEditEv);
    document.addEventListener("focusout", (e) => {
      const turn = e.target && e.target.closest && e.target.closest(SEL.turn);
      if (!turn) return;
      setTimeout(() => {
        if (!turn.isConnected) return;
        turn.style.removeProperty("height");
        turn.style.removeProperty("min-height");
        turn.querySelectorAll(".virtual-scroll-container, .chat-turn-container, .turn-container, .user-prompt-container, ms-prompt-chunk, ms-text-chunk, ms-autosize-textarea, ms-chunk-editor").forEach((n) => {
          n.style.removeProperty("height");
          n.style.removeProperty("min-height");
        });
      }, 100);
    });

    document.body.append(zenExit, fabMenu, fabEl);
    placeFab();
  }

  /* ======================== 19. KHỞI ĐỘNG ======================== */
  let obs = null, scanTimer = 0, lastPath = "", lastTypeTs = 0, lastScrollTs = 0;

  function runPass() {
    scanTimer = 0;
    if (document.hidden || thBusy) return;
    const now = Date.now();
    if (now - lastTypeTs < 850) { schedulePass(900); return; }
    if (now - lastScrollTs < 260) { schedulePass(280); return; }
    if (obs) obs.disconnect();
    try {
      if (location.pathname !== lastPath) { lastPath = location.pathname; antiLagExtra = 0; applyTheme(true); checkReincarnateLanding(); }
checkHistoryPage();
      const gen = isGenerating();
      if (!gen) {
        tintTopLeftLogo();
        tagRightPanelCards();
      }
      ensureSymBar();
      for (const t of $$(SEL.turn)) {
        if (t.classList.contains("jb-collapsed")) continue;
        observeTurn(t);
        if (t.dataset.jbDone === "1" && (gen || t.dataset.jbVis !== "1")) continue;
        if (!hasNativeTurnRendered(t)) continue;
        const info = classifyTurn(t);
        ensureTurnChrome(t, info);
        processHighlights(t);
        t.dataset.jbDone = "1";
      }
      applyAntiLag();
      if (delMode && !delBusy) syncDelPickBars();
      if (csPickMode) syncCsPickBars();
    } catch (e) { console.error("[Joylibees]", e); }
    finally { if (obs && document.body) obs.observe(document.body, { childList: true, subtree: true }); }
  }

  function schedulePass(ms = 340) { if (!scanTimer) scanTimer = setTimeout(runPass, ms); }

  const QP_U_OPTS = ["Em", "Tôi", "Cậu", "Ta", "Tên", "Không"];
  const QP_C_OPTS = ["hắn", "anh", "cậu", "y", "đối phương", "Tên"];

  const QP_BUILTIN = [
    {
      id: "ren",
      label: "Rên & Thoại",
      sections: [
        {
          title: "Tiếng ngắn",
          items: [
            "\"A…\"", "\"Ưm…\"", "\"Ah…\"", "\"Hừm…\"", "\"Ư… a…\"", "\"Mmm…\"",
            "\"Hức…\"", "\"N… ưm…\"", "\"Ưm… hức…\"", "\"Ha… a…\"",
            "\"Á… a… haa…\"", "\"Ư… ưm… á…\"", "\"Hức… á… haa…\"", "\"A… ớ… ưm…\"",
            "\"Haa… ư… đừng… á…\"", "\"Chụt… chụt… ưm…\""
          ]
        },
        {
          title: "Lời ngắt quãng",
          items: [
            "\"Đợi… một chút…\"", "\"Ưm… khoan đã…\"", "\"{U}… {u} không…\"",
            "\"Không có… gì đâu…\"", "\"Nhẹ thôi…\"", "\"Chậm lại… một chút…\"",
            "\"Đừng mà…\"", "\"Đợi một chút… {u} không thở nổi nữa…\"",
            "\"… Đừng nhìn {u} nữa…\"", "\"Đừng… trêu {u} nữa mà…\"",
            "\"Ưm… từ từ thôi… cho {u} thở với…\"", "\"Đừng bật đèn… xấu hổ lắm…\"",
            "\"Ưm… mạnh quá… nhẹ lại chút đi {c}… hức…\""
          ]
        }
      ]
    },
    {
      id: "face",
      label: "Biểu cảm",
      sections: [
        {
          title: "Nhẫn nhịn / Cắn môi / Cố giấu",
          items: [
            "{U} nhíu chặt hàng mày, đôi mắt khép hờ, cố điều chỉnh lại nhịp thở.",
            "{U} mím chặt môi, cố giữ vẻ bình tĩnh nhưng sống lưng đã cứng đờ.",
            "{U} cắn nhẹ môi dưới đến ửng đỏ, cố nuốt ngược âm thanh vừa chực bật ra khỏi cổ họng.",
            "{U} cắn chặt môi dưới để ngăn tiếng rên bật ra, đôi mắt hoe đỏ ầng ậng nước.",
            "Hai chân mày {u} hơi cau lại, đôi môi hé mở run rẩy không thốt nên lời.",
            "{U} nghiêng mặt né tránh ánh nhìn, vành tai đỏ bừng, cổ họng chỉ bật ra vài tiếng nghẹn khẽ.",
            "{U} đưa mu bàn tay lên che nửa gương mặt đang đỏ ửng, giọng nhỏ xíu như sắp khóc."
          ]
        },
        {
          title: "Mơ màng / Quá tải / Thở dốc",
          items: [
            "Hàng mi {u} run nhẹ, đôi mắt vô thức nhắm nghiền lại khi luồng nhiệt chạy dọc sống lưng.",
            "Khóe môi {u} khẽ run, gương mặt thoáng hiện vẻ bối rối lẫn lúng túng.",
            "Đôi mắt {u} chớp liên tục, dường như nhất thời không biết phải phản ứng thế nào.",
            "{U} hé môi thở dốc, hai gò má ửng hồng nóng bừng, ánh mắt dần trở nên mơ màng mất tiêu cự.",
            "{U} khẽ nhắm nghiền mắt lại, hàng mi ướt đẫm run rẩy, hơi thở nóng hổi phả ra ngắt quãng.",
            "{U} bật ra một tiếng rên khe khẽ, đuôi mắt ướt nhòe, giọng nói run run đứt quãng.",
            "{U} ngửa đầu ra sau thở hổn hển, để lộ chiếc cổ căng nhẹ, lồng ngực phập phồng gấp gáp."
          ]
        },
        {
          title: "Nũng nịu / Cầu xin",
          items: [
            "{U} ngước đôi mắt mờ hơi nước nhìn lên, ánh nhìn vừa ấm ức vừa như đang thầm cầu xin.",
            "{U} khẽ gọi tên {c} bằng chất giọng mềm nhũn và yếu ớt đến đáng thương.",
            "{U} áp trán vào vai {c} thở dốc, mãi một lúc lâu sau vẫn chưa lấy lại được bình tĩnh.",
            "{U} khẽ cọ mặt vào hõm cổ {c}, hơi thở rối loạn mang theo chút nũng nịu và tủi thân.",
            "{U} nhìn {c} qua làn mi ướt, đôi mắt long lanh vừa sợ sệt vừa bất lực."
          ]
        }
      ]
    },
    {
      id: "hand",
      label: "Tay & Cử chỉ",
      sections: [
        {
          title: "Cử chỉ – Phản ứng tay",
          items: [
            "{U} nhíu chặt lông mày, ngửa cổ ra sau thở hắt ra, hai tay bấu chặt lấy tấm ga giường.",
            "{U} vô thức níu chặt lấy vạt áo {c}, các đốt ngón tay siết lại, cả người khẽ run lên từng hồi.",
            "{U} vòng hai tay ôm lấy cổ {c}, vùi sâu gương mặt nóng bừng vào hõm vai rộng.",
            "{U} đặt tay lên ngực {c} định đẩy nhẹ ra, nhưng sức lực mềm nhũn chẳng khác nào đang níu giữ.",
            "Hai bàn tay {u} bấu vào bắp tay rắn chắc của {c}, móng tay khẽ bấm vào da thịt theo từng đợt co thắt.",
            "{U} giơ tay che trước ngực theo phản xạ, bờ vai run rẩy đáng thương."
          ]
        }
      ]
    },
    {
      id: "body",
      label: "Phản xạ",
      sections: [
        {
          title: "Thân mình, Lưng, Đùi & Ngón chân",
          items: [
            "Bờ vai {u} bất giác co rụt lại khi bàn tay kia vừa chạm vào da thịt.",
            "Cơ thể {u} thoáng cứng đờ trong giây lát rồi dần dần thả lỏng theo hơi ấm truyền sang.",
            "Lưng {u} khẽ cong lên theo phản xạ, bụng dưới co rút lại từng nhịp.",
            "{U} khẽ rùng mình, mười đầu ngón chân vô thức co quắp lại.",
            "Cơ thể {u} căng cứng lại rồi dần mềm nhũn ra, bất lực tựa hẳn vào lòng {c}.",
            "{U} vừa cố né ra theo bản năng vừa vô thức rướn người lại gần hơn.",
            "{U} khẽ rụt hông về phía sau, hơi thở nghẹn ứ ở cổ họng, hai bắp đùi run rẩy khép nhẹ lại."
          ]
        }
      ]
    },
    {
      id: "tuthe",
      label: "Tư thế",
      sections: [
        {
          title: "1. Tay / Miệng",
          items: [
            "{U} quỳ thấp xuống giữa hai chân {c}, ngước mắt nhìn lên trong lúc đầu lưỡi nóng ướt từ tốn miết dọc từ gốc lên tới đỉnh.",
            "Hai má {u} hóp lại theo lực mút chặt, hàng mi khẽ cụp xuống, khóe môi rỉ ra một vệt nước bọt trong suốt.",
            "{U} bị đẩy sâu vào tới mức cổ họng nghẹn đặc, hai tay bám chặt vào đùi {c}, khóe mắt trào ra giọt nước mắt sinh lý vì sặc.",
            "{U} vừa dùng đầu lưỡi đá nhẹ phần khấc nhạy cảm vừa kết hợp bàn tay chuyển động nhịp nhàng ở phần gốc, hơi thở nóng hổi phả trực tiếp lên da thịt {c}.",
            "{U} hé rộng môi ngậm lấy một bên, đầu lưỡi quấn quýt mút nhẹ tạo ra những âm thanh ướt át."
          ]
        },
        {
          title: "2. Nằm dưới",
          items: [
            "{U} nằm ngửa trên mặt nệm, hai chân bị tách mở rộng, cả cơ thể nảy lên từng nhịp theo lực thúc từ phía trên.",
            "{U} ưỡn cong vòng eo khỏi mặt giường, hai đùi kẹp nhẹ quanh hông {c}, cổ họng bật ra những tiếng thở đứt quãng.",
            "Hai chân {u} bị vắt cao lên vai {c}, tư thế ép sâu khiến mỗi nhịp chuyển động đều chạm tới điểm sâu nhất bên trong."
          ]
        },
        {
          title: "3. Quỳ / Chống tay",
          items: [
            "{U} chống hai tay xuống dưới, võng sâu thắt lưng làm bờ mông vểnh cao, đầu gục xuống thở hổn hển theo từng cú thúc từ phía sau.",
            "Hai đầu gối {u} tì chặt xuống nệm, cánh tay chống phía trước run rẩy như sắp khuỵu xuống mỗi khi lực va chạm dội mạnh vào hông.",
            "{U} áp sát một bên má xuống gối, hai tay nắm chặt mép nệm, cả cơ thể bị đẩy nhào về phía trước theo từng nhịp dập dồn dập.",
            "{U} bám chặt hai tay vào điểm tựa trước mặt, các đốt ngón tay siết cứng, đôi chân đứng không vững khẽ run lên theo từng đợt va đập liên hồi."
          ]
        },
        {
          title: "4. Chủ động",
          items: [
            "{U} chống hai tay lên ngực {c} để giữ thăng bằng, hơi ngửa mặt lên, chủ động hạ thấp trọng tâm và bắt đầu nhấp hông theo nhịp.",
            "{U} vịn vào vai {c}, từ từ ngồi xuống nuốt trọn từng chút một vào sâu bên trong, hàng mày nhíu lại vì cảm giác căng đầy.",
            "{U} siết nhẹ cơ bụng dưới, cố tình co thắt bên trong thật chặt rồi uốn lượn vòng eo miết theo từng nhịp nhún."
          ]
        }
      ]
    }
  ];

  const qpUser = (() => {
    const raw = Store.get("jb:qpUser", null);
    if (raw && Array.isArray(raw.groups)) return raw;
    return { groups: [{ id: "u-mine", label: "⭐ Của tôi", items: [] }] };
  })();
  const saveQpUser = () => Store.set("jb:qpUser", qpUser);
  const qpPos = Store.get("jb:qpPos", { side: "r", y: 0.62 });
  let qpFab = null, qpPop = null, qpOpen = false, qpCat = "ren", qpDelMode = false;

  function resolveQpText(raw) {
    const prof = getProfile();
    const uMode = cfg.qpU || "Em";
    const cMode = cfg.qpC || "hắn";
    const uVal = uMode === "Tên" ? (prof.u || "Em") : (uMode === "Không" ? "" : uMode);
    const uLow = uMode === "Tên" ? (prof.u || "em") : (uMode === "Không" ? "" : uMode.toLowerCase());
    const cVal = cMode === "Tên" ? (prof.a || "hắn") : cMode;
    const cCap = cVal ? cVal[0].toUpperCase() + cVal.slice(1) : "";
    let s = String(raw || "");
    if (!uVal) {
      s = s.replace(/\{U\}\s*([\p{L}])/gu, (_, ch) => ch.toUpperCase());
      s = s.replace(/\s*\{[Uu]\}/g, "");
    } else {
      s = s.replace(/\{U\}/g, uVal).replace(/\{u\}/g, uLow);
    }
    s = s.replace(/\{C\}/g, cCap).replace(/\{c\}/g, cVal);
    return s.replace(/\s{2,}/g, " ").trim();
  }

  function autoTagPronouns(line) {
    return line
      .replace(/(^|[“"(\s])Em(?=$|[\s.,…!?;:”)""])/g, "$1{U}")
      .replace(/(^|[“"(\s])em(?=$|[\s.,…!?;:”)""])/g, "$1{u}")
      .replace(/(^|[“"(\s])Hắn(?=$|[\s.,…!?;:”)""])/g, "$1{C}")
      .replace(/(^|[“"(\s])hắn(?=$|[\s.,…!?;:”)""])/g, "$1{c}");
  }

  function openQpAddModal() {
    const grpSel = el("select", { class: "jb-inp" },
      ...qpUser.groups.map((g) => el("option", { value: g.id, selected: qpCat === g.id }, g.label)),
      el("option", { value: "__new__" }, "+ Tạo nhóm mới...")
    );
    const newGrpInp = el("input", { class: "jb-inp", placeholder: "Tên nhóm mới (VD: Tư thế, Riêng tư...)", style: "margin-top:6px;display:none" });
    grpSel.onchange = () => { newGrpInp.style.display = grpSel.value === "__new__" ? "" : "none"; };

    const ta = el("textarea", { class: "jb-inp", rows: 7, placeholder: "Nhập 1 câu hoặc dán nhiều dòng (mỗi dòng tự tách thành 1 nút bấm)..." });
    const autoCb = el("input", { type: "checkbox", checked: true });

    openModal("+ Thêm / Dán câu mẫu riêng", el("div", {},
      el("div", { class: "jb-box" },
        el("div", { class: "jb-hint", style: "margin-bottom:4px" }, "Lưu vào nhóm:"),
        grpSel, newGrpInp,
        el("div", { class: "jb-hint", style: "margin:10px 0 4px" }, "Nội dung (dán nhiều dòng sẽ tự tách từng câu & tự bỏ dấu * hoặc - ở đầu):"),
        ta,
        el("label", { class: "jb-row", style: "cursor:pointer;margin-top:6px" },
          el("span", {}, "Tự đổi chữ Em / hắn theo đại từ đang chọn"),
          autoCb
        )
      ),
      el("div", { style: "display:flex;justify-content:flex-end;gap:8px" },
        el("button", { class: "jb-btn", type: "button", onclick: closeModal }, "Hủy"),
        el("button", {
          class: "jb-btn primary", type: "button",
          onclick: () => {
            const lines = ta.value.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, "").trim()).filter(Boolean);
            if (!lines.length) { toast("Chưa nhập câu nào!"); return; }
            let grp = null;
            if (grpSel.value === "__new__") {
              const lbl = newGrpInp.value.trim() || "Nhóm riêng";
              grp = { id: "u-" + uid(), label: lbl, items: [] };
              qpUser.groups.push(grp);
            } else {
              grp = qpUser.groups.find((g) => g.id === grpSel.value) || qpUser.groups[0];
            }
            for (const ln of lines) grp.items.push(autoCb.checked ? autoTagPronouns(ln) : ln);
            saveQpUser();
            qpCat = grp.id; qpDelMode = false;
            closeModal();
            renderQpPop();
            toast(`✓ Đã lưu ${lines.length} câu vào “${grp.label}”!`);
          }
        }, "💾 Lưu câu mẫu")
      )
    ));
  }

  function closeQp() { qpOpen = false; if (qpPop) qpPop.classList.remove("is-open"); if (qpFab) qpFab.classList.remove("is-open"); }

  function toggleQpPop() {
    if (!qpPop) mountQuickPhrase();
    qpOpen = !qpOpen;
    if (qpOpen) {
      renderQpPop();
      applySavedPos(qpPop, "jb:qpPopPos", () => {
        const p = clampPanelPos(qpPop, (window.innerWidth - 312) / 2, (window.innerHeight - 330) / 2);
        qpPop.style.left = p.x + "px"; qpPop.style.top = p.y + "px"; qpPop.style.bottom = "auto";
      });
    }
    qpPop.classList.toggle("is-open", qpOpen);
    if (qpFab) qpFab.classList.toggle("is-open", qpOpen);
  }

  function syncQuickPhraseVis() {
    if (!qpFab) return;
    qpFab.style.display = "none";
  }

  function placeQp() {
    if (qpPop && qpOpen) {
      applySavedPos(qpPop, "jb:qpPopPos", () => {
        const p = clampPanelPos(qpPop, (window.innerWidth - 312) / 2, (window.innerHeight - 330) / 2);
        qpPop.style.left = p.x + "px"; qpPop.style.top = p.y + "px"; qpPop.style.bottom = "auto";
      });
    }
    if (drawerEl && drawerEl.classList.contains("is-kao-float")) {
      applySavedPos(drawerEl, "jb:kaoPopPos");
    }
  }

  function renderQpPop() {
    if (!qpPop) return;
    const curUserGrp = qpUser.groups.find((g) => g.id === qpCat) || null;
    const modeBtn = el("button", {
      class: "jb-btn sm primary", type: "button",
      onmousedown: (e) => e.preventDefault(),
      onclick: () => { cfg.qpMode = cfg.qpMode === "copy" ? "insert" : "copy"; saveCfg(); renderQpPop(); }
    }, cfg.qpMode === "copy" ? "📋 Copy" : "↙ Chèn");

    const hd = el("div", { class: "jb-qp-hd" },
      el("b", {}, "💬 Câu nhanh RP"),
      el("div", { style: "display:flex;gap:4px;align-items:center" },
        modeBtn,
        el("button", {
          class: "jb-btn sm", type: "button", title: "Thêm hoặc dán nhiều câu riêng",
          onmousedown: (e) => e.preventDefault(),
          onclick: openQpAddModal
        }, "+ Dán"),
        curUserGrp ? el("button", {
          class: "jb-btn sm" + (qpDelMode ? " danger" : ""), type: "button", title: "Xoá câu trong nhóm này",
          onmousedown: (e) => e.preventDefault(),
          onclick: () => { qpDelMode = !qpDelMode; renderQpPop(); }
        }, qpDelMode ? "Xong" : "🗑️") : null,
        el("button", { class: "jb-btn sm", type: "button", onmousedown: (e) => e.preventDefault(), onclick: closeQp }, "✕")
      )
    );

    const uSel = el("select", { onchange: () => { cfg.qpU = uSel.value; saveCfg(); renderQpPop(); } },
      ...QP_U_OPTS.map((v) => el("option", { value: v, selected: (cfg.qpU || "Em") === v }, v))
    );
    const cSel = el("select", { onchange: () => { cfg.qpC = cSel.value; saveCfg(); renderQpPop(); } },
      ...QP_C_OPTS.map((v) => el("option", { value: v, selected: (cfg.qpC || "hắn") === v }, v))
    );
    const proBar = el("div", { class: "jb-qp-pro" },
      el("label", {}, "Mình:", uSel),
      el("label", {}, "Char:", cSel)
    );

    const allCats = [
      ...QP_BUILTIN.map((g) => ({ id: g.id, label: g.label })),
      ...qpUser.groups.map((g) => ({ id: g.id, label: g.label }))
    ];
    const cats = el("div", { class: "jb-qp-cats" },
      ...allCats.map((c) => el("button", {
        class: "jb-qp-cat" + (qpCat === c.id ? " is-on" : ""), type: "button",
        onmousedown: (e) => e.preventDefault(),
        onclick: () => { qpCat = c.id; qpDelMode = false; renderQpPop(); }
      }, c.label))
    );

    const list = el("div", { class: "jb-qp-list" });
    const fireChip = (rawTxt) => {
      const out = resolveQpText(rawTxt);
      if (cfg.qpMode === "copy") copyText(out, "✓ Đã copy!");
      else { insertIntoPrompt(out + " "); toast("↙ Đã chèn!"); }
    };

    if (curUserGrp) {
      if (!curUserGrp.items.length) {
        list.append(el("p", { class: "jb-hint", style: "width:100%;text-align:center;padding:12px 6px" }, "Nhóm này đang trống — bấm “+ Dán” để thêm 1 hoặc nhiều câu riêng cùng lúc!"));
      } else {
        curUserGrp.items.forEach((rawTxt, idx) => {
          const shown = resolveQpText(rawTxt);
          list.append(el("button", {
            class: "jb-qp-chip" + (qpDelMode ? " is-del" : ""), type: "button",
            onmousedown: (e) => e.preventDefault(),
            onclick: () => {
              if (qpDelMode) {
                curUserGrp.items.splice(idx, 1);
                saveQpUser(); renderQpPop();
                return;
              }
              fireChip(rawTxt);
            }
          }, (qpDelMode ? "✕ " : "") + shown));
        });
      }
      if (qpDelMode && curUserGrp.id !== "u-mine") {
        list.append(el("button", {
          class: "jb-btn sm danger", type: "button", style: "width:100%;margin-top:6px",
          onclick: () => {
            if (!confirm(`Xoá cả nhóm “${curUserGrp.label}”?`)) return;
            qpUser.groups = qpUser.groups.filter((g) => g.id !== curUserGrp.id);
            saveQpUser(); qpCat = "ren"; qpDelMode = false; renderQpPop();
          }
        }, `🗑️ Xoá nhóm “${curUserGrp.label}”`));
      }
    } else {
      const built = QP_BUILTIN.find((g) => g.id === qpCat) || QP_BUILTIN[0];
      for (const sec of built.sections) {
        if (sec.title) list.append(el("div", { class: "jb-qp-sub" }, sec.title));
        for (const rawTxt of sec.items) {
          const shown = resolveQpText(rawTxt);
          list.append(el("button", {
            class: "jb-qp-chip", type: "button",
            onmousedown: (e) => e.preventDefault(),
            onclick: () => fireChip(rawTxt)
          }, shown));
        }
      }
    }

    const titleB = hd.querySelector("b");
    if (titleB) titleB.textContent = "⠿ 💬 Câu nhanh RP";
    qpPop.replaceChildren(hd, proBar, cats, list);
    enablePanelDrag(qpPop, hd, "jb:qpPopPos");
  }

  function mountQuickPhrase() {
    if (qpFab) return;
    qpPop = el("div", { id: "jb-qp-pop", "data-jb": "1" });
    qpFab = el("button", { id: "jb-qp-fab", type: "button", "data-jb": "1", title: "Câu nhanh RP (Kéo để dời)" }, "💬");

    let drag = null;
    qpFab.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const r = qpFab.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: r.left, y0: r.top, moved: false };
      try { qpFab.setPointerCapture(e.pointerId); } catch {}
    });
    qpFab.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true; closeQp(); e.preventDefault();
      qpFab.style.left = clamp(drag.x0 + dx, 4, window.innerWidth - 46) + "px";
      qpFab.style.top = clamp(drag.y0 + dy, 40, window.innerHeight - 54) + "px";
    });
    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved; drag = null;
      try { qpFab.releasePointerCapture(e.pointerId); } catch {}
      if (moved) {
        const r = qpFab.getBoundingClientRect();
        qpPos.side = r.left + 20 < window.innerWidth / 2 ? "l" : "r";
        qpPos.y = clamp(r.top / window.innerHeight, 0.08, 0.86);
        Store.set("jb:qpPos", qpPos); placeQp();
      } else {
        qpOpen = !qpOpen;
        if (qpOpen) renderQpPop();
        placeQp();
        qpPop.classList.toggle("is-open", qpOpen);
        qpFab.classList.toggle("is-open", qpOpen);
      }
    };
    qpFab.addEventListener("pointerup", endDrag);
    qpFab.addEventListener("pointercancel", endDrag);
    window.addEventListener("resize", placeQp);

    document.body.append(qpPop, qpFab);
    placeQp();
    syncQuickPhraseVis();
  }

  function boot() {
    applyTheme();
    mountFab();
    mountQuickPhrase();
    setupQuoteSelection();
    obs = new MutationObserver((muts) => {
      if (scanTimer || thBusy) return;
      for (const m of muts) {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (t && !t.closest("[data-jb], ms-prompt-box, ms-prompt-input-wrapper, .prompt-input-wrapper")) { schedulePass(350); return; }
      }
    });
    document.addEventListener("input", () => { lastTypeTs = Date.now(); }, true);
    document.addEventListener("scroll", () => { lastScrollTs = Date.now(); }, { capture: true, passive: true });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    schedulePass(160);
    setInterval(() => {
      if (document.hidden) return;
      const ae = document.activeElement;
      const typing = ae && (ae.tagName === "TEXTAREA" || ae.tagName === "INPUT" || ae.isContentEditable);
      if (!typing && (!symBar || !symBar.isConnected)) ensureSymBar();
      updatePiPButtons();
    }, 4000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) schedulePass(200); });
    setTimeout(() => { syncSheet("ga", true); if (cfg.userSheetUrl) syncSheet("user", true); if (GA_CREATOR_SHEET_URL) syncCreatorHub(true); initUpdateCheck(); }, 1800);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
