
import { DECKS } from "./decks/deck-list.js";

(function () {
  // Read the existing card database.
  const cardData = Array.isArray(window.CARD_DB)
    ? window.CARD_DB
    : [];

  // Read all registered deck databases.
  const deckData = DECKS.flat();

  // HTML elements.
  const cardsTab = document.getElementById("cardsTab");
  const decksTab = document.getElementById("decksTab");
  const plannerTab = document.getElementById("statFinderTab");

  const cardsPanel = document.getElementById("cardsPanel");
  const decksPanel = document.getElementById("decksPanel");
  const plannerPanel = document.getElementById("statFinderPanel");

  const select = document.getElementById("deckSelect");
  const deckGroupsEl = document.getElementById("deckGroups");
  const statusEl = document.getElementById("deckStatus");

  if (
    !cardsTab || !decksTab || !plannerTab ||
    !cardsPanel || !decksPanel || !plannerPanel ||
    !select || !deckGroupsEl || !statusEl
  ) {
    console.error("Decks: Required HTML elements are missing.");
    return;
  }

  // Switch between Cards, Decks and Planner.
  function showPanel(which) {
    const showCards = which === "cards";
    const showDecks = which === "decks";
    const showPlanner = which === "planner";

    cardsPanel.hidden = !showCards;
    decksPanel.hidden = !showDecks;
    plannerPanel.hidden = !showPlanner;

    cardsTab.setAttribute("aria-selected", String(showCards));
    decksTab.setAttribute("aria-selected", String(showDecks));
    plannerTab.setAttribute("aria-selected", String(showPlanner));

    window.scrollTo({ top: 0, behavior: "auto" });
  }

  cardsTab.addEventListener("click", () => showPanel("cards"));
  decksTab.addEventListener("click", () => showPanel("decks"));
  plannerTab.addEventListener("click", () => showPanel("planner"));

  // Escape HTML characters.
  const escDeck = value =>
    String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));

  // Find cards by their IDs.
  const cardMap = new Map(cardData.map(card => [card.id, card]));

  // Save deck checkbox and counter states.
  const STATE_KEY = "card_db_deck_state_v1";
  const OLD_STATE_KEY = "card_db_group_state_v1";

  let deckState = {};

  try {
    const savedState = localStorage.getItem(STATE_KEY);

    if (savedState !== null) {
      deckState = JSON.parse(savedState) || {};
    } else {
      // Migrate previously saved selections.
      deckState = JSON.parse(
        localStorage.getItem(OLD_STATE_KEY) || "{}"
      ) || {};

      if (Object.keys(deckState).length > 0) {
        localStorage.setItem(
          STATE_KEY,
          JSON.stringify(deckState)
        );
      }
    }
  } catch (e) {
    deckState = {};
  }

  function saveDeckState() {
    try {
      localStorage.setItem(
        STATE_KEY,
        JSON.stringify(deckState)
      );
    } catch (e) {}
  }

  // Calculate buff values.
  // Buffs always show their actual values, including when unchecked.
  function formatScaledBuffValue(rawValue, count) {
    const str = String(rawValue ?? "").trim();
    const match = str.match(/^([+-]?\d+(?:\.\d+)?)(\s*%?)$/);

    if (!match) return str;

    const num = Number(match[1]);

    if (!Number.isFinite(num)) return str;

    const multiplier = 1 + Math.max(0, Number(count) || 0);
    const scaled = num * multiplier;
    const decimals = (match[1].split(".")[1] || "").length;

    const formatted = decimals > 0
      ? scaled.toFixed(decimals)
      : String(Math.round(scaled));

    return `${formatted}${match[2]}`;
  }

  function updateDeckBuffs(deckEl, count) {
    if (!deckEl) return;

    deckEl.querySelectorAll(".deck-buff").forEach(buffEl => {
      const base = buffEl.dataset.baseValue ??
        buffEl.querySelector(".deck-buff-value")?.textContent ?? "";

      const valEl = buffEl.querySelector(".deck-buff-value");

      if (valEl) {
        valEl.textContent = formatScaledBuffValue(base, count);
      }
    });
  }

  // Update the deck group icon and counter.
  function updateDeckDisplay(deckEl, isChecked, count) {
    if (!deckEl) return;

    deckEl.classList.toggle("is-unchecked", !isChecked);

    const counter = deckEl.querySelector(".deck-group-counter");

    if (counter) {
      const valEl = counter.querySelector(".deck-counter-val");
      const decBtn = counter.querySelector('[data-action="dec"]');
      const incBtn = counter.querySelector('[data-action="inc"]');

      if (valEl) valEl.textContent = String(count);
      if (decBtn) decBtn.disabled = !isChecked;
      if (incBtn) incBtn.disabled = count >= 7;
    }

    const iconButton = deckEl.querySelector(".deck-group-icon-toggle");

    if (iconButton) {
      iconButton.setAttribute("aria-pressed", String(isChecked));
    }

    updateDeckBuffs(deckEl, count);
  }

  // Header icon behavior.
  deckGroupsEl.addEventListener("click", e => {
    const iconButton = e.target.closest(".deck-group-icon-toggle");

    if (!iconButton) return;

    const id = iconButton.dataset.groupId;
    const deckEl = iconButton.closest(".deck-group");

    if (!deckEl) return;

    const cur = deckState[id] || {
      checked: false,
      count: 0
    };

    const isChecked = !cur.checked;

    // Toggling the icon resets the counter.
    const count = 0;

    deckState[id] = {
      checked: isChecked,
      count
    };

    saveDeckState();

    updateDeckDisplay(deckEl, isChecked, count);
  });

  // Counter button behavior.
  deckGroupsEl.addEventListener("click", e => {
    const btn = e.target.closest(".deck-counter-btn");

    if (!btn) return;

    const id = btn.dataset.groupId;
    const deckEl = btn.closest(".deck-group");

    if (!deckEl) return;

    const cur = deckState[id] || {
      checked: false,
      count: 0
    };

    let isChecked = !!cur.checked;

    let count = Math.max(
      0,
      Math.min(7, Number(cur.count) || 0)
    );

    if (btn.dataset.action === "inc") {
      if (!isChecked) {
        // First + press checks the group without increasing the counter.
        isChecked = true;
        count = 0;
      } else {
        count = Math.min(7, count + 1);
      }
    }

    if (btn.dataset.action === "dec") {
      if (count > 0) {
        count--;
      } else {
        // Pressing - at zero unchecks the group.
        isChecked = false;
        count = 0;
      }
    }

    deckState[id] = {
      checked: isChecked,
      count
    };

    saveDeckState();

    updateDeckDisplay(deckEl, isChecked, count);
  });

  // Render the cards belonging to a group.
  function renderGroup(group) {
    const ids = Array.isArray(group.requiredCardIds)
      ? group.requiredCardIds
      : [];

    const cardsHtml = ids.map(id => {
      const card = cardMap.get(id);

      if (!card) {
        return `
          <div class="deck-card">
            <div class="deck-card-text">
              <div class="deck-card-name">Unknown card</div>
              <div class="deck-missing">
                Missing ID: ${escDeck(id)}
              </div>
            </div>
          </div>
        `;
      }

      const image = card.icon || card.image || "";

      const alt = card.altName
        ? `<span class="deck-alt">${escDeck(card.altName)}</span>`
        : "";

      const rarity = card.rarity
        ? `<div class="deck-rarity ${escDeck(card.rarity)}">
             ${escDeck(card.rarity)}
           </div>`
        : "";

      const img = image
        ? `<img src="${escDeck(image)}" alt=""
                loading="lazy" referrerpolicy="no-referrer">`
        : "";

      return `
        <div class="deck-card">
          ${img}
          <div class="deck-card-text">
            <div class="deck-card-name">${escDeck(card.name)}</div>
            ${alt}
            ${rarity}
          </div>
        </div>
      `;
    }).join("");

    const gid = escDeck(
      group.groupId || group.groupName || ""
    );

    const groupKey = group.groupId || group.groupName || "";

    const st = deckState[groupKey] || {
      checked: false,
      count: 0
    };

    const isChecked = !!st.checked;

    const count = isChecked
      ? Math.max(0, Math.min(7, Number(st.count) || 0))
      : 0;

    // Get the group's header icon from headerCardId.
    const headerCard = cardMap.get(group.headerCardId);
    const headerIcon = headerCard?.icon || headerCard?.image || "";

    const headerIconHtml = headerIcon
      ? `<img class="deck-group-header-icon"
              src="${escDeck(headerIcon)}"
              alt="${escDeck(headerCard?.name || "Group icon")}"
              loading="lazy"
              referrerpolicy="no-referrer">`
      : `<span class="deck-group-header-icon-placeholder"></span>`;

    const buffs = Array.isArray(group.buffs)
      ? group.buffs
      : [];

    const makeBuff = b => {
      const stat = b.stat ?? b.name ?? "";
      const value = b.value ?? b.amount ?? "";

      const scaled = formatScaledBuffValue(value, count);

      return `
        <div class="deck-buff" data-base-value="${escDeck(value)}">
          <span class="deck-buff-stat">${escDeck(stat)}</span>
          <span class="deck-buff-value">${escDeck(scaled)}</span>
        </div>
      `;
    };

    // Original desktop buff columns.
    const numericBuffs = buffs.filter(
      b => !String(b.value ?? b.amount ?? "").includes("%")
    );

    const percentBuffs = buffs.filter(
      b => String(b.value ?? b.amount ?? "").includes("%")
    );

    const buffColumn = items => items.length
      ? `<div class="deck-buff-column">
           ${items.map(makeBuff).join("")}
         </div>`
      : "";

    const activeColumns = [
      buffColumn(numericBuffs),
      buffColumn(percentBuffs)
    ].filter(Boolean);

    const desktopBuffsHtml = buffs.length
      ? `
        <div class="deck-buff-list deck-buff-list-desktop${activeColumns.length === 1 ? " single-column" : ""}">
          ${activeColumns.join("")}
        </div>
      `
      : "";

    // Mobile buff list: original order, one row per buff.
    const mobileBuffsHtml = buffs.length
      ? `
        <div class="deck-buff-list-mobile">
          ${buffs.map(makeBuff).join("")}
        </div>
      `
      : "";

    const buffsHtml = buffs.length
      ? `
        ${desktopBuffsHtml}
        ${mobileBuffsHtml}
      `
      : `<div class="deck-empty">No buffs listed</div>`;

    return `
      <div class="deck-group${isChecked ? "" : " is-unchecked"}"
           data-group-id="${gid}">

        <div class="deck-group-title">
          <div class="deck-group-label">

            <button type="button"
                    class="deck-group-icon-toggle"
                    data-group-id="${gid}"
                    aria-label="Toggle ${escDeck(group.groupName || "group")}"
                    aria-pressed="${isChecked}">
              ${headerIconHtml}
            </button>

            <span class="deck-group-name">
              ${escDeck(group.groupName || "Unnamed group")}
            </span>
          </div>

          <div class="deck-group-counter"
               aria-label="${escDeck(group.groupName || "Group")} level counter">

            <button type="button"
                    class="deck-counter-btn"
                    data-action="dec"
                    data-group-id="${gid}"
                    aria-label="Decrease"
                    ${!isChecked ? "disabled" : ""}>
              −
            </button>

            <span class="deck-counter-val">${count}</span>

            <button type="button"
                    class="deck-counter-btn"
                    data-action="inc"
                    data-group-id="${gid}"
                    aria-label="Increase"
                    ${count >= 7 ? "disabled" : ""}>
              +
            </button>
          </div>
        </div>

        <div class="deck-group-body">
          <div class="deck-cards">
            ${cardsHtml || '<div class="deck-empty">No required cards</div>'}
          </div>

          <div class="deck-buffs">
            <div class="deck-buff-title">Chain Reaction Attributes</div>
            ${buffsHtml}
          </div>
        </div>
      </div>
    `;
  }

  // Adjust desktop buff columns to fit their content.
  function adjustBuffColumns(list) {
    const lists = list
      ? [list]
      : [...deckGroupsEl.querySelectorAll(".deck-buff-list-desktop")];

    const specialBuffName = stat =>
      /^All\s+.+\s+PvP\s+DMG\s+Reduction$/i.test(stat.trim()) ||
      /^All\s+PvP\s+DMG\s+Bonus\s+Against\s+.+$/i.test(stat.trim());

    lists.forEach(currentList => {
      const columns = [
        ...currentList.querySelectorAll(":scope > .deck-buff-column")
      ];

      currentList.style.width =
        columns.length === 1 ? "50%" : "100%";

      if (columns.length === 1) {
        currentList.style.gridTemplateColumns = "minmax(0,1fr)";
        return;
      }

      if (columns.length !== 2) return;

      const styles = getComputedStyle(currentList);
      const gap = parseFloat(styles.columnGap) || 0;

      const available = Math.max(
        0,
        currentList.clientWidth - gap
      );

      const required = columns.map(column => {
        let widest = 0;

        column.querySelectorAll(".deck-buff").forEach(buff => {
          const stat =
            buff.querySelector(".deck-buff-stat")?.textContent || "";

          if (!specialBuffName(stat)) return;

          const probe = buff.cloneNode(true);

          probe.style.cssText +=
            ";position:fixed;left:-10000px;top:0;" +
            "display:flex;width:max-content;max-width:none;" +
            "white-space:nowrap;box-sizing:border-box;";

          probe.querySelectorAll(
            ".deck-buff-stat,.deck-buff-value"
          ).forEach(part => {
            part.style.cssText +=
              ";white-space:nowrap;overflow-wrap:normal;" +
              "word-break:normal;flex:0 0 auto;";
          });

          document.body.appendChild(probe);

          widest = Math.max(
            widest,
            probe.getBoundingClientRect().width
          );

          probe.remove();
        });

        return widest;
      });

      const special = required.map(width => width > 0);

      if (!special[0] && !special[1]) {
        currentList.style.gridTemplateColumns =
          "minmax(0,1fr) minmax(0,1fr)";
        return;
      }

      let widths;

      if (special[0] && special[1]) {
        const totalReq = required[0] + required[1];

        if (totalReq > available && available > 0) {
          widths = [
            available * (required[0] / totalReq),
            available * (required[1] / totalReq)
          ];
        } else {
          widths = [required[0], required[1]];
        }
      } else if (special[0]) {
        const col0 = Math.min(required[0], available);

        widths = [
          col0,
          Math.max(0, available - col0)
        ];
      } else {
        const col1 = Math.min(required[1], available);

        widths = [
          Math.max(0, available - col1),
          col1
        ];
      }

      currentList.style.gridTemplateColumns =
        `${Math.floor(widths[0])}px ${Math.floor(widths[1])}px`;
    });
  }

  // Display the selected deck.
  function draw() {
    const deck = deckData[Number(select.value)] || deckData[0];

    if (!deck) {
      statusEl.textContent = "No decks available.";
      deckGroupsEl.innerHTML = "";
      return;
    }

    const groups = Array.isArray(deck.groups)
      ? deck.groups
      : Array.isArray(deck.groupList)
        ? deck.groupList
        : [];

    statusEl.textContent =
      `${deck.deckName || deck.deckId || "Deck"} · ` +
      `${groups.length} Chain Reactions · ${cardData.length} cards available`;

    deckGroupsEl.innerHTML = groups.map(renderGroup).join("");

    requestAnimationFrame(() => {
      deckGroupsEl.querySelectorAll(".deck-buff-list-desktop").forEach(list => {
        adjustBuffColumns(list);
        buffResizeObserver.observe(list);
      });
    });
  }

  // Watch desktop buff lists when their size changes.
  const buffResizeObserver = new ResizeObserver(entries => {
    entries.forEach(entry => {
      adjustBuffColumns(entry.target);
    });
  });

  window.addEventListener("resize", () => {
    deckGroupsEl.querySelectorAll(".deck-buff-list-desktop").forEach(
      adjustBuffColumns
    );
  });

  // Populate the deck dropdown.
  if (!Array.isArray(deckData) || deckData.length === 0) {
    statusEl.textContent = "No decks available. Check deck-list.js and its imports.";
    select.innerHTML = "";
    deckGroupsEl.innerHTML = "";
    console.error("Decks: No registered deck databases were found.");
    return;
  }

  select.innerHTML = deckData.map((deck, i) =>
    `<option value="${i}">${
      escDeck(deck.deckName || deck.deckId || `Deck ${i + 1}`)
    }</option>`
  ).join("");

  select.addEventListener("change", draw);

  draw();
})();
