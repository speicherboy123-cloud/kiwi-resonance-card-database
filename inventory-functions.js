
(function () {
  const STORAGE_KEY = "kiwi_resonance_inventory_v1";

  const $ = id => document.getElementById(id);

  const cardData = Array.isArray(window.CARD_DB)
    ? window.CARD_DB
    : [];

  const inventoryTab = $("inventoryTab");
  const inventoryPanel = $("inventoryPanel");
  const cardsPanel = $("cardsPanel");
  const decksPanel = $("decksPanel");
  const statFinderPanel = $("statFinderPanel");

  const cardsContainer = $("inventoryCards");
  const summary = $("inventorySummary");

  if (!cardData.length || !inventoryTab || !inventoryPanel ||
      !cardsContainer || !summary) {
    console.error("Inventory: Required data or HTML elements are missing.");
    return;
  }

  let currentView = "all";
  let gridColumns = 6;
  let quantities = loadInventory();

  function loadInventory() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return saved && typeof saved === "object" ? saved : {};
    } catch (error) {
      console.error("Inventory: Could not load saved quantities.", error);
      return {};
    }
  }

  function saveInventory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(quantities));
    } catch (error) {
      console.error("Inventory: Could not save quantities.", error);
    }
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function getQuantity(card) {
    return Math.max(0, Number(quantities[card.id]) || 0);
  }

  function getOrderedCards() {
    const ordered = [];

    // UR: Case cards first, followed by Varm cards.
    const urSections = ["UR 3", "UR 2", "UR 1"];

    urSections.forEach(section => {
      ordered.push(
        ...cardData
          .filter(card =>
            card.rarity === "UR" &&
            card.section === section &&
            card.cardClass === "Case"
          )
          .reverse()
      );
    });

    urSections.forEach(section => {
      ordered.push(
        ...cardData
          .filter(card =>
            card.rarity === "UR" &&
            card.section === section &&
            card.cardClass === "Varm"
          )
          .reverse()
      );
    });

    // SSR Case groups.
    const ssrCaseSections = [
      "Limited SSR 2",
      "Limited SSR 1",
      "Standard SSR"
    ];

    ssrCaseSections.forEach(section => {
      ordered.push(
        ...cardData
          .filter(card =>
            card.rarity === "SSR" &&
            card.section === section &&
            card.cardClass === "Case"
          )
          .reverse()
      );
    });

    // SSR Varm groups.
    ssrCaseSections.forEach(section => {
      ordered.push(
        ...cardData
          .filter(card =>
            card.rarity === "SSR" &&
            card.section === section &&
            card.cardClass === "Varm"
          )
          .reverse()
      );
    });

    // Special SSR groups.
    [
      "Ethereal Pal",
      "Shooting the Breeze",
      "Sweetheart Party"
    ].forEach(section => {
      ordered.push(
        ...cardData
          .filter(card =>
            card.rarity === "SSR" &&
            card.section === section
          )
          .reverse()
      );
    });

    // SR: Case followed by Varm.
    ["Case", "Varm"].forEach(cardClass => {
      ordered.push(
        ...cardData
          .filter(card =>
            card.rarity === "SR" &&
            card.cardClass === cardClass
          )
          .reverse()
      );
    });

    // R: Case followed by Varm.
    ["Case", "Varm"].forEach(cardClass => {
      ordered.push(
        ...cardData
          .filter(card =>
            card.rarity === "R" &&
            card.cardClass === cardClass
          )
          .reverse()
      );
    });

    return ordered;
  }

  function renderCard(card) {
    const quantity = getQuantity(card);

    const image = card.icon
      ? `<img
           class="inventory-card-image"
           src="${esc(card.icon)}"
           alt=""
           loading="lazy"
           onerror="this.style.display='none'"
         >`
      : `<div class="inventory-image-placeholder">No image</div>`;

    return `
      <article class="inventory-card">
        <div class="inventory-card-art">
          ${image}
        </div>

        <div class="inventory-card-name">
          ${esc(card.name)}
          ${card.altName
            ? `<span class="inventory-alt-name">${esc(card.altName)}</span>`
            : ""}
        </div>

        <label class="inventory-quantity-label">
          Quantity
          <input
            class="inventory-quantity"
            type="number"
            min="0"
            step="1"
            inputmode="numeric"
            data-card-id="${esc(card.id)}"
            value="${quantity}"
            aria-label="Quantity owned: ${esc(card.name)}"
          >
        </label>
      </article>
    `;
  }

  function render() {
    const orderedCards = getOrderedCards();

    const ownedCount = orderedCards.filter(
      card => getQuantity(card) > 0
    ).length;

    const totalCopies = orderedCards.reduce(
      (total, card) => total + getQuantity(card),
      0
    );

    summary.textContent =
      `${ownedCount} of ${orderedCards.length} cards owned · ` +
      `${totalCopies} total copies`;

    const visibleCards = currentView === "owned"
      ? orderedCards.filter(card => getQuantity(card) > 0)
      : orderedCards;

    cardsContainer.style.setProperty(
      "--inventory-columns",
      gridColumns
    );

    if (!visibleCards.length) {
      cardsContainer.innerHTML =
        '<div class="inventory-empty">No cards in your inventory yet.</div>';
      return;
    }

    let html = "";

    // All UR and SSR cards in one continuous grid.
    const urSsrCards = visibleCards.filter(
      card => card.rarity === "UR" || card.rarity === "SSR"
    );

    if (urSsrCards.length) {
      html += `
        <section class="inventory-rarity-section">
          <div class="inventory-card-grid">
            ${urSsrCards.map(renderCard).join("")}
          </div>
        </section>
      `;
    }

    // SR and R retain their rarity and class headings.
    ["SR", "R"].forEach(rarity => {
      const rarityCards = visibleCards.filter(
        card => card.rarity === rarity
      );

      if (!rarityCards.length) return;

      html += `
        <section class="inventory-rarity-section">
          <h3 class="inventory-rarity-heading">${esc(rarity)}</h3>

          <h4 class="inventory-class-heading">Case</h4>
          <div class="inventory-card-grid">
            ${rarityCards
              .filter(card => card.cardClass === "Case")
              .map(renderCard).join("")}
          </div>

          <h4 class="inventory-class-heading">Varm</h4>
          <div class="inventory-card-grid">
            ${rarityCards
              .filter(card => card.cardClass === "Varm")
              .map(renderCard).join("")}
          </div>
        </section>
      `;
    });

    cardsContainer.innerHTML = html;

    cardsContainer.querySelectorAll(".inventory-quantity")
      .forEach(input => {
        input.addEventListener("change", () => {
          const id = input.dataset.cardId;
          const value = Math.max(
            0,
            Math.floor(Number(input.value) || 0)
          );

          quantities[id] = value;
          input.value = value;

          saveInventory();
          render();
        });
      });
  }

  function showInventory() {
    if (cardsPanel) cardsPanel.hidden = true;
    if (decksPanel) decksPanel.hidden = true;
    if (statFinderPanel) statFinderPanel.hidden = true;

    inventoryPanel.hidden = false;

    $("cardsTab").setAttribute("aria-selected", "false");
    $("decksTab").setAttribute("aria-selected", "false");
    $("statFinderTab").setAttribute("aria-selected", "false");
    inventoryTab.setAttribute("aria-selected", "true");

    render();
  }

  inventoryTab.addEventListener("click", showInventory);

  // Hide Inventory when switching back to the existing tabs.
  ["cardsTab", "decksTab", "statFinderTab"].forEach(id => {
    const tab = $(id);

    if (tab) {
      tab.addEventListener("click", () => {
        inventoryPanel.hidden = true;
        inventoryTab.setAttribute("aria-selected", "false");
      });
    }
  });

  $("inventoryAll").addEventListener("click", () => {
    currentView = "all";
    $("inventoryAll").classList.add("active");
    $("inventoryOwned").classList.remove("active");
    render();
  });

  $("inventoryOwned").addEventListener("click", () => {
    currentView = "owned";
    $("inventoryOwned").classList.add("active");
    $("inventoryAll").classList.remove("active");
    render();
  });

  $("inventoryColumns").addEventListener("input", event => {
    gridColumns = Number(event.target.value);
    $("inventoryColumnValue").textContent = gridColumns;

    cardsContainer.style.setProperty(
      "--inventory-columns",
      gridColumns
    );
  });

  render();
})();
