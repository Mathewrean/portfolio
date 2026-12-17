[Read the full lab report (PDF)](content/writeups/reports/site-to-site-ipsec-verification.pdf)

# Configure and Verify a Site-to-Site IPsec VPN

*Lab platform: Cisco Packet Tracer · Completed as part of the CyberShujaa training programme*

Original CyberShujaa Packet Tracer lab report adapted for the web. The shared key has been replaced with a placeholder. IKEv1, SHA-1 and DH group 5 describe the simulator exercise, not a production VPN recommendation.

## Introduction

This lab configures a site-to-site IPsec VPN between two Cisco routers, R1 and R3, across a three-router topology (R1-R2-R3) that is already running OSPF 101 for basic reachability. R2 sits in the middle purely as a transit/pass-through router and has no awareness of the VPN at all — only R1 and R3 are configured with IPsec. The goal is to encrypt traffic specifically between the two LANs (192.168.1.0/24 behind R1 and 192.168.3.0/24 behind R3) while leaving all other traffic, such as traffic to the R2 LAN (192.168.2.0/24), untouched and unencrypted. This is done in two phases: ISAKMP (IKE Phase 1), which negotiates a secure channel between the two peers using AES 256 encryption, SHA-1 hashing, a pre- shared key, and Diffie-Hellman group 5; and IPsec (IKE Phase 2), which defines the actual transform set (esp-aes, esp-sha-hmac), binds it to a crypto map, and applies that crypto map to each router’s outbound serial interface. An extended ACL (110) on each router defines exactly which traffic is "interesting" enough to trigger encryption — only traffic matching 192.168.1.0/24 ↔ 192.168.3.0/24. I worked through all three parts of the lab in Packet Tracer and verified the tunnel’s behaviour directly using show crypto ipsec sa before and after sending both interesting and uninteresting traffic.

## Part 1: Configure IPsec Parameters on R1

### Step 1: Test connectivity

Pinged PC-C (192.168.3.3) from PC-A before any VPN configuration was applied.

![Figure 1: PC-A ping to PC-C (192.168.3.3) prior to VPN configuration — 3 of 4 replies received (first request timing out for ARP resolution, as usual), 25% loss overall](assets/images/cybershujaa/vpn/figure-01.webp)

[Open full-size screenshot](assets/images/cybershujaa/vpn/figure-01.webp)

*Figure 1: PC-A ping to PC-C (192.168.3.3) prior to VPN configuration — 3 of 4 replies received (first request timing out for ARP resolution, as usual), 25% loss overall*

Note: The ping succeeds here, which is the correct and expected result at this stage — OSPF 101 is already pre-configured across R1-R2-R3, so basic IP connectivity between the two LANs exists before any VPN is built. The VPN’s job is to encrypt this already-working traffic, not to create connectivity that did not previously exist, so a successful ping at this step is exactly what "test connectivity" is meant to confirm.

### Step 2: Enable the Security Technology package

```console
R1(config)# license boot module c1900 technology-package securityk9
R1# copy running-config startup-config
R1# reload
```

After reload, verified with show version:

![Figure 2: The securityk9 technology package is active on R1.](assets/images/cybershujaa/vpn/figure-02.webp)

[Open full-size screenshot](assets/images/cybershujaa/vpn/figure-02.webp)

*Figure 2: The securityk9 technology package is active on R1.*

Note: Packet Tracer’s simulated IOS reports the security package as an "Evaluation" type license under the Current column rather than printing a literal "Enabled" status the way some real Cisco IOS versions do. The Current column reading securityk9 (rather than "disable") is what confirms the package is active in this simulator.

### Step 3: Identify interesting traffic on R1

```console
R1(config)# access-list 110 permit ip 192.168.1.0 0.0.0.255 192.168.3.0 0.0.0.255
```

### Step 4: Configure the IKE Phase 1 ISAKMP policy on R1

```console
R1(config)# crypto isakmp policy 10
R1(config-isakmp)# encryption aes 256
R1(config-isakmp)# authentication pre-share
R1(config-isakmp)# group 5
R1(config-isakmp)# exit
R1(config)# crypto isakmp key <LAB_PRESHARED_KEY> address 10.2.2.2
```

![Figure 3: R1 CLI transcript covering Steps 3-4 — ACL 110 and the ISAKMP Phase 1 policy configured](assets/images/cybershujaa/vpn/figure-03.webp)

[Open full-size screenshot](assets/images/cybershujaa/vpn/figure-03.webp)

*Figure 3: R1 CLI transcript covering Steps 3-4 — ACL 110 and the ISAKMP Phase 1 policy configured*

Note: The transcript shows the ACL 110 command was first typed directly at the R1# privileged EXEC prompt by mistake, which IOS correctly rejected ("% Invalid input detected"). The command was then re-entered correctly after "config t", followed by the ISAKMP policy configuration, all of which applied successfully — included here as it is a genuine part of the session transcript rather than something to silently tidy up.

### Step 5: Configure the IKE Phase 2 IPsec policy on R1

```console
R1(config)# crypto ipsec transform-set VPN-SET esp-aes esp-sha-hmac
R1(config)# crypto map VPN-MAP 10 ipsec-isakmp
R1(config-crypto-map)# description VPN connection to R3
R1(config-crypto-map)# set peer 10.2.2.2
R1(config-crypto-map)# set transform-set VPN-SET
R1(config-crypto-map)# match address 110
R1(config-crypto-map)# exit
```

### Step 6: Configure the crypto map on the outgoing interface

```console
R1(config)# interface s0/0/0
R1(config-if)# crypto map VPN-MAP
```

Applying the crypto map triggers the usual IOS console confirmation that ISAKMP is turned on for the interface.

## Part 2: Configure IPsec Parameters on R3

R3 was configured with the reciprocal settings — ACL 110 with source/destination reversed, matching ISAKMP Phase 1 policy, and a crypto map pointing back at R1 (peer 10.1.1.2), applied to Serial0/0/1:

```console
R3(config)# access-list 110 permit ip 192.168.3.0 0.0.0.255 192.168.1.0 0.0.0.255
R3(config)# crypto isakmp policy 10
R3(config-isakmp)# encryption aes 256
R3(config-isakmp)# authentication pre-share
R3(config-isakmp)# group 5
R3(config-isakmp)# exit
R3(config)# crypto isakmp key <LAB_PRESHARED_KEY> address 10.1.1.2
R3(config)# crypto ipsec transform-set VPN-SET esp-aes esp-sha-hmac
R3(config)# crypto map VPN-MAP 10 ipsec-isakmp
R3(config-crypto-map)# description VPN connection to R1
R3(config-crypto-map)# set peer 10.1.1.2
R3(config-crypto-map)# set transform-set VPN-SET
R3(config-crypto-map)# match address 110
R3(config-crypto-map)# exit
R3(config)# interface s0/0/1
R3(config-if)# crypto map VPN-MAP
```

Checked show version on R3 first to confirm whether the Security Technology package was already enabled:

![Figure 4: R3 show version output — security package Current = securityk9 (Evaluation), confirming it was already active, so no separate license/reload step was needed on R3](assets/images/cybershujaa/vpn/figure-04.webp)

[Open full-size screenshot](assets/images/cybershujaa/vpn/figure-04.webp)

*Figure 4: R3 show version output — security package Current = securityk9 (Evaluation), confirming it was already active, so no separate license/reload step was needed on R3*

## Part 3: Verify the IPsec VPN

### Step 1: Verify the tunnel prior to interesting traffic

```console
R1# show crypto ipsec sa
```

![Figure 5: show crypto ipsec sa on R1 before sending interesting traffic — all packet counters (#pkts encaps, #pkts encrypt, #pkts decaps, #pkts decrypt) read 0](assets/images/cybershujaa/vpn/figure-05.webp)

[Open full-size screenshot](assets/images/cybershujaa/vpn/figure-05.webp)

*Figure 5: show crypto ipsec sa on R1 before sending interesting traffic — all packet counters (#pkts encaps, #pkts encrypt, #pkts decaps, #pkts decrypt) read 0*

### Step 2: Create interesting traffic

Pinged PC-C from PC-A again — this traffic matches ACL 110 (192.168.1.0/24 → 192.168.3.0/24) and should now be encrypted by the tunnel.

![Figure 6: The highlighted PC-A ping to PC-C receives two of four replies. The security association counters in Figure 7 are the evidence that matched traffic used IPsec](assets/images/cybershujaa/vpn/figure-06.webp)

[Open full-size screenshot](assets/images/cybershujaa/vpn/figure-06.webp)

*Figure 6: The highlighted PC-A ping to PC-C receives two of four replies. The security association counters in Figure 7 are the evidence that matched traffic used IPsec*

### Step 3: Verify the tunnel after interesting traffic

```console
R1# show crypto ipsec sa
```

![Figure 7: show crypto ipsec sa on R1 after the interesting-traffic ping — #pkts encaps: 3, #pkts encrypt: 3, #pkts decaps: 3, #pkts decrypt: 3, confirming the IPsec tunnel actively encrypted and decrypted the traffic](assets/images/cybershujaa/vpn/figure-07.webp)

[Open full-size screenshot](assets/images/cybershujaa/vpn/figure-07.webp)

*Figure 7: show crypto ipsec sa on R1 after the interesting-traffic ping — #pkts encaps: 3, #pkts encrypt: 3, #pkts decaps: 3, #pkts decrypt: 3, confirming the IPsec tunnel actively encrypted and decrypted the traffic*

### Step 4: Create uninteresting traffic

Pinged PC-B (192.168.2.3) from PC-A — this traffic is destined for R2’s LAN, which is not covered by ACL 110, so it should reach its destination over plain OSPF routing without being encrypted.

![Figure 8: PC-A ping to PC-B (192.168.2.3) succeeds (3 of 4 replies, one initial timeout), confirming normal, unencrypted reachability to the uninteresting-traffic destination](assets/images/cybershujaa/vpn/figure-08.webp)

[Open full-size screenshot](assets/images/cybershujaa/vpn/figure-08.webp)

*Figure 8: PC-A ping to PC-B (192.168.2.3) succeeds (3 of 4 replies, one initial timeout), confirming normal, unencrypted reachability to the uninteresting-traffic destination*

### Step 5: Verify the tunnel

```console
R1# show crypto ipsec sa
```

![Figure 9: show crypto ipsec sa on R1 captured after the uninteresting-traffic ping — the packet counters read zero after a gap between captures. This is not a controlled before-and-after comparison.](assets/images/cybershujaa/vpn/figure-09.webp)

[Open full-size screenshot](assets/images/cybershujaa/vpn/figure-09.webp)

*Figure 9: show crypto ipsec sa on R1 captured after the uninteresting-traffic ping — the packet counters read zero after a gap between captures. This is not a controlled before-and-after comparison.*

## Conclusion

This lab gave me a clear, practical walkthrough of how a site-to-site IPsec VPN is actually built on IOS, rather than just the theory of IKE Phase 1/Phase 2. Working through it hands-on made a few things click that reading about ISAKMP and IPsec alone would not have: how an extended ACL doubles as the "interesting traffic" selector rather than a conventional permit/deny filter, how the crypto map ties the peer, transform set, and ACL together into one bindable object, and how applying that crypto map to an interface is really what switches encryption on. The show crypto ipsec sa command turned out to be the most useful single tool in the whole exercise — watching the packet counters move from 0 to a real number after the R1-R3 ping, when evaluating traffic selection, is a much more convincing proof of correct ACL scoping than just trusting the configuration looks right on paper. I also picked up a small but real lesson from my own mistake of typing the ACL command at the wrong privilege level before correcting it — a reminder to always confirm I am in the right configuration context before running a command. The one loose end from this run is the final verification step, where the packet counters had reset to zero by the time I recaptured them, most likely because of a gap between sessions rather than anything wrong with the configuration itself; next time I would capture that comparison screenshot immediately after Figure 7 instead of leaving a gap, to get a cleaner "before vs after" proof.
