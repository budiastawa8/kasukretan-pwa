/* Deteksi HP awal (termasuk Chrome "Situs desktop" di LAN/IP) sebelum React. */
(function () {
  try {
    var shortSide = Math.min(screen.width || 0, screen.height || 0);
    var coarse = window.matchMedia("(pointer: coarse)").matches;
    var mqPhone = window.matchMedia("(max-width: 767px)").matches;
    var uaMobile =
      (navigator.userAgentData && navigator.userAgentData.mobile === true) ||
      /Android.+Mobile|iPhone|iPod/i.test(navigator.userAgent);
    var phone = mqPhone || (shortSide > 0 && shortSide <= 767 && (coarse || uaMobile));
    var tablet =
      !phone &&
      ((window.matchMedia("(min-width: 768px) and (max-width: 1023px)").matches) ||
        (shortSide > 767 && shortSide <= 1023 && (coarse || uaMobile)));
    document.documentElement.dataset.client = phone ? "phone" : tablet ? "tablet" : "desktop";
  } catch (e) {}
})();
