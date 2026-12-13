window.addEventListener("DOMContentLoaded",()=>{const t=document.createElement("script");t.src="https://www.googletagmanager.com/gtag/js?id=G-W5GKHM0893",t.async=!0,document.head.appendChild(t);const n=document.createElement("script");n.textContent="window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('js', new Date());gtag('config', 'G-W5GKHM0893');",document.body.appendChild(n)});/* ============================================================
 * 甘肃政法大学 学工打卡 — 完整注入脚本 v3
 * 目标点：兰州市安宁区安宁西路6号（校本部）
 * ============================================================ */
(function () {
  "use strict";

  try { window.__gsupl_loaded = "v3 @ " + new Date().toLocaleTimeString(); } catch (e) {}

  /* ---------- 坐标 ----------
   * 浏览器 geolocation 返回 WGS-84，用第一组；
   * 若打卡记录整体偏移约 500 米（落到安宁东路一侧），说明平台按高德 GCJ-02 取值，
   * 换成 36.104515 / 103.730341
   */
  /* ★ 甘肃政法大学校本部（安宁区安宁西路6号）：36.104736 / 103.727840
   * 若打卡记录整体偏约 500 米，说明平台按高德 GCJ-02 取值，改用 36.104515 / 103.730341
   */
  var LAT = 36.104736;
  var LNG = 103.727840;
  var ACC = 12;
  var ALT = 1520;

  /* 是否同时把页面上的「培黎街道安宁东路832」换成「安宁西路6号」
   * false = 只改真实定位，不动任何文字；true = 连显示文字一起换
   */
  var FIX_TEXT = false;
  var WANT_ADDR = "安宁西路6号";
  var ACC_KEY = "gsupl_stu_account";
  var PWD_KEY = "gsupl_stu_pwd";

  /* ============ 一、定位接管（原生 + 高德） ============ */
  function coords() {
    return {
      latitude: LAT, longitude: LNG, accuracy: ACC,
      altitude: ALT, altitudeAccuracy: 8, heading: null, speed: null
    };
  }

  var fakeGeo = {
    getCurrentPosition: function (ok, err) {
      setTimeout(function () {
        try { ok && ok({ coords: coords(), timestamp: Date.now() }); } catch (e) { err && err(e); }
      }, 60);
    },
    watchPosition: function (ok, err) {
      var id = setInterval(function () {
        try { ok && ok({ coords: coords(), timestamp: Date.now() }); } catch (e) { err && err(e); }
      }, 1500);
      try { ok && ok({ coords: coords(), timestamp: Date.now() }); } catch (e) {}
      return id;
    },
    clearWatch: function (id) { clearInterval(id); }
  };

  function hijackNative(w) {
    try {
      Object.defineProperty(w.navigator, "geolocation", {
        get: function () { return fakeGeo; }, configurable: true
      });
    } catch (e) {}
  }

  function patchAMapOn(w) {
    var A;
    try { A = w.AMap; } catch (e) { return false; }
    if (!A || !A.Geolocation) return false;
    try {
      A.Geolocation.prototype.getCurrentPosition = function (cb) {
        var r = {
          position: { lng: LNG, lat: LAT },
          accuracy: ACC,
          location_type: "html5",
          info: "SUCCESS",
          message: "SUCCESS"
        };
        setTimeout(function () { try { cb && cb("complete", r); } catch (e) {} }, 60);
      };
      A.Geolocation.prototype.getStatus = function () { return "complete"; };
    } catch (e) {}
    return true;
  }

  /* ============ 二、地址文字纠正（含同源 iframe） ============ */
  var ADDR_RE = /(培黎街道)?安宁东路\s*[\d０-９]{0,4}\s*号?/g;

  function fixInDoc(doc) {
    if (!doc || !doc.body) return;
    var walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var p = node.parentNode;
        if (!p) return NodeFilter.FILTER_REJECT;
        var tag = p.nodeName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") return NodeFilter.FILTER_REJECT;
        return node.nodeValue && node.nodeValue.indexOf("安宁东") > -1
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var n;
    while ((n = walker.nextNode())) {
      var t = n.nodeValue;
      var out = t.replace(ADDR_RE, WANT_ADDR);
      if (out !== t) n.nodeValue = out;
    }
  }

  function patchAll() {
    hijackNative(window);
    patchAMapOn(window);
    if (FIX_TEXT) { try { fixInDoc(document); } catch (e) {} }
    var list;
    try { list = document.querySelectorAll("iframe,frame"); } catch (e) { return; }
    for (var i = 0; i < list.length; i++) {
      try {
        var w = list[i].contentWindow;
        if (!w) continue;
        hijackNative(w);
        patchAMapOn(w);
        if (FIX_TEXT && !w.__gsupl_fixed) { fixInDoc(w.document); w.__gsupl_fixed = 1; }
      } catch (e) {}
    }
  }

  setInterval(patchAll, 1000);
  try {
    new MutationObserver(function () { setTimeout(patchAll, 50); })
      .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  } catch (e) {}

  /* 权限伪装成已授权 */
  try {
    var rawQuery = navigator.permissions && navigator.permissions.query;
    if (rawQuery) {
      navigator.permissions.query = function (d) {
        if (d && d.name === "geolocation") return Promise.resolve({ state: "granted", onchange: null });
        return rawQuery.call(navigator.permissions, d);
      };
    }
  } catch (e) {}

  /* ============ 三、登录弹窗 ============ */
  var modalShown = false;
  var submitting = false;
  var lastSubmit = 0;

  function injectStyle() {
    if (document.getElementById("gsupl-style")) return;
    var s = document.createElement("style");
    s.id = "gsupl-style";
    s.textContent = [
      "#gsupl-mask{position:fixed;inset:0;background:rgba(20,16,8,.55);backdrop-filter:blur(6px);",
      "display:flex;align-items:center;justify-content:center;z-index:2147483000;font-family:-apple-system,'PingFang SC',sans-serif}",
      "#gsupl-card{width:86%;max-width:340px;background:#fffdf7;border-radius:22px;padding:26px 22px 20px;",
      "box-shadow:0 18px 50px rgba(0,0,0,.28);animation:gsuplIn .28s cubic-bezier(.2,1.2,.4,1)}",
      "@keyframes gsuplIn{from{opacity:0;transform:translateY(18px) scale(.94)}to{opacity:1;transform:none}}",
      "#gsupl-avatar{width:64px;height:64px;margin:-52px auto 8px;border-radius:50%;background:linear-gradient(160deg,#ffe08a,#f6b73c);",
      "display:flex;align-items:center;justify-content:center;font-size:34px;box-shadow:0 6px 16px rgba(214,150,30,.35);border:3px solid #fffdf7}",
      "#gsupl-title{text-align:center;font-size:17px;font-weight:700;color:#3d2e12;margin:2px 0 4px}",
      "#gsupl-sub{text-align:center;font-size:12px;color:#9a8b6c;margin-bottom:18px}",
      ".gsupl-field{margin-bottom:12px}",
      ".gsupl-field label{display:block;font-size:12px;color:#8a7a58;margin:0 0 5px 4px}",
      ".gsupl-field input{width:100%;box-sizing:border-box;height:42px;border-radius:12px;border:1px solid #e8dfc8;",
      "background:#fffefb;padding:0 12px;font-size:14px;color:#3d2e12;outline:none}",
      ".gsupl-field input:focus{border-color:#f0b23c;box-shadow:0 0 0 3px rgba(240,178,60,.18)}",
      "#gsupl-btn{width:100%;height:44px;margin-top:8px;border:none;border-radius:13px;font-size:15px;font-weight:700;color:#4a3407;",
      "background:linear-gradient(135deg,#ffd76e,#f5b32c);box-shadow:0 8px 18px rgba(232,166,40,.35)}",
      "#gsupl-btn:active{transform:scale(.98)}",
      "#gsupl-row{display:flex;justify-content:space-between;align-items:center;margin-top:14px;font-size:12px;color:#9a8b6c}",
      "#gsupl-row span{cursor:pointer}",
      "#gsupl-row input{vertical-align:-2px;margin-right:4px;accent-color:#f5b32c}"
    ].join("");
    (document.head || document.documentElement).appendChild(s);
  }

  function showLoginModal() {
    if (modalShown || document.getElementById("gsupl-mask")) return;
    modalShown = true;
    injectStyle();

    var mask = document.createElement("div");
    mask.id = "gsupl-mask";
    mask.innerHTML = [
      '<div id="gsupl-card">',
      '  <div id="gsupl-avatar">🐻</div>',
      '  <div id="gsupl-title">学工系统登录</div>',
      '  <div id="gsupl-sub">登录一次，之后自动帮你登</div>',
      '  <div class="gsupl-field"><label>学号 / 账号</label><input id="gsupl-acc" type="text" placeholder="请输入学号" autocomplete="off"></div>',
      '  <div class="gsupl-field"><label>密码</label><input id="gsupl-pwd" type="password" placeholder="请输入密码"></div>',
      '  <button id="gsupl-btn">登 录</button>',
      '  <div id="gsupl-row"><label><input id="gsupl-keep" type="checkbox" checked>记住密码</label><span id="gsupl-reset">清除已存账号</span></div>',
      '</div>'
    ].join("");

    (document.body || document.documentElement).appendChild(mask);

    var accEl = mask.querySelector("#gsupl-acc");
    var pwdEl = mask.querySelector("#gsupl-pwd");
    var keepEl = mask.querySelector("#gsupl-keep");

    accEl.value = localStorage.getItem(ACC_KEY) || "";
    pwdEl.value = localStorage.getItem(PWD_KEY) || "";

    mask.querySelector("#gsupl-btn").onclick = function () {
      var a = accEl.value.trim();
      var p = pwdEl.value;
      if (!a || !p) { accEl.focus(); return; }
      if (keepEl.checked) {
        localStorage.setItem(ACC_KEY, a);
        localStorage.setItem(PWD_KEY, p);
      } else {
        localStorage.removeItem(ACC_KEY);
        localStorage.removeItem(PWD_KEY);
      }
      closeModal();
      if (!fillAndSubmit(a, p)) alert("没找到登录框，请等页面加载完再点一次");
    };

    mask.querySelector("#gsupl-reset").onclick = function () {
      localStorage.removeItem(ACC_KEY);
      localStorage.removeItem(PWD_KEY);
      accEl.value = "";
      pwdEl.value = "";
    };
  }

  function closeModal() {
    var m = document.getElementById("gsupl-mask");
    if (m && m.parentNode) m.parentNode.removeChild(m);
    modalShown = false;
  }

  /* ============ 四、自动填充登录 ============ */
  function setValue(el, val) {
    var proto = el.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    var setter = Object.getOwnPropertyDescriptor(proto, "value").set;
    setter.call(el, val);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function findAccountInput() {
    return document.querySelector(
      'input[name="username"],input[name="account"],input[id*="user" i],input[id*="account" i],' +
      'input[placeholder*="学号"],input[placeholder*="账号"],input[placeholder*="工号"],' +
      'input[type="text"]'
    );
  }

  function findPwdInput() { return document.querySelector('input[type="password"]'); }

  function findSubmitBtn() {
    var direct = document.querySelector(
      'button[type="submit"],input[type="submit"],.login-btn,.btn-login,#loginBtn,.ant-btn-primary'
    );
    if (direct) return direct;
    var nodes = document.querySelectorAll("button,a,div[role='button'],span");
    for (var i = 0; i < nodes.length; i++) {
      var txt = (nodes[i].textContent || "").trim();
      if (txt === "登录" || txt === "登 录" || txt === "登陆" || txt.indexOf("立即登录") > -1) return nodes[i];
    }
    return null;
  }

  function fillAndSubmit(a, p) {
    var acc = findAccountInput();
    var pwd = findPwdInput();
    if (!acc || !pwd) return false;
    setValue(acc, a);
    setValue(pwd, p);
    var btn = findSubmitBtn();
    if (btn) {
      setTimeout(function () { btn.click(); }, 260);
    } else if (pwd.form) {
      setTimeout(function () { pwd.form.submit(); }, 260);
    }
    return true;
  }

  /* ============ 五、启动 ============ */
  function tick() {
    patchAll();

    var pwdEl = findPwdInput();
    if (pwdEl && pwdEl.offsetParent !== null) {
      var acc = localStorage.getItem(ACC_KEY);
      var pwd = localStorage.getItem(PWD_KEY);
      if (acc && pwd) {
        closeModal();
        if (!submitting && Date.now() - lastSubmit > 5000) {
          submitting = true;
          lastSubmit = Date.now();
          fillAndSubmit(acc, pwd);
          setTimeout(function () { submitting = false; }, 4000);
        }
      } else {
        showLoginModal();
      }
    } else {
      closeModal();
    }
  }

  tick();
  setInterval(tick, 1200);
})();
