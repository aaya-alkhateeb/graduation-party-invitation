function activateFallback(image) {
  if (image.dataset.fallbackActivated === "true") return;

  const fallbackSource = image.getAttribute("src");
  const picture = image.closest("picture");
  if (!fallbackSource || !picture) return;

  image.dataset.fallbackActivated = "true";
  picture.querySelectorAll("source").forEach((source) => source.remove());
  image.removeAttribute("srcset");
  image.src = fallbackSource;
}

export function initMediaFallbacks() {
  document.querySelectorAll("picture > img[data-media-fallback]").forEach((image) => {
    image.addEventListener("error", () => activateFallback(image));

    // A cached AVIF/WebP failure can finish before the module initializes.
    if (image.complete && image.naturalWidth === 0) activateFallback(image);
  });
}
