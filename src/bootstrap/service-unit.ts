// The files that make the village a background service: a LaunchAgent on macOS, a systemd user service on
// Linux (ADR 0035). Plain functions, so they can be tested without either system; scripts/service.js
// writes them and drives launchctl or systemctl.

/** What a service file needs: Node, the built server, the repository, your PATH and the log. */
export interface ServiceSpec {
    label: string;
    node: string;
    server: string;
    root: string;
    /** The PATH you had when installing: the helpers need tmux, claude, git, gh, docker and ssh from it. */
    path: string;
    log: string;
}

const xml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** A macOS LaunchAgent: starts at login, back after a crash, and leaves the helpers' tmux server alone. */
export function launchdPlist(spec: ServiceSpec): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key><string>${xml(spec.label)}</string>
    <key>ProgramArguments</key>
    <array>
        <string>${xml(spec.node)}</string>
        <string>${xml(spec.server)}</string>
    </array>
    <key>WorkingDirectory</key><string>${xml(spec.root)}</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key><string>${xml(spec.path)}</string>
    </dict>
    <key>RunAtLoad</key><true/>
    <!-- Back after a crash, not after a clean stop. -->
    <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
    <key>ThrottleInterval</key><integer>10</integer>
    <!-- The helpers' tmux server must outlive the village. -->
    <key>AbandonProcessGroup</key><true/>
    <key>StandardOutPath</key><string>${xml(spec.log)}</string>
    <key>StandardErrorPath</key><string>${xml(spec.log)}</string>
</dict>
</plist>
`;
}

/** A value in a unit file: `%` starts a specifier there, so it is doubled. */
const unitValue = (value: string): string => value.replace(/%/g, '%%');
/** A quoted word on an ExecStart or Environment line. */
const quoted = (value: string): string => `"${unitValue(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** A systemd user service with the same behaviour as the LaunchAgent. */
export function systemdUnit(spec: ServiceSpec): string {
    return `[Unit]
Description=Ticket Village (${unitValue(spec.label)})
After=network-online.target

[Service]
ExecStart=${quoted(spec.node)} ${quoted(spec.server)}
WorkingDirectory=${unitValue(spec.root)}
Environment=${quoted(`PATH=${spec.path}`)}
# Back after a crash, not after a clean stop.
Restart=on-failure
RestartSec=10
# The helpers' tmux server is started from the village and must outlive it: stop only the village itself.
KillMode=process
StandardOutput=append:${unitValue(spec.log)}
StandardError=append:${unitValue(spec.log)}

[Install]
WantedBy=default.target
`;
}
