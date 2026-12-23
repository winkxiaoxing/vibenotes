// The handbook is a byte-for-byte copy of the supplied standalone publication.
// Keep its styles, navigation, diagrams and search isolated from the editor.
const handbook = (() => {
  const frame = () => document.getElementById("vnHandbook");
  const inLibrary = () => state.view === "standards";
  function syncTheme() {
    frame()?.contentDocument?.body?.classList.toggle(
      "dark",
      state.theme === "dark",
    );
  }
  function search() {
    const viewer = frame()?.contentWindow;
    if (!viewer?.openSearch) return;
    viewer.focus();
    viewer.openSearch();
  }
  function headerState() {
    const button = $("#searchtop");
    button.onclick = inLibrary() ? search : openSearch;
    if (inLibrary()) {
      button.querySelector("span").textContent = "搜索规范";
      syncTheme();
    } else if (
      new URLSearchParams(location.search).get("view") === "standards"
    ) {
      history.replaceState(null, "", location.pathname);
    }
  }
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        inLibrary() &&
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !$("#modalroot").childElementCount
      ) {
        event.preventDefault();
        event.stopPropagation();
        search();
      }
    },
    true,
  );
  function show() {
    if (frame()) return;
    const element = document.createElement("iframe");
    element.id = "vnHandbook";
    element.title = "文档规范库";
    element.style.cssText =
      "display:block;border:0;width:100%;height:100%;min-width:0;visibility:hidden";
    element.addEventListener("load", () => {
      if (!element.isConnected) return;
      const viewer = element.contentWindow;
      const doc = element.contentDocument;
      const style = doc.createElement("style");
      style.textContent = `
        html,body,.app,.shell,main.workspace{display:block!important;width:100%;height:100%;min-width:0!important}
        .app>.top,.shell>.sidebar,.shell>.side-resize,.app>.statusbar{display:none!important}
      `;
      doc.head.append(style);
      syncTheme();
      // In-frame navigation owns Back/Forward. Reflect only its validated
      // section on the address bar, so a reload or copied URL opens it again.
      function publishSection() {
        if (element.isConnected && inLibrary())
          history.replaceState(
            null,
            "",
            location.pathname + "?view=standards" + viewer.location.hash,
          );
      }
      const select = viewer.navigate;
      viewer.navigate = (...args) => {
        select(...args);
        publishSection();
      };
      viewer.dispatchEvent(new viewer.Event("resize"));
      viewer.navigate(viewer.location.hash.slice(1) || "overview", true);
      element.style.visibility = "visible";
    });
    element.src =
      "/standards.html" +
      (new URLSearchParams(location.search).get("view") === "standards"
        ? location.hash
        : "");
    $("#main").replaceChildren(element);
  }
  return { show, headerState };
})();
