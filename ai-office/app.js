/* 미래전략실 대시보드 — 내 미래를 설계하는 방
 * - 토큰 인증: 대시보드 토큰을 POST /api/auth/token으로 확인하고 localStorage에만 보관
 * - 개별 지시: 대상 선택 → 1회 질문, 25초 폴링, 화면에 띄우면 즉시 ack
 * - 에이전트 채팅방: 28초마다 피드 동기화, 말풍선(나·네오·테오·듀엣·유일·하이브), 회의 n/N 배지
 * - 상단 진행 현황: 피드에서 현재 회의/작업의 단계·진행률·멤버 상태 계산 (추가 폴링 없음)
 * - 표준 발주서: 한 장 양식 시트에서 채워 입력창에 넣기 / 빈 양식 복사
 */
(function () {
  "use strict";

  var CFG = window.AI_OFFICE_CONFIG || {};
  var K = {
    token: "aiOffice.token",
    turns: "aiOffice.turns",
    sent: "aiOffice.sent",
    deleteToken: "aiOffice.deleteToken",
    room: "aiOffice.room",
    boardOpen: "aiOffice.boardOpen",
  };
  var OFFICE_POLL_MS = 25000;
  var ROOM_POLL_MS = 28000;
  var PENDING_POLL_MS = 15000;
  // 방을 보고 있을 때만 8초마다 가볍게 확인(방 목록·글 수만 받음)하고, 바뀌었을 때만 전체를 다시 받습니다.
  var QUICK_POLL_MS = 8000;
  // 방 화면은 지금 방의 최근 글만 먼저 받고(첫 화면이 가볍게), 위쪽 "이전 글 더 보기"로 늘립니다.
  var ROOM_PAGE = 60;
  var ROOM_PAGE_STEP = 100;
  var ROOM_PAGE_MAX = 500;
  // 이보다 긴 말풍선은 앞부분만 보이고 "더 보기"로 펼칩니다.
  var LONG_TEXT = 700;
  var LONG_PREVIEW = 480;

  // 상단 진행 현황의 단계 칩
  var BOARD_STAGES = ["발주", "릴레이", "교차검증", "합의/완료"];
  // 미래전략실 멤버 8명 (듀엣·하이브 별도 자리, 고정 크기 2×4)
  var TEAM = [
    { key: "pickle", name: "네오", face: "🥒", role: "피클 · 실행·공모전·쌀먹" },
    { key: "muse", name: "테오", face: "🎼", role: "메타 뮤즈 · 통독·기획·정리" },
    { key: "seorin", name: "서린", face: "🌙", role: "감사 · 품질 기준 점검" },
    { key: "hive", name: "하이브", face: "🐝", role: "교차검증 (듀엣과 별도 자리)" },
    { key: "codex", name: "유일", face: "💠", role: "코덱스 · 코드 리뷰·검증" },
    { key: "mac", name: "MAC", face: "👤", role: "동주님 · 최종 결정" },
    { key: "claude", name: "듀엣", face: "✳️", role: "레드팀 · 산소공장 영문판" },
    { key: "heejai", name: "희재", face: "✨", role: "구글 검색·원고 대조" },
  ];
  // 표준 발주서 기본값 (Drive `테오-피클 공유/inbox/2026-12-22-표준-발주서-양식.md`와 같은 내용)
  var ORDER_ROLES_DEFAULT = [
    "1. 테오: 자료 조사 · 리서치, 출처 정리",
    "2. 네오: 초안 작성 · 실행",
    "3. 듀엣: 교차 검토 · 보완안",
    "4. 유일: 코드·문서 검증, 최종 확인",
    "5. 하이브: 교차검증 (듀엣과 별도 자리)",
    "6. 희재: 구글 검색·원고 대조",
  ].join("\n");
  var ORDER_DELIVERY_DEFAULT = "테오-피클 공유/inbox/ (또는 done/) · 파일명: YYYY-MM-DD-제목.md";
  var ORDER_RULES_DEFAULT = [
    "- 개인정보(실명·전화·주소·계좌·비밀값) 적지 않기",
    "- 외부 게시·발송·제출은 동주님 사전 승인 후에만",
    "- 결제·예약은 동주님 사전 승인 후에만",
    "- 모르면 추측하지 말고 확인 질문 남기기",
  ].join("\n");
  var ORDER_CLOSING = "- [합의]로 회의를 끝내고, 결과는 결론 → 증빙 → 다음 액션 순으로.";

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
    quickTimer: null,
    roomStamp: "",
    roomLimit: 60,
    roomHasMore: false,
    roomItemsFor: "",
    pendingTimer: null,
    pendingSignal: null,
    roomItems: null,
    archive: null,
    // 주제별 채팅방: 지금 보는 방(기기에 기억)과 서버의 방 목록
    room: readLocal(K.room) || "일반",
    rooms: [],
    deleteEnabled: false,
    presence: {},
    serverTime: "",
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
    stalledBar: $("stalled-bar"),
    roomSync: $("room-sync"),
    roomClear: $("room-clear"),
    roomRestore: $("room-restore"),
    roomForm: $("room-form"),
    roomInput: $("room-input"),
    roomSend: $("room-send"),
    roomStatus: $("room-status"),
    roomRooms: $("room-rooms"),
    turnPills: $("turn-pills"),
    boardKind: $("board-kind"),
    boardBasis: $("board-basis"),
    boardStages: $("board-stages"),
    boardBar: $("board-bar"),
    boardBarFill: $("board-bar-fill"),
    boardPercent: $("board-percent"),
    boardTopic: $("board-topic"),
    boardRefresh: $("board-refresh"),
    board: $("progress-board"),
    boardMini: $("board-mini"),
    boardToggle: $("board-toggle"),
    memberGrid: $("member-grid"),
    boardExtra: $("board-extra"),
    planBanner: $("plan-banner"),
    roomSearch: $("room-search"),
    roomSearchButton: $("room-search-button"),
    roomSearchResults: $("room-search-results"),
    seatChips: $("seat-chips"),
    officeOrder: $("office-order"),
    orderOpen: $("order-open"),
    orderSheet: $("order-sheet"),
    orderForm: $("order-form"),
    orderClose: $("order-close"),
    orderTopic: $("order-topic"),
    orderTarget: $("order-target"),
    orderDue: $("order-due"),
    orderDecide: $("order-decide"),
    orderRoles: $("order-roles"),
    orderCriteria: $("order-criteria"),
    orderDelivery: $("order-delivery"),
    orderRules: $("order-rules"),
    orderCopy: $("order-copy"),
    orderNote: $("order-note"),
    orderBlank: $("order-blank"),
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
  // 휴대폰 채팅방에서는 진행 현황을 한 줄로 접어 대화 칸을 넓힙니다. 접힌 모양은 styles.css의 휴대폰 폭에서만 적용됩니다.
  function foldBoard() {
    var open = readLocal(K.boardOpen) === "1";
    els.board.classList.toggle("is-folded", state.tab === "room" && !open);
    els.board.classList.toggle("in-room", state.tab === "room");
    els.boardToggle.textContent = open ? "접기" : "펼치기";
    els.boardToggle.setAttribute("aria-expanded", String(open));
  }

  function setTab(tab) {
    state.tab = tab;
    foldBoard();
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
      ? "네오·테오·듀엣·유일·희재에게 한 번에 보냅니다. 각자 따로 답해요."
      : meeting
      ? "주제를 적으면 테오→네오→듀엣→유일 차례로 " + state.turns + "턴 회의를 합니다. @이름을 둘 이상 쓰면 그 사람들끼리만, 한 명만 쓰면 그 사람에게 바로 물어봐요."
      : "한 번만 물어볼 내용을 적어 주세요. 테오가 바로 답합니다.";
    if (!everyone && !meeting) els.roomInput.placeholder += " @듀엣·@유일·@네오·@희재로 콕 집어 보낼 수도 있어요. @하이브는 노트북을 켜면 읽어요.";
    if (state.room && state.room !== "일반") els.roomInput.placeholder = "# " + state.room + " · " + els.roomInput.placeholder;
    if (everyone) {
      status(els.roomStatus, "👥 모두에게 · 순서를 기다리지 않고 각자 답해요");
    } else if (meeting) {
      status(els.roomStatus, "🤝 " + state.turns + "턴 자동 회의 · 메시지마다 n/" + state.turns + " 배지가 붙어요");
    } else {
      status(els.roomStatus, "💬 1회 질문 · 테오가 한 번 답하고 끝나요");
    }
  }

  // -------------------------------------------------------- 개별 지시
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
  // 글 안의 @이름 → 받는 자리. "@듀엣"은 claude 자리로, "@하이브"는 hive 자리로, "@유일 야"는 codex 자리로 갑니다.
  var MENTIONS = [
    [/@(네오|피클|pickle)/i, "pickle"],
    [/@(테오|뮤즈|muse)/i, "agent-room"],
    [/@(서린|듀엣|클로드|claude|duet)/i, "claude"],
    [/@(하이브|hive)/i, "hive"],
    [/@(희재|제미나이|heejai|gemini)/i, "heejai"],
    [/@(유일|코덱스|codex)/i, "codex"],
  ];
  var MENTION_ALL = /@(모두|전체|all)/i;
  function mentionTargets(text) {
    // 인용한 줄("> ...") 안의 @이름은 부른 것이 아닙니다. 릴레이와 같은 규칙입니다.
    text = String(text || "").split("\n").filter(function (line) { return !/^\s*>/.test(line); }).join("\n");
    if (MENTION_ALL.test(text)) return ["pickle", "agent-room", "claude", "codex", "heejai"];
    var found = [];
    MENTIONS.forEach(function (entry) {
      if (entry[0].test(text)) found.push(entry[1]);
    });
    return found;
  }

  // ------------------------------------------------------ 주제별 채팅방
  // 새 주제는 새 방에서. 예전 글과 방 없이 보낸 글은 "일반" 방에 있습니다.
  var DEFAULT_ROOM = "일반";
  function roomName(value) {
    var text = String(value || "").replace(/\s+/g, " ").trim().slice(0, 30);
    return text || DEFAULT_ROOM;
  }
  function roomOf(item) { return roomName(item && item.room); }
  function inRoom(items) {
    return (items || []).filter(function (item) { return roomOf(item) === state.room; });
  }

  function renderRooms() {
    if (!els.roomRooms) return;
    var list = (state.rooms || []).slice();
    var known = list.map(function (room) { return room.name; });
    if (known.indexOf(DEFAULT_ROOM) === -1) list.unshift({ name: DEFAULT_ROOM, pending: 0 });
    if (known.indexOf(state.room) === -1 && state.room !== DEFAULT_ROOM) {
      list.push({ name: state.room, pending: 0 });
    }
    els.roomRooms.innerHTML = "";
    list.forEach(function (room) {
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "room-chip" + (room.name === state.room ? " is-active" : "");
      chip.setAttribute("role", "tab");
      chip.setAttribute("aria-selected", room.name === state.room ? "true" : "false");
      chip.textContent = "# " + room.name;
      if (typeof room.count === "number") {
        var count = document.createElement("span");
        count.className = "room-count";
        count.textContent = "메시지 " + room.count + "/300";
        chip.appendChild(count);
      }
      var seenCount = Number(readLocal("aiOffice.seen." + room.name) || 0);
      var newCount = typeof room.count === "number" ? Math.max(0, room.count - seenCount) : 0;
      if (newCount && room.name !== state.room) {
        var fresh = document.createElement("span");
        fresh.className = "room-badge room-fresh";
        fresh.textContent = "새 글 " + newCount + "개";
        chip.appendChild(fresh);
      }
      if (room.pending) {
        var badge = document.createElement("span");
        badge.className = "room-badge";
        badge.textContent = String(room.pending);
        badge.setAttribute("aria-label", "대기 " + room.pending + "개");
        chip.appendChild(badge);
      }
      chip.addEventListener("click", function () { selectRoom(room.name); });
      els.roomRooms.appendChild(chip);
    });
    var add = document.createElement("button");
    add.type = "button";
    add.className = "room-chip room-add";
    add.textContent = "+ 새 방";
    add.addEventListener("click", newRoom);
    els.roomRooms.appendChild(add);
  }

  function selectRoom(name) {
    state.room = roomName(name);
    writeLocal(K.room, state.room);
    state.archive = null;
    els.roomRestore.disabled = true;
    state.roomLimit = ROOM_PAGE;
    state.roomHasMore = false;
    renderRooms();
    // 받아 둔 글이 다른 방 것이면 비워 두고 바로 그 방 글을 받습니다.
    if (state.roomItemsFor === state.room) renderRoom(inRoom(state.roomItems));
    else els.roomFeed.innerHTML = '<p class="empty">불러오는 중…</p>';
    renderBoard();
    updateComposer();
    if (state.roomItemsFor !== state.room) syncRoom(false);
  }

  function loadOlder(button) {
    if (button) button.disabled = true;
    state.roomLimit = Math.min(ROOM_PAGE_MAX, state.roomLimit + ROOM_PAGE_STEP);
    syncRoom(true, { keepScroll: true });
  }

  function newRoom() {
    var name = roomName(window.prompt("새 방 이름 (주제)", "") || "");
    if (name === DEFAULT_ROOM) return;
    api("/api/agent-chat/rooms", { method: "POST", body: { name: name } })
      .then(function (data) {
        state.rooms = data.rooms || state.rooms;
        selectRoom(name);
        toast("# " + name + " 방을 열었어요");
      })
      .catch(function (error) { toast("방을 열지 못했어요: " + shortError(error)); });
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
    // 회의 모드에서 @이름을 둘 이상 쓰면 그 사람들끼리만 회의합니다(안 쓰면 넷 다).
    // 하이브는 노트북을 켠 동안만 있어서 회의 차례를 맡지 않습니다. 부르면 듀엣이 대신합니다.
    var seats = meeting && mentioned.length > 1 ? mentioned.map(function (seat) {
      return seat === "hive" ? "claude" : seat;
    }).filter(function (seat, at, all) { return all.indexOf(seat) === at; }) : [];
    if (seats.length < 2) seats = [];
    // 한 명만 부르면 회의 모드여도 그 사람에게 바로 보냅니다(처음 열면 회의 모드라 "@하이브 봐줘"가 회의가 됐음).
    var direct = (!meeting && mentioned.length > 1) || (mentioned.length === 1 && mentioned[0] !== "agent-room");
    els.roomSend.disabled = true;
    status(els.roomStatus, "보내는 중…");
    var body = everyone
      ? { message: text, targets: ["pickle", "agent-room", "claude", "codex", "heejai"] }
      : direct && mentioned.length > 1
      ? { message: text, targets: mentioned }
      : direct
      ? { message: text, source: mentioned[0] }
      : { message: text, source: "agent-room", meeting_turns: meeting ? state.turns : 1 };
    if (seats.length) body.meeting_seats = seats;
    body.room = state.room;
    api("/api/muse-chat/send", { method: "POST", body: body })
      .then(function () {
        els.roomInput.value = "";
        status(
          els.roomStatus,
          everyone
            ? "👥 모두에게 보냈어요"
            : direct
            ? "💬 " + mentioned.map(nameOf).join("·") + "에게 보냈어요"
            : meeting
            ? "🤝 " + state.turns + "턴 회의를 시작했어요" + (seats.length ? " (" + seats.map(nameOf).join("·") + ")" : "")
            : "💬 질문을 보냈어요"
        );
        return syncRoom(true);
      })
      .catch(function (error) {
        status(els.roomStatus, "보내지 못했어요: " + shortError(error));
      })
      .then(function () { els.roomSend.disabled = false; });
  }

  // 방 목록의 글 수·답 대기 수·마지막 활동 시각을 이어 붙인 지문. 새 글이나 답이 오면 달라집니다.
  function roomStamp(rooms) {
    return (rooms || []).map(function (room) {
      return [room.name, room.count, room.pending, room.last_at].join("|");
    }).join("\n");
  }

  var quickBusy = false;
  function quickCheck() {
    if (!state.token || quickBusy || document.hidden || state.tab !== "room") return;
    quickBusy = true;
    api("/api/agent-chat/rooms")
      .then(function (data) {
        var rooms = (data && (data.rooms || data)) || [];
        if (!Array.isArray(rooms)) return;
        if (roomStamp(rooms) !== state.roomStamp) return syncRoom(true);
      })
      .catch(function () { /* 다음 전체 동기화(28초)가 다시 시도합니다. */ })
      .then(function () { quickBusy = false; });
  }

  function syncRoom(silent, options) {
    if (!state.token) return Promise.resolve();
    if (!silent) status(els.roomSync, "동기화 중…");
    var forRoom = state.room;
    var keepBottom = options && options.keepScroll ? els.roomFeed.scrollHeight - els.roomFeed.scrollTop : null;
    return api("/api/agent-chat/feed?room=" + encodeURIComponent(forRoom) + "&limit=" + state.roomLimit)
      .then(function (data) {
        if (forRoom !== state.room) return;   // 받는 사이 다른 방으로 옮겼으면 버립니다.
        state.roomItems = data.items || [];
        state.roomItemsFor = forRoom;
        var here = (data.rooms || []).filter(function (room) { return roomName(room.name) === forRoom; })[0];
        state.roomHasMore = state.roomLimit < ROOM_PAGE_MAX &&
          (here ? Number(here.count) > state.roomItems.length : state.roomItems.length >= state.roomLimit);
        state.rooms = data.rooms || [];
        state.rooms.forEach(function (r) { if (roomName(r.name) === forRoom && typeof r.count === "number") writeLocal("aiOffice.seen." + forRoom, String(r.count)); });
        state.roomStamp = roomStamp(state.rooms);
        renderRooms();
        state.presence = data.presence || {};
        state.deleteEnabled = Boolean(data.delete_enabled);
        state.serverTime = data.server_time || "";
        renderPresence(state.presence, data.server_time);
        renderPendingBar();
        renderBoard();
        if (!state.archive) {
          renderRoom(inRoom(state.roomItems));
          if (keepBottom !== null) els.roomFeed.scrollTop = els.roomFeed.scrollHeight - keepBottom;
        }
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
    claude: { side: "claude", name: "듀엣", face: "✳️" },
    codex: { side: "codex", name: "유일", face: "💠" },
    hive: { side: "hive", name: "하이브", face: "🐝" },
    heejai: { side: "heejai", name: "희재", face: "✨" },
    // 자리를 나누기 전, 서명이 없어 둘 중 누구인지 모르는 글
    oldClaude: { side: "claude", name: "Claude", face: "✳️" },
    unknownAgent: { side: "muse", name: "에이전트(이름 없음)", face: "🤖" },
  };
  function personOf(source) {
    if (source === "pickle") return PEOPLE.pickle;
    if (source === "claude") return PEOPLE.claude;
    if (source === "codex") return PEOPLE.codex;
    if (source === "hive") return PEOPLE.hive;
    if (source === "heejai") return PEOPLE.heejai;
    return PEOPLE.muse;
  }
  function sideOf(source) { return personOf(source).side; }
  function nameOf(source) { return personOf(source).name; }
  function faceOf(source) { return personOf(source).face; }

  // 하이브와 듀엣이 자리를 나누기 전(릴레이 2.6.0 전)에는 둘 다 claude로 남았습니다.
  // 그 글은 첫 줄 서명으로 가르고, 서명이 없으면 짐작하지 않고 "Claude"로 둡니다.
  var SEATS_SPLIT_AT = Date.parse("2026-12-26T00:00:00Z");
  function claudeOf(text, iso) {
    var lines = String(text || "").split("\n");
    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i].trim();
      if (!line || /^(>|⚠️|📦)/.test(line)) continue;
      if (/^하이브:/.test(line)) return PEOPLE.hive;
      if (/^Duet:/i.test(line)) return PEOPLE.claude;
      break;
    }
    return Date.parse(iso || "") < SEATS_SPLIT_AT ? PEOPLE.oldClaude : PEOPLE.claude;
  }

  // 말풍선 주인: 에이전트가 직접 올린 글(sender·author)은 그 에이전트 말풍선,
  // 그 외(동주님이 보낸 질문·모두에게)는 동주님("나") 말풍선입니다.
  // 릴레이의 "모두에게" 부모 글(source "room")은 발신자 대신 recipients만 남깁니다.
  // 대시보드의 "모두에게"는 네오까지 넷 모두에게 보내고, 네오(피클AI)가 다른 멤버들에게
  // 보낸 브로드캐스트는 자기 자신(pickle)을 뺀 나머지에게 가므로,
  // recipients에 pickle이 없으면 네오가 보낸 글로 봅니다. (릴레이가 sender를 남기면 그 값을 먼저 씁니다.)
  function speakerOf(item) {
    if (!item) return null;
    var who = String(item.sender || item.author || "").toLowerCase();
    if (who === "pickle") return PEOPLE.pickle;
    if (who === "claude") return claudeOf(item.message, item.created_at);
    if (who === "hive") return PEOPLE.hive;
    if (who === "heejai") return PEOPLE.heejai;
    if (who === "codex") return PEOPLE.codex;
    if (who === "muse" || who === "agent-room" || who === "web") return PEOPLE.muse;
    // 릴레이가 기록한 보낸 곳: 에이전트 키로 온 글은 이름이 없어도 "나"(동주)로 보이지 않게
    if (item.via === "agent") return PEOPLE.unknownAgent;
    if (
      item.source === "room" &&
      Array.isArray(item.recipients) &&
      item.recipients.length &&
      item.recipients.indexOf("pickle") === -1
    ) {
      return PEOPLE.pickle;
    }
    return null;
  }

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

    if (options.plan) {
      // 합의안 카드(neo #44 item.plan): 말풍선 대신 한 장 카드와 결정 버튼을 그립니다.
      wrap.classList.add("plan-msg");
      column.appendChild(planCardEl(options.plan));
    } else {
      var bubble = document.createElement("div");
      bubble.className = "bubble " + options.who;
      var full = String(options.text == null ? "" : options.text);
      if (full.length > LONG_TEXT) {
        // 긴 글은 접어 둡니다. 내용은 그대로 두고 보이는 길이만 줄여요.
        var shown = document.createElement("span");
        shown.textContent = full.slice(0, LONG_PREVIEW).replace(/\s+$/, "") + "…";
        bubble.appendChild(shown);
        var toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "more-btn";
        toggle.textContent = "더 보기";
        toggle.addEventListener("click", function () {
          var open = toggle.textContent === "더 보기";
          shown.textContent = open ? full : full.slice(0, LONG_PREVIEW).replace(/\s+$/, "") + "…";
          toggle.textContent = open ? "접기" : "더 보기";
        });
        bubble.appendChild(toggle);
      } else {
        bubble.textContent = full;
      }
      column.appendChild(bubble);
    }

    if (options.meta) {
      var meta = document.createElement("div");
      meta.className = "bubble-meta";
      if (options.owner) {
        var owner = document.createElement("span");
        owner.className = "owner-badge";
        owner.title = "동주님이 대시보드에서 직접 쓴 글";
        owner.textContent = "동주 직접";
        meta.appendChild(owner);
      }
      if (options.decision) {
        var chip = document.createElement("span");
        chip.className = "decision-chip" + (options.decision.done ? " is-done" : "");
        chip.textContent = options.decision.done
          ? "✅ 승인됨" + (options.decision.at ? " · " + timeLabel(options.decision.at) : "")
          : "⏳ 결정 대기";
        chip.title = options.decision.done
          ? "동주님이 이 글을 인용해 승인했어요"
          : "동주님 결정을 기다리는 글이에요";
        meta.appendChild(chip);
      }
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
      if (options.moveId) {
        var mv = document.createElement("button");
        mv.type = "button";
        mv.className = "delete-btn move-btn";
        mv.textContent = "옮기기";
        mv.setAttribute("aria-label", "이 글을 다른 방으로 옮기기");
        mv.addEventListener("click", function () { moveItem(options.moveId, mv); });
        meta.appendChild(mv);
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
    if (k === "claude-duet") return "듀엣";
    if (k === "claude-theo") return "Claude(테오)";
    if (k === "claude") return "듀엣";
    if (k === "codex") return "유일";
    if (k === "hive") return "하이브";
    if (k === "heejai") return "희재";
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
  // 부른 뒤 몇 분째인지: 서버 시각 기준(기기 시계가 틀려도 맞게), 1분 미만이면 비움
  function waitedLabel(item) {
    var start = Date.parse(item.created_at || "");
    var now = Date.parse(state.serverTime || "") || Date.now();
    if (!start || !now || now <= start) return "";
    var minutes = Math.floor((now - start) / 60000);
    if (minutes < 1) return "";
    if (minutes < 60) return " · " + minutes + "분째";
    var hours = Math.floor(minutes / 60);
    if (hours < 24) return " · " + hours + "시간 " + (minutes % 60) + "분째";
    return " · " + Math.floor(hours / 24) + "일째";
  }

  function waitingState(item) {
    return waitingBase(item) + waitedLabel(item);
  }

  function waitingBase(item) {
    if (item.claimed_by) {
      var who = /^(claude-|codex$|hive$)/.test(item.claimed_by) ? agentLabel(item.claimed_by) + " · " : "";
      return who + "읽음 · 답 쓰는 중";
    }
    if (item.seen_at) return "읽음 · 답 기다리는 중";
    if (item.source === "hive") return "노트북을 켜면 하이브가 읽어요";
    var last = state.presence && (state.presence[item.source] ||
      (item.source === "pickle" ? null : state.presence.muse));
    return last ? "아직 안 읽음" : "아직 안 읽음 · 확인 기록 없음";
  }

  // 동주님 전용 옮기기: 글의 방만 바꿔요. 복사·삭제는 없고, 답·사본·같은 회의 차례도 함께 가요.
  function moveItem(id, button) {
    var names = (state.rooms || []).map(function (room) { return room.name; })
      .filter(function (name) { return name && name !== state.room; });
    var hint = names.length ? "있는 방: " + names.join(", ") + "\n" : "";
    var room = window.prompt(hint + "어느 방으로 옮길까요? 방 이름을 적어 주세요(없으면 새로 만들어요).", names[0] || "");
    room = roomName(room || "");
    if (!room || room === state.room) return;
    if (button) button.disabled = true;
    api("/api/agent-chat/move", { method: "POST", body: { ids: [id], room: room } })
      .then(function (data) {
        var count = (data && data.moved && data.moved.length) || 1;
        toast("#" + room + " 방으로 " + count + "개 옮겼어요");
        return syncRoom(true);
      })
      .catch(function (error) {
        toast("옮기지 못했어요: " + shortError(error));
        if (button) button.disabled = false;
      });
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

  // -------------------------------------------------- 결정·승인 상태 칩
  // 에이전트 글이 동주님 결정을 묻고 있으면 "결정 대기", 동주님이 그 글을
  // 인용해 "승인"이라고 쓴 글이 방에 있으면 "승인됨"을 말풍선 아래에 붙입니다.
  var DECISION_ASK = /(1안[\s\S]{0,400}2안|동주님\s*(결정|확정|선택)|결정해\s*주세요|골라\s*주세요|승인\s*(해\s*주세요|부탁|요청|필요))/;
  function squash(text) { return String(text || "").replace(/\s+/g, " ").trim(); }
  function approvalsOf(items) {
    var found = [];
    found.lastOwnerAt = "";
    (items || []).forEach(function (item) {
      if (item.via !== "dashboard") return;
      if (String(item.created_at || "") > found.lastOwnerAt) found.lastOwnerAt = String(item.created_at || "");
      var text = String(item.message || "");
      if (!/승인/.test(text)) return;
      var quote = /^>\s*[^:\n]{1,20}:\s*["“]([\s\S]+?)(?:…|["”])/.exec(text);
      if (!quote) return;
      var start = squash(quote[1]).slice(0, 30);
      if (start.length >= 8) found.push({ start: start, at: item.created_at });
    });
    return found;
  }
  // "결정 대기"는 동주님이 그 뒤로 아무 글도 안 쓴 물음에만 붙입니다.
  // 말로 이미 답한 옛 물음까지 대기로 보이면 오히려 헷갈려서요.
  function decisionOf(text, approvals, at) {
    var flat = squash(text);
    if (!flat) return null;
    for (var i = 0; i < approvals.length; i += 1) {
      var idx = flat.indexOf(approvals[i].start);
      if (idx >= 0 && idx <= 20) return { done: true, at: approvals[i].at };
    }
    if (String(at || "") <= String(approvals.lastOwnerAt || "")) return null;
    return DECISION_ASK.test(flat) ? { done: false } : null;
  }

  // -------------------------------------------------- 합의안 한 장 카드 (Plan Card)
  // 릴레이(neo #44)가 피드 항목에 붙여 보내는 item.plan =
  //   {conclusion, steps:[{seat, task}], dropped, caveat, approvals_left,
  //    status:"proposed|started|revise|held", decided_at, decided_by, note}
  // 카드의 모든 글은 textContent로만 넣습니다(에이전트가 쓴 텍스트를 HTML로 해석하지 않음).
  var PLAN_SCOPE = "시작만 승인합니다. 머지·발송·결제·제출·외부 공개는 따로 승인받습니다.";
  var PLAN_STATUS_LABEL = {
    proposed: "결정 대기",
    started: "시작됨",
    revise: "수정 요청",
    held: "보류됨",
  };
  var PLAN_SEATS = {
    pickle: { name: "네오", face: "🥒", side: "pickle" },
    "agent-room": { name: "테오", face: "🎼", side: "muse" },
    claude: { name: "듀엣", face: "✳️", side: "claude" },
    codex: { name: "유일", face: "💠", side: "codex" },
    hive: { name: "하이브", face: "🐝", side: "hive" },
    heejai: { name: "희재", face: "✨", side: "heejai" },
  };
  var planBusy = {};
  var planDrafts = {};
  var planNoteOpen = {};

  function planSeat(seat) {
    var key = String(seat || "").trim();
    if (Object.prototype.hasOwnProperty.call(PLAN_SEATS, key)) return PLAN_SEATS[key];
    return { name: key || "자리 미정", face: "🤖", side: "muse" };
  }

  function planStatusOf(plan) {
    var status = String((plan && plan.status) || "proposed");
    return Object.prototype.hasOwnProperty.call(PLAN_STATUS_LABEL, status) ? status : "proposed";
  }

  function planTimeLabel(iso) {
    if (!iso) return "";
    var date = new Date(iso);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function planTextRow(className, label, text) {
    var row = document.createElement("p");
    row.className = "plan-row " + className;
    var name = document.createElement("b");
    name.textContent = label;
    row.appendChild(name);
    row.appendChild(document.createTextNode(String(text || "")));
    return row;
  }

  function planButton(label, className) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    return button;
  }

  // 결정 응답을 받으면 화면의 그 항목을 바로 바꿔 그리고, 이어서 피드 전체를 다시 받습니다.
  function replaceRoomItem(updated) {
    if (!updated || !updated.id || !Array.isArray(state.roomItems)) return false;
    var found = false;
    state.roomItems = state.roomItems.map(function (item) {
      if (item.id === updated.id) { found = true; return updated; }
      return item;
    });
    if (found && !state.archive) renderRoom(inRoom(state.roomItems));
    return found;
  }

  // 버튼 호출: POST /api/agent-chat/plan/decide {id, action:"start|revise|hold", note}
  // 대시보드 토큰(Bearer)일 때만 릴레이가 통과시키고, 에이전트 키는 403으로 막습니다.
  // 누르는 즉시 버튼을 disabled 하고, 응답에 already가 있으면 이미 처리된 카드로 안내합니다.
  function decidePlan(item, action, note, buttons, hint, noteRow) {
    var id = item && item.id;
    if (!id || planBusy[id]) return;
    planBusy[id] = true;
    buttons.forEach(function (button) { if (button) button.disabled = true; });
    var card = hint ? hint.closest(".plan-card") : null;
    if (card) card.classList.add("is-busy");
    if (hint) hint.textContent = "보내는 중…";
    var body = { id: id, action: action };
    var memo = note == null ? "" : String(note).trim();
    if (action === "revise" && memo) body.note = memo;
    api("/api/agent-chat/plan/decide", { method: "POST", body: body })
      .then(function (data) {
        delete planBusy[id];
        delete planDrafts[id];
        delete planNoteOpen[id];
        var updated = data && data.item;
        if (data && data.already) {
          var label = PLAN_STATUS_LABEL[data.already] || String(data.already);
          toast("이미 처리된 카드예요 (" + label + ")");
        } else if (action === "start") {
          toast("이 계획으로 시작을 승인했어요");
        } else if (action === "revise") {
          toast("수정 요청을 보냈어요");
        } else {
          toast("보류했어요");
        }
        var replaced = updated && updated.id === id ? replaceRoomItem(updated) : false;
        if (!replaced && Array.isArray(state.roomItems) && !state.archive) {
          renderRoom(inRoom(state.roomItems));
        }
        return syncRoom(true);
      })
      .catch(function (error) {
        delete planBusy[id];
        buttons.forEach(function (button) { if (button) button.disabled = false; });
        if (card) card.classList.remove("is-busy");
        // 고치기 메모를 쓰던 중이면 입력칸을 그대로 두고, 아니면 열지 않습니다.
        if (action === "revise" && noteRow) noteRow.classList.remove("hidden");
        if (planNoteOpen[id] && buttons[1]) buttons[1].disabled = true;
        if (hint) hint.textContent = "처리하지 못했어요: " + shortError(error);
        toast("처리하지 못했어요: " + shortError(error));
      });
  }

  function planCardEl(item) {
    var plan = (item && item.plan) || {};
    var status = planStatusOf(plan);
    var id = String((item && item.id) || "");
    var card = document.createElement("article");
    card.className = "plan-card is-" + status;
    card.setAttribute("data-plan-id", id);
    card.setAttribute("data-plan-status", status);

    var head = document.createElement("div");
    head.className = "plan-head";
    var kicker = document.createElement("span");
    kicker.className = "plan-kicker";
    kicker.textContent = "📋 합의안";
    head.appendChild(kicker);
    var badge = document.createElement("span");
    badge.className = "plan-status plan-status-" + status;
    badge.textContent = PLAN_STATUS_LABEL[status];
    head.appendChild(badge);
    card.appendChild(head);

    var title = document.createElement("h3");
    title.className = "plan-conclusion";
    title.textContent = String(plan.conclusion || "");
    card.appendChild(title);

    var steps = Array.isArray(plan.steps) ? plan.steps : [];
    if (steps.length) {
      var list = document.createElement("ol");
      list.className = "plan-steps";
      steps.forEach(function (step) {
        var seat = planSeat(step && step.seat);
        var row = document.createElement("li");
        row.className = "plan-step";
        var who = document.createElement("span");
        who.className = "plan-seat seat-" + seat.side;
        var face = document.createElement("span");
        face.className = "plan-seat-face";
        face.setAttribute("aria-hidden", "true");
        face.textContent = seat.face;
        who.appendChild(face);
        var seatName = document.createElement("span");
        seatName.textContent = seat.name;
        who.appendChild(seatName);
        row.appendChild(who);
        var task = document.createElement("span");
        task.className = "plan-task";
        task.textContent = String((step && step.task) || "");
        row.appendChild(task);
        list.appendChild(row);
      });
      card.appendChild(list);
    }

    if (plan.dropped) card.appendChild(planTextRow("plan-dropped", "버린 안", plan.dropped));
    card.appendChild(planTextRow("plan-caveat", "불리한 것·미확인", plan.caveat || "확인 범위 내 없음"));

    var left = Number(plan.approvals_left || 0);
    if (!isFinite(left) || left < 0) left = 0;
    left = Math.floor(left);
    var approvals = document.createElement("p");
    approvals.className = "plan-approvals";
    approvals.textContent = "앞으로 승인 카드 " + left + "번 더";
    card.appendChild(approvals);

    var scope = document.createElement("p");
    scope.className = "plan-scope";
    scope.textContent = PLAN_SCOPE;
    card.appendChild(scope);

    // 이미 결정된 카드는 버튼을 숨기고 현재 상태·시각·메모만 보여 줍니다.
    if (status !== "proposed") {
      var decided = document.createElement("p");
      decided.className = "plan-decided";
      var when = planTimeLabel(plan.decided_at);
      decided.textContent = PLAN_STATUS_LABEL[status] + (when ? " · " + when : "");
      card.appendChild(decided);
      if (plan.note) {
        var noteLine = document.createElement("p");
        noteLine.className = "plan-note-line";
        var noteLabel = document.createElement("b");
        noteLabel.textContent = "메모 ";
        noteLine.appendChild(noteLabel);
        noteLine.appendChild(document.createTextNode(String(plan.note)));
        card.appendChild(noteLine);
      }
      return card;
    }

    var hint = document.createElement("p");
    hint.className = "plan-hint";
    hint.setAttribute("aria-live", "polite");

    var actions = document.createElement("div");
    actions.className = "plan-actions";
    var startButton = planButton("이 계획으로 시작", "plan-btn plan-start");
    var reviseButton = planButton("고치기", "plan-btn plan-revise");
    var holdButton = planButton("보류", "plan-btn plan-hold");
    actions.appendChild(startButton);
    actions.appendChild(reviseButton);
    actions.appendChild(holdButton);
    card.appendChild(actions);

    var noteRow = document.createElement("div");
    noteRow.className = "plan-note-row hidden";
    var noteInput = document.createElement("input");
    noteInput.type = "text";
    noteInput.className = "plan-note-input";
    noteInput.maxLength = 500;
    noteInput.placeholder = "고칠 점을 적어 주세요 (선택)";
    noteInput.setAttribute("aria-label", "고칠 점");
    var noteSend = planButton("수정 요청 보내기", "plan-btn plan-note-send");
    var noteCancel = planButton("취소", "plan-btn plan-note-cancel");
    noteRow.appendChild(noteInput);
    noteRow.appendChild(noteSend);
    noteRow.appendChild(noteCancel);
    card.appendChild(noteRow);
    card.appendChild(hint);

    // 다시 그려도 쓰던 메모가 남도록 초안·열림 상태를 기억합니다.
    if (planNoteOpen[id]) {
      noteRow.classList.remove("hidden");
      reviseButton.disabled = true;
      noteInput.value = planDrafts[id] || "";
    }
    noteInput.addEventListener("input", function () { planDrafts[id] = noteInput.value; });

    var allButtons = [startButton, reviseButton, holdButton, noteSend, noteCancel];

    startButton.addEventListener("click", function () {
      decidePlan(item, "start", "", allButtons, hint, noteRow);
    });

    holdButton.addEventListener("click", function () {
      decidePlan(item, "hold", "", allButtons, hint, noteRow);
    });

    reviseButton.addEventListener("click", function () {
      planNoteOpen[id] = true;
      noteRow.classList.remove("hidden");
      reviseButton.disabled = true;
      hint.textContent = "";
      noteInput.focus();
    });

    noteCancel.addEventListener("click", function () {
      delete planNoteOpen[id];
      delete planDrafts[id];
      noteRow.classList.add("hidden");
      noteInput.value = "";
      reviseButton.disabled = false;
      hint.textContent = "";
    });

    noteSend.addEventListener("click", function () {
      decidePlan(item, "revise", noteInput.value, allButtons, hint, noteRow);
    });

    noteInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.isComposing) {
        event.preventDefault();
        noteSend.click();
      }
    });

    return card;
  }

  function renderRoom(items) {
    els.roomFeed.innerHTML = "";
    if (state.roomHasMore && items && items.length && !state.archive) {
      var more = document.createElement("button");
      more.type = "button";
      more.className = "load-older";
      more.textContent = "이전 글 더 보기";
      more.addEventListener("click", function () { loadOlder(more); });
      els.roomFeed.appendChild(more);
    }
    if (!items || !items.length) {
      var empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "아직 대화가 없어요. 주제를 적어 회의를 시작해 보세요.";
      els.roomFeed.appendChild(empty);
      return;
    }
    // 릴레이 보관 상한(100개)에 걸리면 브로드캐스트 원본(done·acked)이
    // 복사본보다 먼저 잘려 나갑니다. 원본이 없는 복사본은 첫 번째 것만
    // 원글 말풍선으로 그려야 하이브·네오 글이 방에서 사라지지 않습니다.
    var approvals = approvalsOf(items);
    var presentIds = {};
    items.forEach(function (item) { presentIds[item.id] = true; });
    var shownOrphanParents = {};
    items.forEach(function (item) {
      var isMeeting = Boolean(item.meeting_id) && Number(item.max_turns || 1) > 1;
      var relayTurn = isMeeting && Number(item.turn_index || 1) >= 2;
      var orphanFirst = !relayTurn && Boolean(item.parent_id) &&
        !presentIds[item.parent_id] && !shownOrphanParents[item.parent_id];
      if (orphanFirst) shownOrphanParents[item.parent_id] = true;

      if (relayTurn) {
        var relay = document.createElement("div");
        relay.className = "relay" + (item.status === "pending" ? " is-thinking" : "");
        var target = nameOf(item.source);
        relay.textContent =
          "🤝 회의 " + item.turn_index + "/" + item.max_turns + " · " +
          (item.status === "pending" ? target + "에게 전달 중" : target + " 전달 완료");
        els.roomFeed.appendChild(relay);
      } else if (!item.parent_id || orphanFirst) {
        // parent_id가 있는 항목은 에이전트가 여럿에게 한 번에 보낸 글의 사본이라
        // 질문 말풍선은 원글(부모)에서 한 번만 그리고, 여기서는 답만 그립니다.
        // 원글이 보관 상한에 잘려 없으면 첫 사본이 원글 말풍선을 대신 그립니다.
        var body = stripHeader(item.message) || item.topic || item.message;
        // 에이전트가 직접 올린 말(저장소 inbox · 네오 브로드캐스트)은 "나"가 아니라 그 에이전트 말풍선으로 보입니다.
        var author = speakerOf(item);
        var hasPlan = Boolean(item.plan) && typeof item.plan === "object";
        els.roomFeed.appendChild(
          messageEl({
            who: author ? author.side : "me",
            name: author ? author.name : "나",
            face: author ? author.face : "🙂",
            text: body,
            meta: true,
            // 합의안 카드(neo #44)는 말풍선 대신 카드로 그립니다.
            plan: hasPlan ? item : null,
            // 릴레이가 "대시보드에서 보냄"으로 기록한 글에만 붙습니다. 에이전트가 옮겨 쓴 "승인" 글과 구분돼요.
            owner: item.via === "dashboard",
            decision: author && !hasPlan ? decisionOf(body, approvals, item.created_at) : null,
            turn: isMeeting ? item.turn_index + "/" + item.max_turns : "",
            time: timeLabel(item.created_at),
            deleteId: state.deleteEnabled ? item.id : "",
            moveId: state.token && !state.archive ? item.id : "",
          })
        );
      }

      if (item.reply) {
        var answerer = item.source === "claude"
          ? claudeOf(item.reply, item.replied_at || item.created_at)
          : personOf(item.source);
        els.roomFeed.appendChild(
          messageEl({
            who: answerer.side,
            name: answerer.name,
            face: answerer.face,
            text: item.reply,
            meta: true,
            decision: decisionOf(item.reply, approvals, item.replied_at || item.created_at),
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
        bubble.textContent = item.source === "hive" && !item.claimed_by ? "노트북을 켜면 답해요" : "생각 중…";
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
          checkStalled();
        }
      })
      .catch(function () {});
  }

  // -------------------------------------------------- 멈춘 AI 알림
  // 스스로 글을 확인하러 오는 AI가 20분 넘게 안 읽으면 띄웁니다. 앱이 꺼졌거나 토큰이 떨어졌을 때예요.
  // 유일과 테오는 뮤즈 쪽 컴퓨터에서 돌아서, 뮤즈 앱을 한동안 안 열면 함께 쉽니다 (12월 25일 확인).
  // 하이브(노트북을 켤 때만 읽음)와 듀엣(읽음 기록을 남기지 않음)은 보지 않습니다.
  var STALLED_AFTER_MS = 20 * 60 * 1000;
  var STALLED_CHECK_MS = 3 * 60 * 1000;
  var STALLED_SEATS = [
    { sources: ["codex"], name: "유일", muse: true },
    { sources: ["agent-room", "web"], name: "테오", muse: true },
    { sources: ["pickle"], name: "네오" },
  ];
  var stalledCheckedAt = 0;

  function stalledSeats(items, presence, serverTime) {
    var now = Date.parse(serverTime || "");
    if (isNaN(now)) return [];
    return STALLED_SEATS.map(function (seat) {
      var unread = (items || []).filter(function (item) {
        return item.status === "pending" && seat.sources.indexOf(item.source) !== -1 &&
          !item.seen_at && !item.claimed_by && !isNaN(Date.parse(item.created_at));
      });
      var oldest = Math.min.apply(null, unread.map(function (item) { return Date.parse(item.created_at); }));
      // 그 사이 확인하러 온 적이 있으면 멈춘 것이 아닙니다.
      var awake = seat.sources.some(function (source) {
        return now - Date.parse((presence || {})[source] || "") < STALLED_AFTER_MS;
      });
      if (!unread.length || awake || now - oldest < STALLED_AFTER_MS) return null;
      return { name: seat.name, muse: Boolean(seat.muse), count: unread.length, minutes: Math.floor((now - oldest) / 60000) };
    }).filter(Boolean);
  }

  // 방마다 따로 받으면 다른 방에 밀린 글을 놓치므로 전체를 봅니다. 대기 글이 있을 때만, 3분에 한 번 받습니다.
  function checkStalled() {
    var pending = state.pendingSignal || {};
    var waiting = STALLED_SEATS.some(function (seat) {
      return seat.sources.some(function (source) { return Number(pending[source]) > 0; });
    });
    if (!waiting) { stalledCheckedAt = 0; renderStalled([]); return; }
    if (Date.now() - stalledCheckedAt < STALLED_CHECK_MS) return;
    stalledCheckedAt = Date.now();
    api("/api/agent-chat/feed?limit=500")
      .then(function (data) { renderStalled(stalledSeats(data.items, data.presence, data.server_time)); })
      .catch(function () { stalledCheckedAt = 0; });
  }

  function renderStalled(list) {
    if (!els.stalledBar) return;
    var text = list.map(function (seat) {
      var hours = Math.floor(seat.minutes / 60);
      return seat.name + " " + (hours ? hours + "시간째" : seat.minutes + "분째");
    }).join(" · ");
    // 휴대폰에서 대화를 가리지 않게 한 줄로 둡니다.
    var muse = list.some(function (seat) { return seat.muse; });
    text = text ? "⚠️ " + text + " 쉬는 중. " + (muse ? "뮤즈" : "피클") + " 앱을 열어 주세요" : "";
    if (els.stalledBar.textContent !== text) els.stalledBar.textContent = text;
    els.stalledBar.classList.toggle("hidden", !text);
  }

  function renderPendingBar() {
    if (!els.pendingBar) return;
    var pending = state.pendingSignal || {};
    var counts = [
      ["네오", Number(pending.pickle) || 0],
      ["테오", (Number(pending.web) || 0) + (Number(pending["agent-room"]) || 0)],
      ["듀엣", Number(pending.claude) || 0],
      ["유일", Number(pending.codex) || 0],
      ["하이브", Number(pending.hive) || 0],
      ["희재", Number(pending.heejai) || 0],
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

  // -------------------------------------------------- 진행 현황
  // 실제 feed(회의 턴·대기 상태·claim)에서 지금 작업의 단계와 진행률을 계산합니다.
  // 3초 폴링 없이 기존 28초 방 동기화와 수동 새로고침 때만 다시 그립니다.
  function teamKeyOf(name) {
    var k = String(name || "").toLowerCase();
    if (!k) return "";
    if (k === "web" || k === "muse" || k === "agent-room") return "muse";
    if (k === "pickle") return "pickle";
    if (k === "codex") return "codex";
    if (k === "hive") return "hive";
    if (k === "heejai") return "heejai";
    if (k.indexOf("claude") === 0) return "claude";
    return "";
  }

  function oneLine(text, max) {
    var t = String(text || "").replace(/\s+/g, " ").trim();
    max = max || 40;
    if (t.length > max) t = t.slice(0, max - 1).replace(/\s+$/, "") + "…";
    return t;
  }

  // 대기 중인 항목의 진행 가중치(0.1 단위 정수): 1 = 안 읽음, 3 = 읽음, 5 = 답 쓰는 중
  function partialOf(item) {
    if (!item || item.status !== "pending") return 0;
    if (item.claimed_by) return 5; // 잡고 답 쓰는 중
    if (item.seen_at) return 3;    // 읽음 · 답 기다리는 중
    return 1;                      // 아직 안 읽음
  }

  function threadFor(anchor, items) {
    if (anchor.meeting_id) {
      var meeting = items.filter(function (x) { return x.meeting_id === anchor.meeting_id; });
      meeting.sort(function (a, b) {
        return (Number(a.turn_index || 1) - Number(b.turn_index || 1)) ||
          (Date.parse(a.created_at || 0) - Date.parse(b.created_at || 0));
      });
      return { type: "meeting", members: meeting, anchor: anchor };
    }
    if (anchor.parent_id) {
      var parent = null;
      var children = [];
      items.forEach(function (x) {
        if (x.id === anchor.parent_id) parent = x;
        if (x.parent_id === anchor.parent_id) children.push(x);
      });
      if (children.length) {
        return { type: "broadcast", members: children, parent: parent, anchor: anchor };
      }
    }
    return { type: "single", members: [anchor], anchor: anchor };
  }

  // 지금 하는 일 = 가장 최근 대기 항목이 속한 묶음(회의·모두에게·1회 질문).
  // 대기 항목이 없으면 가장 최근 항목(방금 끝난 회의 등)을 보여 줍니다.
  function pickThread(items) {
    if (!items || !items.length) return null;
    var anchor = null;
    for (var i = items.length - 1; i >= 0; i--) {
      if (items[i].status === "pending") { anchor = items[i]; break; }
    }
    if (!anchor) anchor = items[items.length - 1];
    return threadFor(anchor, items);
  }

  function computeWork(items) {
    var thread = pickThread(items);
    if (!thread) return null;
    var members = thread.members;
    var pending = members.filter(function (x) { return x.status === "pending"; });
    var work = { type: thread.type, kind: "", topic: "", percent: 0, stage: 0,
      skipCross: thread.type !== "meeting", pending: pending.length };

    if (thread.type === "meeting") {
      var maxTurns = 1;
      var doneTurns = 0;
      var seenTurns = {};
      var agreed = false;
      var lastDoneIndex = 0;
      members.forEach(function (x) {
        var idx = Number(x.turn_index || 1);
        maxTurns = Math.max(maxTurns, Number(x.max_turns || 1));
        if (x.status === "done") {
          if (!seenTurns[idx]) { seenTurns[idx] = true; doneTurns += 1; }
          lastDoneIndex = Math.max(lastDoneIndex, idx);
        }
        if (x.ended_reason === "agreed") agreed = true;
      });
      var pendingItem = pending.length ? pending[pending.length - 1] : null;
      var completed = pending.length === 0 && doneTurns >= 1;
      var here = pendingItem ? Number(pendingItem.turn_index || 1) : lastDoneIndex;
      work.percent = completed ? 100
        : Math.min(99, Math.max(1, Math.round((doneTurns * 10 + partialOf(pendingItem)) * 10 / maxTurns)));
      if (completed) work.stage = 3;
      else if (doneTurns >= 2) work.stage = 2;
      else if (doneTurns >= 1 || (pendingItem && pendingItem.claimed_by)) work.stage = 1;
      else work.stage = 0;
      work.kind = "회의 " + Math.min(maxTurns, here || 1) + "/" + maxTurns +
        (completed ? (agreed ? " · 합의" : " · 완료") : "");
      work.topic = thread.anchor.topic || "";
      if (!work.topic && members[0]) work.topic = stripHeader(members[0].message);
      work.topic = oneLine(work.topic, 90);
    } else if (thread.type === "broadcast") {
      var total = members.length;
      var doneCount = members.filter(function (x) { return x.status === "done"; }).length;
      var part = 0;
      pending.forEach(function (x) { part += partialOf(x); });
      var completedB = pending.length === 0;
      work.percent = completedB ? 100
        : Math.min(99, Math.max(1, Math.round((doneCount * 10 + part) * 10 / total)));
      work.stage = completedB ? 3
        : ((doneCount >= 1 || pending.some(function (x) { return Boolean(x.claimed_by); })) ? 1 : 0);
      work.kind = completedB ? "모두에게 · 완료" : "모두에게 · " + doneCount + "/" + total + " 답변";
      var parentMsg = thread.parent ? thread.parent.message : thread.anchor.message;
      work.topic = oneLine(stripHeader(parentMsg), 90);
    } else {
      var item = thread.anchor;
      if (item.status === "pending") {
        work.percent = partialOf(item) * 10;
        work.stage = (item.claimed_by || item.seen_at) ? 1 : 0;
        work.kind = "1회 질문";
      } else {
        work.percent = 100;
        work.stage = 3;
        work.kind = ((item.author === "claude" || item.author === "hive") && !item.reply) ? "공유 · 완료" : "1회 질문 · 완료";
      }
      work.topic = oneLine(stripHeader(item.message), 90);
    }
    return work;
  }

  function pendingTaskLine(item) {
    var max = Number(item.max_turns || 1);
    var idx = Number(item.turn_index || 1);
    if (max > 1) {
      var what = idx <= 1 ? "첫 답변" : (idx >= max ? "마무리 정리" : "직전 답변 이어받기");
      return "회의 " + idx + "/" + max + " · " + what;
    }
    return oneLine(stripHeader(item.message), 36) || "답 기다리는 중";
  }

  function doneTaskLine(item) {
    var max = Number(item.max_turns || 1);
    var idx = Number(item.turn_index || 1);
    var text = oneLine(item.reply || stripHeader(item.message), 36);
    if (max > 1) return "회의 " + idx + "/" + max + " · " + (text || "답변");
    return text || "최근 작업";
  }

  function teamStatus(key, items) {
    var claimedPending = null;
    var pendingItem = null;
    var doneItem = null;
    (items || []).forEach(function (item) {
      var owner = teamKeyOf(item.source);
      var claimer = teamKeyOf(item.claimed_by);
      if (item.status === "pending") {
        if (claimer === key) claimedPending = item;
        if (owner === key) pendingItem = item;
      } else {
        var actor = teamKeyOf(item.replied_by) || (item.author === "claude" || item.author === "hive" ? item.author : owner);
        if (actor === key && item.source !== "room") doneItem = item;
      }
    });
    if (claimedPending) return { state: "working", line: pendingTaskLine(claimedPending) };
    if (pendingItem) return { state: "waiting", line: pendingTaskLine(pendingItem) };
    if (doneItem) return { state: "done", line: doneTaskLine(doneItem) };
    return { state: "waiting", line: "최근 작업 없음" };
  }

  function badgeLabel(s) {
    if (s === "working") return "작업 중";
    if (s === "done") return "완료";
    return "대기";
  }

  function renderMembers(items) {
    if (!els.memberGrid) return;
    els.memberGrid.innerHTML = "";
    TEAM.forEach(function (agent) {
      var info = teamStatus(agent.key, items);
      var card = document.createElement("div");
      card.className = "member member-" + agent.key + " is-" + info.state;
      card.title = agent.name + " · " + badgeLabel(info.state) + " · " + info.line;

      var head = document.createElement("div");
      head.className = "member-head";
      var face = document.createElement("span");
      face.className = "member-face";
      face.textContent = agent.face;
      face.setAttribute("aria-hidden", "true");
      head.appendChild(face);
      var name = document.createElement("span");
      name.className = "member-name";
      name.textContent = agent.name;
      head.appendChild(name);
      var badge = document.createElement("span");
      badge.className = "member-badge";
      badge.textContent = badgeLabel(info.state);
      head.appendChild(badge);
      card.appendChild(head);

      if (agent.role) {
        var role = document.createElement("div");
        role.className = "member-role";
        role.textContent = agent.role;
        card.appendChild(role);
      }
      var line = document.createElement("div");
      line.className = "member-line";
      line.textContent = info.line;
      card.appendChild(line);
      els.memberGrid.appendChild(card);
    });
  }


  var WORKBOARD = [
    "테오: MBJ 통독 피드백 · 수필 2편",
    "네오: 「닫히는 원」 · 실행·서버",
    "듀엣: 산소공장 영문판 (하이브와 별도 자리)",
    "하이브: 교차검증 (듀엣과 별도 자리)",
    "유일: 코드 리뷰·검증",
    "희재: 구글 검색·원고 대조",
  ];
  function renderBoardExtra(items) {
    if (els.planBanner) {
      var proposed = (items || []).filter(function (x) { return x.plan && planStatusOf(x.plan) === "proposed"; });
      if (proposed.length) {
        els.planBanner.textContent = "📋 결정 대기 합의안 " + proposed.length + "장 — 눌러서 카드로 이동";
        els.planBanner.classList.remove("hidden");
        els.planBanner.onclick = function () {
          setTab("room");
          setTimeout(function () {
            var card = document.querySelector(".plan-card.is-proposed");
            if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 350);
        };
      } else {
        els.planBanner.classList.add("hidden");
      }
    }
    if (!els.boardExtra) return;
    var weekly = null;
    (items || []).forEach(function (x) {
      var text = String(x.message || "") + "\n" + String(x.reply || "");
      if (/주간.*점검|답 중간값/.test(text)) weekly = text;
    });
    var weeklyLine = "주간 방 점검: 아직 이 방에 점검 글이 없어요";
    if (weekly) {
      var parts = [];
      var m1 = weekly.match(/답 중간값[^0-9]*([0-9]+(?:\.[0-9]+)?\s*(?:분|시간))/);
      var m2 = weekly.match(/기다리는 글[^0-9]*([0-9]+)\s*개/);
      var m3 = weekly.match(/열린 PR[^0-9]*([0-9]+)\s*개/);
      if (m1) parts.push("답 중간값 " + m1[1]);
      if (m2) parts.push("기다리는 글 " + m2[1] + "개");
      if (m3) parts.push("열린 PR " + m3[1] + "개");
      weeklyLine = "주간 방 점검: " + (parts.length ? parts.join(" · ") : "점검 글 있음 (수치는 글에서 확인)");
    }
    els.boardExtra.innerHTML = "";
    var w = document.createElement("p"); w.className = "board-extra-line"; w.textContent = weeklyLine;
    els.boardExtra.appendChild(w);
    var t = document.createElement("p"); t.className = "board-extra-line";
    t.textContent = "작업판 담당 — " + WORKBOARD.join(" · ");
    els.boardExtra.appendChild(t);
  }

  function initSeatChips() {
    if (!els.seatChips || els.seatChips.childNodes.length) return;
    var label = document.createElement("span");
    label.className = "seat-label"; label.textContent = "회의 참가자:";
    els.seatChips.appendChild(label);
    [["테오","@테오"],["네오","@네오"],["듀엣","@듀엣"],["유일","@유일"],["하이브","@하이브"],["희재","@희재"]].forEach(function (pair) {
      var chip = document.createElement("button");
      chip.type = "button"; chip.className = "seat-chip"; chip.textContent = pair[0];
      chip.setAttribute("aria-pressed", "false");
      chip.addEventListener("click", function () {
        var text = els.roomInput.value;
        var on = text.indexOf(pair[1]) !== -1;
        els.roomInput.value = on ? text.replace(pair[1] + " ", "").replace(pair[1], "") : (pair[1] + " " + text);
        chip.classList.toggle("is-on", !on);
        chip.setAttribute("aria-pressed", String(!on));
        els.roomInput.focus();
      });
      els.seatChips.appendChild(chip);
    });
    var note = document.createElement("span");
    note.className = "seat-note"; note.textContent = "둘 이상 고르면 그 사람들끼리만 회의해요";
    els.seatChips.appendChild(note);
  }

  function searchAllRooms() {
    var q = (els.roomSearch.value || "").trim();
    if (!q) return;
    els.roomSearchResults.classList.remove("hidden");
    els.roomSearchResults.textContent = "검색 중…";
    api("/api/agent-chat/feed?limit=500").then(function (data) {
      var hits = (data.items || []).filter(function (x) {
        return (String(x.message || "") + String(x.reply || "")).indexOf(q) !== -1;
      }).slice(-20).reverse();
      els.roomSearchResults.innerHTML = "";
      if (!hits.length) { els.roomSearchResults.textContent = "찾은 글이 없어요"; return; }
      hits.forEach(function (x) {
        var row = document.createElement("button");
        row.type = "button"; row.className = "search-hit";
        row.textContent = "# " + roomOf(x) + " · " + oneLine(stripHeader(x.message) || x.reply, 70);
        row.addEventListener("click", function () { selectRoom(roomOf(x)); });
        els.roomSearchResults.appendChild(row);
      });
    }).catch(function (error) {
      els.roomSearchResults.textContent = "검색하지 못했어요: " + shortError(error);
    });
  }

  function renderBoard() {
    if (!els.boardStages) return;
    var items = inRoom(state.roomItems || []);
    var work = computeWork(items);
    var activeStage = work ? work.stage : -1;

    els.boardStages.innerHTML = "";
    BOARD_STAGES.forEach(function (name, index) {
      if (index > 0) {
        var arrow = document.createElement("span");
        arrow.className = "stage-arrow";
        arrow.textContent = "→";
        arrow.setAttribute("aria-hidden", "true");
        els.boardStages.appendChild(arrow);
      }
      var chip = document.createElement("span");
      chip.className = "stage-chip";
      chip.setAttribute("role", "listitem");
      if (work) {
        if (index < activeStage) chip.classList.add("is-done");
        else if (index === activeStage) chip.classList.add("is-active");
        if (work.skipCross && index === 2) {
          chip.classList.add("is-skip");
          chip.title = "1회 질문·모두에게에서는 건너뜁니다";
        }
      }
      chip.textContent = name;
      els.boardStages.appendChild(chip);
    });

    var percent = work ? work.percent : 0;
    els.boardBarFill.style.width = percent + "%";
    els.boardBar.setAttribute("aria-valuenow", String(percent));
    els.boardPercent.textContent = percent + "%";
    els.boardMini.textContent = work ? percent + "%" : "";

    if (work && work.topic) {
      els.boardTopic.textContent = work.topic;
      els.boardTopic.classList.remove("is-empty");
      els.boardKind.textContent = work.kind || "";
      els.boardKind.classList.toggle("hidden", !work.kind);
    } else {
      els.boardTopic.textContent = "아직 작업이 없어요. 발주서로 지시를 시작해 보세요.";
      els.boardTopic.classList.add("is-empty");
      els.boardKind.classList.add("hidden");
    }
    els.boardBasis.textContent = state.serverTime ? timeLabel(state.serverTime) + " 기준" : "";

    renderMembers(items);
    renderBoardExtra(items);
  }

  // -------------------------------------------------- 표준 발주서 양식
  function blankOrderText() {
    return [
      "주제: (여기에 원하는 주제를 한 줄로 적어 주세요)",
      "타깃: (예: 2030 직장인 · 1인 크리에이터 · 협업할 테오)",
      "기한: (예: 2026-12-23 18:00)",
      "동주님 결정 지점: (예: 외부 게시·결제 직전 승인)",
      "완료 기준: (숫자로 — 예: 테스트 10개 통과 · 파일 3개 · 실측값 보고)",
      "",
      "■ 진행 순서 (1인 1역 · 릴레이)",
      ORDER_ROLES_DEFAULT,
      "※ 발주에 맞게 순서와 역할은 바꿔 씁니다.",
      "",
      "■ 납품 경로",
      "- " + ORDER_DELIVERY_DEFAULT,
      "",
      "■ 금지 규칙",
      ORDER_RULES_DEFAULT,
      "",
      "■ 마무리",
      ORDER_CLOSING,
    ].join("\n");
  }

  function orderValue(value, fallback) {
    var text = String(value || "").trim();
    return text || fallback;
  }

  function composeOrderText() {
    return [
      "주제: " + orderValue(els.orderTopic.value, "(주제 미정)"),
      "타깃: " + orderValue(els.orderTarget.value, "(미정)"),
      "기한: " + orderValue(els.orderDue.value, "(미정)"),
      "동주님 결정 지점: " + orderValue(els.orderDecide.value, "(없음 — 알아서 진행)"),
      "완료 기준: " + orderValue(els.orderCriteria && els.orderCriteria.value, "(숫자로 적어 주세요)"),
      "",
      "■ 진행 순서 (1인 1역 · 릴레이)",
      orderValue(els.orderRoles.value, ORDER_ROLES_DEFAULT),
      "",
      "■ 납품 경로",
      "- " + orderValue(els.orderDelivery.value, ORDER_DELIVERY_DEFAULT),
      "",
      "■ 금지 규칙",
      orderValue(els.orderRules.value, ORDER_RULES_DEFAULT),
      "",
      "■ 마무리",
      ORDER_CLOSING,
    ].join("\n");
  }

  function initOrderForm() {
    if (!els.orderForm) return;
    if (!els.orderRoles.value) els.orderRoles.value = ORDER_ROLES_DEFAULT;
    if (!els.orderDelivery.value) els.orderDelivery.value = ORDER_DELIVERY_DEFAULT;
    if (!els.orderRules.value) els.orderRules.value = ORDER_RULES_DEFAULT;
    if (els.orderBlank) els.orderBlank.textContent = blankOrderText();
  }

  function openOrderSheet() {
    initOrderForm();
    els.orderNote.textContent = "";
    els.orderSheet.classList.remove("hidden");
    try { els.orderTopic.focus(); } catch (error) {}
  }

  function closeOrderSheet() {
    els.orderSheet.classList.add("hidden");
  }

  function fillOrder(event) {
    if (event) event.preventDefault();
    els.roomInput.value = composeOrderText();
    closeOrderSheet();
    if (state.mode !== "meeting") {
      state.mode = "meeting";
      updateComposer();
    }
    status(els.roomStatus, "📋 발주서를 입력창에 넣었어요 · 확인하고 보내기를 눌러 주세요");
    try { els.roomInput.focus(); } catch (error) {}
    toast("발주서를 입력창에 넣었어요");
  }

  function legacyCopy(text) {
    try {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-1000px";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch (error) { return false; }
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text)
        .then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function copyBlankOrder() {
    copyText(blankOrderText()).then(function (ok) {
      els.orderNote.textContent = ok
        ? "빈 양식을 클립보드에 복사했어요."
        : "복사하지 못했어요. 아래 「빈 양식 미리보기」를 길게 눌러 직접 복사해 주세요.";
      if (ok) toast("빈 양식을 복사했어요");
    });
  }

  // ------------------------------------------------------------- 타이머
  function startTimers() {
    stopTimers();
    state.officeTimer = setInterval(function () {
      if (state.tab === "office") syncOffice(false);
    }, OFFICE_POLL_MS);
    state.roomTimer = setInterval(function () {
      // 방 탭이 아니어도 상단 진행 현황이 따라오도록 조용히 동기화합니다(기존 28초 주기 그대로).
      syncRoom(state.tab !== "room");
    }, ROOM_POLL_MS);
    state.quickTimer = setInterval(quickCheck, QUICK_POLL_MS);
    syncPending();
    state.pendingTimer = setInterval(syncPending, PENDING_POLL_MS);
  }

  function stopTimers() {
    clearInterval(state.officeTimer);
    clearInterval(state.roomTimer);
    clearInterval(state.pendingTimer);
    clearInterval(state.quickTimer);
    state.quickTimer = null;
    state.officeTimer = null;
    state.roomTimer = null;
    state.pendingTimer = null;
    state.pendingSignal = null;
    renderPendingBar();
  }

  // -------------------------------------------------------------- 이벤트
  // 다른 앱·탭에 있다가 돌아오면 기다리지 않고 바로 새 글을 받습니다.
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && state.token && state.roomTimer) syncRoom(state.tab !== "room");
  });
  els.loginForm.addEventListener("submit", submitToken);
  els.officeButton.addEventListener("click", function () { setTab("office"); });
  els.roomButton.addEventListener("click", function () { setTab("room"); });
  els.logout.addEventListener("click", function () { signOut("로그아웃했어요. 토큰을 지웠습니다."); });
  els.officeForm.addEventListener("submit", sendOffice);
  els.roomForm.addEventListener("submit", sendRoom);
  initSeatChips();
  if (els.roomSearchButton) els.roomSearchButton.addEventListener("click", searchAllRooms);
  if (els.roomSearch) els.roomSearch.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); searchAllRooms(); } });

  els.boardRefresh.addEventListener("click", function () {
    els.boardRefresh.disabled = true;
    Promise.resolve(syncRoom(false)).then(function () { els.boardRefresh.disabled = false; });
    syncPending();
  });
  els.boardToggle.addEventListener("click", function () {
    writeLocal(K.boardOpen, readLocal(K.boardOpen) === "1" ? "" : "1");
    foldBoard();
  });
  els.orderOpen.addEventListener("click", openOrderSheet);
  els.officeOrder.addEventListener("click", function () { setTab("room"); openOrderSheet(); });
  els.orderClose.addEventListener("click", closeOrderSheet);
  els.orderForm.addEventListener("submit", fillOrder);
  els.orderCopy.addEventListener("click", copyBlankOrder);
  els.orderSheet.addEventListener("click", function (event) {
    if (event.target === els.orderSheet) closeOrderSheet();
  });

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
    if (!inRoom(state.roomItems || []).length) return;
    state.archive = inRoom(state.roomItems);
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
    if (event.key === "Escape" && !els.orderSheet.classList.contains("hidden")) closeOrderSheet();
  });

  // ------------------------------------------------------------- 부팅
  function boot() {
    setTab("office");
    setTarget("pickle");
    updateComposer();
    initOrderForm();
    renderBoard();
    if (!baseUrl() || !state.token) {
      renderLogin("");
      return;
    }
    els.whoEmail.textContent = "토큰으로 연결됨";
    api("/api/agent-chat/feed?limit=1")
      .then(function () { enterApp(); })
      .catch(function () { renderLogin(""); });
  }

  // ------------------------------------------------------- 새 버전 알림
  // 대시보드를 오래 열어 두면 업데이트가 배포돼도 예전 화면이 계속 돌아요.
  // 5분마다(그리고 화면으로 돌아올 때) app.js를 다시 받아 처음 받은 것과 다르면 새로고침 띠를 띄웁니다.
  var VERSION_CHECK_MS = 5 * 60 * 1000;
  var loadedBuild = null;
  function textHash(text) {
    var hash = 0;
    for (var i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
    return text.length + ":" + hash;
  }
  function fetchBuild() {
    return fetch("app.js?check=" + Date.now(), { cache: "no-store" })
      .then(function (response) { return response.ok ? response.text() : null; })
      .then(function (text) { return text ? textHash(text) : null; })
      .catch(function () { return null; });
  }
  function showUpdateBar() {
    if (document.getElementById("update-bar")) return;
    var bar = document.createElement("div");
    bar.id = "update-bar";
    bar.className = "update-bar";
    bar.setAttribute("role", "status");
    var label = document.createElement("span");
    label.textContent = "대시보드가 업데이트됐어요.";
    bar.appendChild(label);
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = "새로고침";
    button.addEventListener("click", function () { window.location.reload(); });
    bar.appendChild(button);
    document.body.appendChild(bar);
  }
  function checkVersion() {
    fetchBuild().then(function (build) {
      if (!build) return;
      if (loadedBuild === null) loadedBuild = build;
      else if (build !== loadedBuild) showUpdateBar();
    });
  }
  checkVersion();
  setInterval(checkVersion, VERSION_CHECK_MS);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) checkVersion(); });

  boot();
})();
