declare global {
  interface Window {
    mjbCat?: { open(): void };
  }
}

let scriptReady: Promise<void> | undefined;

/** Keep the companion off the network until explicitly enabled on this device. */
export async function companion(show = false) {
  if (!show) {
    try {
      if (localStorage.getItem("mjb.pet.enabled") !== "1") return;
    } catch {
      return;
    }
  }
  if (!window.mjbCat) {
    scriptReady ??= new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/companion/cat.js?v=2";
      script.onload = () => resolve();
      script.onerror = () => {
        scriptReady = undefined;
        script.remove();
        reject(new Error("Your pet could not load. Try again when online."));
      };
      document.head.append(script);
    });
    await scriptReady;
  }
  if (show) window.mjbCat?.open();
}
