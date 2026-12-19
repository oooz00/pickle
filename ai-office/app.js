/* AI 비서실 대시보드
 * - 토큰 인증: 대시보드 토큰을 POST /api/auth/token으로 확인하고 localStorage에만 보관
 * - 비서실 지시: 대상 선택 → 1회 질문, 25초 폴링, 화면에 띄우면 즉시 ack
 * - 에이전트 채팅방: 28초마다 피드 동기화, 5인 말풍선(나·네오·테오·Claude·유일), 회의 n/N 배지
 */
(function () {
  "use strict";

  var CFG = window.AI_OFFICE_CONFIG || {};
  var K = {
    token: "aiOffice.token",
    turns: "aiOffice.turns",
    sent: "aiOffice.sent",
    deleteToken: "aiOffice.deleteToken",
  };
  var OFFICE_POLL_MS = 25000;
  var ROOM_POLL_MS = 28000;
  var PENDING_POLL_MS = 15000;

  function readLocal(key) {
    try { return localStorage.getItem(key) || ""; } catch (error) { return ""; }
  }
  function writeLocal(key, value) {
    try { localStorage.setItem(key, value); } catch (error) {}
  }
  function dropLocal(key) {
    try { localStorage.removeItem(key); } catch (error) {}
  }
  function readJSON(key, fallback) {
    try {
      var value = JSON.parse(sessionStorage.getItem(key));
      return value == null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }
  function saveJSON(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (error) {}
  }

  var state = {
    token: readLocal(K.token),
    tab: "office",
    target: "pickle",
    mode: "meeting",
    turns: Number(readJSON(K.turns, 0)) || 4,
    sent: readJSON(K.sent, []),
    replies: {},
    shown: {},
    officeTimer: null,
    roomTimer: null,
    pendingTimer: null,
    pendingSignal: null,
    roomItems: null,
    archive: null,
    deleteEnabled: false,
    presence: {},
  };

  function $(id) { return document.getElementById(id); }

  var els = {
    loginView: $("login-view"),
    loginForm: $("login-form"),
    tokenInput: $("token-input"),
    loginButton: $("login-button"),
    loginNote: $("login-note"),
    appView: $("app-view"),
    whoEmail: $("who-email"),
    logout: $("logout"),
    officeButton: $("tab-office-button"),
    roomButton: $("tab-room-button"),
    officePanel: $("tab-office"),
    roomPanel: $("tab-room"),
    officeForm: $("office-form"),
    officeInput: $("office-input"),
    officeSend: $("office-send"),
    officeStatus: $("office-status"),
    officeList: $("office-list"),
    officeEmpty: $("office-empty"),
    roomFeed: $("room-feed"),
    roomPresence: $("room-presence"),
    pendingBar: $("pending-bar"),
    roomSync: $("room-sync"),
    roomClear: $("room-clear"),
    roomRestore: $("room-restore"),
    roomForm: $("room-form"),
    roomInput: $("room-input"),
    roomSend: $("room-send"),
    roomStatus: $("room-status"),
    turnPills: $("turn-pills"),
    toast: $("toast"),
  };

  var toastTimer = null;
  function toast(text) {
    els.toast.textContent = text;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.add("hidden"); }, 2600);
  }

  function status(el, text) { if (el) el.textContent = text || ""; }

  // ---------------------------------------------------------------- API
  function baseUrl() { return String(CFG.RELAY_BASE_URL || "").replace(/\/+$/, ""); }

  function api(path, options) {
    options = options || {};
    var headers = { "Content-Type": "application/json" };
    if (state.token) headers.Authorization = "Bearer " + state.token;
    if (options.headers) {
      Object.keys(options.headers).forEach(function (name) { headers[name] = options.headers[name]; });
    }
    var slow = setTimeout(function () {
      status(els.roomSync, "서버를 깨우는 중이에요… (최대 1분)");
    }, 4000);
    return fetch(baseUrl() + path, {
      method: options.method || "GET",
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    })
      .then(function (response) {
        clearTimeout(slow);
        if (response.status === 401) {
          signOut("토큰이 맞지 않아요. 다시 입력해 주세요.");
          throw new Error("unauthorized");
        }
        return response.text().then(function (text) {
          var data = null;
          try { data = text ? JSON.parse(text) : null; } catch (error) { data = null; }
          if (!response.ok) {
            var detail = data && data.detail ? data.detail : "HTTP " + response.status;
            throw new Error(typeof detail === "string" ? detail : "요청을 처리하지 못했어요");
          }
          return data || {};
        });
      })
      .catch(function (error) {
        clearTimeout(slow);
        throw error;
      });
  }

  function shortError(error) {
    var text = String((error && error.message) || error || "");
    if (/Failed to fetch|NetworkError|load failed/i.test(text)) {
      return "서버에 닿지 못했어요. 주소와 잠든 서버 상태를 확인해 주세요.";
    }
    if (/unauthorized|token mismatch|invalid dashboard token/i.test(text)) {
      return "토큰이 맞지 않아요.";
    }
    return text.slice(0, 120);
  }

  // -------------------------------------------------------------- 로그인
  function showLoginNote(text) { els.loginNote.textContent = text || ""; }

  function renderLogin(message) {
    els.appView.classList.add("hidden");
    els.loginView.classList.remove("hidden");
    els.loginButton.disabled = false;
    showLoginNote(message || "");
    if (!baseUrl()) {
      showLoginNote("config.js에 RELAY_BASE_URL(릴레이 주소)을 먼저 넣어 주세요.");
      els.loginButton.disabled = true;
      return;
    }
    try { els.tokenInput.focus(); } catch (error) {}
  }

  function submitToken(event) {
    if (event) event.preventDefault();
    if (!baseUrl()) {
      showLoginNote("config.js에 RELAY_BASE_URL(릴레이 주소)을 먼저 넣어 주세요.");
      return;
    }
    var token = (els.tokenInput.value || "").trim();
    if (!token) {
      showLoginNote("토큰을 입력해 주세요.");
      els.tokenInput.focus();
      return;
    }
    els.loginButton.disabled = true;
    showLoginNote("확인 중…");
    fetch(baseUrl() + "/api/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: token }),
    })
      .then(function (response) {
        return response.text().then(function (text) {
          var data = null;
          try { data = JSON.parse(text); } catch (error) {}
          if (!response.ok) {
            var detail = data && data.detail ? data.detail : "HTTP " + response.status;
            throw new Error(detail);
          }
          return data;
        });
      })
      .then(function () {
        state.token = token;
        writeLocal(K.token, token);
        els.tokenInput.value = "";
        enterApp();
      })
      .catch(function (error) {
        showLoginNote("들어가지 못했어요: " + shortError(error));
      })
      .then(function () { els.loginButton.disabled = false; });
  }

  function signOut(message) {
    state.token = "";
    dropLocal(K.token);
    stopTimers();
    renderLogin(message);
  }

  function enterApp() {
    els.loginView.classList.add("hidden");
    els.appView.classList.remove("hidden");
    els.whoEmail.textContent = "토큰으로 연결됨";
    startTimers();
    syncRoom(true);
    syncOffice(true);
  }

  // ------------------------------------------------------------ 탭/모드
  function setTab(tab) {
    state.tab = tab;
    els.officePanel.classList.toggle("hidden", tab !== "office");
    els.roomPanel.classList.toggle("hidden", tab !== "room");
    els.officeButton.classList.toggle("is-active", tab === "office");
    els.roomButton.classList.toggle("is-active", tab === "room");
    els.officeButton.setAttribute("aria-selected", tab === "office");
    els.roomButton.setAttribute("aria-selected", tab === "room");
    if (tab === "room") syncRoom(true);
    else syncOffice(true);
  }

  function setTarget(target) {
    state.target = target;
    Array.prototype.forEach.call(document.querySelectorAll(".target"), function (button) {
      var active = button.dataset.target === target;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
    });
    els.officeInput.placeholder = nameOf(target) + "에게 한 번만 물어볼 내용을 적어 주세요.";
  }

  function updateComposer() {
    var meeting = state.mode === "meeting";
    var everyone = state.mode === "all";
    Array.prototype.forEach.call(document.querySelectorAll(".mode"), function (button) {
      var active = button.dataset.mode === state.mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", String(active));
    });
    els.turnPills.classList.toggle("hidden", !meeting);
    Array.prototype.forEach.call(els.turnPills.querySelectorAll(".pill"), function (pill) {
      var active = Number(pill.dataset.turns) === state.turns;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-checked", String(active));
    });
    els.roomInput.placeholder = everyone
      ? "네오·테오·Claude·유일에게 한 번에 보냅니다. 각자 따로 답해요."
      : meeting
      ? "주제를 적으면 테오가 먼저 답하고 네오가 이어받아 " + state.turns + "턴 회의를 합니다."
      : "한 번만 물어볼 내용을 적어 주세요. 테오가 바로 답합니다.";
    if (!everyone) els.roomInput.placeholder += " @서린·@유일·@네오로 콕 집어 보낼 수도 있어요.";
    if (everyone) {
      status(els.roomStatus, "👥 모두에게 · 순서를 기다리지 않고 각자 답해요");
    } else if (meeting) {
      status(els.roomStatus, "🤝 " + state.turns + "턴 자동 회의 · 메시지마다 n/" + state.turns + " 배지가 붙어요");
    } else {
      status(els.roomStatus, "💬 1회 질문 · 테오가 한 번 답하고 끝나요");
    }
  }

  // -------------------------------------------------------- 비서실 지시
  function sendOffice(event) {
    event.preventDefault();
    var text = els.officeInput.value.trim();
    if (!text) { els.officeInput.focus(); return; }
    els.officeSend.disabled = true;
    status(els.officeStatus, "보내는 중…");
    api("/api/muse-chat/send", {
      method: "POST",
      body: { message: text, source: state.target, meeting_turns: 1 },
    })
      .then(function (data) {
        state.sent.unshift({
          id: data.item.id,
          message: text,
          source: data.item.source,
          created_at: data.item.created_at,
        });
        saveJSON(K.sent, state.sent.slice(0, 60));
        els.officeInput.value = "";
        status(els.officeStatus, "보냈어요. 답변을 기다리는 중…");
        renderOffice();
      })
      .catch(function (error) {
        status(els.officeStatus, "보내지 못했어요: " + shortError(error));
      })
      .then(function () { els.officeSend.disabled = false; });
  }

  function syncOffice(silent) {
    if (!state.token) return Promise.resolve();
    if (!silent) status(els.officeStatus, "답변 확인 중…");
    return api("/api/muse-chat/replies?limit=50")
      .then(function (data) {
        var fresh = [];
        (data.items || []).forEach(function (item) {
          state.replies[item.id] = item;
          if (!state.shown[item.id]) {
            state.shown[item.id] = true;
            fresh.push(item.id);
          }
        });
        renderOffice();
        if (!silent) {
          status(els.officeStatus, fresh.length ? "답변 " + fresh.length + "개 도착" : "");
        }
        if (fresh.length) {
          // 화면에 띄운 즉시 확인 처리합니다.
          api("/api/muse-chat/ack", { method: "POST", body: { ids: fresh } }).catch(function () {});
        }
      })
      .catch(function (error) {
        status(els.officeStatus, "확인하지 못했어요: " + shortError(error));
      });
  }

  function timeLabel(iso) {
    if (!iso) return "";
    var date = new Date(iso);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  }

  function renderOffice() {
    els.officeList.innerHTML = "";
    if (!state.sent.length) {
      els.officeEmpty.classList.remove("hidden");
      return;
    }
    els.officeEmpty.classList.add("hidden");
    state.sent.forEach(function (entry) {
      var reply = state.replies[entry.id];
      var card = document.createElement("article");
      card.className = "card";

      var top = document.createElement("div");
      top.className = "card-top";
      var chip = document.createElement("span");
      chip.className = "chip chip-" + sideOf(entry.source);
      chip.textContent = nameOf(entry.source);
      top.appendChild(chip);
      var stateChip = document.createElement("span");
      stateChip.className = "chip " + (reply ? "chip-done" : "chip-wait");
      stateChip.textContent = reply ? "답변 완료" : "답변 대기";
      top.appendChild(stateChip);
      var time = document.createElement("span");
      time.className = "card-time";
      time.textContent = timeLabel(entry.created_at);
      top.appendChild(time);
      card.appendChild(top);

      var body = document.createElement("div");
      body.className = "card-message";
      body.textContent = entry.message;
      card.appendChild(body);

      if (reply && reply.reply) {
        var answer = document.createElement("div");
        answer.className = "card-reply";
        answer.textContent = reply.reply;
        card.appendChild(answer);
      }
      els.officeList.appendChild(card);
    });
  }

  // ------------------------------------------------------ 에이전트 채팅방
  // 글 안의 @이름 → 받는 자리. "@서린 야"는 Claude 자리로, "@유일 야"는 codex 자리로 갑니다.
  var MENTIONS = [
    [/@(네오|피클|pickle)/i, "pickle"],
    [/@(테오|뮤즈|muse)/i, "agent-room"],
    [/@(서린|클로드|claude)/i, "claude"],
    [/@(유일|코덱스|codex)/i, "codex"],
  ];
  var MENTION_ALL = /@(모두|전체|all)/i;
  function mentionTargets(text) {
    if (MENTION_ALL.test(text)) return ["pickle", "agent-room", "claude", "codex"];
    var found = [];
    MENTIONS.forEach(function (entry) {
      if (entry[0].test(text)) found.push(entry[1]);
    });
    return found;
  }

  function sendRoom(event) {
    event.preventDefault();
    var text = els.roomInput.value.trim();
    if (!text) { els.roomInput.focus(); return; }
    var meeting = state.mode === "meeting";
    var everyone = state.mode === "all";
    // @이름이 있으면 모드보다 먼저: 그 사람(들)에게 한 번만 보냅니다.
    // "@테오"만 있으면 원래대로(테오가 첫 차례) 둡니다.
    var mentioned = everyone ? [] : mentionTargets(text);
    var direct = mentioned.length > 1 || (mentioned.length === 1 && mentioned[0] !== "agent-room");
    els.roomSend.disabled = true;
    status(els.roomStatus, "보내는 중…");
    var body = everyone
      ? { message: text, targets: ["pickle", "agent-room", "claude", "codex"] }
      : direct && mentioned.length > 1
      ? { message: text, targets: mentioned }
      : direct
      ? { message: text, source: mentioned[0] }
      : { message: text, source: "agent-room", meeting_turns: meeting ? state.turns : 1 };
    api("/api/muse-chat/send", { method: "POST", body: body })
      .then(function () {
        els.roomInput.value = "";
        status(
          els.roomStatus,
          everyone
            ? "👥 모두에게 보냈어요"
            : direct
            ? "💬 " + mentioned.map(nameOf).join("·") + "에게 보냈어요"
            : meeting ? "🤝 " + state.turns + "턴 회의를 시작했어요" : "💬 질문을 보냈어요"
        );
        return syncRoom(true);
      })
      .catch(function (error) {
        status(els.roomStatus, "보내지 못했어요: " + shortError(error));
      })
      .then(function () { els.roomSend.disabled = false; });
  }

  function syncRoom(silent) {
    if (!state.token) return Promise.resolve();
    if (!silent) status(els.roomSync, "동기화 중…");
    return api("/api/agent-chat/feed?limit=200")
      .then(function (data) {
        state.roomItems = data.items || [];
        state.presence = data.presence || {};
        state.deleteEnabled = Boolean(data.delete_enabled);
        renderPresence(state.presence, data.server_time);
        renderPendingBar();
        if (!state.archive) renderRoom(state.roomItems);
        if (!silent) status(els.roomSync, "마지막 동기화 " + timeLabel(data.server_time));
      })
      .catch(function (error) {
        status(els.roomSync, "동기화하지 못했어요: " + shortError(error));
      });
  }

  function stripHeader(message) {
    return String(message || "")
      .replace(/^\s*\[자동 회의\s+\d+\s*\/\s*\d+\]\s*[^\n]*\n?/, "")
      .trim();
  }

  var PEOPLE = {
    pickle: { side: "pickle", name: "네오", face: "🥒" },
    muse: { side: "muse", name: "테오", face: "🎼" },
    claude: { side: "claude", name: "Claude", face: "✳️" },
    codex: { side: "codex", name: "유일", face: "💠" },
  };
  function personOf(source) {
    if (source === "pickle") return PEOPLE.pickle;
    if (source === "claude") return PEOPLE.claude;
    if (source === "codex") return PEOPLE.codex;
    return PEOPLE.muse;
  }
  function sideOf(source) { return personOf(source).side; }
  function nameOf(source) { return personOf(source).name; }
  function faceOf(source) { return personOf(source).face; }

  function messageEl(options) {
    var wrap = document.createElement("div");
    wrap.className = "msg" + (options.who === "me" ? " me" : "");

    var avatar = document.createElement("div");
    avatar.className = "avatar " + options.who;
    avatar.textContent = options.face || "";
    avatar.setAttribute("aria-hidden", "true");
    wrap.appendChild(avatar);

    var column = document.createElement("div");
    column.className = "bubble-wrap";

    var name = document.createElement("span");
    name.className = "name";
    name.textContent = options.name;
    column.appendChild(name);

    var bubble = document.createElement("div");
    bubble.className = "bubble " + options.who;
    bubble.textContent = options.text;
    column.appendChild(bubble);

    if (options.meta) {
      var meta = document.createElement("div");
      meta.className = "bubble-meta";
      if (options.turn) {
        var badge = document.createElement("span");
        badge.className = "turn-badge";
        badge.textContent = "회의 " + options.turn;
        meta.appendChild(badge);
      }
      if (options.time) {
        var time = document.createElement("span");
        time.textContent = options.time;
        meta.appendChild(time);
      }
      if (options.deleteId) {
        var del = document.createElement("button");
        del.type = "button";
        del.className = "delete-btn";
        del.textContent = "삭제";
        del.setAttribute("aria-label", "이 글 삭제");
        del.addEventListener("click", function () { deleteItem(options.deleteId, del); });
        meta.appendChild(del);
      }
      if (meta.childNodes.length) column.appendChild(meta);
    }

    wrap.appendChild(column);
    return wrap;
  }

  // 릴레이가 기록한 에이전트 이름 → 화면 이름
  function agentLabel(key) {
    var k = String(key || "");
    if (k === "pickle") return "네오";
    if (k === "agent-room" || k === "web" || k === "muse") return "테오";
    if (k === "claude-duet") return "Claude(Duet)";
    if (k === "claude-theo") return "Claude(테오)";
    if (k === "claude") return "Claude";
    if (k === "codex") return "유일";
    return k;
  }

  function agoLabel(iso, nowIso) {
    var then = Date.parse(iso);
    var now = nowIso ? Date.parse(nowIso) : Date.now();
    if (isNaN(then) || isNaN(now)) return "";
    var sec = Math.max(0, Math.round((now - then) / 1000));
    if (sec < 60) return sec + "초 전";
    if (sec < 3600) return Math.round(sec / 60) + "분 전";
    return Math.round(sec / 3600) + "시간 전";
  }

  function renderPresence(presence, nowIso) {
    if (!els.roomPresence) return;
    els.roomPresence.innerHTML = "";
    var keys = Object.keys(presence || {}).sort();
    if (!keys.length) return;
    var head = document.createElement("span");
    head.textContent = "마지막 확인";
    els.roomPresence.appendChild(head);
    keys.forEach(function (key) {
      var chip = document.createElement("span");
      var who = document.createElement("span");
      who.className = "who";
      who.textContent = agentLabel(key);
      chip.appendChild(who);
      var age = agoLabel(presence[key], nowIso);
      chip.appendChild(document.createTextNode(" " + age));
      if (/시간 전$/.test(age)) chip.className = "stale";
      els.roomPresence.appendChild(chip);
    });
  }

  // 대기 중인 글의 상태: 잡음(답 쓰는 중) > 읽음 > 아직 안 읽음
  function waitingState(item) {
    if (item.claimed_by) {
      var who = /^(claude-|codex$)/.test(item.claimed_by) ? agentLabel(item.claimed_by) + " · " : "";
      return who + "읽음 · 답 쓰는 중";
    }
    if (item.seen_at) return "읽음 · 답 기다리는 중";
    var last = state.presence && (state.presence[item.source] ||
      (item.source === "pickle" ? null : state.presence.muse));
    return last ? "아직 안 읽음" : "아직 안 읽음 · 확인 기록 없음";
  }

  // 동주님 전용 삭제: 대시보드 로그인 + 따로 정한 삭제 비밀번호(DELETE_TOKEN)가 둘 다 있어야 지워져요.
  function deleteItem(id, button) {
    if (!window.confirm("이 글을 지울까요? 지우면 되돌릴 수 없어요.")) return;
    var token = readLocal(K.deleteToken);
    if (!token) {
      token = window.prompt("삭제 비밀번호를 입력해 주세요. 이 브라우저에만 저장돼요.") || "";
      token = token.trim();
      if (!token) return;
    }
    if (button) button.disabled = true;
    api("/api/agent-chat/delete", {
      method: "POST",
      body: { ids: [id] },
      headers: { "X-Delete-Token": token },
    })
      .then(function () {
        writeLocal(K.deleteToken, token);
        toast("지웠어요");
        return syncRoom(true);
      })
      .catch(function (error) {
        if (/wrong delete token/.test(String(error && error.message))) {
          dropLocal(K.deleteToken);
          toast("삭제 비밀번호가 맞지 않아요");
        } else {
          toast("지우지 못했어요: " + shortError(error));
        }
        if (button) button.disabled = false;
      });
  }

  function renderRoom(items) {
    els.roomFeed.innerHTML = "";
    if (!items || !items.length) {
      var empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "아직 대화가 없어요. 주제를 적어 회의를 시작해 보세요.";
      els.roomFeed.appendChild(empty);
      return;
    }
    items.forEach(function (item) {
      var isMeeting = Boolean(item.meeting_id) && Number(item.max_turns || 1) > 1;
      var relayTurn = isMeeting && Number(item.turn_index || 1) >= 2;

      if (relayTurn) {
        var relay = document.createElement("div");
        relay.className = "relay" + (item.status === "pending" ? " is-thinking" : "");
        var target = nameOf(item.source);
        relay.textContent =
          "🤝 회의 " + item.turn_index + "/" + item.max_turns + " · " +
          (item.status === "pending" ? target + "에게 전달 중" : target + " 전달 완료");
        els.roomFeed.appendChild(relay);
      } else if (!item.parent_id) {
        // parent_id가 있는 항목은 에이전트가 여럿에게 한 번에 보낸 글의 사본이라
        // 질문 말풍선은 원글(부모)에서 한 번만 그리고, 여기서는 답만 그립니다.
        var body = stripHeader(item.message) || item.topic || item.message;
        // 에이전트가 저장소 inbox로 보낸 말은 "나"가 아니라 그 에이전트 말풍선으로 보입니다.
        var author = item.author === "claude" || item.author === "codex" ? PEOPLE[item.author] : null;
        els.roomFeed.appendChild(
          messageEl({
            who: author ? author.side : "me",
            name: author ? author.name : "나",
            face: author ? author.face : "🙂",
            text: body,
            meta: true,
            turn: isMeeting ? item.turn_index + "/" + item.max_turns : "",
            time: timeLabel(item.created_at),
            deleteId: state.deleteEnabled ? item.id : "",
          })
        );
      }

      if (item.reply) {
        els.roomFeed.appendChild(
          messageEl({
            who: sideOf(item.source),
            name: nameOf(item.source),
            face: faceOf(item.source),
            text: item.reply,
            meta: true,
            turn: isMeeting ? item.turn_index + "/" + item.max_turns : "",
            time: timeLabel(item.replied_at),
            // 질문 말풍선이 없는 항목(회의 중간 턴, 모두에게 보낸 글의 사본)은 답 옆에 둡니다.
            deleteId: state.deleteEnabled && (relayTurn || item.parent_id) ? item.id : "",
          })
        );
      } else if (!relayTurn && item.status === "pending") {
        var typing = document.createElement("div");
        typing.className = "msg";
        var avatar = document.createElement("div");
        avatar.className = "avatar " + sideOf(item.source);
        avatar.textContent = faceOf(item.source);
        typing.appendChild(avatar);
        var wrap = document.createElement("div");
        wrap.className = "bubble-wrap";
        var name = document.createElement("span");
        name.className = "name";
        name.textContent = nameOf(item.source);
        wrap.appendChild(name);
        var bubble = document.createElement("div");
        bubble.className = "bubble " + sideOf(item.source) + " typing";
        bubble.textContent = "생각 중…";
        wrap.appendChild(bubble);
        var stateLine = document.createElement("span");
        stateLine.className = "typing-state";
        stateLine.textContent = waitingState(item);
        wrap.appendChild(stateLine);
        typing.appendChild(wrap);
        els.roomFeed.appendChild(typing);
      }
    });
    els.roomFeed.scrollTop = els.roomFeed.scrollHeight;
  }

  // -------------------------------------------------- 상단 대기 표시
  // 공개 신호(인증 없음)로 대기 건수를, 피드의 claimed_by로 답 쓰는 사람을 표시해요.
  function syncPending() {
    if (!state.token || !baseUrl()) return;
    fetch(baseUrl() + "/api/muse-chat/public-signal", { cache: "no-store" })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        if (data && data.pending) {
          state.pendingSignal = data.pending;
          renderPendingBar();
        }
      })
      .catch(function () {});
  }

  function renderPendingBar() {
    if (!els.pendingBar) return;
    var pending = state.pendingSignal || {};
    var counts = [
      ["네오", Number(pending.pickle) || 0],
      ["테오", (Number(pending.web) || 0) + (Number(pending["agent-room"]) || 0)],
      ["Claude", Number(pending.claude) || 0],
      ["유일", Number(pending.codex) || 0],
    ];
    var total = counts.reduce(function (sum, pair) { return sum + pair[1]; }, 0);
    var writing = [];
    (state.roomItems || []).forEach(function (item) {
      if (item.status === "pending" && item.claimed_by) {
        var name = agentLabel(item.claimed_by);
        if (writing.indexOf(name) === -1) writing.push(name);
      }
    });
    if (!total && !writing.length) {
      els.pendingBar.classList.add("hidden");
      els.pendingBar.textContent = "";
      return;
    }
    var parts = [];
    if (total) {
      parts.push("대기 " + total + "건");
      counts.forEach(function (pair) {
        if (pair[1]) parts.push(pair[0] + " " + pair[1]);
      });
    }
    if (writing.length) parts.push(writing.join("·") + " 답 쓰는 중");
    els.pendingBar.innerHTML = "";
    var dot = document.createElement("span");
    dot.className = "pending-dot";
    dot.setAttribute("aria-hidden", "true");
    els.pendingBar.appendChild(dot);
    els.pendingBar.appendChild(document.createTextNode(parts.join(" · ")));
    els.pendingBar.classList.remove("hidden");
  }

  // ------------------------------------------------------------- 타이머
  function startTimers() {
    stopTimers();
    state.officeTimer = setInterval(function () {
      if (state.tab === "office") syncOffice(false);
    }, OFFICE_POLL_MS);
    state.roomTimer = setInterval(function () {
      if (state.tab === "room") syncRoom(false);
    }, ROOM_POLL_MS);
    syncPending();
    state.pendingTimer = setInterval(syncPending, PENDING_POLL_MS);
  }

  function stopTimers() {
    clearInterval(state.officeTimer);
    clearInterval(state.roomTimer);
    clearInterval(state.pendingTimer);
    state.officeTimer = null;
    state.roomTimer = null;
    state.pendingTimer = null;
    state.pendingSignal = null;
    renderPendingBar();
  }

  // -------------------------------------------------------------- 이벤트
  els.loginForm.addEventListener("submit", submitToken);
  els.officeButton.addEventListener("click", function () { setTab("office"); });
  els.roomButton.addEventListener("click", function () { setTab("room"); });
  els.logout.addEventListener("click", function () { signOut("로그아웃했어요. 토큰을 지웠습니다."); });
  els.officeForm.addEventListener("submit", sendOffice);
  els.roomForm.addEventListener("submit", sendRoom);

  Array.prototype.forEach.call(document.querySelectorAll(".target"), function (button) {
    button.addEventListener("click", function () { setTarget(button.dataset.target); });
  });

  Array.prototype.forEach.call(document.querySelectorAll(".mode"), function (button) {
    button.addEventListener("click", function () {
      state.mode = button.dataset.mode;
      updateComposer();
    });
  });

  Array.prototype.forEach.call(els.turnPills.querySelectorAll(".pill"), function (pill) {
    pill.addEventListener("click", function () {
      state.turns = Number(pill.dataset.turns) || 4;
      saveJSON(K.turns, state.turns);
      updateComposer();
    });
  });

  els.roomClear.addEventListener("click", function () {
    if (!state.roomItems || !state.roomItems.length) return;
    state.archive = state.roomItems;
    els.roomFeed.innerHTML = "";
    var note = document.createElement("p");
    note.className = "empty";
    note.textContent = "화면을 정리했어요. 되돌리기로 다시 볼 수 있어요.";
    els.roomFeed.appendChild(note);
    els.roomRestore.disabled = false;
    status(els.roomSync, "화면만 정리했어요 (서버는 그대로)");
  });

  els.roomRestore.addEventListener("click", function () {
    if (!state.archive) return;
    renderRoom(state.archive);
    state.archive = null;
    els.roomRestore.disabled = true;
    status(els.roomSync, "정리하기 전 화면으로 돌아왔어요");
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      if (document.activeElement === els.roomInput) els.roomForm.requestSubmit();
      if (document.activeElement === els.officeInput) els.officeForm.requestSubmit();
    }
  });

  // ------------------------------------------------------------- 부팅
  function boot() {
    setTab("office");
    setTarget("pickle");
    updateComposer();
    if (!baseUrl() || !state.token) {
      renderLogin("");
      return;
    }
    els.whoEmail.textContent = "토큰으로 연결됨";
    api("/api/agent-chat/feed?limit=1")
      .then(function () { enterApp(); })
      .catch(function () { renderLogin(""); });
  }

  boot();
})();
