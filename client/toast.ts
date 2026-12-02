// Short messages at the bottom of the page, and copying to the clipboard with one.
let timer: ReturnType<typeof setTimeout> | undefined;

export function toast(message: string): void {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => {
        el.hidden = true;
    }, 4500);
}

export function copy(text: string, label: string): void {
    const fail = (): void => toast(`Couldn't copy. Here it is: ${text}`);
    try {
        navigator.clipboard.writeText(text).then(() => toast(`${label} copied.`), fail);
    } catch {
        fail();
    }
}
