# Proving a Site-to-Site IPsec Tunnel Is Encrypting the Right Traffic

I configured a site-to-site IPsec tunnel in a CyberShujaa Packet Tracer lab. The endpoints could already reach each other through the routed topology before I enabled the tunnel. Its job was to protect a defined set of traffic, not to create reachability from nothing.

## Test one flow that should match, and another that should not

First I checked baseline reachability. Then I noted the tunnel counters, generated traffic between the two protected LANs, and checked the counters again. I repeated that process with traffic to a LAN outside the selectors. For an isolated test, the protected flow should increment the encapsulation and decapsulation counters; the unprotected control flow should not increment the same security association’s counters.

```console
show crypto isakmp sa
show crypto ipsec sa
```

The first command is for the simulated IKEv1 setup in this lab. On an IKEv2 deployment, use the platform’s corresponding IKEv2 status command and current cryptographic policy. Verify counters at both peers and take the before-and-after captures within the same session.

| Observation | Interpretation |
| --- | --- |
| Ping works before the tunnel | Baseline routing is up |
| The protected test raises the IPsec counters | The selected traffic is traversing the security association |
| The out-of-scope test doesn’t raise those counters | It did not use that security association |
| A later screenshot shows zero counters | Check whether the security association changed or reset; that screenshot alone cannot prove the earlier result |

My earlier counters provided useful evidence, but a later capture showed zero. I could not prove why they reset. I’d capture the association and both counters immediately before and after each test next time.

**Takeaway:** Verify the traffic policy, not just tunnel status or a successful ping.
