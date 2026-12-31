(function () {
  var root = document.querySelector("[data-views]");
  if (!root) return;

  var totalValue = root.querySelector("[data-views-total]");
  var liveWrap = root.querySelector("[data-views-live-wrap]");
  var liveValue = root.querySelector("[data-views-live]");
  var liveLabel = root.querySelector("[data-views-live-label]");
  var format = new Intl.NumberFormat("en-US");

  function render(data) {
    if (!data) return;
    var shown = false;

    if (typeof data.total === "number" && totalValue) {
      totalValue.textContent = format.format(data.total);
      shown = true;
    }

    if (typeof data.live === "number" && liveValue && liveWrap) {
      liveValue.textContent = format.format(data.live);
      if (liveLabel && data.liveLabel) liveLabel.textContent = data.liveLabel;
      liveWrap.hidden = false;
      shown = true;
    }

    if (shown) root.hidden = false;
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
  setInterval(load, 30000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) load();
  });
})();
