# One Wi‑Fi Radio, Two Jobs: Running Wi-Fi and a Hotspot Together on Linux

My laptop could browse over Wi‑Fi, but the phone connected to its hotspot could not. Later the hotspot stopped coming up at all. The first clue was in the service log: the hotspot could create an access-point interface, but its DNS service could not bind to the gateway address. That looked like a wireless failure from the phone. It was actually a local service conflict.

This is the story of how I separated those failures, what my Kali laptop actually runs, and a clean alternative that uses NetworkManager for address sharing and systemd for boot startup. The reference setup is for a Debian-family system such as Kali, an authorised 2.4 GHz uplink, and an adapter that actually supports concurrent station and AP mode.

## How one radio can do both jobs

The station interface joins an existing network. A second, virtual interface on the same physical radio runs the access point. The layouts are logical, not two independent radios:

```text
Upstream router → wlan0 (station) → Linux routing / NAT
                                  → ap-lab (access point) → phone or laptop
```

On a single-channel adapter, both interfaces must stay on the upstream channel. If the router changes channel or the laptop roams to a different AP, clients may briefly disconnect. An Ethernet uplink or a second Wi‑Fi adapter separates those jobs and is the better choice if availability matters.

## What actually runs on my Kali laptop

My installed setup still uses **`create_ap`**, not the NetworkManager-only example below. NetworkManager manages the upstream Wi-Fi on `wlan0`; `wifi-hotspot.service` launches `/usr/bin/create_ap`. The shell script can appear as `bash` in a process list. Its child `hostapd` handles the access point, and `dnsmasq` provides local addressing and DNS. The AP appears as `ap0`. I verified that the two Wi-Fi roles were active together on channel 3.

The changes went into the service configuration and companion scripts. The service runs `wifi-hotspot-stabilize.sh` before launching `create_ap`, and systemd retries failures with a five-second delay. `wifi-hotspot-watchdog.timer` triggers its health check about every 30 seconds. Both units are enabled at boot. I verified the running service, the active AP and earlier client browsing; I did not force a reboot or blackout.

**Terminal · check the installed setup without restarting it**

```console
systemctl is-enabled wifi-hotspot.service wifi-hotspot-watchdog.timer
systemctl show wifi-hotspot.service -p ActiveState -p SubState -p NRestarts
systemctl show wifi-hotspot.service -p ExecStart --value | grep -oE 'path=[^ ;}]+'
systemctl list-timers --all wifi-hotspot-watchdog.timer --no-pager
iw dev
journalctl -b -u wifi-hotspot.service --no-pager | grep -E 'AP-ENABLED|FAILED to start up|Address already in use'
```

The filtered `ExecStart` check prints only the launcher path. Don’t share the full local unit or command line if it contains the hotspot password.

## Alternative: a clean NetworkManager-only setup

The steps below are a separate implementation for a machine that **isn’t** already running `create_ap`. Don’t enable both approaches on the same AP interface.

## 1. Check the adapter before installing anything

**Terminal · read-only checks**

```console
iw dev
iw list | sed -n '/valid interface combinations/,+15p'
nmcli device status
ip -4 route show default
```

Under **valid interface combinations**, look for a *single combination* that allows at least one **managed** interface and one **AP** interface, with a total of at least two. Seeing both names separately under **Supported interface modes** is not enough. If the combination says `#channels <= 1`, pick the upstream channel for the hotspot. Use the real interface name from `iw dev` if yours is not `wlan0`.

## 2. Install the tools and create a hotspot profile

Use this on a clean setup, not on top of an existing hotspot service. Run it from the laptop’s own terminal in case its Wi‑Fi briefly drops. Only share a connection you own or have permission to share.

**Terminal · install prerequisites**

```console
sudo apt update
sudo apt install iw network-manager dnsmasq-base
```

NetworkManager manages the AP profile and, with `ipv4.method shared`, starts its own DHCP/DNS helper and sets up sharing. Do not start a second standalone `dnsmasq` or `hostapd` for the same AP interface.

Connect `wlan0` to the upstream Wi‑Fi first, then create the virtual interface. The example below deliberately uses a 2.4 GHz profile; do not copy it for a 5 GHz uplink. Pick a hotspot subnet different from any upstream or VPN subnet.

**Terminal · first-time setup**

```console
channel="$(iw dev wlan0 info | awk '$1 == "channel" && $3 ~ /^[(]24/ {print $2; exit}')"
if [ -n "$channel" ]; then
  sudo iw dev wlan0 interface add ap-lab type __ap &&
  sudo nmcli device set ap-lab managed yes &&
  sudo nmcli device wifi hotspot ifname ap-lab con-name Concurrent-Lab \
    ssid Linux-Lab-Hotspot band bg channel "$channel" &&
  sudo nmcli connection modify Concurrent-Lab \
    connection.interface-name ap-lab connection.autoconnect no \
    ipv4.method shared ipv4.addresses '' ipv6.method disabled
else
  printf '%s\n' 'Connect wlan0 to the authorised 2.4 GHz network first.'
fi
```

NetworkManager generates a password when one isn’t supplied. In the command below, expect `wpa-psk` or `sae` for a protected hotspot; if the adapter fell back to WEP, stop the hotspot and use a WPA-capable adapter. Inspect the generated password locally with `nmcli device wifi show-password ifname ap-lab`. Don’t post its output or put the password in a service file. After modifying the profile, reactivate it with the script below so the saved network settings take effect.

```console
nmcli -g 802-11-wireless-security.key-mgmt connection show Concurrent-Lab
```

## 3. Bring it up with a script

**Bash file · `start-concurrent-hotspot.sh`**

The script waits for an upstream channel, creates the AP interface if boot didn’t leave one, verifies the saved profile uses that AP interface and modern security, and activates it on the same channel. It does not disconnect or reconfigure the station interface.

```bash
#!/usr/bin/env bash
set -euo pipefail

STA=wlan0
AP=ap-lab
PROFILE=Concurrent-Lab

fail() { printf '%s\n' "$*" >&2; exit 1; }

channel=
for ((attempt=1; attempt<=15; attempt++)); do
  if iw dev "$STA" link 2>/dev/null | grep -q '^Connected to '; then
    channel="$(iw dev "$STA" info 2>/dev/null |
      awk '$1 == "channel" && $3 ~ /^[(]24/ {print $2; exit}')"
    [[ -z "$channel" ]] || break
  fi
  sleep 2
done
[[ "$channel" =~ ^([1-9]|1[0-3])$ ]] ||
  fail "No supported 2.4 GHz upstream channel on $STA"

[[ "$(nmcli -g connection.interface-name connection show "$PROFILE")" == "$AP" ]] ||
  fail "The hotspot profile is not bound to $AP"
case "$(nmcli -g 802-11-wireless-security.key-mgmt connection show "$PROFILE")" in
  wpa-psk|sae) ;;
  *) fail "The hotspot profile must use WPA2 or WPA3" ;;
esac

if ! iw dev "$AP" info >/dev/null 2>&1; then
  iw dev "$STA" interface add "$AP" type __ap
fi
iw dev "$AP" info | grep -Eq '^[[:space:]]*type AP$' ||
  fail "$AP exists but is not an AP interface"

nmcli device set "$AP" managed yes
nmcli connection modify "$PROFILE" 802-11-wireless.band bg \
  802-11-wireless.channel "$channel"
nmcli --wait 25 connection up "$PROFILE" ifname "$AP"
```

Save the script, then install it and start it manually before enabling it at boot.

```console
sudo install -o root -g root -m 0755 start-concurrent-hotspot.sh /usr/local/sbin/start-concurrent-hotspot
sudo /usr/local/sbin/start-concurrent-hotspot
```

## 4. Run it at boot with systemd

**Service file · `/etc/systemd/system/concurrent-hotspot.service`**

```ini
[Unit]
Description=Start the concurrent Wi-Fi hotspot
Wants=network-online.target
After=network-online.target NetworkManager.service
Requires=NetworkManager.service

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/usr/local/sbin/start-concurrent-hotspot
ExecStop=-/usr/bin/nmcli --wait 10 connection down Concurrent-Lab
Restart=on-failure
RestartSec=10s
TimeoutStartSec=70s

[Install]
WantedBy=multi-user.target
```

**Terminal · install, enable, and inspect**

```console
sudo install -o root -g root -m 0644 concurrent-hotspot.service /etc/systemd/system/concurrent-hotspot.service
sudo systemctl daemon-reload
sudo systemd-analyze verify /etc/systemd/system/concurrent-hotspot.service
sudo systemctl enable --now concurrent-hotspot.service
systemctl is-enabled concurrent-hotspot.service
systemctl status concurrent-hotspot.service --no-pager
journalctl -b -u concurrent-hotspot.service --no-pager
```

`enable` links the unit into boot startup; `--now` starts it in the current session. `network-online.target` only orders initial startup, and the script also checks the station itself. This unit retries a **failed start**. Once the one-shot script succeeds, systemd showing **active (exited)** is expected: it does not continuously prove that the AP is healthy. The boot example is not a replacement for the reconnect coordinator and watchdog used in my original setup.

## 5. Verify the connection in layers

| Test | What it proves |
| --- | --- |
| AP interface is visible and the phone can join | The radio can broadcast and the phone can authenticate |
| The phone gets a local IP and a gateway | DHCP works on the hotspot |
| With mobile data off, an HTTPS page opens | The client can route traffic, resolve DNS, and reach the internet |
| The same client can browse after a normal reboot, without a manual start | Boot persistence worked on that machine |
| The client can browse again after the upstream returns | The Wi‑Fi and hotspot recovered from that particular outage |

```console
iw dev
nmcli -f DEVICE,TYPE,STATE,CONNECTION device status
ip -br -4 addr
ip -4 route show default
sudo ss -luntp '( sport = :53 or sport = :67 )'
```

**The failure that taught me the most**

```text
dnsmasq: failed to create listening socket for 192.168.12.1: Address already in use
dnsmasq: FAILED to start up
ap0: AP-ENABLED
```

Those lines came from separate startup attempts. A leftover DNS process from an old hotspot session was found during investigation. The later `AP-ENABLED` meant broadcasting had resumed; it did not prove routing or DNS on the phone. Browsing from a connected device was the evidence that sharing worked. If the error recurs, identify the process and its owning service before stopping it. Don’t kill every DNS process on the system.

In my Kali setup I verified client browsing, upstream auto-connect, boot enablement for the hotspot and recovery services, and a watchdog running roughly every 30 seconds. I did not induce a blackout or reboot to test recovery, and the simplified reference script above is separate from those live observations. If a laptop loses power and does not start again when power returns, systemd cannot help until it boots. The laptop’s firmware power-restoration option, if available, is a separate setting.

**Rollback for this reference setup:** `sudo systemctl disable --now concurrent-hotspot.service`. To remove the lab profile or interface entirely, use `sudo nmcli connection delete Concurrent-Lab` and `sudo iw dev ap-lab del` only when you’re done using this lab AP.

### References

- [Linux wireless documentation: iw and virtual interfaces](https://wireless.docs.kernel.org/en/latest/en/users/documentation/iw.html)
- [NetworkManager: nmcli and the Wi-Fi hotspot command](https://networkmanager.dev/docs/api/latest/nmcli.html)
- [NetworkManager: connection settings and shared IPv4](https://networkmanager.dev/docs/api/latest/nm-settings-nmcli.html)
- [systemd.service: startup and restart behaviour](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html)
- [systemctl: enabling a unit at boot](https://www.freedesktop.org/software/systemd/man/latest/systemctl.html)
