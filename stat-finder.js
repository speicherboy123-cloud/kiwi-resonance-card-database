
import { DECKS } from "./decks/deck-list.js";

const STATE_KEY = "card_db_deck_state_v1";

const selectionEl = document.getElementById("statFinderSelection");
const resultsEl = document.getElementById("statFinderResults");
const plannerTab = document.getElementById("statFinderTab");

if (!selectionEl || !resultsEl || !plannerTab) {
  console.error("Planner: Required HTML elements are missing.");
} else {
  const deckData = DECKS.flat();

  let selectedGoal = "";
  let selectedTarget = "";
  let selectedChoice = "";

  function readDeckState() {
    try {
      return JSON.parse(localStorage.getItem(STATE_KEY) || "{}") || {};
    } catch {
      return {};
    }
  }

  function getGroupState(group) {
    const deckState = readDeckState();
    const groupKey = group.groupId || group.groupName || "";
    const savedState = deckState[groupKey] || {};

    const isActivated = !!savedState.checked;

    const count = isActivated
      ? Math.max(0, Math.min(7, Number(savedState.count) || 0))
      : 0;

    return { isActivated, count };
  }

  function getStatName(buff) {
    return buff.stat ?? buff.name ?? "";
  }

  function getBuffValue(buff) {
    return buff.value ?? "";
  }

  function formatNumber(value) {
    return Number(value.toFixed(2)).toString();
  }

  function getNumericValue(value) {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : 0;
    }

    if (typeof value === "string") {
      const match = value.match(/^[+-]?\d+(?:\.\d+)?/);

      if (match) {
        const number = Number(match[0]);
        return Number.isFinite(number) ? number : 0;
      }
    }

    return 0;
  }

  function getValueSuffix(value) {
    if (typeof value === "string") {
      return value.replace(/^[+-]?\d+(?:\.\d+)?/, "");
    }

    return "";
  }

  function getScaledValue(value, count) {
    const multiplier = 1 + count;

    if (typeof value === "number" && Number.isFinite(value)) {
      return formatNumber(value * multiplier);
    }

    if (typeof value === "string") {
      const match = value.match(/^([+-]?\d+(?:\.\d+)?)(.*)$/);

      if (match) {
        const number = Number(match[1]);
        const suffix = match[2];

        if (Number.isFinite(number)) {
          return `${formatNumber(number * multiplier)}${suffix}`;
        }
      }
    }

    return value;
  }

  function getAllGroups() {
    const groups = [];

    deckData.forEach(deck => {
      (deck.groups || []).forEach(group => {
        groups.push({
          deckName: deck.deckName,
          group
        });
      });
    });

    return groups;
  }

  function getAvailableStats() {
    const stats = new Set();

    getAllGroups().forEach(({ group }) => {
      (group.buffs || []).forEach(buff => {
        const stat = getStatName(buff);

        if (stat) stats.add(stat);
      });
    });

    return [...stats].sort((a, b) => a.localeCompare(b));
  }

  function getAvailableDecks() {
    return deckData.map(deck => deck.deckName);
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
  }

  function createDropdown(labelText, options, value, onChange, disabled = false) {
    const wrapper = createElement("label", "stat-finder-control");
    const label = createElement("span", "stat-finder-label", labelText);
    const select = document.createElement("select");

    select.disabled = disabled;

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = `Select ${labelText.toLowerCase()}`;
    select.appendChild(placeholder);

    options.forEach(option => {
      const optionEl = document.createElement("option");
      optionEl.value = option;
      optionEl.textContent = option;
      select.appendChild(optionEl);
    });

    select.value = value || "";
    select.addEventListener("change", () => onChange(select.value));

    wrapper.append(label, select);

    return wrapper;
  }

  function renderSelection() {
    selectionEl.replaceChildren();

    const goalDropdown = createDropdown(
      "Goal",
      ["Activate", "Max out"],
      selectedGoal,
      value => {
        selectedGoal = value;
        updateResults();
      }
    );

    const targetDropdown = createDropdown(
      "Target",
      ["Stat", "Deck"],
      selectedTarget,
      value => {
        selectedTarget = value;
        selectedChoice = "";
        renderSelection();
        updateResults();
      }
    );

    const choices = selectedTarget === "Stat"
      ? getAvailableStats()
      : selectedTarget === "Deck"
        ? getAvailableDecks()
        : [];

    const selectionDropdown = createDropdown(
      "Selection",
      choices,
      selectedChoice,
      value => {
        selectedChoice = value;
        updateResults();
      },
      !selectedTarget
    );

    selectionEl.append(
      goalDropdown,
      targetDropdown,
      selectionDropdown
    );
  }

  function getMatchingGroups() {
    if (!selectedGoal || !selectedTarget || !selectedChoice) {
      return [];
    }

    let matches = getAllGroups();

    if (selectedTarget === "Stat") {
      matches = matches.filter(({ group }) =>
        (group.buffs || []).some(
          buff => getStatName(buff) === selectedChoice
        )
      );
    }

    if (selectedTarget === "Deck") {
      matches = matches.filter(
        ({ deckName }) => deckName === selectedChoice
      );
    }

    matches = matches.map(item => ({
      ...item,
      state: getGroupState(item.group)
    }));

    // Activate → Deck: show only inactive groups.
    // Activate → Stat is handled separately so totals can include
    // both activated and inactive groups.
    if (selectedGoal === "Activate" && selectedTarget === "Deck") {
      matches = matches.filter(
        item => !item.state.isActivated
      );
    }

    if (selectedGoal === "Max out") {
      matches.sort(
        (a, b) => a.state.count - b.state.count
      );
    }

    return matches;
  }

  function renderBuffs(group, count) {
    const buffsEl = createElement("div", "stat-finder-match-buffs");

    let buffs = group.buffs || [];

    if (selectedTarget === "Stat") {
      buffs = buffs.filter(
        buff => getStatName(buff) === selectedChoice
      );
    }

    buffs.forEach(buff => {
      const buffEl = createElement("div", "stat-finder-buff");

      const statEl = createElement(
        "span",
        "stat-finder-buff-stat",
        getStatName(buff)
      );

      const scaledValue = getScaledValue(
        getBuffValue(buff),
        count
      );

      const valueEl = createElement(
        "span",
        "stat-finder-buff-value",
        String(scaledValue)
      );

      buffEl.append(statEl, valueEl);
      buffsEl.appendChild(buffEl);
    });

    return buffsEl;
  }

  function renderGroup(item) {
    const { deckName, group, state } = item;

    const card = createElement("article", "stat-finder-match");

    const heading = createElement(
      "div",
      "stat-finder-match-title",
      group.groupName || "Unnamed group"
    );

    const deck = createElement(
      "div",
      "stat-finder-match-deck",
      deckName
    );

    const status = createElement(
      "div",
      "stat-finder-match-status",
      state.isActivated
        ? `Activated · Level ${state.count}`
        : "Not activated · Level 0"
    );

    const buffs = renderBuffs(group, state.count);

    card.append(heading, deck, status, buffs);

    return card;
  }

  function renderStatSummary(matches) {
    let currentTotal = 0;
    let potentialTotal = 0;
    let maximumTotal = 0;
    let suffix = "";

    matches.forEach(({ group, state }) => {
      (group.buffs || []).forEach(buff => {
        if (getStatName(buff) !== selectedChoice) return;

        const value = getBuffValue(buff);
        const baseValue = getNumericValue(value);

        suffix = getValueSuffix(value);

        const currentContribution = baseValue * (1 + state.count);

        // Current total includes activated groups only.
        if (state.isActivated) {
          currentTotal += currentContribution;
        }

        // Potential total includes all groups at their current levels.
        potentialTotal += currentContribution;

        // Maximum total assumes every group is at level 7.
        maximumTotal += baseValue * 8;
      });
    });

    const summary = createElement("div", "stat-finder-summary");

    const summaryHeading = createElement(
      "h3",
      "stat-finder-results-heading",
      `${selectedChoice} – ${
        selectedGoal === "Activate"
          ? "Activation overview"
          : "Maximum progress"
      }`
    );

    const totals = createElement("div", "stat-finder-totals");

    const firstTotal = createElement("div", "stat-finder-total");
    firstTotal.append(
      createElement("span", "", "Current total"),
      createElement(
        "strong",
        "",
        `${formatNumber(currentTotal)}${suffix}`
      )
    );

    const secondLabel = selectedGoal === "Activate"
      ? "Potential total"
      : "Maximum total";

    const secondValue = selectedGoal === "Activate"
      ? potentialTotal
      : maximumTotal;

    const secondTotal = createElement("div", "stat-finder-total");
    secondTotal.append(
      createElement("span", "", secondLabel),
      createElement(
        "strong",
        "",
        `${formatNumber(secondValue)}${suffix}`
      )
    );

    totals.append(firstTotal, secondTotal);
    summary.append(summaryHeading, totals);

    resultsEl.appendChild(summary);
  }

  function renderGroupList(matches, headingText) {
    const heading = createElement(
      "h3",
      "stat-finder-results-heading",
      headingText
    );

    if (!matches.length) {
      resultsEl.append(
        heading,
        createElement(
          "p",
          "stat-finder-empty",
          "No matching groups found."
        )
      );
      return;
    }

    const list = createElement("div", "stat-finder-results-list");

    matches.forEach(item => {
      list.appendChild(renderGroup(item));
    });

    resultsEl.append(heading, list);
  }

  function updateResults() {
    resultsEl.replaceChildren();

    if (!selectedGoal || !selectedTarget || !selectedChoice) {
      return;
    }

    const matches = getMatchingGroups();

    if (selectedTarget === "Stat") {
      // Both stat goals display totals.
      renderStatSummary(matches);

      if (selectedGoal === "Activate") {
        const inactiveGroups = matches.filter(
          item => !item.state.isActivated
        );

        renderGroupList(
          inactiveGroups,
          "Groups available to activate"
        );
      } else {
        renderGroupList(
          matches,
          "Contributing groups"
        );
      }

      return;
    }

    // Existing Deck target behavior.
    if (!matches.length) {
      resultsEl.appendChild(
        createElement(
          "p",
          "stat-finder-empty",
          "No matching groups found."
        )
      );
      return;
    }

    const heading = createElement(
      "h3",
      "stat-finder-results-heading",
      `${matches.length} matching group${matches.length === 1 ? "" : "s"}`
    );

    const list = createElement("div", "stat-finder-results-list");

    matches.forEach(item => {
      list.appendChild(renderGroup(item));
    });

    resultsEl.append(heading, list);
  }

  renderSelection();

  plannerTab.addEventListener("click", updateResults);
}
