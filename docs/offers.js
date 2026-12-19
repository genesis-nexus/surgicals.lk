/* Dated offers.
   An element with data-offer-ends (an ISO time, e.g. 2026-12-31T23:59:59+05:30)
   is removed once that time has passed, so an offer never outlives its date.
   While an offer runs, any element with data-offer-replaced-by="<offer id>" is
   removed, so the page never shows the old price next to the offer.
   Runs before script.js, so the hero slideshow only counts the slides left. */
(function () {
  "use strict";
  var now = Date.now();

  Array.prototype.forEach.call(document.querySelectorAll("[data-offer-ends]"), function (offer) {
    var ends = Date.parse(offer.getAttribute("data-offer-ends"));
    if (isNaN(ends) || now > ends) {
      offer.remove();
      return;
    }
    if (!offer.id) return;
    Array.prototype.forEach.call(
      document.querySelectorAll('[data-offer-replaced-by="' + offer.id + '"]'),
      function (old) { old.remove(); }
    );
  });

  // Keep the hero slides numbered 1..n after any removal.
  var slides = document.querySelectorAll("#hero-slides .hero__slide");
  Array.prototype.forEach.call(slides, function (slide, i) {
    slide.setAttribute("data-slide", String(i));
    slide.setAttribute("aria-label", (i + 1) + " of " + slides.length);
  });
})();
