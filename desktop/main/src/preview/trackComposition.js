(() => {
  const finish = () => {
    globalThis.__p3PreviewComposition?.resolve();
    delete globalThis.__p3PreviewComposition;
  };
  document.addEventListener(
    "compositionstart",
    () => {
      finish();
      globalThis.__p3PreviewComposition = Promise.withResolvers();
    },
    true,
  );
  document.addEventListener("compositionend", finish, true);
  document.addEventListener("blur", finish, true);
})();
