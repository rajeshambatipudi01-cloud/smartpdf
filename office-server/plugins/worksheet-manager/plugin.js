/* global Asc, Editor, Api */
(function () {
  "use strict";

  var statusNode;
  var listNode;
  var busy = false;

  function setStatus(message, isError) {
    if (!statusNode) return;
    statusNode.textContent = message;
    statusNode.classList.toggle("error", Boolean(isError));
  }

  function runAction(action, payload) {
    if (busy) return Promise.reject(new Error("A worksheet operation is already running."));
    busy = true;
    setStatus("Working…", false);

    var operation = function (requestedAction, requestedPayload) {
      requestedAction = requestedAction || Asc.scope.sheetAction;
      requestedPayload = requestedPayload || Asc.scope.sheetPayload || {};
      var sheets = Api.GetSheets();
      var active = Api.GetActiveSheet();
      var activeName = active ? active.GetName() : "";

      function snapshot() {
        var currentSheets = Api.GetSheets();
        var currentActive = Api.GetActiveSheet();
        var currentActiveName = currentActive ? currentActive.GetName() : "";
        return {
          sheets: currentSheets.map(function (sheet) {
            return { name: sheet.GetName(), active: sheet.GetName() === currentActiveName };
          }),
          activeName: currentActiveName
        };
      }

      function uniqueName(baseName, excludedSheet) {
        var candidate = baseName;
        var suffix = 2;
        var exists = true;
        while (exists) {
          exists = false;
          for (var i = 0; i < sheets.length; i += 1) {
            if (sheets[i] !== excludedSheet && sheets[i].GetName().toLowerCase() === candidate.toLowerCase()) {
              exists = true;
              candidate = baseName + " (" + suffix + ")";
              suffix += 1;
              break;
            }
          }
        }
        return candidate;
      }

      if (requestedAction === "list") return snapshot();

      if (requestedAction === "add") {
        var nextIndex = 1;
        var newName = "Sheet" + nextIndex;
        while (sheets.some(function (sheet) { return sheet.GetName().toLowerCase() === newName.toLowerCase(); })) {
          nextIndex += 1;
          newName = "Sheet" + nextIndex;
        }
        Api.AddSheet(newName);
        return snapshot();
      }

      if (requestedAction === "activate") {
        var target = sheets.filter(function (sheet) { return sheet.GetName() === requestedPayload.name; })[0];
        if (!target) throw new Error("Worksheet not found.");
        target.SetActive();
        return snapshot();
      }

      if (requestedAction === "rename") {
        var newName = String(requestedPayload.name || "").trim();
        if (!newName) throw new Error("Enter a worksheet name.");
        if (newName.length > 31) throw new Error("Worksheet names must be 31 characters or fewer.");
        if (/[:\\/?*\[\]]/.test(newName)) throw new Error("Worksheet names cannot contain : \\ / ? * [ or ].");
        if (sheets.some(function (sheet) { return sheet !== active && sheet.GetName().toLowerCase() === newName.toLowerCase(); })) {
          throw new Error("A worksheet with that name already exists.");
        }
        active.SetName(newName);
        return snapshot();
      }

      if (requestedAction === "duplicate") {
        var copy = active.Copy();
        if (!copy) throw new Error("ONLYOFFICE could not duplicate this worksheet.");
        return snapshot();
      }

      if (requestedAction === "delete") {
        if (sheets.length <= 1) throw new Error("A workbook must contain at least one worksheet.");
        var deleted = active.Delete();
        if (deleted === false) throw new Error("ONLYOFFICE could not delete this worksheet.");
        return snapshot();
      }

      throw new Error("Unknown worksheet operation.");
    };

    return new Promise(function (resolve, reject) {
      function finish(result) {
        busy = false;
        resolve(result);
      }
      function fail(error) {
        busy = false;
        reject(error instanceof Error ? error : new Error(String(error || "Worksheet operation failed.")));
      }

      try {
        if (typeof Editor !== "undefined" && Editor && typeof Editor.RunMacro === "function") {
          Editor.RunMacro(operation, action, payload || {}).then(finish).catch(fail);
          return;
        }

        if (window.Asc && Asc.plugin && typeof Asc.plugin.callCommand === "function") {
          Asc.scope.sheetAction = action;
          Asc.scope.sheetPayload = payload || {};
          Asc.plugin.callCommand(operation, false, true, finish);
          return;
        }

        fail(new Error("This ONLYOFFICE version does not expose a supported plugin command API."));
      } catch (error) {
        fail(error);
      }
    });
  }

  function renderSheets(result) {
    listNode.innerHTML = "";
    result.sheets.forEach(function (sheet) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "sheet" + (sheet.active ? " active" : "");
      button.title = "Activate " + sheet.name;
      var name = document.createElement("span");
      name.className = "sheet-name";
      name.textContent = sheet.name;
      button.appendChild(name);
      button.addEventListener("click", function () {
        runAction("activate", { name: sheet.name }).then(renderSheets).then(function () {
          setStatus("Active worksheet updated.", false);
        }).catch(showError);
      });
      listNode.appendChild(button);
    });

    var hasSheets = result.sheets.length > 0;
    document.getElementById("rename").disabled = !hasSheets;
    document.getElementById("duplicate").disabled = !hasSheets;
    document.getElementById("delete").disabled = result.sheets.length <= 1;
  }

  function showError(error) {
    setStatus(error && error.message ? error.message : "Worksheet operation failed.", true);
  }

  function refresh() {
    runAction("list", {}).then(function (result) {
      renderSheets(result);
      setStatus(result.sheets.length + " worksheet(s).", false);
    }).catch(showError);
  }

  function bindButton(id, handler) {
    document.getElementById(id).addEventListener("click", function () {
      if (busy) return;
      handler();
    });
  }

  window.Asc = window.Asc || {};
  window.Asc.plugin = window.Asc.plugin || {};
  window.Asc.plugin.init = function () {
    statusNode = document.getElementById("status");
    listNode = document.getElementById("sheet-list");

    bindButton("add", function () {
      runAction("add", {}).then(function (result) {
        renderSheets(result);
        setStatus("Worksheet added.", false);
      }).catch(showError);
    });
    bindButton("refresh", refresh);
    bindButton("rename", function () {
      var current = listNode.querySelector(".sheet.active .sheet-name");
      var proposed = window.prompt("New worksheet name:", current ? current.textContent : "");
      if (proposed === null) return;
      runAction("rename", { name: proposed }).then(function (result) {
        renderSheets(result);
        setStatus("Worksheet renamed.", false);
      }).catch(showError);
    });
    bindButton("duplicate", function () {
      runAction("duplicate", {}).then(function (result) {
        renderSheets(result);
        setStatus("Worksheet duplicated.", false);
      }).catch(showError);
    });
    bindButton("delete", function () {
      var current = listNode.querySelector(".sheet.active .sheet-name");
      var name = current ? current.textContent : "the active worksheet";
      if (!window.confirm('Delete "' + name + '"? This action cannot be undone.')) return;
      runAction("delete", {}).then(function (result) {
        renderSheets(result);
        setStatus("Worksheet deleted.", false);
      }).catch(showError);
    });

    refresh();
  };

  window.Asc.plugin.button = function () {};
})();
