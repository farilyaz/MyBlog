(function () {
  var root = document.querySelector("[data-views]");
  if (!root) return;

  var totalValue = root.querySelector("[data-views-total]");
  var format = new Intl.NumberFormat("en-US");

  function render(data) {
    if (!data || typeof data.total !== "number" || !totalValue) return;
    totalValue.textContent = format.format(data.total);
    root.hidden = false;
  }

  function load() {
    if (document.visibilityState === "hidden") return;
    fetch("/api/views", { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("views request failed");
        return response.json();
      })
      .then(render)
      .catch(function () {
        // Leave the counter hidden if the data is unavailable.
      });
  }

  load();
  setInterval(load, 60000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) load();
  });
})();
