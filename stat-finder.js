import { DECKS } from "./decks/deck-list.js";

(function () {
  // Read all registered deck databases.
  const deckData = DECKS.flat();

  // Find Planner HTML elements.
  const selectionEl = document.getElementById("statFinderSelection");
  const resultsEl = document.getElementById("statFinderResults");

  if (!selectionEl || !resultsEl) {
    console.error("Stat Finder: Required HTML elements are missing.");
    return;
  }

  // Get the groups belonging to a deck.
  function getGroups(deck) {
    return Array.isArray(deck.groups)
      ? deck.groups
      : Array.isArray(deck.groupList)
        ? deck.groupList
        : [];
  }

  // Get the stat name from a buff.
  function getStatName(buff) {
    return String(buff.stat ?? buff.name ?? "").trim();
  }

  // Get all unique available stats.
  const availableStats = [
    ...new Set(
      deckData.flatMap(deck =>
        getGroups(deck).flatMap(group =>
          (Array.isArray(group.buffs) ? group.buffs : [])
            .map(getStatName)
            .filter(Boolean)
        )
      )
    )
  ].sort((a, b) => a.localeCompare(b));

  // Escape HTML characters.
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  // Scale a buff to its maximum level.
  // Counter 7 means the original value is multiplied by 8.
  function getMaxBuffValue(rawValue) {
    const str = String(rawValue ?? "").trim();
    const match = str.match(/^([+-]?\d+(?:\.\d+)?)(\s*%?)$/);

    if (!match) return str;

    const num = Number(match[1]) * 8;
    const decimals = (match[1].split(".")[1] || "").length;

    const formatted = decimals > 0
      ? num.toFixed(decimals)
      : String(Math.round(num));

    return `${formatted}${match[2]}`;
  }

  // Get a buff's original value.
  function getBuffValue(buff) {
    return buff.value ?? buff.amount ?? "";
  }

  // Create the three dropdowns.
  function renderSelection() {
    selectionEl.innerHTML = `
      <div class="stat-finder-selection">

        <div class="field">
          <label for="statFinderGoal">Goal</label>
          <select id="statFinderGoal">
            <option value="">Select goal</option>
            <option value="activate">Activate</option>
            <option value="maxout">Max out</option>
          </select>
        </div>

        <div class="field">
          <label for="statFinderTarget">Target</label>
          <select id="statFinderTarget" disabled>
            <option value="">Select target</option>
            <option value="stat">Stat</option>
            <option value="deck">Deck</option>
          </select>
        </div>

        <div class="field">
          <label for="statFinderChoice">Selection</label>
          <select id="statFinderChoice" disabled>
            <option value="">Select an option</option>
          </select>
        </div>

      </div>
    `;

    const goalSelect = document.getElementById("statFinderGoal");
    const targetSelect = document.getElementById("statFinderTarget");
    const choiceSelect = document.getElementById("statFinderChoice");

    goalSelect.addEventListener("change", () => {
      targetSelect.disabled = !goalSelect.value;
      targetSelect.value = "";

      resetChoice();
    });

    targetSelect.addEventListener("change", () => {
      populateChoices();
      updateResults();
    });

    choiceSelect.addEventListener("change", updateResults);
  }

  // Reset the third dropdown.
  function resetChoice() {
    const choiceSelect = document.getElementById("statFinderChoice");

    choiceSelect.innerHTML =
      '<option value="">Select an option</option>';

    choiceSelect.disabled = true;

    resultsEl.innerHTML = "";
  }

  // Populate the third dropdown based on the selected target.
  function populateChoices() {
    const target = document.getElementById("statFinderTarget").value;
    const choiceSelect = document.getElementById("statFinderChoice");

    choiceSelect.innerHTML =
      '<option value="">Select an option</option>';

    let options = [];

    if (target === "stat") {
      options = availableStats.map((stat, index) => ({
        value: String(index),
        label: stat
      }));
    }

    if (target === "deck") {
      options = deckData.map((deck, index) => ({
        value: String(index),
        label: deck.deckName || deck.deckId || `Deck ${index + 1}`
      }));
    }

    choiceSelect.innerHTML += options.map(option => `
      <option value="${escapeHTML(option.value)}">
        ${escapeHTML(option.label)}
      </option>
    `).join("");

    choiceSelect.disabled = options.length === 0;

    updateResults();
  }

  // Render a matching group.
  function renderGroup(deckName, group, selectedStat, maxOut) {
    const buffs = Array.isArray(group.buffs) ? group.buffs : [];

    const displayedBuffs = selectedStat
      ? buffs.filter(buff => getStatName(buff) === selectedStat)
      : buffs;

    const buffsHTML = displayedBuffs.map(buff => {
      const stat = getStatName(buff);
      const value = getBuffValue(buff);

      return `
        <div class="stat-finder-buff">
          <span>${escapeHTML(stat)}</span>
          <span>${escapeHTML(
            maxOut ? getMaxBuffValue(value) : value
          )}</span>
        </div>
      `;
    }).join("");

    return `
      <div class="stat-finder-match">
        <div class="stat-finder-match-title">
          <strong>${escapeHTML(deckName)}</strong>
          <span>${escapeHTML(group.groupName || "Unnamed group")}</span>
        </div>

        <div class="stat-finder-match-buffs">
          ${buffsHTML || '<div class="deck-empty">No buffs listed</div>'}
        </div>
      </div>
    `;
  }

  // Update the results based on the three selections.
  function updateResults() {
    const goal = document.getElementById("statFinderGoal").value;
    const target = document.getElementById("statFinderTarget").value;
    const choice = document.getElementById("statFinderChoice").value;

    if (!goal || !target || choice === "") {
      resultsEl.innerHTML = "";
      return;
    }

    const maxOut = goal === "maxout";

    // Find groups matching the selected stat.
    if (target === "stat") {
      const selectedStat = availableStats[Number(choice)];

      if (!selectedStat) return;

      const matches = [];

      deckData.forEach(deck => {
        getGroups(deck).forEach(group => {
          const buffs = Array.isArray(group.buffs) ? group.buffs : [];

          const matchingBuffs = buffs.filter(
            buff => getStatName(buff) === selectedStat
          );

          if (matchingBuffs.length === 0) return;

          matches.push({
            deckName: deck.deckName || deck.deckId || "Unnamed deck",
            group,
            matchingBuffs
          });
        });
      });

      // For Max out, sort by the highest numerical buff value.
      if (maxOut) {
        matches.sort((a, b) => {
          const getNumber = item => {
            const value = String(
              getBuffValue(item.matchingBuffs[0])
            );

            const number = Number.parseFloat(value);

            return Number.isFinite(number) ? number : -Infinity;
          };

          return getNumber(b) - getNumber(a);
        });
      }

      if (matches.length === 0) {
        resultsEl.innerHTML =
          '<p class="deck-empty">No matching groups found.</p>';
        return;
      }

      resultsEl.innerHTML = `
        <section class="stat-finder-category">
          <h3>${maxOut ? "Maximum stat values" : "Matching groups"}</h3>

          <div class="stat-finder-matches">
            ${matches.map(match => {
              const buffsHTML = match.matchingBuffs.map(buff => `
                <div class="stat-finder-buff">
                  <span>${escapeHTML(selectedStat)}</span>
                  <span>${escapeHTML(
                    maxOut
                      ? getMaxBuffValue(getBuffValue(buff))
                      : getBuffValue(buff)
                  )}</span>
                </div>
              `).join("");

              return `
                <div class="stat-finder-match">
                  <div class="stat-finder-match-title">
                    <strong>${escapeHTML(match.deckName)}</strong>
                    <span>${escapeHTML(
                      match.group.groupName || "Unnamed group"
                    )}</span>
                  </div>
                  <div class="stat-finder-match-buffs">
                    ${buffsHTML}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </section>
      `;

      return;
    }

    // Display groups belonging to the selected deck.
    if (target === "deck") {
      const deck = deckData[Number(choice)];

      if (!deck) return;

      const groups = getGroups(deck);

      if (groups.length === 0) {
        resultsEl.innerHTML =
          '<p class="deck-empty">No groups found in this deck.</p>';
        return;
      }

      const deckName =
        deck.deckName || deck.deckId || "Unnamed deck";

      resultsEl.innerHTML = `
        <section class="stat-finder-category">
          <h3>${escapeHTML(deckName)}</h3>

          <div class="stat-finder-matches">
            ${groups.map(group =>
              renderGroup(deckName, group, null, maxOut)
            ).join("")}
          </div>
        </section>
      `;
    }
  }

  // Initialize the Stat Finder.
  renderSelection();

})();
