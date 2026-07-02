(function () {
  const rack = document.getElementById("rack");

  const arrowSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;

  MOCKUPS.forEach((mockup) => {
    const card = document.createElement("a");
    card.className = "card";
    card.href = `editor.html?mockup=${encodeURIComponent(mockup.id)}`;
    card.innerHTML = `
      <span class="hanger-hook" aria-hidden="true"></span>
      <div class="thumb-wrap">
        <img src="${mockup.thumb}" alt="${mockup.name} preview" loading="lazy" />
      </div>
      <div class="card-body">
        <h3>${mockup.name}</h3>
        <p>${mockup.description}</p>
        <span class="cta">Customize this jersey ${arrowSvg}</span>
      </div>
    `;
    card.addEventListener("click", (e) => {
      e.preventDefault();
      document.body.classList.add("fade-out");
      setTimeout(() => { window.location.href = card.href; }, 260);
    });
    rack.appendChild(card);
  });
})();
