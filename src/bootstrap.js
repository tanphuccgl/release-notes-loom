require.config({ paths: { "azure-devops-extension-sdk": "../lib/SDK.min" } });
require(["azure-devops-extension-sdk"], function (SDK) {
  ReleaseNotesLoomApp.start(SDK).catch(function (error) {
    document.getElementById("status").textContent = error.message || String(error);
    document.getElementById("status").dataset.kind = "error";
    if (SDK.notifyLoadFailed) SDK.notifyLoadFailed(error.message || String(error));
  });
});
