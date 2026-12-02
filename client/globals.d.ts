// Globals that come from scripts loaded in index.html (xterm.js from the CDN) and older browsers.

interface XTerminal {
    cols: number;
    rows: number;
    open(element: HTMLElement): void;
    /** The callback runs once xterm.js has parsed the data. */
    write(data: string | Uint8Array, callback?: () => void): void;
    onData(listener: (data: string) => void): void;
    loadAddon(addon: unknown): void;
    focus(): void;
    dispose(): void;
}

interface XFitAddon {
    fit(): void;
}

interface Window {
    Terminal?: new (options: Record<string, unknown>) => XTerminal;
    FitAddon?: { FitAddon: new () => XFitAddon };
    webkitAudioContext?: typeof AudioContext;
}
