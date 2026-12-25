/* 미래전략실 대시보드 — 내 미래를 설계하는 방
 * - 토큰 인증: 대시보드 토큰을 POST /api/auth/token으로 확인하고 localStorage에만 보관
 * - 한 번만 묻기: 대상 선택 → 1회 질문, 25초 폴링, 화면에 띄우면 즉시 ack
 * - 에이전트 채팅방: 28초마다 피드 동기화, 말풍선(나·네오·테오·듀엣·유일·하이브), 회의 n/N 배지
 * - 상단 진행 현황: 피드에서 현재 회의/작업의 단계·진행률·멤버 상태 계산 (추가 폴링 없음)
 * - 표준 발주서: 한 장 양식 시트에서 채워 입력창에 넣기 / 빈 양식 복사
 */
(function () {
  "use strict";

  var CFG = window.AI_OFFICE_CONFIG || {};
  var K = {
    drafts: "aiOffice.drafts",
    alerts: "aiOffice.alerts",
    token: "aiOffice.token",
    turns: "aiOffice.turns",
    sent: "aiOffice.sent",
    deleteToken: "aiOffice.deleteToken",
    room: "aiOffice.room",
    options: "aiOffice.composerOptions",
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
  // 멤버 카드 8명 (뮤즈 Space 미래전략실과 같은 순서·소개). 색은 styles.css의 .c-<key>
  var TEAM = [
    { key: "pickle", name: "네오", face: "네", role: "실행·서버·대시보드" },
    { key: "muse", name: "테오", face: "테", role: "총무·판단·글쓰기" },
    { key: "seorin", name: "서린", face: "서", role: "코드 구현" },
    { key: "hive", name: "하이브", face: "하", role: "교차검증" },
    { key: "codex", name: "유일", face: "유", role: "코드 리뷰·검증" },
    { key: "mac", name: "MAC", face: "M", role: "지휘관 · 결정" },
    { key: "claude", name: "듀엣", face: "듀", role: "교차 검토·보완안" },
    { key: "heejai", name: "희재", face: "희", role: "구글 검색·원고 대조" },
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
    reply: null,
    files: {},
    opened: {},
    unreadRoom: "",
    unreadId: "",
    unreadCount: 0,
    unreadFresh: false,
    drawnRoom: "",
    drawnMark: "",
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
    searchOpen: $("search-open"),
    searchBox: $("search-box"),
    roomNew: $("room-new"),
    homeOrder: $("home-order"),
    heroChips: $("hero-chips"),
    memberCount: $("member-count"),
    roomCount: $("room-count"),
    roomTitle: $("room-title"),
    roomWork: $("room-work"),
    options: $("composer-options"),
    optionsToggle: $("options-toggle"),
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
    replyBar: $("reply-bar"),
    fileBar: $("file-bar"),
    filePick: $("file-pick"),
    fileInput: $("file-input"),
    mic: $("mic"),
    mentionPop: $("mention-pop"),
    newBadge: $("new-badge"),
    pinBar: $("pin-bar"),
    alertToggle: $("alert-toggle"),
    replyText: $("reply-text"),
    replyCancel: $("reply-cancel"),
    roomRooms: $("room-rooms"),
    turnPills: $("turn-pills"),
    boardKind: $("board-kind"),
    boardStages: $("board-stages"),
    boardBar: $("board-bar"),
    boardBarFill: $("board-bar-fill"),
    boardPercent: $("board-percent"),
    boardTopic: $("board-topic"),
    boardRefresh: $("board-refresh"),
    memberGrid: $("member-grid"),
    boardExtra: $("board-extra"),
    outputs: $("outputs"),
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
    // 서버가 답을 안 주면 끝없이 기다리지 않습니다. 잠든 서버가 깨는 데 1분쯤 걸려 그보다는 길게 둡니다.
    var stop = new AbortController();
    var late = setTimeout(function () { stop.abort(); }, options.method === "POST" ? 150000 : 75000);
    return fetch(baseUrl() + path, {
      signal: stop.signal,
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
      .then(function (data) { clearTimeout(late); return data; }, function (error) {
        clearTimeout(slow);
        clearTimeout(late);
        if (stop.signal.aborted) throw new Error(options.method === "POST" ? "서버 답이 너무 늦어요. 이미 올라갔을 수 있으니 방을 먼저 확인해 주세요" : "서버 답이 너무 늦어요. 곧 다시 시도해요");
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
    overview = null;
    overviewStamp = "";
    overviewAt = 0;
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
  // 화면은 셋: home(현황·방 목록), room(대화), office(한 번만 묻기).
  // 좁은 화면은 하나씩, 넓은 화면은 방 목록·대화·현황을 함께 보여 줍니다.
  var WIDE = window.matchMedia("(min-width:900px)");
  function roomVisible() { return state.tab === "room" || (state.tab === "home" && WIDE.matches); }

  function showView(tab) {
    state.tab = tab;
    els.appView.dataset.view = tab;
    els.officePanel.classList.toggle("hidden", tab !== "office");
    els.roomPanel.classList.toggle("hidden", tab === "office");
    els.officeButton.setAttribute("aria-pressed", String(tab === "office"));
    if (roomVisible()) els.roomFeed.scrollTop = els.roomFeed.scrollHeight;
  }

  function setTab(tab) {
    showView(tab);
    if (tab === "office") syncOffice(true);
    else syncRoom(true);
  }

  // 목록에서 방을 고르면 대화 화면으로 갑니다.
  function openRoom(name) {
    var loaded = state.roomItemsFor === roomName(name);
    showView("room");
    selectRoom(name);
    if (loaded) syncRoom(true);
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

  // 보내는 방법(회의·1회·모두에게, 참가자, 턴 수)은 접어 두고 한 줄로 알려 줍니다.
  function renderOptions() {
    var open = readLocal(K.options) === "1";
    var how = state.mode === "all" ? "모두에게" : state.mode === "meeting" ? "자동 회의 " + state.turns + "턴" : "1회 질문";
    els.options.classList.toggle("hidden", !open);
    els.optionsToggle.textContent = how + (open ? " ▴" : " ▾");
    els.optionsToggle.setAttribute("aria-expanded", String(open));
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
    if (!everyone && !meeting) els.roomInput.placeholder += " @듀엣·@유일·@네오·@희재로 콕 집어 보낼 수도 있어요. @하이브는 노트북이 먼저 받고, 5분 동안 답이 없으면 클로드 앱이 대신 답해요.";
    renderOptions();
    if (state.room && state.room !== "일반") els.roomInput.placeholder = "# " + state.room + " · " + els.roomInput.placeholder;
    if (everyone) {
      status(els.roomStatus, "👥 모두에게 · 순서를 기다리지 않고 각자 답해요");
    } else if (meeting) {
      status(els.roomStatus, "🤝 " + state.turns + "턴 자동 회의 · 메시지마다 n/" + state.turns + " 배지가 붙어요");
    } else {
      status(els.roomStatus, "💬 1회 질문 · 테오가 한 번 답하고 끝나요");
    }
  }

  // -------------------------------------------------------- 한 번만 묻기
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
        growInput(els.officeInput);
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
    [/@(듀엣|클로드|claude|duet)/i, "claude"],
    [/@(하이브|hive)/i, "hive"],
    [/@(유일|코덱스|codex)/i, "codex"],
    [/@(희재|제미나이|heejai|gemini)/i, "heejai"],
    // 서린(회사 계정 클로드 코드)은 12-25부터 자기 자리가 있습니다.
    [/@(서린|seorin)/i, "seorin"],
  ];
  var MENTION_ALL = /@(모두|전체|all)/i;
  function mentionTargets(text) {
    // 인용한 줄("> ...") 안의 @이름은 부른 것이 아닙니다. 릴레이와 같은 규칙입니다.
    text = String(text || "").split("\n").filter(function (line) { return !/^\s*>/.test(line); }).join("\n");
    if (MENTION_ALL.test(text)) return ["pickle", "agent-room", "claude", "codex", "heejai", "seorin"];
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

  // 처음 보는 방은 지금까지의 글을 읽은 것으로 치고, 그 뒤에 늘어난 만큼만 새 글로 셉니다.
  function unreadOf(room) {
    if (typeof room.count !== "number") return 0;
    var key = "aiOffice.seen." + room.name;
    var saved = readLocal(key);
    if (saved === "" || Number(saved) > room.count) { writeLocal(key, String(room.count)); return 0; }
    return room.count - Number(saved);
  }

  function previewOf(name) {
    if (!overview) return "";
    var last = null;
    overview.forEach(function (item) { if (roomOf(item) === name) last = item; });
    if (!last) return "아직 대화가 없어요. 들어가서 첫 말을 적어 보세요";
    var speaker = last.reply ? replierOf(last) : speakerOf(last);
    return (speaker ? speaker.name : "나") + ": " + oneLine(last.reply || stripHeader(last.message), 60);
  }

  function dayLabel(iso) {
    var then = new Date(iso || "");
    if (isNaN(then.getTime())) return "";
    var days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(then).setHours(0, 0, 0, 0)) / 86400000);
    if (days <= 0) return then.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
    return days === 1 ? "어제" : (then.getMonth() + 1) + "월 " + then.getDate() + "일";
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function renderRooms() {
    if (!els.roomRooms) return;
    var list = (state.rooms || []).slice();
    var known = list.map(function (room) { return room.name; });
    if (known.indexOf(DEFAULT_ROOM) === -1) list.unshift({ name: DEFAULT_ROOM, pending: 0 });
    if (known.indexOf(state.room) === -1 && state.room !== DEFAULT_ROOM) {
      list.push({ name: state.room, pending: 0 });
    }
    els.roomTitle.textContent = state.room;
    els.roomCount.textContent = String(list.length);
    els.roomRooms.innerHTML = "";
    list.forEach(function (room) {
      var row = el("button", "room-row" + (room.name === state.room ? " is-active" : ""));
      row.type = "button";
      row.setAttribute("aria-current", room.name === state.room ? "true" : "false");
      row.appendChild(el("span", "room-face" + (room.name === DEFAULT_ROOM ? " is-default" : ""), room.name === DEFAULT_ROOM ? "일" : "#"));
      var main = el("span", "room-main");
      main.appendChild(el("span", "room-name", room.name));
      var preview = el("span", "room-preview" + (room.pending ? " is-waiting" : ""),
        room.pending ? "답변 대기 " + room.pending + "건…" : previewOf(room.name));
      if (room.pending) preview.insertBefore(el("i", "live-dot"), preview.firstChild);
      main.appendChild(preview);
      if (typeof room.count === "number") {
        var meter = el("span", "room-meter", "메시지 " + room.count + "/300");
        var bar = el("span", "meter");
        var fill = el("span", "meter-fill" + (room.count >= 240 ? " is-high" : ""));
        fill.style.width = Math.min(100, room.count / 3) + "%";
        bar.appendChild(fill);
        meter.appendChild(bar);
        main.appendChild(meter);
      }
      row.appendChild(main);
      var side = el("span", "room-side");
      side.appendChild(el("span", "room-time", room.count ? dayLabel(room.last_at) : ""));
      var unread = unreadOf(room);
      if (unread) {
        var badge = el("span", "room-badge", unread > 99 ? "99+" : String(unread));
        badge.setAttribute("aria-label", "새 글 " + unread + "개");
        side.appendChild(badge);
      }
      row.appendChild(side);
      row.addEventListener("click", function () { openRoom(room.name); });
      els.roomRooms.appendChild(row);
    });
  }

  // 모든 방을 합친 최근 글. 현황·멤버·방 미리보기에 씁니다. 바뀐 것이 있을 때만, 30초에 한 번까지 받습니다.
  var OVERVIEW_LIMIT = 300;
  var overview = null;
  var overviewAt = 0;
  var overviewStamp = "";
  var overviewBusy = false;
  function syncOverview() {
    if (!state.token || overviewBusy || (overview && overviewStamp === state.roomStamp)) return;
    if (Date.now() - overviewAt < 30000) return;
    overviewBusy = true;
    overviewAt = Date.now();
    var stamp = state.roomStamp;
    api("/api/agent-chat/feed?limit=" + OVERVIEW_LIMIT)
      .then(function (data) {
        overview = data.items || [];
        overviewStamp = stamp;
        renderRooms();
        renderBoard();
      })
      .catch(function () { /* 다음 동기화가 다시 시도합니다. */ })
      .then(function () { overviewBusy = false; });
  }

  function selectRoom(name) {
    saveDraft();
    state.room = roomName(name);
    state.unreadRoom = "";
    state.unreadId = "";
    renderPin();
    loadDraft();
    clearReply();
    renderFiles();
    hideMentions();
    stopSpeaking();
    if (dictation) dictation.stop();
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

  // 화면 안 입력창. 브라우저 기본 창(prompt·confirm)은 다른 사이트 안에 띄운 화면에서 막혀서 쓰지 않습니다.
  // 취소하면 done을 부르지 않습니다. options: title, text, input(글자 칸), secret, choices, ok, danger
  function ask(options, done) {
    var back = el("div", "sheet ask");
    var card = el("form", "sheet-card");
    var before = document.activeElement;
    back.setAttribute("role", "dialog");
    back.setAttribute("aria-modal", "true");
    back.setAttribute("aria-label", options.title);
    card.appendChild(el("h3", "sheet-title", options.title));
    if (options.text) card.appendChild(el("p", "sheet-sub", options.text));
    function close() {
      document.removeEventListener("keydown", onKey, true);
      back.remove();
      if (before && before.focus) before.focus();
    }
    function finish(value) { close(); done(value); }
    function onKey(event) { if (event.key === "Escape") { event.stopPropagation(); close(); } }
    if (options.choices && options.choices.length) {
      var row = el("div", "ask-choices");
      options.choices.forEach(function (name) {
        var pick = el("button", "seat-chip", "# " + name);
        pick.type = "button";
        pick.addEventListener("click", function () { finish(name); });
        row.appendChild(pick);
      });
      card.appendChild(row);
    }
    var input = null;
    if (options.input) {
      input = el("input", "order-input");
      input.type = options.secret ? "password" : "text";
      input.placeholder = options.input;
      input.setAttribute("aria-label", options.input);
      input.autocomplete = "off";
      card.appendChild(input);
    }
    var actions = el("div", "sheet-actions");
    var cancel = el("button", "sheet-copy", "취소");
    cancel.type = "button";
    cancel.addEventListener("click", close);
    actions.appendChild(cancel);
    var ok = el("button", "send" + (options.danger ? " is-danger" : ""), options.ok || "확인");
    ok.type = "submit";
    actions.appendChild(ok);
    card.appendChild(actions);
    card.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!input) return finish(true);
      var value = input.value.trim();
      if (value) finish(value); else input.focus();
    });
    back.addEventListener("click", function (event) { if (event.target === back) close(); });
    document.addEventListener("keydown", onKey, true);
    back.appendChild(card);
    document.body.appendChild(back);
    (input || ok).focus();
  }

  function newRoom() {
    ask({ title: "새 채팅", input: "방 이름 (주제)", ok: "방 만들기" }, createRoom);
  }

  function createRoom(typed) {
    var name = roomName(typed);
    if (name === DEFAULT_ROOM) return openRoom(name);
    api("/api/agent-chat/rooms", { method: "POST", body: { name: name } })
      .then(function (data) {
        state.rooms = data.rooms || state.rooms;
        openRoom(name);
        toast("# " + name + " 방을 열었어요");
      })
      .catch(function (error) { toast("방을 열지 못했어요: " + shortError(error)); });
  }

  function sendRoom(event) {
    event.preventDefault();
    var text = els.roomInput.value.trim();
    var files = filesOf(state.room).slice();
    if (!text && !files.length) { els.roomInput.focus(); return; }
    if (files.some(function (file) { return !file.path; })) { status(els.roomStatus, "파일을 올리는 중이에요. 잠시 뒤 다시 눌러 주세요"); return; }
    if (!text) text = "붙인 파일을 봐 주세요.";
    if (dictation) dictation.stop();
    hideMentions();
    var typed = els.roomInput.value;
    var room = state.room;
    var reply = state.reply;
    var meeting = state.mode === "meeting";
    var everyone = state.mode === "all";
    if (reply) {
      // 답장은 회의나 "모두에게"로 번지지 않게 그 사람에게 한 번만 보냅니다. @이름을 직접 쓰면 그쪽이 먼저입니다.
      if (reply.seat) { meeting = false; everyone = false; }
      if (reply.seat && !mentionTargets(text).length) text = "@" + nameOf(reply.seat) + " " + text;
      text = "> " + reply.name + ': "' + reply.quote + '"\n\n' + text;
    }
    // @이름이 있으면 모드보다 먼저: 그 사람(들)에게 한 번만 보냅니다.
    // "@테오"만 있으면 원래대로(테오가 첫 차례) 둡니다.
    var mentioned = everyone ? [] : mentionTargets(text);
    // 회의 모드에서 @이름을 둘 이상 쓰면 그 사람들끼리만 회의합니다(안 쓰면 테오→네오→듀엣→유일).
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
      ? { message: text, targets: ["pickle", "agent-room", "claude", "codex", "heejai", "seorin"] }
      : direct && mentioned.length > 1
      ? { message: text, targets: mentioned }
      : direct
      ? { message: text, source: mentioned[0] }
      : { message: text, source: "agent-room", meeting_turns: meeting ? state.turns : 1 };
    if (seats.length) body.meeting_seats = seats;
    body.room = room;
    if (files.length) body.files = files.map(function (file) { return file.path; });
    api("/api/muse-chat/send", { method: "POST", body: body })
      .then(function () {
        // 보내는 사이 방을 옮겼거나 더 썼으면 새로 쓴 글은 그대로 둡니다.
        if (state.room !== room) dropDraft(room);
        else if (els.roomInput.value === typed) { els.roomInput.value = ""; dropDraft(room); }
        if (state.reply === reply) clearReply();
        state.files[room] = filesOf(room).filter(function (file) { return files.indexOf(file) === -1; });
        renderFiles();
        state.drawnRoom = "";   // 내가 보낸 글은 맨 아래로 내려가 보여 줍니다.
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
      return [room.name, room.count, room.pending, room.last_at, room.pin ? room.pin.at : ""].join("|");
    }).join("\n");
  }

  var quickBusy = false;
  function quickCheck() {
    if (!state.token || quickBusy || (document.hidden && !alertsOn())) return;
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

  var syncAsked = 0;
  var syncShown = 0;
  function syncRoom(silent, options) {
    if (!state.token) return Promise.resolve();
    if (!silent) status(els.roomSync, "동기화 중…");
    var forRoom = state.room;
    var turn = (syncAsked += 1);
    var keepBottom = options && options.keepScroll ? els.roomFeed.scrollHeight - els.roomFeed.scrollTop : null;
    return api("/api/agent-chat/feed?room=" + encodeURIComponent(forRoom) + "&limit=" + state.roomLimit)
      .then(function (data) {
        if (forRoom !== state.room) return;   // 받는 사이 다른 방으로 옮겼으면 버립니다.
        if (turn < syncShown) return;         // 나중에 물은 답을 이미 보여 줬으면 늦게 온 옛 답은 버립니다.
        syncShown = turn;
        state.roomItems = data.items || [];
        state.roomItemsFor = forRoom;
        var here = (data.rooms || []).filter(function (room) { return roomName(room.name) === forRoom; })[0];
        state.roomHasMore = state.roomLimit < ROOM_PAGE_MAX &&
          (here ? Number(here.count) > state.roomItems.length : state.roomItems.length >= state.roomLimit);
        state.rooms = data.rooms || [];
        // 방에 들어온 뒤 처음 받은 글에서 어디부터 안 읽었는지 정하고, 나갈 때까지 그 줄을 둡니다.
        if (roomVisible() && here && state.unreadRoom !== forRoom) {
          var fresh = unreadOf(here);
          var tail = fresh ? state.roomItems.slice(-fresh).filter(function (item) { return item.via !== "dashboard"; }) : [];
          state.unreadRoom = forRoom;
          state.unreadCount = tail.length;
          state.unreadId = tail.length ? tail[0].id : "";
          state.unreadFresh = tail.length > 0;
        }
        if (roomVisible()) state.rooms.forEach(function (r) { if (roomName(r.name) === forRoom && typeof r.count === "number") writeLocal("aiOffice.seen." + forRoom, String(r.count)); });
        state.roomStamp = roomStamp(state.rooms);
        checkAlerts(state.rooms);
        renderRooms();
        renderPin();
        state.presence = data.presence || {};
        state.deleteEnabled = Boolean(data.delete_enabled);
        state.serverTime = data.server_time || "";
        renderPresence(state.presence, data.server_time);
        renderPendingBar();
        renderBoard();
        syncOverview();
        if (!state.archive) {
          renderRoom(inRoom(state.roomItems));
          if (keepBottom !== null) {
            els.roomFeed.scrollTop = els.roomFeed.scrollHeight - keepBottom;
            els.newBadge.classList.add("hidden");
          }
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
      // 릴레이가 AI들에게 붙이는 첨부 안내. 화면에는 파일 칩이 따로 있습니다.
      .replace(/(\n📎 (?!첨부가 있는 글)[^\n]*)?\n📎 첨부가 있는 글이에요\.[^\n]*/, "")
      .trim();
  }

  var PEOPLE = {
    pickle: { side: "pickle", name: "네오", face: "네" },
    muse: { side: "muse", name: "테오", face: "테" },
    claude: { side: "claude", name: "듀엣", face: "듀" },
    codex: { side: "codex", name: "유일", face: "유" },
    hive: { side: "hive", name: "하이브", face: "하" },
    // 노트북이 조용할 때 하이브 자리로 대신 답하는 클로드 앱. 첫 줄 서명 "하이브(…):" 으로 압니다.
    hiveApp: { side: "hive", name: "하이브(앱)", face: "하" },
    heejai: { side: "heejai", name: "희재", face: "희" },
    seorin: { side: "seorin", name: "서린", face: "서" },
    // 자리를 나누기 전, 서명이 없어 둘 중 누구인지 모르는 글
    oldClaude: { side: "claude", name: "Claude", face: "C" },
    unknownAgent: { side: "unknown", name: "이름을 안 적은 AI", face: "AI" },
  };
  function personOf(source) {
    if (source === "pickle") return PEOPLE.pickle;
    if (source === "claude") return PEOPLE.claude;
    if (source === "codex") return PEOPLE.codex;
    if (source === "hive") return PEOPLE.hive;
    if (source === "heejai") return PEOPLE.heejai;
    if (source === "seorin") return PEOPLE.seorin;
    return PEOPLE.muse;
  }
  function sideOf(source) { return personOf(source).side; }
  function nameOf(source) { return personOf(source).name; }
  function faceOf(source) { return personOf(source).face; }

  // 하이브와 듀엣이 자리를 나누기 전(릴레이 2.6.0 전)에는 둘 다 claude로 남았습니다.
  // 그 글은 첫 줄 서명으로 가르고, 서명이 없으면 짐작하지 않고 "Claude"로 둡니다.
  var SEATS_SPLIT_AT = Date.parse("2026-12-26T00:00:00Z");
  // 서린은 12-25 전에는 자리가 없어 하이브 자리로 올리고 첫 줄에 "서린:"을 달았습니다(그 글도 서린으로 보입니다).
  function signature(text) {
    var lines = String(text || "").split("\n");
    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i].trim();
      if (!line || /^(>|⚠️|📦)/.test(line)) continue;
      if (/^서린:/.test(line)) return PEOPLE.seorin;
      if (/^하이브:/.test(line)) return PEOPLE.hive;
      if (/^하이브\(/.test(line)) return PEOPLE.hiveApp;
      if (/^Duet:/i.test(line)) return PEOPLE.claude;
      return null;
    }
    return null;
  }
  // 하이브 자리에서 쓴 글: 노트북 하이브, 서린, 클로드 앱
  function hiveOf(text) {
    var signed = signature(text);
    return signed === PEOPLE.seorin || signed === PEOPLE.hiveApp ? signed : PEOPLE.hive;
  }
  function claudeOf(text, iso) {
    var signed = signature(text);
    if (signed) return signed;
    return Date.parse(iso || "") < SEATS_SPLIT_AT ? PEOPLE.oldClaude : PEOPLE.claude;
  }

  // 답한 사람
  function replierOf(item) {
    if (item.source === "claude") return claudeOf(item.reply, item.replied_at || item.created_at);
    if (item.source === "hive") return hiveOf(item.reply);
    return personOf(item.source);
  }

  // 말풍선 주인: 에이전트가 직접 올린 글(sender·author)은 그 에이전트 말풍선,
  // 그 외(동주님이 보낸 질문·모두에게)는 동주님("나") 말풍선입니다.
  // 릴레이의 "모두에게" 부모 글(source "room")은 발신자 대신 recipients만 남깁니다.
  // 대시보드의 "모두에게"는 하이브를 뺀 모두에게 보내고, 네오(피클AI)가 다른 멤버들에게
  // 보낸 브로드캐스트는 자기 자신(pickle)을 뺀 나머지에게 가므로,
  // recipients에 pickle이 없으면 네오가 보낸 글로 봅니다. (릴레이가 sender를 남기면 그 값을 먼저 씁니다.)
  function speakerOf(item) {
    if (!item) return null;
    var who = String(item.sender || item.author || "").toLowerCase();
    if (who === "pickle") return PEOPLE.pickle;
    if (who === "claude") return claudeOf(item.message, item.created_at);
    if (who === "hive") return hiveOf(item.message);
    if (who === "heejai") return PEOPLE.heejai;
    if (who === "seorin") return PEOPLE.seorin;
    if (who === "codex") return PEOPLE.codex;
    if (who === "muse" || who === "agent-room" || who === "web") return PEOPLE.muse;
    // 릴레이가 기록한 보낸 곳: 에이전트 키로 온 글은 이름이 없어도 "나"(동주)로 보이지 않게
    if (item.via === "agent") return who ? { side: "unknown", name: item.sender || item.author, face: "AI" } : PEOPLE.unknownAgent;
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

  // -------------------------------------------------- 글 서식 (하이브방과 같은 규칙)
  // 표·제목·목록·인용·코드·굵은 글씨만 그립니다. 모두 textContent로 넣어 HTML로 해석하지 않고,
  // 링크는 http(s)만 엽니다. 원고의 별표 장면 나눔이 깨지지 않게 *기울임*은 바꾸지 않습니다.
  function inlineMd(parent, text) {
    var re = /\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)|`([^`\n]+)`|\*\*([^*\n]+)\*\*|(https?:\/\/[^\s<>"'`)\]]+)/g;
    var last = 0;
    var m;
    while ((m = re.exec(text))) {
      parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      if (m[2] || m[5]) {
        var url = m[2] || m[5].replace(/[.,;:!?…]+$/, "");
        var link = el("a", "md-link", m[1] || url);
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        parent.appendChild(link);
        last = m.index + (m[2] ? m[0].length : url.length);
        re.lastIndex = last;
        continue;
      }
      parent.appendChild(el(m[3] ? "code" : "strong", m[3] ? "md-code" : "", m[3] || m[4]));
      last = m.index + m[0].length;
    }
    parent.appendChild(document.createTextNode(text.slice(last)));
  }
  function tableCells(line) {
    return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(function (cell) { return cell.trim(); });
  }
  var MD_LIST = /^(\s*)([-*•]|\d{1,3}[.)])\s+(.*)$/;
  var MD_RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
  function isTableAt(lines, i) {
    return /^\s*\|/.test(lines[i]) && i + 1 < lines.length && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(lines[i + 1]) && /\|/.test(lines[i + 1]);
  }
  function renderText(box, text) {
    box.textContent = "";
    var lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
    var i = 0;
    function block(tag, className, words) {
      var node = el(tag, className);
      inlineMd(node, words);
      box.appendChild(node);
    }
    function starts(at) {
      var line = lines[at];
      return /^\s*(```|>)/.test(line) || /^#{1,4}\s/.test(line) || MD_RULE.test(line) || MD_LIST.test(line) || isTableAt(lines, at);
    }
    while (i < lines.length) {
      var line = lines[i];
      var rows = [];
      if (!line.trim()) { i += 1; continue; }
      if (/^\s*```/.test(line)) {
        for (i += 1; i < lines.length && !/^\s*```/.test(lines[i]); i += 1) rows.push(lines[i]);
        i += 1;
        box.appendChild(el("pre", "md-pre", rows.join("\n")));
      } else if (isTableAt(lines, i)) {
        var wrap = el("div", "md-table-wrap");
        var table = el("table", "md-table");
        for (var at = i; at < lines.length && /^\s*\|/.test(lines[at]); at += 1) {
          if (at === i + 1) continue;
          var tr = el("tr");
          tableCells(lines[at]).forEach(function (cell) {
            var td = el(at === i ? "th" : "td");
            inlineMd(td, cell);
            tr.appendChild(td);
          });
          table.appendChild(tr);
        }
        i = at;
        wrap.appendChild(table);
        box.appendChild(wrap);
      } else if (MD_RULE.test(line)) {
        box.appendChild(el("div", "md-hr"));
        i += 1;
      } else if (/^#{1,4}\s/.test(line)) {
        block("div", "md-h", line.replace(/^#+\s+/, ""));
        i += 1;
      } else if (/^\s*>/.test(line)) {
        for (; i < lines.length && /^\s*>/.test(lines[i]); i += 1) rows.push(lines[i].replace(/^\s*>\s?/, ""));
        block("div", "md-quote", rows.join("\n"));
      } else if (MD_LIST.test(line)) {
        for (; i < lines.length && MD_LIST.test(lines[i]) && !MD_RULE.test(lines[i]); i += 1) {
          var hit = MD_LIST.exec(lines[i]);
          var item = el("div", "md-li" + (hit[1].length >= 2 ? " is-nested" : ""));
          // 번호는 쓴 그대로 둡니다.
          item.appendChild(el("span", "md-mark", /\d/.test(hit[2]) ? hit[2] : "•"));
          var words = el("span", "md-li-text");
          inlineMd(words, hit[3]);
          item.appendChild(words);
          box.appendChild(item);
        }
      } else {
        do { rows.push(lines[i]); i += 1; } while (i < lines.length && lines[i].trim() && !starts(i));
        block("div", "md-p", rows.join("\n"));
      }
    }
  }
  function previewText(full) {
    var cut = full.slice(0, LONG_PREVIEW);
    // 표나 굵은 글씨 한가운데서 끊기지 않게, 너무 짧아지지 않으면 줄 끝에서 자릅니다.
    var line = cut.lastIndexOf("\n");
    return (line > LONG_PREVIEW / 2 ? cut.slice(0, line) : cut).replace(/\s+$/, "") + "…";
  }

  // -------------------------------------------------- 쓰던 글 보관 · 답장
  // 입력창은 글 길이만큼 커집니다. 요즘 브라우저는 CSS(field-sizing)가 하고, 아니면 여기서 잽니다.
  var cssGrows = Boolean(window.CSS && CSS.supports && CSS.supports("field-sizing", "content"));
  function growInput(box) {
    if (cssGrows) return;
    box.style.height = "auto";
    if (box.scrollHeight) box.style.height = box.scrollHeight + 2 + "px";
  }
  function saveDraft() {
    growInput(els.roomInput);
    var drafts = readJSON(K.drafts, {}) || {};
    if (els.roomInput.value.trim()) drafts[state.room] = els.roomInput.value;
    else delete drafts[state.room];
    saveJSON(K.drafts, drafts);
  }
  function loadDraft() {
    els.roomInput.value = (readJSON(K.drafts, {}) || {})[state.room] || "";
    growInput(els.roomInput);
  }
  function dropDraft(room) {
    var drafts = readJSON(K.drafts, {}) || {};
    delete drafts[room];
    saveJSON(K.drafts, drafts);
    growInput(els.roomInput);
  }
  // 답장은 그 사람에게만 갑니다.
  var REPLY_SEATS = { pickle: "pickle", muse: "agent-room", claude: "claude", codex: "codex", hive: "hive", heejai: "heejai", seorin: "seorin" };
  function setReply(who, name, text) {
    var flat = squash(text);
    state.reply = { name: name, seat: REPLY_SEATS[who] || "", quote: flat.length > 80 ? flat.slice(0, 80) + "…" : flat };
    els.replyText.textContent = "";
    els.replyText.appendChild(el("b", "", name + "에게 답장"));
    els.replyText.appendChild(document.createTextNode(state.reply.quote));
    els.replyBar.classList.remove("hidden");
    els.roomInput.focus();
  }
  function clearReply() {
    state.reply = null;
    els.replyBar.classList.add("hidden");
  }

  // -------------------------------------------------- 파일 첨부
  // 방마다 따로 모아 두고, 보낼 때 글에 붙입니다. 파일은 비공개 저장소에 남습니다.
  var MAX_FILES = 5;
  var MAX_FILE_BYTES = 4000000;
  function filesOf(room) { return state.files[room] || (state.files[room] = []); }
  function renderFiles() {
    els.fileBar.textContent = "";
    var files = filesOf(state.room);
    files.forEach(function (file) {
      var chip = el("span", "file-chip pick-chip" + (file.path ? "" : " is-busy"), file.name + (file.path ? "" : " 올리는 중…"));
      var drop = el("button", "chip-x", "×");
      drop.type = "button";
      drop.setAttribute("aria-label", file.name + " 빼기");
      drop.addEventListener("click", function () {
        file.dropped = true;
        files.splice(files.indexOf(file), 1);
        renderFiles();
      });
      chip.appendChild(drop);
      els.fileBar.appendChild(chip);
    });
    els.fileBar.classList.toggle("hidden", !files.length);
  }
  function readBase64(file) {
    return new Promise(function (done, fail) {
      var reader = new FileReader();
      reader.onload = function () { done(String(reader.result).split(",")[1] || ""); };
      reader.onerror = function () { fail(new Error("파일을 읽지 못했어요")); };
      reader.readAsDataURL(file);
    });
  }
  function addFiles(list) {
    var room = state.room;
    var files = filesOf(room);
    Array.prototype.slice.call(list || []).forEach(function (raw) {
      if (files.length >= MAX_FILES) { toast("한 글에 파일은 " + MAX_FILES + "개까지예요"); return; }
      if (raw.size > MAX_FILE_BYTES) { toast(raw.name + ": 4MB가 넘어요"); return; }
      // 붙여 넣은 캡처는 이름이 늘 image.png라 시각을 붙입니다.
      var name = /^image\.(png|jpe?g)$/i.test(raw.name) ? "캡처 " + new Date().toTimeString().slice(0, 8).replace(/:/g, "") + raw.name.slice(5) : raw.name;
      var file = { name: name, path: "" };
      files.push(file);
      readBase64(raw)
        .then(function (content) { return api("/api/muse-chat/upload", { method: "POST", body: { name: name, content: content } }); })
        .then(function (data) { file.path = data.path; file.name = data.name || name; })
        .catch(function (error) {
          if (!file.dropped) files.splice(files.indexOf(file), 1);
          toast(name + ": " + shortError(error));
        })
        .then(renderFiles);
    });
    renderFiles();
    if (files.length) status(els.roomStatus, "회사 자료는 올리지 마세요 · 그림·PDF는 일부 AI만 봐요");
  }
  function openFile(file) {
    // 누른 자리에서 창을 먼저 열어야 브라우저가 막지 않습니다.
    var page = window.open("", "_blank");
    if (page) page.opener = null;
    api("/api/agent-chat/file?path=" + encodeURIComponent(file.path))
      .then(function (data) {
        var bytes = Uint8Array.from(atob(data.content), function (c) { return c.charCodeAt(0); });
        var url = URL.createObjectURL(new Blob([bytes], { type: data.type }));
        if (page) page.location = url;
        else {
          var link = el("a");
          link.href = url;
          link.download = fileName(file);
          link.click();
        }
        setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      })
      .catch(function (error) {
        if (page) page.close();
        toast("열지 못했어요: " + shortError(error));
      });
  }

  // 붙인 그림은 말풍선 아래에 바로 보여 줍니다. 한 번 받은 그림은 다시 받지 않습니다.
  var pictures = {};
  function showPicture(chip, file) {
    var image = el("img", "chat-picture");
    image.alt = fileName(file);
    image.addEventListener("click", function () { openFile(file); });
    // 그림이 늦게 떠서 키가 커져도, 맨 아래를 보던 중이면 따라 내려갑니다.
    image.addEventListener("load", function () { if (atBottom) toBottom(); });
    pictures[file.path] = pictures[file.path] || api("/api/agent-chat/file?path=" + encodeURIComponent(file.path)).then(function (data) {
      var bytes = Uint8Array.from(atob(data.content), function (c) { return c.charCodeAt(0); });
      return URL.createObjectURL(new Blob([bytes], { type: data.type }));
    });
    pictures[file.path].then(function (url) {
      image.src = url;
      chip.parentNode.insertBefore(image, chip);
      chip.classList.add("hidden");
    }).catch(function () { delete pictures[file.path]; });   // 못 받으면 파일 이름만 남습니다.
  }

  // -------------------------------------------------- 읽어주기
  var canSpeak = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  var speaking = "";
  function paintSpeaking() {
    Array.prototype.forEach.call(document.querySelectorAll(".speak-btn"), paintSpeak);
  }
  function stopSpeaking() {
    if (!canSpeak || !speaking) return;
    speaking = "";
    window.speechSynthesis.cancel();
    paintSpeaking();
  }
  function speak(key, text) {
    var mine = speaking === key;
    stopSpeaking();
    if (mine) return;
    var plain = String(text || "")
      .replace(/```[\s\S]*?```/g, " 코드는 읽지 않아요. ")
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/https?:\/\/\S+/g, " 링크 ")
      .replace(/[`*_~#>|]/g, "")
      .replace(/\s+/g, " ").trim();
    // 크롬은 긴 글을 한 번에 넘기면 중간에 멈춥니다. 문장 단위로 나눕니다.
    var parts = plain.match(/[^.!?。…]+[.!?。…]*\s*/g) || [];
    var chunks = [];
    parts.forEach(function (part) {
      var last = chunks.length - 1;
      if (last >= 0 && (chunks[last] + part).length <= 180) chunks[last] += part;
      else chunks.push(part);
    });
    if (!chunks.length) return;
    speaking = key;
    paintSpeaking();
    var voice = window.speechSynthesis.getVoices().filter(function (v) { return /^ko/i.test(v.lang); })[0];
    chunks.forEach(function (chunk, at) {
      var line = new SpeechSynthesisUtterance(chunk);
      line.lang = "ko-KR";
      if (voice) line.voice = voice;
      line.onerror = function () { if (speaking === key) stopSpeaking(); };
      if (at === chunks.length - 1) line.onend = line.onerror;
      window.speechSynthesis.speak(line);
    });
  }

  // -------------------------------------------------- 말로 입력
  var dictation = null;
  function initDictation() {
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;
    els.mic.classList.remove("hidden");
    els.mic.addEventListener("click", function () {
      if (dictation) { dictation.stop(); return; }
      var room = state.room;
      var base = els.roomInput.value;
      var done = "";
      var rec = new Recognition();
      rec.lang = "ko-KR";
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = function (event) {
        if (state.room !== room) { rec.stop(); return; }
        var now = "";
        for (var i = event.resultIndex; i < event.results.length; i += 1) {
          if (event.results[i].isFinal) done += event.results[i][0].transcript;
          else now += event.results[i][0].transcript;
        }
        els.roomInput.value = base + (base && !/\s$/.test(base) ? " " : "") + done + now;
        saveDraft();
      };
      rec.onerror = function (event) {
        toast({ "not-allowed": "마이크가 막혀 있어요. 주소창에서 마이크를 허용해 주세요", "no-speech": "말소리가 들리지 않았어요" }[event.error] || "받아쓰지 못했어요");
      };
      rec.onend = function () {
        dictation = null;
        els.mic.classList.remove("is-on");
      };
      try {
        rec.start();
        dictation = rec;
        els.mic.classList.add("is-on");
      } catch (error) { toast("받아쓰기를 시작하지 못했어요"); }
    });
  }

  // -------------------------------------------------- @이름 자동완성
  var MENTION_NAMES = [
    ["네오", "pickle"], ["테오", "muse"], ["듀엣", "claude"], ["유일", "codex"],
    ["희재", "heejai"], ["하이브", "hive"], ["서린", "seorin"], ["모두", "me"],
  ];
  var mentionAt = 0;
  function mentionHits() {
    var upto = els.roomInput.value.slice(0, els.roomInput.selectionStart);
    var typed = /(?:^|\s)@([^\s@]*)$/.exec(upto);
    if (!typed) return [];
    return MENTION_NAMES.filter(function (entry) { return entry[0].indexOf(typed[1]) === 0 && entry[0] !== typed[1]; });
  }
  function hideMentions() { els.mentionPop.classList.add("hidden"); }
  function pickMention(name) {
    var at = els.roomInput.selectionStart;
    var before = els.roomInput.value.slice(0, at).replace(/@[^\s@]*$/, "@" + name + " ");
    els.roomInput.value = before + els.roomInput.value.slice(at);
    els.roomInput.setSelectionRange(before.length, before.length);
    hideMentions();
    saveDraft();
    els.roomInput.focus();
  }
  function renderMentions() {
    var hits = mentionHits();
    els.mentionPop.textContent = "";
    mentionAt = Math.min(mentionAt, Math.max(0, hits.length - 1));
    hits.forEach(function (entry, at) {
      var row = el("button", "mention-item" + (at === mentionAt ? " is-on" : ""));
      row.type = "button";
      row.appendChild(el("span", "avatar " + entry[1], entry[0].charAt(0)));
      row.appendChild(el("span", "", "@" + entry[0]));
      row.addEventListener("mousedown", function (event) { event.preventDefault(); });
      row.addEventListener("click", function () { pickMention(entry[0]); });
      els.mentionPop.appendChild(row);
    });
    els.mentionPop.classList.toggle("hidden", !hits.length);
  }
  function mentionKeys(event) {
    if (els.mentionPop.classList.contains("hidden") || event.isComposing || event.ctrlKey || event.metaKey) return;
    var hits = mentionHits();
    if (!hits.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      mentionAt = (mentionAt + (event.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length;
      renderMentions();
    } else if (event.key === "Enter" || event.key === "Tab") pickMention(hits[mentionAt][0]);
    else if (event.key === "Escape") hideMentions();
    else return;
    event.preventDefault();
  }

  // -------------------------------------------------- 답 오면 알림
  // 켜 두고 다른 창을 볼 때만 소리와 알림이 갑니다. 대시보드 창은 열려 있어야 합니다.
  var audio = null;
  var alertCounts = null;
  function alertsOn() { return readLocal(K.alerts) === "1"; }
  function paintAlerts() {
    els.alertToggle.textContent = alertsOn() ? "답 알림 켜짐" : "답 알림 꺼짐";
    els.alertToggle.setAttribute("aria-pressed", String(alertsOn()));
  }
  function wakeAudio() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
    } catch (error) {}
  }
  function chime() {
    if (!audio) return;
    [[880, 0], [1175, 0.13]].forEach(function (note) {
      var start = audio.currentTime + note[1];
      var tone = audio.createOscillator();
      var gain = audio.createGain();
      tone.frequency.value = note[0];
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.45);
    });
  }
  function toggleAlerts() {
    var on = !alertsOn();
    writeLocal(K.alerts, on ? "1" : "");
    paintAlerts();
    if (!on) return;
    wakeAudio();
    chime();
    try {
      if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
    } catch (error) {}
    toast("다른 창을 볼 때 새 글이 오면 알려 드려요. 이 창은 열어 두세요");
  }
  function checkAlerts(rooms) {
    var last = alertCounts;
    alertCounts = {};
    // 글이 늘거나, 기다리던 답이 와서 대기가 줄면 새 글입니다.
    var fresh = (rooms || []).filter(function (room) {
      var count = Number(room.count) || 0;
      var pending = Number(room.pending) || 0;
      alertCounts[room.name] = [count, pending];
      var before = last && last[room.name];
      return before && (count > before[0] || pending < before[1]);
    }).map(function (room) { return room.name; });
    if (!fresh.length || !alertsOn() || (!document.hidden && document.hasFocus())) return;
    chime();
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        var note = new Notification("미래전략실", { body: "# " + fresh.join(", ") + "에 새 글이 왔어요", tag: "ai-office" });
        note.onclick = function () { window.focus(); openRoom(fresh[0]); note.close(); };
      }
    } catch (error) {}
  }

  // -------------------------------------------------- 보던 자리 지키기
  var atBottom = true;
  function nearBottom() { return els.roomFeed.scrollHeight - els.roomFeed.scrollTop - els.roomFeed.clientHeight < 90; }
  function toBottom() {
    els.roomFeed.scrollTop = els.roomFeed.scrollHeight;
    els.newBadge.classList.add("hidden");
  }
  function feedMark(items) {
    return (items || []).map(function (item) { return item.id + (item.reply ? "+" : ""); }).join();
  }

  // 말풍선 아래 동그란 그림 단추(하이브방과 같은 모양). 이름은 title과 aria-label에 남깁니다.
  var ACT_ICONS = {
    reply: '<path d="M9 14L4 9l5-5"/><path d="M4 9h9a6 6 0 0 1 6 6v3"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    speak: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    more: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>',
    thread: '<path d="M20 11.5a8 8 0 1 1-3.5-6.6L20 4v4"/><path d="M8.5 10h7M8.5 13.5h4.5"/>',
    room: '<path d="M10 4L8 20M16 4l-2 16M4.5 9h16M3.5 15h16"/>',
    queue: '<path d="M3.5 6.5l1.8 1.8L8.5 5M3.5 13.5l1.8 1.8 3.2-3.3M12 7h8.5M12 14h8.5M12 20h8.5"/>',
    pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',
    trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
  };
  function setIcon(button, icon, title) {
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ACT_ICONS[icon] + "</svg>";
    button.title = title;
    button.setAttribute("aria-label", title);
  }
  function actButton(kind, icon, title, onClick) {
    var button = el("button", "act-btn " + kind);
    button.type = "button";
    setIcon(button, icon, title);
    button.addEventListener("click", onClick);
    return button;
  }
  function paintSpeak(button) {
    var on = button.dataset.key === speaking;
    setIcon(button, on ? "stop" : "speak", on ? "읽기 멈춤" : "읽어주기");
    button.classList.toggle("is-on", on);
  }

  // -------------------------------------------------- 말풍선 메뉴
  // 폰은 말풍선을 꾹 누르고, 컴퓨터는 오른쪽 클릭이나 ⋯ 단추로 엽니다(뮤즈 앱과 같은 차림).
  function openSheet(label, className) {
    var back = el("div", "sheet ask " + className);
    var card = el("div", "sheet-card");
    card.tabIndex = -1;
    var before = document.activeElement;
    back.setAttribute("role", "dialog");
    back.setAttribute("aria-modal", "true");
    back.setAttribute("aria-label", label);
    function close() {
      document.removeEventListener("keydown", onKey, true);
      back.remove();
      if (before && before.isConnected && before.focus) before.focus();
    }
    function onKey(event) { if (event.key === "Escape") { event.stopPropagation(); close(); } }
    back.addEventListener("click", function (event) { if (event.target === back) close(); });
    document.addEventListener("keydown", onKey, true);
    back.appendChild(card);
    document.body.appendChild(back);
    return { card: card, close: close };
  }
  function markOf(item, kind, part) { return Boolean(item && item[kind] && item[kind].part === part); }
  function setMark(item, kind, part, on) {
    return api("/api/agent-chat/mark", { method: "POST", body: { id: item.id, kind: kind, part: part, on: on } })
      .then(function () {
        toast(kind === "pin" ? (on ? "공지로 고정했어요" : "공지를 내렸어요") : (on ? "승인 큐에 넣었어요" : "승인 큐에서 뺐어요"));
        overviewStamp = "";
        overviewAt = 0;
        return syncRoom(true);
      })
      .catch(function (error) { toast("바꾸지 못했어요: " + shortError(error)); });
  }
  function openMenu(options) {
    if (document.querySelector(".msg-menu")) return;
    var item = options.item;
    var sheet = openSheet(options.name + "의 글 메뉴", "msg-menu");
    var head = el("div", "menu-head");
    head.appendChild(el("span", "avatar " + options.who, options.face));
    var about = el("div", "menu-about");
    about.appendChild(el("b", "", options.name));
    about.appendChild(el("span", "menu-time", options.time || ""));
    about.appendChild(el("p", "", squash(options.text).slice(0, 160)));
    head.appendChild(about);
    sheet.card.appendChild(head);
    function row(icon, tone, label, run) {
      var button = el("button", "menu-row");
      button.type = "button";
      var mark = el("span", "menu-icon " + tone);
      mark.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ACT_ICONS[icon] + "</svg>";
      button.appendChild(mark);
      button.appendChild(el("span", "", label));
      button.addEventListener("click", function () { sheet.close(); run(); });
      sheet.card.appendChild(button);
    }
    var live = item && state.token && !state.archive;
    var queued = markOf(item, "queued", options.part);
    var pinned = markOf(item, "pinned", options.part);
    row("reply", "", "답장하기", function () { setReply(options.who, options.name, options.text); });
    if (item) row("thread", "", "스레드 보기", function () { openThread(item); });
    if (live) {
      row("room", "", "다른 채팅방으로 옮기기", function () { moveItem(item.id); });
      if (queued) {
        // 보내기는 동주님이 누릅니다. 인용이 붙어 "승인됨" 표시로 이어집니다.
        row("check", "is-green", "승인 글 쓰기", function () {
          setReply(options.who, options.name, options.text);
          if (!els.roomInput.value.trim()) { els.roomInput.value = "승인합니다."; saveDraft(); }
        });
      }
      row("queue", "is-green", queued ? "승인 큐에서 빼기" : "승인 큐에 넣기", function () { setMark(item, "queue", options.part, !queued); });
      row("pin", "is-orange", pinned ? "공지 내리기" : "공지로 고정", function () { setMark(item, "pin", options.part, !pinned); });
    }
    if (canSpeak && options.key) row("speak", "is-gray", speaking === options.key ? "읽기 멈춤" : "읽어주기", function () { speak(options.key, options.text); });
    row("copy", "is-gray", "복사", function () {
      copyText(options.text).then(function (ok) { toast(ok ? "복사했어요" : "복사하지 못했어요"); });
    });
    if (options.deleteId) row("trash", "is-red", "삭제", function () { deleteItem(options.deleteId); });
    sheet.card.focus();
  }
  var pressHeld = false;
  var pressUntil = 0;
  function bindMenu(bubble, options) {
    var timer = 0;
    var at = null;
    function stop() { clearTimeout(timer); timer = 0; }
    bubble.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "mouse" || event.target.closest("button")) return;
      at = [event.clientX, event.clientY];
      stop();
      timer = setTimeout(function () { timer = 0; pressHeld = true; openMenu(options); }, 450);
    });
    bubble.addEventListener("pointermove", function (event) {
      if (timer && Math.abs(event.clientX - at[0]) + Math.abs(event.clientY - at[1]) > 12) stop();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (kind) { bubble.addEventListener(kind, stop); });
    bubble.addEventListener("contextmenu", function (event) {
      // 글자를 끌어 고른 때와 링크 위에서는 브라우저 메뉴를 그대로 둡니다.
      if (event.pointerType !== "touch" && (String(window.getSelection()) || event.target.closest("a"))) return;
      event.preventDefault();
      stop();
      openMenu(options);
    });
  }
  // 꾹 누른 손을 뗄 때 생기는 클릭이 메뉴를 닫거나 링크를 열지 않게 합니다.
  ["pointerup", "pointercancel"].forEach(function (kind) {
    window.addEventListener(kind, function () { if (pressHeld) { pressHeld = false; pressUntil = Date.now() + 350; } }, true);
  });
  window.addEventListener("click", function (event) {
    if (event.isTrusted && (pressHeld || Date.now() < pressUntil)) { event.preventDefault(); event.stopPropagation(); }
  }, true);

  // 그 글이 속한 묶음(회의, 모두에게 보낸 글, 답장으로 이어진 글)만 모아 봅니다.
  function openThread(item) {
    var items = inRoom(state.roomItems || []);
    var thread = threadFor(item, items);
    var picked = {};
    thread.members.concat(thread.parent || []).forEach(function (one) { picked[one.id] = true; });
    items.forEach(function (one) { if (one.parent_id === item.id) picked[one.id] = true; });
    for (var grew = true; grew;) {
      grew = false;
      items.forEach(function (one) {
        if (!one.reply_to_id || Boolean(picked[one.id]) === Boolean(picked[one.reply_to_id])) return;
        if (!items.some(function (other) { return other.id === one.reply_to_id; })) return;
        picked[one.id] = picked[one.reply_to_id] = grew = true;
      });
    }
    var list = items.filter(function (one) { return picked[one.id]; });
    if (!list.length) list = [item];
    var sheet = openSheet("스레드", "thread-sheet");
    var head = el("div", "sheet-head");
    var close = el("button", "icon-button", "×");
    close.type = "button";
    close.setAttribute("aria-label", "닫기");
    close.addEventListener("click", sheet.close);
    var box = el("div", "thread-list");
    var count = 0;
    list.forEach(function (one) {
      var follow = one.meeting_id && Number(one.turn_index || 1) > 1;
      if (!follow && !(one.parent_id && picked[one.parent_id])) {
        var by = speakerOf(one);
        count += 1;
        box.appendChild(messageEl({
          who: by ? by.side : "me", name: by ? by.name : "나", face: by ? by.face : "M",
          text: stripHeader(one.message) || one.message, files: one.attachments, time: timeLabel(one.created_at), plain: true, meta: true,
        }));
      }
      if (one.reply) {
        var from = replierOf(one);
        count += 1;
        box.appendChild(messageEl({ who: from.side, name: from.name, face: from.face, text: one.reply, time: timeLabel(one.replied_at), plain: true, meta: true }));
      } else if (one.status === "pending") box.appendChild(el("div", "relay", nameOf(one.source) + " 답을 기다리는 중"));
    });
    head.appendChild(el("h3", "sheet-title", "스레드 " + count));
    head.appendChild(close);
    sheet.card.appendChild(head);
    sheet.card.appendChild(box);
    close.focus();
  }

  // 방 위쪽 공지 한 줄과, 그 글로 가기
  function flashRow(row) {
    row.scrollIntoView({ block: "center" });
    row.classList.add("is-found");
    setTimeout(function () { row.classList.remove("is-found"); }, 1800);
  }
  function jumpTo(room, id, part) {
    if (room !== state.room || !roomVisible()) openRoom(room);
    var tries = 0;
    var older = false;
    var timer = setInterval(function () {
      var row = document.querySelector('.feed .msg[data-key="' + id + ":" + part + '"]');
      if (row) flashRow(row);
      else if ((tries += 1) > 40) toast("보관함으로 넘어간 글이라 화면에는 없어요");
      else if (!older && state.roomHasMore && state.roomItemsFor === state.room && document.querySelector(".feed .msg")) {
        older = true;   // 화면에 받아 둔 것보다 오래된 글이면 끝까지 받아서 찾습니다.
        state.roomLimit = ROOM_PAGE_MAX;
        syncRoom(true, { keepScroll: true });
      }
      if (row || tries > 40) clearInterval(timer);
    }, 200);
  }
  function renderPin() {
    var here = (state.rooms || []).filter(function (room) { return roomName(room.name) === state.room; })[0];
    var pin = here && here.pin;
    els.pinBar.textContent = "";
    els.pinBar.classList.toggle("hidden", !pin);
    if (!pin) return;
    var open = el("button", "pin-text", "📌 " + squash(stripHeader(pin.text) || pin.text).slice(0, 200));
    open.type = "button";
    open.title = "눌러서 그 글로 가기";
    open.addEventListener("click", function () { jumpTo(state.room, pin.id, pin.part); });
    var off = el("button", "chip-x", "×");
    off.type = "button";
    off.setAttribute("aria-label", "공지 내리기");
    off.addEventListener("click", function () { setMark({ id: pin.id }, "pin", pin.part, false); });
    els.pinBar.appendChild(open);
    els.pinBar.appendChild(off);
  }
  function queuedPosts() {
    var all = {};
    (overview || []).concat(state.roomItems || []).forEach(function (item) { all[item.id] = item; });
    var items = Object.keys(all).map(function (id) { return all[id]; });
    var approvals = approvalsOf(items);
    return items.filter(function (item) { return item.queued; }).map(function (item) {
      var answer = item.queued.part === "r";
      return { item: item, part: item.queued.part, text: answer ? item.reply : stripHeader(item.message) || item.message,
        by: answer ? replierOf(item) : speakerOf(item) || { name: "나" } };
    }).filter(function (post) { return !(decisionOf(post.text, approvals, post.item.queued.at) || {}).done; });
  }
  function openQueue() {
    var posts = queuedPosts();
    var plans = proposedPlans().length;
    if (!posts.length) { goToPlan(); return; }
    var sheet = openSheet("승인 대기", "msg-menu");
    sheet.card.appendChild(el("h3", "sheet-title", "승인 대기 " + (posts.length + plans)));
    function row(title, text, run) {
      var button = el("button", "menu-row queue-row");
      button.type = "button";
      button.appendChild(el("b", "", title));
      button.appendChild(el("span", "", text));
      button.addEventListener("click", function () { sheet.close(); run(); });
      sheet.card.appendChild(button);
    }
    if (plans) row("합의안 카드", plans + "장", goToPlan);
    posts.forEach(function (post) {
      row(post.by.name + " · # " + roomOf(post.item), squash(post.text).slice(0, 120), function () { jumpTo(roomOf(post.item), post.item.id, post.part); });
    });
    sheet.card.focus();
  }

  function messageEl(options) {
    var wrap = document.createElement("div");
    wrap.className = "msg" + (options.who === "me" ? " me" : "");
    if (options.key) wrap.dataset.key = options.key;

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
        var shown = document.createElement("div");
        var opened = Boolean(options.key && state.opened[options.key]);
        renderText(shown, opened ? full : previewText(full));
        bubble.appendChild(shown);
        var toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "more-btn";
        toggle.textContent = opened ? "접기" : "더 보기";
        toggle.addEventListener("click", function () {
          var open = toggle.textContent === "더 보기";
          renderText(shown, open ? full : previewText(full));
          if (options.key) state.opened[options.key] = open;
          toggle.textContent = open ? "접기" : "더 보기";
        });
        bubble.appendChild(toggle);
      } else {
        renderText(bubble, full);
      }
      column.appendChild(bubble);
      if (options.item) bindMenu(bubble, options);
    }

    (options.files || []).forEach(function (file) {
      var chip = el(file && file.path ? "button" : "span", "file-chip", "📎 " + fileName(file));
      if (file && file.path) {
        chip.type = "button";
        chip.title = "눌러서 열기";
        chip.addEventListener("click", function () { openFile(file); });
      }
      column.appendChild(chip);
      if (file && file.path && /\.(png|jpe?g|gif|webp)$/i.test(file.path)) showPicture(chip, file);
    });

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
          : options.decision.queued ? "⏳ 승인 큐" : "⏳ 결정 대기";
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
      if (options.text && !options.plan && !options.plain) {
        var copy = actButton("copy-btn", "copy", "복사", function () {
          copyText(options.text).then(function (ok) {
            if (!ok) { toast("복사하지 못했어요"); return; }
            setIcon(copy, "check", "복사됨");
            copy.classList.add("is-done");
            setTimeout(function () { setIcon(copy, "copy", "복사"); copy.classList.remove("is-done"); }, 1600);
          });
        });
        meta.appendChild(copy);
        if (canSpeak && options.key) {
          var voice = actButton("speak-btn", "speak", "읽어주기", function () { speak(options.key, options.text); });
          voice.dataset.key = options.key;
          paintSpeak(voice);
          meta.appendChild(voice);
        }
        meta.appendChild(actButton("reply-btn", "reply", options.name + "의 글에 답장", function () {
          setReply(options.who, options.name, options.text);
        }));
      }
      if (options.item) meta.appendChild(actButton("menu-btn", "more", "메뉴 더 보기", function () { openMenu(options); }));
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
    if (k === "seorin") return "서린";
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
    // 한 사람이 열쇠를 둘 쓰기도 합니다(claude·claude-duet은 둘 다 듀엣). 이름마다 가장 최근 것만 남깁니다.
    var latest = {};
    Object.keys(presence || {}).sort().forEach(function (key) {
      var name = agentLabel(key);
      if (!latest[name] || Date.parse(presence[key]) > Date.parse(latest[name])) latest[name] = presence[key];
    });
    var names = Object.keys(latest);
    if (!names.length) return;
    var head = document.createElement("span");
    head.textContent = "마지막 확인";
    els.roomPresence.appendChild(head);
    names.forEach(function (name) {
      var chip = document.createElement("span");
      var who = document.createElement("span");
      who.className = "who";
      who.textContent = name;
      chip.appendChild(who);
      var age = agoLabel(latest[name], nowIso);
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
    if (item.source === "hive") {
      // 릴레이는 노트북이 5분 조용하면 클로드 앱에 알립니다(HIVE_AWAY_SECONDS).
      var asked = (Date.parse(state.serverTime || "") || Date.now()) - Date.parse(item.created_at || "");
      return asked < 5 * 60000 ? "노트북을 먼저 기다려요 · 5분 뒤엔 클로드 앱 차례" : "노트북이 조용하면 클로드 앱이 대신 답해요";
    }
    var last = state.presence && (state.presence[item.source] ||
      (item.source === "pickle" ? null : state.presence.muse));
    return last ? "아직 안 읽음" : "아직 안 읽음 · 확인 기록 없음";
  }

  // 동주님 전용 옮기기: 글의 방만 바꿔요. 복사·삭제는 없고, 답·사본·같은 회의 차례도 함께 가요.
  function moveItem(id, button) {
    var names = (state.rooms || []).map(function (room) { return room.name; })
      .filter(function (name) { return name && name !== state.room; });
    ask({ title: "어느 방으로 옮길까요?", choices: names, input: "없는 이름을 적으면 새 방을 만들어요", ok: "옮기기" }, function (typed) {
      var room = roomName(typed);
      if (room !== state.room) moveTo(id, room, button);
    });
  }

  function moveTo(id, room, button) {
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
    ask({ title: "이 글을 지울까요?", text: "지우면 되돌릴 수 없어요.", ok: "지우기", danger: true }, function () {
      var token = readLocal(K.deleteToken);
      if (token) return removeItem(id, token, button);
      ask({ title: "삭제 비밀번호", text: "이 브라우저에만 저장돼요.", input: "삭제 비밀번호", secret: true }, function (typed) {
        removeItem(id, typed, button);
      });
    });
  }

  function removeItem(id, token, button) {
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
    pickle: { name: "네오", face: "네", side: "pickle" },
    "agent-room": { name: "테오", face: "테", side: "muse" },
    claude: { name: "듀엣", face: "듀", side: "claude" },
    codex: { name: "유일", face: "유", side: "codex" },
    hive: { name: "하이브", face: "하", side: "hive" },
    heejai: { name: "희재", face: "희", side: "heejai" },
    seorin: { name: "서린", face: "서", side: "seorin" },
  };
  var planBusy = {};
  var planDrafts = {};
  var planNoteOpen = {};

  function planSeat(seat) {
    var key = String(seat || "").trim();
    if (Object.prototype.hasOwnProperty.call(PLAN_SEATS, key)) return PLAN_SEATS[key];
    return { name: key || "자리 미정", face: "?", side: "muse" };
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

  function markedDecision(item, part, found) {
    return found && found.done ? found : markOf(item, "queued", part) ? { done: false, queued: true } : found;
  }
  function renderRoom(items) {
    // 위쪽 글을 읽는 중이면 그 자리를 지키고, 새 글이 왔다고만 알립니다.
    var mark = feedMark(items);
    var stay = state.drawnRoom === state.room && !nearBottom() ? els.roomFeed.scrollTop : null;
    var changed = mark !== state.drawnMark;
    // 달라진 것이 없으면 다시 그리지 않습니다. 골라 둔 글자와 읽던 자리가 그대로 남고 휴대폰도 덜 바쁩니다.
    var look = JSON.stringify([items, state.roomHasMore, Boolean(state.archive), state.deleteEnabled, state.unreadId, state.unreadCount, new Date().toDateString()]);
    if (look === state.drawnLook && state.drawnRoom === state.room && !state.unreadFresh && els.roomFeed.firstChild && els.roomFeed.firstChild === state.drawnFirst) {
      // "몇 분째 기다리는 중" 같은 문구만 새로 적습니다.
      (items || []).forEach(function (item) { if (state.waitLines[item.id]) state.waitLines[item.id].textContent = waitingState(item); });
      return;
    }
    state.waitLines = {};
    state.drawnLook = look;
    state.drawnRoom = state.room;
    state.drawnMark = mark;
    var day = "";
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
      state.drawnFirst = els.roomFeed.firstChild;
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
      var when = new Date(item.created_at || "");
      if (!isNaN(when.getTime()) && when.toDateString() !== day) {
        day = when.toDateString();
        els.roomFeed.appendChild(el("div", "day-row", day === new Date().toDateString() ? "오늘"
          : when.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" })));
      }

      if (item.id === state.unreadId) els.roomFeed.appendChild(el("div", "unread-row", "여기부터 안 읽은 메시지 " + state.unreadCount + "개"));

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
            face: author ? author.face : "M",
            text: body,
            key: item.id + ":m",
            meta: true,
            files: item.attachments,
            // 합의안 카드(neo #44)는 말풍선 대신 카드로 그립니다.
            plan: hasPlan ? item : null,
            // 릴레이가 "대시보드에서 보냄"으로 기록한 글에만 붙습니다. 에이전트가 옮겨 쓴 "승인" 글과 구분돼요.
            owner: item.via === "dashboard",
            decision: hasPlan ? null : markedDecision(item, "m", author ? decisionOf(body, approvals, item.created_at) : null),
            turn: isMeeting ? item.turn_index + "/" + item.max_turns : "",
            time: timeLabel(item.created_at),
            deleteId: state.deleteEnabled ? item.id : "",
            item: item,
            part: "m",
          })
        );
      }

      if (item.reply) {
        var answerer = replierOf(item);
        els.roomFeed.appendChild(
          messageEl({
            who: answerer.side,
            name: answerer.name,
            face: answerer.face,
            text: item.reply,
            key: item.id + ":r",
            meta: true,
            decision: markedDecision(item, "r", decisionOf(item.reply, approvals, item.replied_at || item.created_at)),
            item: item,
            part: "r",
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
        bubble.textContent = item.source === "hive" && !item.claimed_by ? "답을 기다리는 중…" : "생각 중…";
        wrap.appendChild(bubble);
        var stateLine = document.createElement("span");
        stateLine.className = "typing-state";
        stateLine.textContent = waitingState(item);
        state.waitLines[item.id] = stateLine;
        wrap.appendChild(stateLine);
        typing.appendChild(wrap);
        els.roomFeed.appendChild(typing);
      }
    });
    state.drawnFirst = els.roomFeed.firstChild;
    var line = state.unreadFresh && els.roomFeed.querySelector(".unread-row");
    state.unreadFresh = false;
    if (line) {
      toBottom();
      els.roomFeed.scrollTop += line.getBoundingClientRect().top - els.roomFeed.getBoundingClientRect().top - 60;
      if (!nearBottom()) els.newBadge.classList.remove("hidden");
    } else if (stay === null) toBottom();
    else {
      els.roomFeed.scrollTop = stay;
      if (changed) els.newBadge.classList.remove("hidden");
    }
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
      ["서린", Number(pending.seorin) || 0],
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
      els.pendingBar.textContent = state.pendingSignal ? "기다리는 글 없음" : "연결 중…";
      renderHero();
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
    renderHero();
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
    if (k === "seorin") return "seorin";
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

  // 멤버를 누르면: 지금 상태, 기다리는 글, 최근에 쓴 글, 말 걸기
  function openMember(agent, items) {
    var info = teamStatus(agent, items);
    var mine = [];
    var waits = [];
    items.forEach(function (item) {
      if (agent.key !== "mac" && item.status === "pending" && teamKeyOf(item.source) === agent.key) waits.push({ item: item, part: item.parent_id ? "" : "m", text: stripHeader(item.message) || item.message, at: item.created_at });
      var speaker = speakerOf(item);
      if (!item.parent_id && !(item.meeting_id && Number(item.turn_index || 1) > 1) && (speaker ? speaker.side === agent.key : agent.key === "mac")) mine.push({ item: item, part: "m", text: stripHeader(item.message) || item.message, at: item.created_at });
      if (item.reply && replierOf(item).side === agent.key) mine.push({ item: item, part: "r", text: item.reply, at: item.replied_at || item.created_at });
    });
    mine.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
    var sheet = openSheet(agent.name, "msg-menu");
    var head = el("div", "menu-head");
    head.appendChild(face(agent.key, agent.face, ""));
    var about = el("div", "menu-about");
    about.appendChild(el("b", "", agent.name));
    about.appendChild(el("span", "menu-time", info.label + (info.time ? " " + info.time : "")));
    about.appendChild(el("p", "", agent.role));
    head.appendChild(about);
    sheet.card.appendChild(head);
    function list(title, posts) {
      if (!posts.length) return;
      sheet.card.appendChild(el("h3", "member-list-title", title));
      posts.forEach(function (post) {
        var row = el("button", "menu-row queue-row");
        row.type = "button";
        row.appendChild(el("b", "", "# " + roomOf(post.item) + " · " + dayLabel(post.at)));
        row.appendChild(el("span", "", squash(post.text).slice(0, 110)));
        row.addEventListener("click", function () {
          sheet.close();
          if (post.part) jumpTo(roomOf(post.item), post.item.id, post.part); else openRoom(roomOf(post.item));
        });
        sheet.card.appendChild(row);
      });
    }
    if (MENTION_NAMES.some(function (entry) { return entry[0] === agent.name; })) {
      var talk = el("button", "send member-talk", "@" + agent.name + " 말 걸기");
      talk.type = "button";
      talk.addEventListener("click", function () {
        sheet.close();
        if (!roomVisible()) openRoom(state.room);
        if (els.roomInput.value.indexOf("@" + agent.name) === -1) els.roomInput.value = "@" + agent.name + " " + els.roomInput.value;
        saveDraft();
        els.roomInput.focus();
      });
      sheet.card.appendChild(talk);
    }
    list("답을 기다리는 글 " + waits.length, waits.slice(-3).reverse());
    list("최근에 쓴 글", mine.slice(0, 5));
    if (!waits.length && !mine.length) sheet.card.appendChild(el("p", "outputs-empty", "아직 올린 글이 없어요."));
    sheet.card.focus();
  }

  function teamStatus(agent, items) {
    var key = agent.key;
    var claimed = null;
    var waiting = null;
    var last = "";
    (items || []).forEach(function (item) {
      if (key === "mac") {
        if (item.via === "dashboard" && item.created_at > last) last = item.created_at;
        return;
      }
      if (item.source === "room") return;
      if (item.status === "pending") {
        if (teamKeyOf(item.claimed_by) === key) claimed = item;
        if (teamKeyOf(item.source) === key) waiting = item;
      }
      // 답한 시각, 또는 스스로 글을 올린 시각
      if (item.reply && (replierOf(item) === PEOPLE.seorin ? "seorin" : teamKeyOf(item.replied_by) || teamKeyOf(item.source)) === key && item.replied_at > last) last = item.replied_at;
      var speaker = speakerOf(item);
      if (speaker && speaker.side === key && item.created_at > last) last = item.created_at;
    });
    if (claimed) return { state: "working", label: "답변 중", time: dayLabel(claimed.claimed_at), title: pendingTaskLine(claimed) };
    if (waiting) return { state: "waiting", label: "답변 대기", time: dayLabel(waiting.created_at), title: pendingTaskLine(waiting) };
    if (last) return { state: "done", label: "최근 활동", time: dayLabel(last), title: "" };
    return { state: "idle", label: agent.idle || "대기", time: "", title: "" };
  }

  function face(key, text, extra) {
    var node = el("span", "face c-" + key + (extra ? " " + extra : ""), text);
    node.setAttribute("aria-hidden", "true");
    return node;
  }

  function renderMembers(items) {
    if (!els.memberGrid) return;
    els.memberCount.textContent = TEAM.length + "명";
    els.memberGrid.innerHTML = "";
    TEAM.forEach(function (agent) {
      var info = teamStatus(agent, items);
      var card = el("button", "glass member is-" + info.state);
      card.type = "button";
      card.addEventListener("click", function () { openMember(agent, items || []); });
      card.title = agent.name + " · " + info.label + (info.title ? " · " + info.title : "");
      var head = el("div", "member-head");
      head.appendChild(face(agent.key, agent.face, "has-dot"));
      var names = el("div", "member-names");
      names.appendChild(el("span", "member-name t-" + agent.key, agent.name));
      names.appendChild(el("span", "member-role", agent.role));
      head.appendChild(names);
      card.appendChild(head);
      var line = el("div", "member-line");
      line.appendChild(el("b", "", info.label));
      if (info.time) line.appendChild(document.createTextNode(" " + info.time));
      card.appendChild(line);
      els.memberGrid.appendChild(card);
    });
  }

  function fileName(file) {
    return String((file && (file.name || file.path)) || file || "").split("/").pop();
  }

  // 최근 산출물: 글에 붙은 파일을 새것부터, 같은 파일은 한 번만
  function renderOutputs(items) {
    var seen = {};
    var files = [];
    (items || []).slice().reverse().forEach(function (item) {
      (item.attachments || []).forEach(function (file) {
        var key = (file && file.path) || fileName(file);
        if (!key || seen[key]) return;
        seen[key] = true;
        files.push({ name: fileName(file), item: item, path: file && file.path });
      });
    });
    els.outputs.innerHTML = "";
    var title = el("h3", "card-title", "최근 산출물 ");
    title.appendChild(el("span", "", files.length + "개"));
    els.outputs.appendChild(title);
    if (!files.length) els.outputs.appendChild(el("p", "outputs-empty", "아직 첨부된 파일이 없어요. 글에 파일을 붙이면 여기 모여요."));
    files.slice(0, 5).forEach(function (file) {
      var row = el("button", "output-row");
      row.type = "button";
      row.appendChild(el("b", "", file.name));
      row.appendChild(el("span", "", "# " + roomOf(file.item) + " · " + dayLabel(file.item.created_at)));
      row.title = file.path ? "눌러서 열기" : "";
      row.addEventListener("click", function () { if (file.path) openFile(file); else openRoom(roomOf(file.item)); });
      els.outputs.appendChild(row);
    });
  }

  function proposedPlans() {
    return (overview || []).filter(function (item) { return item.plan && planStatusOf(item.plan) === "proposed"; });
  }

  function goToPlan() {
    var plans = proposedPlans();
    if (!plans.length) return;
    openRoom(roomOf(plans[plans.length - 1]));
    var tries = 0;
    var timer = setInterval(function () {
      var card = document.querySelector(".plan-card.is-proposed");
      if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
      if (card || (tries += 1) > 12) clearInterval(timer);
    }, 300);
  }

  // 현황 카드: 막대 넷은 가장 최근 일의 단계, 숫자는 최근 글 300개 기준입니다.
  function renderHero() {
    if (!els.boardStages) return;
    var items = overview || [];
    var pending = state.pendingSignal || {};
    var waiting = Object.keys(pending).reduce(function (sum, key) { return sum + (Number(pending[key]) || 0); }, 0);
    var work = computeWork(items);
    var counts = [
      "지시 " + items.filter(function (x) { return x.via === "dashboard" && !x.parent_id; }).length + "건",
      "답변 대기 " + waiting + "건",
      "회의 " + items.filter(function (x) { return x.meeting_id && Number(x.max_turns || 1) > 1 && x.reply; }).length + "턴",
      "완료 답변 " + items.filter(function (x) { return x.reply; }).length + "건",
    ];
    els.boardStages.innerHTML = "";
    BOARD_STAGES.forEach(function (name, index) {
      var skip = work && work.skipCross && index === 2;
      var now = work && index === work.stage && work.percent < 100;
      var stage = el("div", "hero-stage" + (now ? " is-now" : "") + (work && index <= work.stage && !skip ? " is-on" : ""));
      stage.setAttribute("role", "listitem");
      var bar = el("span", "meter");
      var fill = el("span", "meter-fill");
      fill.style.width = !work || skip || index > work.stage ? "0%" : now ? "55%" : "100%";
      bar.appendChild(fill);
      stage.appendChild(bar);
      stage.appendChild(el("b", "", name));
      stage.appendChild(el("span", "", overview ? counts[index] : "…"));
      els.boardStages.appendChild(stage);
    });
    els.boardTopic.textContent = work && work.topic ? work.kind + " — " + work.topic
      : overview ? "아직 작업이 없어요. 발주서로 지시를 시작해 보세요." : "불러오는 중…";
    els.boardTopic.classList.toggle("is-empty", !(work && work.topic));

    var unread = (state.rooms || []).reduce(function (sum, room) { return sum + unreadOf(room); }, 0);
    var plans = proposedPlans().length;
    els.heroChips.innerHTML = "";
    els.heroChips.appendChild(el("span", "hero-chip" + (unread ? " is-red" : ""), unread ? "안 읽은 메시지 " + unread + "개" : "새 메시지 없음"));
    els.heroChips.appendChild(el("span", "hero-chip", "답변 대기 " + waiting + "건"));
    var asks = plans + queuedPosts().length;
    var approve = el(asks ? "button" : "span", "hero-chip" + (asks ? " is-orange" : ""), asks ? "승인 대기 " + asks + "건" : "승인 대기 없음");
    if (asks) { approve.type = "button"; approve.addEventListener("click", openQueue); }
    els.heroChips.appendChild(approve);

    els.planBanner.classList.toggle("hidden", !plans);
    els.planBanner.textContent = plans ? "결정 대기 합의안 " + plans + "장 — 눌러서 카드로 이동" : "";
  }

  var WORKBOARD = [
    ["muse", "MBJ 통독 피드백 · 수필 2편"],
    ["pickle", "「닫히는 원」 · 실행·서버"],
    ["claude", "산소공장 영문판"],
    ["hive", "교차검증"],
    ["codex", "코드 리뷰·검증"],
    ["heejai", "구글 검색·원고 대조"],
    ["seorin", "코드 구현"],
  ];
  function renderBoardExtra(items) {
    if (!els.boardExtra) return;
    els.boardExtra.innerHTML = "";
    var title = el("h3", "card-title", "작업판 · 담당 ");
    title.appendChild(el("span", "", "확정된 담당만"));
    els.boardExtra.appendChild(title);
    WORKBOARD.forEach(function (entry) {
      var agent = TEAM.filter(function (x) { return x.key === entry[0]; })[0];
      var row = el("div", "work-row");
      row.appendChild(face(agent.key, agent.face, "is-small"));
      var text = el("span", "work-text");
      text.appendChild(el("b", "t-" + agent.key, agent.name));
      text.appendChild(document.createTextNode(" · " + entry[1]));
      row.appendChild(text);
      els.boardExtra.appendChild(row);
    });
    var weekly = null;
    (items || []).forEach(function (item) { if (/\[주간 방 점검/.test(String(item.message || ""))) weekly = item; });
    var head = el("h3", "card-title week-title", "주간 방 점검 ");
    head.appendChild(el("span", "", weekly ? dayLabel(weekly.created_at) + " 기준" : "최근 점검 글이 없어요"));
    els.boardExtra.appendChild(head);
    if (!weekly) return;
    var chips = el("div", "week-chips");
    [[/중간값[^0-9\n]*([0-9]+(?:\.[0-9]+)?\s*(?:초|분|시간))/, "답 중간값 ", ""],
     [/기다리는 글[^0-9\n]*([0-9]+)\s*개/, "기다리는 글 ", "개"],
     [/열린 PR[^0-9\n]*([0-9]+)\s*개/, "열린 PR ", "개"]].forEach(function (rule) {
      var found = String(weekly.message).match(rule[0]);
      if (found) chips.appendChild(el("span", "week-chip", rule[1] + found[1] + rule[2]));
    });
    var open = el("button", "link-button", "원문 보기 ›");
    open.type = "button";
    open.addEventListener("click", function () { openRoom(roomOf(weekly)); });
    chips.appendChild(open);
    els.boardExtra.appendChild(chips);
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
        saveDraft();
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
    var q = squash(els.roomSearch.value).toLowerCase();
    if (!q) return;
    els.roomSearchResults.classList.remove("hidden");
    els.roomSearchResults.textContent = "검색 중…";
    api("/api/agent-chat/feed?limit=500").then(function (data) {
      var hits = [];
      (data.items || []).forEach(function (x) {
        // 모두에게 보낸 글의 사본과 회의 중간 전달문은 화면에 말풍선이 없으니 답만 찾습니다.
        var quiet = x.parent_id || (x.meeting_id && Number(x.turn_index || 1) > 1);
        [["m", quiet ? "" : stripHeader(x.message) || x.message], ["r", x.reply]].forEach(function (one) {
          var text = squash(one[1]);
          var at = text.toLowerCase().indexOf(q);
          if (at < 0) return;
          var by = one[0] === "r" ? replierOf(x) : speakerOf(x) || { name: "나" };
          var from = Math.max(0, at - 25);
          hits.push({ item: x, part: one[0], label: "# " + roomOf(x) + " · " + by.name + " · " + dayLabel(one[0] === "r" ? x.replied_at : x.created_at),
            text: (from ? "…" : "") + text.slice(from, from + 110), size: q.length, at: at - from + (from ? 1 : 0) });
        });
      });
      hits = hits.slice(-30).reverse();
      els.roomSearchResults.innerHTML = "";
      if (!hits.length) { els.roomSearchResults.textContent = "찾은 글이 없어요"; return; }
      hits.forEach(function (x) {
        var row = document.createElement("button");
        row.type = "button"; row.className = "search-hit";
        row.appendChild(el("b", "", x.label));
        var line = el("span", "", x.text.slice(0, x.at));
        line.appendChild(el("mark", "", x.text.slice(x.at, x.at + x.size)));
        line.appendChild(document.createTextNode(x.text.slice(x.at + x.size)));
        row.appendChild(line);
        row.addEventListener("click", function () { els.searchBox.classList.add("hidden"); jumpTo(roomOf(x.item), x.item.id, x.part); });
        els.roomSearchResults.appendChild(row);
      });
    }).catch(function (error) {
      els.roomSearchResults.textContent = "검색하지 못했어요: " + shortError(error);
    });
  }

  function renderBoard() {
    if (!els.boardStages) return;
    // 이 방의 진행: 대화 화면 위쪽 한 줄
    var work = computeWork(inRoom(state.roomItems || []));
    els.roomWork.classList.toggle("hidden", !work);
    if (work) {
      els.boardKind.textContent = work.kind || "";
      els.roomWork.title = work.topic || "";
      els.boardBarFill.style.width = work.percent + "%";
      els.boardBar.setAttribute("aria-valuenow", String(work.percent));
      els.boardPercent.textContent = work.percent + "%";
    }
    // 전체 현황: 첫 화면
    renderHero();
    renderMembers(overview);
    renderBoardExtra(overview);
    renderOutputs(overview);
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
    saveDraft();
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
      if (document.hidden && !alertsOn()) return;   // 가려진 탭은 쉬고, 다시 보면 바로 받습니다.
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
  els.officeButton.addEventListener("click", function () { setTab(state.tab === "office" ? "home" : "office"); });
  Array.prototype.forEach.call(document.querySelectorAll("[data-back]"), function (button) {
    button.addEventListener("click", function () { setTab("home"); });
  });
  els.roomNew.addEventListener("click", newRoom);
  els.homeOrder.addEventListener("click", function () { setTab("room"); openOrderSheet(); });
  els.planBanner.addEventListener("click", goToPlan);
  els.searchOpen.addEventListener("click", function () {
    var hidden = els.searchBox.classList.toggle("hidden");
    if (hidden) return;
    if (!WIDE.matches && state.tab !== "home") setTab("home");
    els.searchBox.scrollIntoView({ block: "start" });
    els.roomSearch.focus();
  });
  els.optionsToggle.addEventListener("click", function () {
    writeLocal(K.options, readLocal(K.options) === "1" ? "" : "1");
    renderOptions();
  });
  els.logout.addEventListener("click", function () { dropLocal(K.drafts); els.roomInput.value = ""; state.files = {}; renderFiles(); stopSpeaking(); clearReply(); signOut("로그아웃했어요. 토큰을 지웠습니다."); });
  els.officeForm.addEventListener("submit", sendOffice);
  els.roomForm.addEventListener("submit", sendRoom);
  loadDraft();
  els.roomInput.addEventListener("input", saveDraft);
  els.roomInput.addEventListener("input", function () { mentionAt = 0; renderMentions(); });
  els.roomInput.addEventListener("keydown", mentionKeys);
  els.roomInput.addEventListener("blur", hideMentions);
  initDictation();
  els.filePick.addEventListener("click", function () { els.fileInput.click(); });
  els.fileInput.addEventListener("change", function () { addFiles(els.fileInput.files); els.fileInput.value = ""; });
  els.roomInput.addEventListener("paste", function (event) {
    var data = event.clipboardData;
    // 엑셀·워드에서 복사하면 글자와 그림이 같이 옵니다. 그때는 글자를 씁니다.
    if (!data || !data.files.length || data.getData("text/plain").trim()) return;
    event.preventDefault();
    addFiles(data.files);
  });
  // 파일을 방 어디에 놓아도 붙습니다. 빗나가도 브라우저가 파일로 넘어가지 않게 화면 전체에서 막습니다.
  ["dragover", "drop"].forEach(function (kind) {
    window.addEventListener(kind, function (event) {
      if (!event.dataTransfer || Array.prototype.indexOf.call(event.dataTransfer.types, "Files") === -1) return;
      event.preventDefault();
      els.roomPanel.classList.toggle("is-drop", kind === "dragover");
      if (kind === "drop" && els.roomPanel.contains(event.target)) addFiles(event.dataTransfer.files);
    });
  });
  window.addEventListener("dragleave", function (event) { if (!event.relatedTarget) els.roomPanel.classList.remove("is-drop"); });
  // 인용을 누르면 원래 글로 갑니다.
  els.roomFeed.addEventListener("click", function (event) {
    var quote = event.target.closest(".md-quote");
    if (!quote || event.target.closest("a")) return;
    var said = /^[^:]{1,20}:\s*["“](.{6,}?)(?:…|["”]?$)/.exec(squash(quote.textContent));
    if (!said) return;
    var here = quote.closest(".msg");
    var rows = Array.prototype.slice.call(els.roomFeed.querySelectorAll(".msg[data-key]"));
    var from = rows.slice(0, rows.indexOf(here)).filter(function (row) {
      var bubble = row.querySelector(".bubble");
      return bubble && squash(bubble.textContent).replace(/[\s*`#>_-]/g, "").indexOf(said[1].replace(/[\s*`#>_-]/g, "").slice(0, 40)) !== -1;
    }).pop();
    if (from) flashRow(from); else toast("원래 글이 이 화면에 없어요");
  });
  els.newBadge.addEventListener("click", toBottom);
  // 맨 아래를 보던 중이면 입력창이 커져도 마지막 글이 가려지지 않게 따라 내려갑니다.
  els.roomFeed.addEventListener("scroll", function () {
    atBottom = nearBottom();
    if (atBottom) els.newBadge.classList.add("hidden");
  });
  if (window.ResizeObserver) new ResizeObserver(function () { if (atBottom) toBottom(); }).observe(els.roomFeed);
  els.officeInput.addEventListener("input", function () { growInput(els.officeInput); });
  els.alertToggle.addEventListener("click", toggleAlerts);
  paintAlerts();
  // 소리는 화면을 한 번 누른 뒤에만 납니다(브라우저 규칙).
  document.addEventListener("pointerdown", function () { if (alertsOn()) wakeAudio(); });
  window.addEventListener("pagehide", stopSpeaking);
  els.replyCancel.addEventListener("click", clearReply);
  initSeatChips();
  if (els.roomSearchButton) els.roomSearchButton.addEventListener("click", searchAllRooms);
  if (els.roomSearch) els.roomSearch.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); searchAllRooms(); } });

  els.boardRefresh.addEventListener("click", function () {
    els.boardRefresh.disabled = true;
    Promise.resolve(syncRoom(false)).then(function () { els.boardRefresh.disabled = false; });
    syncPending();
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
    showView("home");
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
