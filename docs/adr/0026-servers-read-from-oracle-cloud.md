# 0026. Servers are read from Oracle Cloud, read only

- **Status:** Accepted, extended by [0027](0027-the-village-may-restart-a-server.md): the village may also restart or start a server
- **Date:** 2026-12-02

## Context

MTG-Oracle runs on an Oracle Cloud Always Free instance. Oracle reclaims such an instance when it was idle for seven days: the 95th percentile of its CPU use, its network use and (on Ampere A1 shapes) its memory use all below 20%. A small hobby site easily stays below that, and the first sign would be a site that is gone. ADR 0025 left watching the server itself for later, assuming it would need ssh. Oracle's own monitoring already measures CPU and memory, and its API can be read with an API key, without touching the server.

## Decision

The Hosting context reads a project's server from Oracle Cloud, and only reads.

- A project names its instance in `projects.json` (`server`: the instance's OCID). The API key is in `.env` (`OCI_TENANCY`, `OCI_USER`, `OCI_FINGERPRINT`, `OCI_KEY_FILE`, `OCI_REGION`), as the console shows it when you add a key. Without them, the panel says what to fill in.
- `CheckServers` asks the `CloudServers` port for the instance (name, state, shape) and a week of CPU and memory use, at most every half hour, in the background. The domain takes the 95th percentile and decides `idle`, `busy` or `unknown` with Oracle's rule; memory counts only on A1 shapes. Network use is not measured: for a hobby site it is far below the line, so leaving it out can only warn too early, never too late.
- `OciCloudServers` calls Oracle's REST API (Compute `GetInstance`, Monitoring `SummarizeMetricsData`) and signs the requests itself as Oracle describes (HTTP signatures, rsa-sha256), so no Oracle SDK is added.
- The key should belong to a user that may only read: `read instances` and `read metrics`. The village never starts, stops or changes anything in the cloud; buttons that do would need their own decision.
- On the map an idle server gets cobwebs on its building, and the bar warns that Oracle may reclaim it; a stopped server shows in the bar too. The project's panel has a "Server" box.

## Consequences

- The reclaim risk shows days before it happens, without ssh and without anything installed on the server.
- The 95th percentile is taken over five-minute means, which is a little lower than Oracle's own measure over raw values: the village warns a little early rather than late.
- The private key stays on this computer, in the file `OCI_KEY_FILE` points at; a key that cannot be read leaves the servers out, with a warning in the log.
