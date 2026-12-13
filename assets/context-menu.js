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
    .mg-context-menu button .mg-context-icon{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}\n    .mg-context-menu button[data-danger="true"]{color:#ffb8c2}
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

  const iconPaths = {
    open:"M10 19V9a2 2 0 0 1 2-2h8l4 4h8v5 M8 19h36l-4 22H12z",
    edit:"M12 44 10 54l10-2 31-31-8-8z M37 19l8 8",
    copy:"M21 21h29v32H21z M14 43H10V10h30v5",
    cut:"M18 18l28 28 M46 18 18 46 M15 15a5 5 0 1 0 0 .1 M49 49a5 5 0 1 0 0 .1",
    paste:"M22 13h20v7H22z M17 17h-5v37h40V17h-5 M20 30h24 M20 39h24",
    duplicate:"M10 10h31v31H10z M23 23h31v31H23z",
    save:"M12 9h34l7 7v38H12z M20 9v15h24V9 M20 54V34h24v20",
    delete:"M14 18h36 M24 18v-6h16v6 M19 18l3 36h20l3-36 M27 26v20 M37 26v20",
    share:"M18 32 32 18l14 14 M32 18v26 M13 39v9a3 3 0 0 0 3 3h32a3 3 0 0 0 3-3v-9",
    print:"M17 22V10h30v12 M17 42H12a3 3 0 0 1-3-3V27a5 5 0 0 1 5-5h36a5 5 0 0 1 5 5v12a3 3 0 0 1-3 3h-5 M17 36h30v18H17z",
    select:"M14 14h10 M14 14v10 M50 14H40 M50 14v10 M14 50h10 M14 50V40 M50 50H40 M50 50V40",
    undo:"M20 21 10 31l10 10 M11 31h24a13 13 0 0 1 0 26h-5",
    redo:"M44 21 54 31 44 41 M53 31H29a13 13 0 0 0 0 26h5"
  };
  function iconName(label) {
    if (/ouvrir/i.test(label)) return "open";
    if (/modifier/i.test(label)) return "edit";
    if (/copier/i.test(label)) return "copy";
    if (/couper/i.test(label)) return "cut";
    if (/coller/i.test(label)) return "paste";
    if (/tout sélectionner/i.test(label)) return "select";
    if (/annuler/i.test(label)) return "undo";
    if (/rétablir/i.test(label)) return "redo";
    if (/dupliquer/i.test(label)) return "duplicate";
    if (/enregistrer/i.test(label)) return "save";
    if (/supprimer/i.test(label)) return "delete";
    if (/partager/i.test(label)) return "share";
    if (/imprimer/i.test(label)) return "print";
    return "edit";
  }
  function item(label, action, options = {}) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "menuitem");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("mg-context-icon");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", iconPaths[iconName(label)]);
    svg.append(path);
    button.append(svg, document.createTextNode(label));
    if (options.danger) button.dataset.danger = "true";
    button.addEventListener("click", async () => {
      hide();
      try { await action(); }
      catch (error) {
        console.error("Action du menu contextuel Ma Gestion Web", error);
        window.MGContextNotice?.("Cette action n’a pas pu être effectuée.");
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
      window.MGContextNotice?.(kind === "cut" ? "Texte coupé." : "Texte copié.");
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
      window.MGContextNotice?.("Le navigateur doit autoriser l’accès au presse-papiers pour coller ici.");
    }
  }

  function showFieldMenu(field, x, y) {
    item("Couper", () => editAction("cut", field));
    item("Copier", () => editAction("copy", field));
    item("Coller", () => editAction("paste", field));
    separator();
    item("Tout sélectionner", () => editAction("all", field));
    separator();
    item("Annuler", () => document.execCommand("undo"));
    item("Rétablir", () => document.execCommand("redo"));
    place(x, y);
  }

  function showRecordMenu(row, x, y) {
    const id = row.dataset.mgRecord;
    const index = Number(row.dataset.mgIndex);
    if (!id || !Number.isInteger(index) || index < 0) return;
    activeRecord = { id, index };
    item("Ouvrir la fiche", () => window.fiche?.(id, index));
    item("Modifier", () => window.frm?.(id, index));
    item("Copier la fiche", () => window.MGContextActions?.copyRecord?.(id, index));
    item("Couper la fiche", () => window.MGContextActions?.cutRecord?.(id, index));
    item("Dupliquer", () => window.dup?.(id, index));
    item("Enregistrer sous…", () => window.dlm?.(id, index));
    item("Partager la fiche", async () => { const text = row.innerText || "Fiche Ma Gestion Web"; if (navigator.share) await navigator.share({ title: "Fiche Ma Gestion Web", text }); else await writeClipboard(text); });
    item("Imprimer la fiche", () => window.print());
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

  let longPressTimer = null;
  let longPressTarget = null;
  document.addEventListener("pointerdown", event => {
    if (event.pointerType !== "touch" || menu.contains(event.target)) return;
    const field = event.target.closest?.("#app input:not([type=file]):not([type=checkbox]):not([type=radio]),#app textarea");
    const row = event.target.closest?.("#app [data-mg-record][data-mg-index]");
    if (!field && !row) return;
    clearTimeout(longPressTimer);
    longPressTarget = { field, row, x: event.clientX, y: event.clientY };
    longPressTimer = setTimeout(() => {
      if (!longPressTarget) return;
      menu.replaceChildren();
      if (longPressTarget.field) showFieldMenu(longPressTarget.field, longPressTarget.x, longPressTarget.y);
      else if (longPressTarget.row) showRecordMenu(longPressTarget.row, longPressTarget.x, longPressTarget.y);
      longPressTarget = null;
    }, 560);
  }, { passive: true });
  ["pointerup", "pointercancel", "pointermove"].forEach(type => document.addEventListener(type, () => {
    clearTimeout(longPressTimer);
    longPressTarget = null;
  }, { passive: true }));

  document.addEventListener("pointerdown", event => {
    if (!menu.hidden && !menu.contains(event.target)) hide();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !menu.hidden) hide();
  });
  window.addEventListener("resize", hide);
  window.addEventListener("scroll", hide, true);
})();
