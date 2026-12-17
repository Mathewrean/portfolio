I built Socstar to practise the work that comes after a log arrives: decide whether an alert matters, find the records that support it, and write down what I would do next. The project started with Windows and Linux event collection. It grew into a self-hosted security monitoring and investigation prototype for my home lab.

## Why I chose Socstar for this lab

I paused Wazuh because I didn’t have a suitable place to run its manager, indexer and dashboard. The Windows agent needs a Wazuh manager; it cannot enrol directly with Socstar. My Kali laptop was already running the collector and had limited memory and disk space. [Wazuh’s all-in-one quickstart](https://documentation.wazuh.com/current/quickstart.html) recommends 8 GB of RAM for its smallest deployment.

Socstar’s collector and Windows agent were already available on my own network, so I chose to keep practising endpoint triage, evidence handling and incident response with those. I also wanted to understand the code between the endpoint and the analyst’s screen. This was a choice about my equipment and learning goals, not a benchmark or a claim that Socstar replaces Wazuh.

## How the system works

1. **Collect.** A Python agent reads explicitly configured sources. Those include Windows Event Log and Linux journald, authentication and audit logs, plus application, system and firewall files. An opt-in UDP syslog receiver accepts logs from network devices; I tested the receive-and-store path over loopback. Check Point CEF parsing has fixture coverage. UDP syslog is best effort, unencrypted and unauthenticated, so it belongs on a restricted network. Socstar does not capture packets.
2. **Deliver.** The agent can redact selected fields, track its reading position and hold events in a bounded disk queue while the collector is offline. An enrolment token is exchanged for a device-specific credential. The agent sends batches over authenticated HTTPS and preserves event IDs on retry so the collector can reject duplicates.
3. **Investigate.** The FastAPI collector stores raw and normalised events in PostgreSQL. A background worker evaluates rules. In the analyst interface I can search the logs, review alerts, build a case timeline, attach evidence and export a report. Role checks and audit records cover sensitive workflows. The admin topology view shows reported interfaces, check-ins, log freshness and observed links. Its 3D layout is logical; it doesn’t infer physical location, distance or wiring from a connection.
4. **Extend.** Supported inputs include Zeek and Suricata logs from separate sensors, Sysmon telemetry, and converted Chainsaw and DeepBlueCLI output. Socstar can also work with MISP indicator exports and supported Trivy or Nessus findings. These are import paths, not bundled sensors, scanners or proof of a live vendor integration. The Wazuh JSON reader remains outside the active collection pipeline.

## What I tested on the home network

The Windows endpoint connected to a Linux collector over a private hotspot. I kept synthetic test traffic separate from operational logs and checked individual records in the collector, rather than treating a running scheduled task as proof of delivery.

| Check | What the test established |
| --- | --- |
| Enrolment and Event Log | On physical Windows, a fresh lab enrolment used a one-time token and protected its device key with Windows DPAPI. A marked Application event and an authorised sign-in recorded in the Security log were each forwarded once. A later native Application check confirmed the channel label after a fix. |
| Installer and retry | Early Windows upgrades failed when leftover agent processes held the old executable open. The RC4 silent upgrade passed on the physical laptop, preserved the configuration and matched all 7,556 saved queue files against the backup. In a separate outage test, the installed agent queued a marked event, retried after HTTPS recovered and delivered it once with the original ID and timestamp. |
| Behavioural detection | I supplied synthetic records for a new scheduled task, a broad Defender exclusion and repeated outbound connections on one endpoint. Together they produced one high-severity alert with five evidence records linked to a case. Replaying the input did not create duplicates. The destination was an example, not a hard-coded service; the test did not create a real persistence task or change Defender. |
| Linux and collector | The Linux package passed a local offline-queue and HTTPS replay check. Disposable PostgreSQL and Docker tests covered migration and rollback, backup restore, standby promotion and collector/proxy failover. These were isolated exercises, not a full recovery drill across separate physical servers. |

One useful failure came from the operational collector going offline while the Windows agent kept running. Its bounded queue filled and began rotating older entries. I protected a local copy, restored the original collector and verified that the private HTTPS sign-in worked from Windows and that the agent queue was empty. An empty queue alone does not prove every historical event was recovered; that requires reconciliation against the retained records.

## Detection, hardening and response

The threat-intelligence workflow lets an administrator import reviewed IPv4 and IPv6 indicators with a source, expiry and audit record. Matching indicators and selected web-activity signals can create evidence-linked alerts. The Vision feed is manual; Socstar does not sign in to fetch it. These signals are leads for investigation, not proof of compromise or AI involvement.

The project also checks different security baselines for a Linux web server and a Windows staff endpoint. A check can pass, fail or report insufficient evidence. Recovery review requires recent passing evidence and a documented rollback plan. I tested opt-in, time-limited Linux firewall controls in isolation, including IP blocking, network containment, administrator approval and rollback. Windows enforcement was not validated. The workbench helps assemble evidence and draft notes, but the analyst makes the decision.

## Release status and next steps

I built a Debian agent package, a Windows executable and NSIS installer, and a Docker Compose collector bundle with PostgreSQL and an HTTPS proxy. The RC4 review build recorded **503 passing automated tests**, plus a separate browser check; those results are distinct from the native Windows checks above. Package signatures used lab keys, automatic updates used simulated release material, and sub-300 ms ingestion was observed only under quiet lab conditions. None of that establishes a production service guarantee.

The next milestones are a signed release and real update, a native interactive fresh Windows install and reboot test, a second physical Linux endpoint, and an off-host recovery drill. Until then, I’m using Socstar as a controlled home-lab platform for learning how to follow a security event from collection to investigation and verification.
