(() => {
  "use strict";

  // --- Configuration ---
  // Gemini's DOM selectors (may need updating if Gemini changes its UI)
  const SELECTORS = {
    // Each conversation turn container
    turn: ".conversation-container .turn-container, .conversation-container [class*='turn'], message-content, .query-content, .response-container, .model-response-text",
    // User message elements
    userMessage: ".query-text, .user-query, [data-message-author-role='user'], .query-content",
    // Model response elements
    modelMessage: ".model-response-text, .markdown, [data-message-author-role='model'], .response-container .markdown",
    // The scrollable conversation area
    scrollContainer: ".conversation-container, main, [class*='conversation']",
  };

  // More robust: find all turn-like elements by scanning the DOM
  function findConversationTurns() {
    // Strategy 1: Look for query/response pairs
    const queries = document.querySelectorAll(
      [
        ".query-text",
        ".user-query",
        '[data-message-author-role="user"]',
        "user-query",
        ".query-content",
      ].join(",")
    );

    const responses = document.querySelectorAll(
      [
        ".model-response-text",
        '[data-message-author-role="model"]',
        "model-response",
        ".response-container .markdown",
      ].join(",")
    );

    if (queries.length > 0 || responses.length > 0) {
      return buildTurnsFromQueryResponse(queries, responses);
    }

    // Strategy 2: Look for turn containers
    const turns = document.querySelectorAll(
      [
        ".turn-container",
        '[class*="turn"]',
        "message-content",
        '[class*="message-container"]',
      ].join(",")
    );

    if (turns.length > 0) {
      return buildTurnsFromContainers(turns);
    }

    // Strategy 3: Fallback - try to find any structure with alternating elements
    return findTurnsByHeuristic();
  }

  function buildTurnsFromQueryResponse(queries, responses) {
    const turns = [];
    const allElements = [];

    queries.forEach((el) => {
      // Deduplicate: skip if a parent or child is already in the list
      if (!allElements.some((e) => e.el.contains(el) || el.contains(e.el))) {
        allElements.push({ el, type: "user" });
      }
    });

    responses.forEach((el) => {
      if (!allElements.some((e) => e.el.contains(el) || el.contains(e.el))) {
        allElements.push({ el, type: "model" });
      }
    });

    // Sort by document order
    allElements.sort((a, b) => {
      const pos = a.el.compareDocumentPosition(b.el);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      return 0;
    });

    allElements.forEach((item) => {
      const text = extractText(item.el);
      if (text) {
        turns.push({
          element: item.el,
          type: item.type,
          text: text,
        });
      }
    });

    return turns;
  }

  function buildTurnsFromContainers(containers) {
    const turns = [];
    containers.forEach((container) => {
      const userEl = container.querySelector(SELECTORS.userMessage);
      const modelEl = container.querySelector(SELECTORS.modelMessage);

      if (userEl) {
        const text = extractText(userEl);
        if (text) turns.push({ element: userEl, type: "user", text });
      }
      if (modelEl) {
        const text = extractText(modelEl);
        if (text) turns.push({ element: modelEl, type: "model", text });
      }

      // If no specific role found, treat as generic turn
      if (!userEl && !modelEl) {
        const text = extractText(container);
        if (text) turns.push({ element: container, type: "unknown", text });
      }
    });
    return turns;
  }

  function findTurnsByHeuristic() {
    // Look for repeated sibling elements that likely represent conversation turns
    const candidates = document.querySelectorAll(
      "main > div > div > div, [role='main'] > div > div > div"
    );
    const turns = [];
    let isUser = true;
    candidates.forEach((el) => {
      const text = extractText(el);
      if (text && text.length > 2) {
        turns.push({
          element: el,
          type: isUser ? "user" : "model",
          text,
        });
        isUser = !isUser;
      }
    });
    return turns;
  }

  function extractText(el) {
    if (!el) return "";
    // Get text content, clean up whitespace and remove Gemini's UI labels
    const text = (el.textContent || "")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^あなたのプロンプト\s*/, "");
    return text;
  }

  function truncateText(text, maxLen = 60) {
    if (text.length <= maxLen) return text;
    return text.substring(0, maxLen) + "...";
  }

  // --- UI ---
  let panel = null;
  let listEl = null;
  let toggleBtn = null;
  let countEl = null;
  let isOpen = true;
  let showUser = true;
  let showModel = true;

  function createUI() {
    // Toggle button
    toggleBtn = document.createElement("button");
    toggleBtn.id = "gcn-toggle";
    toggleBtn.textContent = "Nav";
    toggleBtn.className = "gcn-open";
    toggleBtn.addEventListener("click", togglePanel);
    document.body.appendChild(toggleBtn);

    // Panel
    panel = document.createElement("div");
    panel.id = "gcn-panel";

    const header = document.createElement("div");
    header.id = "gcn-header";
    header.innerHTML = 'Conversations <span id="gcn-count">0</span>';
    panel.appendChild(header);

    countEl = header.querySelector("#gcn-count");

    // Filter checkboxes
    const filters = document.createElement("div");
    filters.id = "gcn-filters";

    const userLabel = document.createElement("label");
    userLabel.className = "gcn-filter gcn-filter-user";
    const userCb = document.createElement("input");
    userCb.type = "checkbox";
    userCb.checked = true;
    userCb.addEventListener("change", () => {
      showUser = userCb.checked;
      updateList();
    });
    userLabel.appendChild(userCb);
    userLabel.appendChild(document.createTextNode(" Q (自分)"));

    const modelLabel = document.createElement("label");
    modelLabel.className = "gcn-filter gcn-filter-model";
    const modelCb = document.createElement("input");
    modelCb.type = "checkbox";
    modelCb.checked = true;
    modelCb.addEventListener("change", () => {
      showModel = modelCb.checked;
      updateList();
    });
    modelLabel.appendChild(modelCb);
    modelLabel.appendChild(document.createTextNode(" A (Gemini)"));

    filters.appendChild(userLabel);
    filters.appendChild(modelLabel);
    panel.appendChild(filters);

    listEl = document.createElement("div");
    listEl.id = "gcn-list";
    panel.appendChild(listEl);

    document.body.appendChild(panel);
  }

  function togglePanel() {
    isOpen = !isOpen;
    if (isOpen) {
      panel.classList.remove("gcn-collapsed");
      toggleBtn.classList.add("gcn-open");
    } else {
      panel.classList.add("gcn-collapsed");
      toggleBtn.classList.remove("gcn-open");
    }
  }

  function scrollToElement(el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    // Brief highlight
    const orig = el.style.outline;
    el.style.outline = "2px solid #8ab4f8";
    el.style.outlineOffset = "4px";
    el.style.borderRadius = "8px";
    setTimeout(() => {
      el.style.outline = orig;
      el.style.outlineOffset = "";
      el.style.borderRadius = "";
    }, 1500);
  }

  function updateList() {
    const allTurns = findConversationTurns();
    if (!listEl) return;

    // Apply filters
    const turns = allTurns.filter((t) => {
      if (t.type === "user" && !showUser) return false;
      if (t.type === "model" && !showModel) return false;
      return true;
    });

    listEl.innerHTML = "";
    countEl.textContent = `${turns.length}`;

    // Pre-compute indices from allTurns (so numbering is stable regardless of filter)
    let userIndex = 0;
    let modelIndex = 0;
    const indexMap = new Map();
    allTurns.forEach((turn) => {
      if (turn.type === "user") {
        userIndex++;
        indexMap.set(turn, `Q${userIndex}`);
      } else if (turn.type === "model") {
        modelIndex++;
        indexMap.set(turn, `A${modelIndex}`);
      } else {
        indexMap.set(turn, "?");
      }
    });

    turns.forEach((turn) => {
      const item = document.createElement("div");
      item.className = `gcn-item gcn-item-${turn.type}`;

      const indexSpan = document.createElement("span");
      indexSpan.className = "gcn-item-index";
      indexSpan.textContent = indexMap.get(turn) || "?";

      const textSpan = document.createElement("span");
      textSpan.className = "gcn-item-text";
      textSpan.textContent = truncateText(turn.text);
      textSpan.title = turn.text.substring(0, 200);

      item.appendChild(indexSpan);
      item.appendChild(textSpan);

      item.addEventListener("click", () => {
        listEl
          .querySelectorAll(".gcn-active")
          .forEach((el) => el.classList.remove("gcn-active"));
        item.classList.add("gcn-active");
        scrollToElement(turn.element);
      });

      listEl.appendChild(item);
    });
  }

  // --- Intersection Observer for active tracking ---
  function setupScrollTracking() {
    // Periodically check which turn is in view
    let ticking = false;
    const checkVisibility = () => {
      if (!listEl) return;
      const items = listEl.querySelectorAll(".gcn-item");
      const turns = findConversationTurns().filter((t) => {
        if (t.type === "user" && !showUser) return false;
        if (t.type === "model" && !showModel) return false;
        return true;
      });

      let closestIndex = -1;
      let closestDistance = Infinity;

      turns.forEach((turn, i) => {
        const rect = turn.element.getBoundingClientRect();
        const distance = Math.abs(rect.top - 100);
        if (
          rect.top < window.innerHeight &&
          rect.bottom > 0 &&
          distance < closestDistance
        ) {
          closestDistance = distance;
          closestIndex = i;
        }
      });

      items.forEach((item, i) => {
        item.classList.toggle("gcn-active", i === closestIndex);
      });

      // Auto-scroll the nav list to keep active item visible
      if (closestIndex >= 0 && items[closestIndex]) {
        items[closestIndex].scrollIntoView({
          block: "nearest",
          behavior: "smooth",
        });
      }
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          requestAnimationFrame(() => {
            checkVisibility();
            ticking = false;
          });
          ticking = true;
        }
      },
      true
    ); // capture phase to catch scrolling in nested containers
  }

  // --- MutationObserver to detect new messages ---
  function setupObserver() {
    let debounceTimer = null;
    const observer = new MutationObserver(() => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        updateList();
      }, 500);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  // --- Init ---
  function init() {
    createUI();
    updateList();
    setupObserver();
    setupScrollTracking();

    // Also refresh on URL changes (SPA navigation)
    let lastUrl = location.href;
    const urlObserver = new MutationObserver(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        setTimeout(updateList, 1000);
      }
    });
    urlObserver.observe(document.body, { childList: true, subtree: true });
  }

  // Wait for page to be ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(init, 1000));
  } else {
    setTimeout(init, 1000);
  }
})();
