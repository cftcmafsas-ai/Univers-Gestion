(() => {
  "use strict";

  if (window.MGContextMenuInstalled) return;
  window.MGContextMenuInstalled = true;

  const style = document.createElement("style");
  style.id = "mg-context-menu-style";
  style.textContent = `
    .mg-context-menu{position:fixed;z-index:2147483000;min-width:220px;max-width:min(280px,calc(100vw - 20px));padding:8px;border:1px solid #00f58a;border-radius:24px;background:transparent;color:#edfff4;box-shadow:0 0 0 1px #00f58a22,0 10px 34px #00f58a28,0 0 22px #00f58a22;display:grid;gap:4px}
    .mg-context-menu[hidden]{display:none}
    .mg-context-menu button{display:flex;align-items:center;gap:10px;width:100%;min-height:40px;padding:9px 13px;border:1px solid transparent;border-radius:999px;background:transparent;color:#edfff4;text-align:left;font:600 13px/1.25 system-ui,sans-serif;cursor:pointer}
    .mg-context-menu button:hover,.mg-context-menu button:focus-visible{outline:none;border-color:#00f58a;background:rgba(0,245,138,.12);color:#baffd7}
    .mg-context-menu button[data-danger="true"]{color:#ffb8c2}
    .mg-context-menu button[data-danger="true"]:hover{border-color:#ff657c;background:rgba(255,80,110,.12)}
    .mg-context-menu .mg-context-separator{height:1px;margin:3px 7px;background:rgba(0,245,138,.28)}
    @media(prefers-reduced-motion:no-preference){.mg-context-menu{animation:mgContextIn .12s ease-out}@keyframes mgContextIn{from{opacity:0;transform:translateY(4px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}}
  `;
  document.head.append(style);

  const menu = document.createElement("div");
  menu.className = "mg-context-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", "Actions contextuelles");
  menu.hidden = true;
  document.body.append(menu);

  let lastEditable = null;
  let activeRecord = null;

  function hide() {
    menu.hidden = true;
    menu.replaceChildren();
    activeRecord = null;
  }

  function item(label, action, options = {}) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "menuitem");
    button.textContent = label;
    if (options.danger) button.dataset.danger = "true";
    button.addEventListener("click", async () => {
      hide();
      try { await action(); }
      catch (error) {
        console.error("Action du menu contextuel Ma Gestion Web", error);
        window.uiMsg?.("Cette action n’a pas pu être effectuée.");
      }
    });
    menu.append(button);
  }

  function separator() {
    const line = document.createElement("div");
    line.className = "mg-context-separator";
    line.setAttribute("role", "separator");
    menu.append(line);
  }

  function place(x, y) {
    menu.hidden = false;
    menu.style.left = "0px";
    menu.style.top = "0px";
    const rect = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, window.innerWidth - rect.width - 8)) + "px";
    menu.style.top = Math.max(8, Math.min(y, window.innerHeight - rect.height - 8)) + "px";
    menu.querySelector("button")?.focus({ preventScroll: true });
  }

  async function writeClipboard(value) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
    const helper = document.createElement("textarea");
    helper.value = value;
    helper.setAttribute("readonly", "");
    helper.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.append(helper);
    helper.select();
    const ok = document.execCommand("copy");
    helper.remove();
    if (!ok) throw new Error("Copie refusée par le navigateur");
    return true;
  }

  async function editAction(kind, field) {
    if (!field) return;
    field.focus();
    const start = typeof field.selectionStart === "number" ? field.selectionStart : 0;
    const end = typeof field.selectionEnd === "number" ? field.selectionEnd : 0;
    if (kind === "all") {
      field.select?.();
      return;
    }
    if (kind === "copy" || kind === "cut") {
      const value = start !== end ? field.value.slice(start, end) : (field.value || "");
      if (!value) return;
      await writeClipboard(value);
      if (kind === "cut" && start !== end && typeof field.setRangeText === "function") {
        field.setRangeText("", start, end, "start");
        field.dispatchEvent(new Event("input", { bubbles: true }));
      }
      window.uiMsg?.(kind === "cut" ? "Texte coupé." : "Texte copié.");
      return;
    }
    if (kind === "paste") {
      if (field.disabled || field.readOnly) return;
      if (navigator.clipboard?.readText) {
        const value = await navigator.clipboard.readText();
        if (typeof field.setRangeText === "function") {
          const a = typeof field.selectionStart === "number" ? field.selectionStart : field.value.length;
          const b = typeof field.selectionEnd === "number" ? field.selectionEnd : a;
          field.setRangeText(value, a, b, "end");
          field.dispatchEvent(new Event("input", { bubbles: true }));
        } else {
          field.value = value;
          field.dispatchEvent(new Event("input", { bubbles: true }));
        }
        return;
      }
      window.uiMsg?.("Le navigateur doit autoriser l’accès au presse-papiers pour coller ici.");
    }
  }

  function showFieldMenu(field, x, y) {
    item("Couper", () => editAction("cut", field));
    item("Copier", () => editAction("copy", field));
    item("Coller", () => editAction("paste", field));
    separator();
    item("Tout sélectionner", () => editAction("all", field));
    place(x, y);
  }

  function showRecordMenu(row, x, y) {
    const id = row.dataset.mgRecord;
    const index = Number(row.dataset.mgIndex);
    if (!id || !Number.isInteger(index) || index < 0) return;
    activeRecord = { id, index };
    item("Ouvrir la fiche", () => window.fiche?.(id, index));
    item("Modifier", () => window.frm?.(id, index));
    item("Copier la fiche", () => window.cpr?.(id, index));
    item("Couper la fiche", async () => {
      await window.cpr?.(id, index);
      if (await window.uiAsk?.("Couper cette fiche et la supprimer de cette catégorie ?")) await window.del?.(id, index);
    });
    item("Dupliquer", () => window.dup?.(id, index));
    item("Enregistrer sous…", () => window.dlm?.(id, index));
    separator();
    item("Supprimer", () => window.del?.(id, index), { danger: true });
    place(x, y);
  }

  document.addEventListener("focusin", event => {
    const field = event.target.closest?.("#app input:not([type=file]):not([type=checkbox]):not([type=radio]),#app textarea,[contenteditable=true]");
    if (field) lastEditable = field;
  });

  document.addEventListener("contextmenu", event => {
    if (menu.contains(event.target)) return;
    const field = event.target.closest?.("#app input:not([type=file]):not([type=checkbox]):not([type=radio]),#app textarea");
    const row = event.target.closest?.("#app [data-mg-record][data-mg-index]");
    if (!field && !row) {
      if (!event.target.closest?.("#app")) hide();
      return;
    }
    event.preventDefault();
    menu.replaceChildren();
    if (field) showFieldMenu(field, event.clientX, event.clientY);
    else showRecordMenu(row, event.clientX, event.clientY);
  });

  document.addEventListener("pointerdown", event => {
    if (!menu.hidden && !menu.contains(event.target)) hide();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !menu.hidden) hide();
  });
  window.addEventListener("resize", hide);
  window.addEventListener("scroll", hide, true);
})();
