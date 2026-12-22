import { DECKS } from "./decks/deck-list.js";

(function () {
  // Read all registered deck databases.
  const deckData = DECKS.flat();

  // Find the Planner HTML elements.
  const selectionEl = document.getElementById("statFinderSelection");
  const resultsEl = document.getElementById("statFinderResults");

  if (!selectionEl || !resultsEl) {
    console.error("Stat Finder: Required HTML elements are missing.");
    return;
  }

  // Get the stat name from a buff.
  function getStatName(buff) {
    return String(buff.stat ?? buff.name ?? "").trim();
  }

  // Collect all unique stats from every registered deck.
  const availableStats = [
    ...new Set(
      deckData.flatMap(deck =>
        (Array.isArray(deck.groups) ? deck.groups : [])
          .flatMap(group =>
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

  // Create the four priority selection controls.
  function renderSelection() {
    selectionEl.innerHTML = `
      <div class="stat-finder-selection">
        ${[1, 2, 3, 4].map(priority => `
          <div class="field">
            <label for="statPriority${priority}">
              Priority ${priority}
            </label>
            <select id="statPriority${priority}"
                    class="stat-priority-select">
              <option value="">${priority === 1 ? "Select a stat" : "Optional"}</option>
              ${availableStats.map(stat => `
                <option value="${escapeHTML(stat)}">
                  ${escapeHTML(stat)}
                </option>
              `).join("")}
            </select>
          </div>
        `).join("")}
      </div>
    `;

    selectionEl.querySelectorAll(".stat-priority-select")
      .forEach(select => {
        select.addEventListener("change", updateResults);
      });
  }

  // Read the selected stats in priority order.
  function getSelectedStats() {
    return [1, 2, 3, 4]
      .map(priority =>
        document.getElementById(`statPriority${priority}`).value
      )
      .filter(Boolean);
  }

  // Find the buffs belonging to a group.
  function getGroupStats(group) {
    const buffs = Array.isArray(group.buffs) ? group.buffs : [];

    return new Set(
      buffs.map(getStatName).filter(Boolean)
    );
  }

  // Compare matching stats by priority.
  function comparePriority(a, b) {
    for (let i = 0; i < a.priorityMatches.length; i++) {
      if (a.priorityMatches[i] !== b.priorityMatches[i]) {
        return a.priorityMatches[i] - b.priorityMatches[i];
      }
    }

    return 0;
  }

  // Find and display matching deck groups.
  function updateResults() {
    const selectedStats = getSelectedStats();

    // Prevent duplicate selections.
    const uniqueStats = new Set(selectedStats);

    if (uniqueStats.size !== selectedStats.length) {
      resultsEl.innerHTML = `
        <p class="deck-empty">Please select each stat only once.</p>
      `;
      return;
    }

    // Update dropdown options to prevent duplicate choices.
    selectionEl.querySelectorAll(".stat-priority-select")
      .forEach(select => {
        const selectedElsewhere = new Set(
          [...selectionEl.querySelectorAll(".stat-priority-select")]
            .filter(other => other !== select)
            .map(other => other.value)
            .filter(Boolean)
        );

        [...select.options].forEach(option => {
          if (!option.value) return;

          option.disabled = selectedElsewhere.has(option.value);
        });
      });

    if (selectedStats.length === 0) {
      resultsEl.innerHTML = `
        <p class="deck-empty">
          Select at least one stat to find matching deck groups.
        </p>
      `;
      return;
    }

    const matches = [];

    // Search every group in every deck.
    deckData.forEach(deck => {
      const groups = Array.isArray(deck.groups)
        ? deck.groups
        : Array.isArray(deck.groupList)
          ? deck.groupList
          : [];

      groups.forEach(group => {
        const groupStats = getGroupStats(group);

        const priorityMatches = selectedStats
          .map((stat, index) =>
            groupStats.has(stat) ? index : -1
          )
          .filter(index => index !== -1);

        if (priorityMatches.length === 0) return;

        matches.push({
          deckName: deck.deckName || deck.deckId || "Unnamed deck",
          groupName: group.groupName || "Unnamed group",
          matchedStats: selectedStats.filter(stat =>
            groupStats.has(stat)
          ),
          priorityMatches,
          matchCount: priorityMatches.length
        });
      });
    });

    // Sort into categories by number of matching stats.
    const categories = [];

    for (let count = selectedStats.length; count >= 1; count--) {
      const categoryMatches = matches
        .filter(match => match.matchCount === count)
        .sort(comparePriority);

      if (categoryMatches.length > 0) {
        categories.push({
          title: count === selectedStats.length
            ? "Has all"
            : `Has ${count}`,
          matches: categoryMatches
        });
      }
    }

    if (categories.length === 0) {
      resultsEl.innerHTML = `
        <p class="deck-empty">No matching deck groups found.</p>
      `;
      return;
    }

    // Render the results.
    resultsEl.innerHTML = categories.map(category => `
      <section class="stat-finder-category">
        <h3>${category.title}</h3>

        <div class="stat-finder-matches">
          ${category.matches.map(match => `
            <div class="stat-finder-match">
              <div class="stat-finder-match-title">
                <strong>${escapeHTML(match.deckName)}</strong>
                <span>${escapeHTML(match.groupName)}</span>
              </div>

              <div class="stat-finder-match-stats">
                ${match.matchedStats.map(stat => `
                  <span>${escapeHTML(stat)}</span>
                `).join("")}
              </div>
            </div>
          `).join("")}
        </div>
      </section>
    `).join("");
  }

  // Initialize the Stat Finder.
  renderSelection();
  updateResults();

})();
