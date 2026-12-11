# Identify IAM Breaches with CloudTrail and Athena

*Lab platform: Pwned Labs · Completed as part of the CyberShujaa training programme*

> Portfolio edition of my CyberShujaa report. The explanation, query order, and figure numbering are from my submission. The published screenshots retain their full frame; identifying values and challenge answers are masked.

## Introduction

Note: Identify IAM Breaches with CloudTrail and Athena" (CloudTrail/Athena log investigation, not NSG/ASG configuration).

In this lab I played the role of a defender investigating a possible account compromise for Huge Logistics, a client whose internal tracking-application credentials had been leaked in plaintext on Pastebin. The concern was not the tracking application itself, but whether the same leaked usernames and passwords had been reused to break into the client’s AWS Console. My task was to use two AWS- native  tools,  CloudTrail  and  Athena,  to  prove  whether  any  IAM  account  had  actually  been compromised, identify which account it was, and characterise the attacker’s traffic so the incident could be contained. I worked through this as a log-analysis exercise: CloudTrail supplied the raw evidence, and Athena let me query that evidence with SQL instead of reading through logs line by line.

## Step 1: Understanding the Scenario

Before touching any tooling, I grounded myself in the brief. Huge Logistics’ tracking-app login credentials had leaked on Pastebin as plaintext username/password pairs. Because people frequently reuse passwords across systems, the client was worried an attacker could use those same leaked credentials to sign in to their AWS Console directly, which would give far more damaging access than the tracking app alone. My task for this investigation was to use CloudTrail as the evidence source and Athena as the query engine to prove, with log data, whether any IAM account had actually been compromised.

![Figure 1 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-01.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-01.webp)

*Figure 1: Pwned Labs scenario brief describing the Pastebin credential leak and the investigation objective*

## Step 2: Logging in to the Lab AWS Account

I signed in to the lab’s pre-provisioned AWS account as the analyst user [lab-user], then set the Console region selector to US East (N. Virginia) — us-east-1 — before doing anything else, since Athena queries are scoped to a region and the CloudTrail table only exists in that region for this lab.

![Figure 2 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-02.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-02.webp)

*Figure 2: Successful console login as [lab-user], with the region confirmed as us-east-1 (N. Virginia)*

## Step 3: Confirming CloudTrail and Athena Were Ready

Rather than configuring CloudTrail and Athena from scratch, I confirmed the lab environment was already  pre-configured  correctly.  In  the  Athena  query  editor  I  located  the  table cloudtrail_logs and ran a quick SELECT * ... LIMIT 10 to confirm it was queryable and to see the schema, which includes fields such as eventversion, useridentity, eventtime and eventsource.

```sql
SELECT * FROM "default"."cloudtrail_logs"
limit 10;
```

![Figure 3 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-03.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-03.webp)

*Figure 3: Athena query editor confirming the CloudTrail table exists and returning its schema*

CloudTrail splits what it logs into two categories, and this distinction is the reason this investigation was possible without turning anything on first. Control plane (management) events are actions that configure or manage a resource, such as creating an S3 bucket or editing an IAM policy, and these are logged by default. Data plane (data) events are actions on the data stored inside a resource, such as reading an object from S3, and these are not logged unless specifically enabled. A console sign-in attempt (ConsoleLogin) is a control plane event under signin.amazonaws.com, so every login attempt in this lab, successful or not, was already being recorded with no extra setup required. This is exactly what made it possible to go straight to querying the evidence instead of first having to enable logging and wait for data to accumulate.

## Step 4: Counting Login Attempts on the Suspect Date

To confirm there was unusual login activity, I counted how many ConsoleLogin events occurred on the suspected date, 30 August 2023.

```sql
SELECT count(*) FROM cloudtrail_logs
WHERE eventname = 'ConsoleLogin' AND eventTime LIKE '%2023-08-30%'
```

![Figure 4 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-04.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-04.webp)

*Figure 4: Query result showing 1,745 ConsoleLogin attempts on 30 August 2023*

The query returned 1,745 login attempts in a single day. A count this high, on its own, is already a strong signal worth investigating further, even before knowing whether any of those attempts succeeded, because no legitimate single user generates that volume of sign-in attempts. That pattern is characteristic of an automated tool repeatedly trying credentials, i.e. a brute-force attempt, rather than normal human behaviour.

## Step 5: Identifying the Successful Login

A high volume of attempts is just noise until it is narrowed down to what actually succeeded. I filtered the same query to return only the login attempt(s) where the response indicated success.

```sql
SELECT * FROM cloudtrail_logs WHERE
eventname = 'ConsoleLogin' AND eventTime LIKE '%2023-08-30%' AND responseelements
LIKE '%Success%'
```

![Figure 5 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-05.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-05.webp)

*Figure 5: Query result isolating the successful login, showing the IAM username [lab-user]*

This query was the pivot point of the whole investigation. Out of 1,745 attempts, filtering on responseelements LIKE '%Success%' isolated the one login that actually got through, revealing the compromised IAM user as [lab-user]. Everything before this step was just volume; this is the step that turned a suspicious pattern into a confirmed compromise of a specific account.

## Step 6: Correlating Source IP and User Agent

To fingerprint the attacker’s tooling and confirm whether all the activity traced back to one source, I pulled the distinct source IP address and user agent pairs for ConsoleLogin events on 30 August 2023.

```sql
SELECT DISTINCT sourceipaddress, useragent FROM
cloudtrail_logs WHERE eventname =
'ConsoleLogin' AND eventTime LIKE '%2023-08-30%'
```

![Figure 6 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-06.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-06.webp)

*Figure 6: Distinct source IP / user-agent pairs, both from IP [source IP redacted]*

This query fetched only the distinct IP address and user-agent pairs. Both rows share the same source IP, [source IP redacted], but have two different user agents: Go-http-client/1.1 and a normal browser string (Mozilla/5.0 ... Chrome/[source IP redacted] Safari/537.36). All activity coming from one IP address is strong evidence of a single, coordinated brute-force campaign rather than coincidental separate attempts.

I then searched to confirm what the Go-http-client/1.1 user agent typically indicates.

![Figure 7 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-07.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-07.webp)

*Figure 7: Search result confirming Go-http-client/1.1 is a default Go-language HTTP client string, associated with*

automation and scripted tooling rather than a browser

A human signing in through a browser never produces a bare Go-http-client/1.1 string; browsers always send a detailed browser/OS user-agent like the second row above. A non-browser user agent on a console sign-in is a strong indicator of automated tooling. This specific pattern maps to a known AWS console brute-force tool, an automated login client, and the fact that every attempt, successful or not, shares the same source IP strengthens the brute-force conclusion over any possibility of coincidence.

## Step 7: Attempted Cross-Check via the IAM Console

To cross-check the Athena finding against IAM’s own records, I navigated to IAM → Users intending to check the last console sign-in timestamp for [lab-user]. This step returned an AccessDenied error instead.

![Figure 8 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-08.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-08.webp)

*Figure 8: AccessDenied error when attempting to list IAM users as [lab-user]*

This denial is expected and is itself a documented finding rather than a mistake on my part. The [lab-user] account was deliberately provisioned as a least-privilege analyst account: just enough permissions to run CloudTrail and Athena queries, without broader IAM read access such as iam:ListUsers or iam:GetUser. This mirrors real security operations centre practice, where a log analyst often cannot browse the IAM console directly and instead works entirely from logs, handing findings to whoever holds IAM administrative rights to act on them. It also demonstrates good security design applied even to the defender’s own tooling: least privilege was enforced on this analyst account too. In a real engagement this step would require either a separate IAM-read role or escalation to someone who holds that access. The Athena query results from Step 5 remain sufficient on their own to prove the compromise, since CloudTrail’s eventTime field already supplies an authoritative timestamp for the successful sign-in.

## Step 8: Broadening the Search Beyond 30 August

Since the flag was not found on the date already investigated, I broadened the search to see whether ConsoleLogin activity existed on other dates.

```sql
SELECT DISTINCT substr(eventTime, 1, 10) AS login_date, count(*) AS attempts FROM
cloudtrail_logs WHERE eventname =
'ConsoleLogin' GROUP BY substr(eventTime, 1, 10) ORDER BY login_date
```

![Figure 9 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-09.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-09.webp)

*Figure 9: Query result listing every date with ConsoleLogin activity and attempt counts — 30 August 2023 (1,745*

attempts) and 1 September 2023 (2 attempts)

This surfaced a second date, 1 September 2023, with 2 additional login attempts. Running this query instead of guessing a date meant the next step could target the log’s actual date range rather than relying on blind trial and error.

## Step 9: Pulling IP/User-Agent Pairs Across All Dates

I widened the Step 6 correlation query to the full dataset, removing the date filter, so that any user- agent value falling outside 30 August 2023 would also be captured.

```sql
SELECT DISTINCT eventTime, sourceipaddress, useragent FROM
cloudtrail_logs WHERE eventname =
'ConsoleLogin' ORDER BY eventTime
```

![Figure 10 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-10.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-10.webp)

*Figure 10: Full, unfiltered result set (504 distinct rows) across the complete date range of the log*

Removing the date filter trades a cleaner result for a complete one. With a dataset this small, scanning everything is cheap. On a production CloudTrail table, which can run into terabytes, I would instead partition by date rather than query unbounded, because Athena bills by the amount of data scanned (roughly $5 per terabyte); an unbounded query against a production-scale table could become expensive very quickly for no analytical benefit.

## Step 10: Isolating the Anomalous User-Agent Value

Scanning the useragent column of the widened result set, one value stood out: a 32-character hexadecimal string rather than a normal browser or tool string. This can also be confirmed directly in SQL with a regular-expression match.

```sql
SELECT eventTime, sourceipaddress, useragent FROM
cloudtrail_logs WHERE eventname =
'ConsoleLogin' AND regexp_like(useragent, '^[a-f0-9]{32}$')
```

![Figure 11 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-11.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-11.webp)

*Figure 11: Row matching the MD5-shaped user-agent value, [challenge value redacted]*

A 32-character hexadecimal string standing in for a user-agent field is suspicious on sight; it is not a value any real browser or automated tool would ever send as its own identifying string. It stands out as deliberately planted, which the regular-expression query confirmed systematically instead of relying on manual scanning alone. This value, [challenge value redacted], is itself the lab flag.

## Step 11: Attack Path Summary

The Pastebin credential leak created the risk of password reuse against the AWS Console. CloudTrail confirmed an unusually high volume of ConsoleLogin activity, 1,745 attempts on 30 August 2023, consistent with a brute-force attempt. Filtering for successful logins isolated exactly one successful sign-in among those attempts, by the IAM user [lab-user]. Correlating source IP and user agent showed every attempt, failed and successful, originated from the same IP address, [source IP redacted], and that the attacking traffic carried the Go-http-client/1.1 user agent, which is consistent with scripted activity but does not identify a specific tool or actor. Widening the query across the full date range then surfaced a second, separate anomalous entry on 1 September 2023 whose user-agent field was not a real client string at all but the lab flag itself, [challenge value redacted].

## Step 12: Defence and Remediation

1. CloudTrail coverage: ConsoleLogin is a control-plane event, so it was logged by default with

no special configuration. This is why the entire investigation was possible purely by querying existing logs; nothing had to be turned on first to catch this attack after the fact.

2. Multi-factor authentication: Even with valid leaked credentials, MFA would have stopped

this attack, because the attacker would also have needed a time-based one-time code or hardware token that was never leaked. Enforcing MFA on the AWS Console, especially for any account with elevated or sensitive access, removes password reuse as a viable attack path on its own.

3. Monitoring non-browser user agents: Flagging ConsoleLogin events with non-browser user

agents, such as Go-http-client, curl, or python-requests strings, is a cheap, high-value detection rule, because unusual user-agent strings can be useful leads when corroborated by other signals, but are not decisive on their own.

4. Containment steps: Once a compromised IAM user is confirmed, the response should be to

immediately disable the user’s console access and any active access keys, force a credential rotation, and review CloudTrail for every action that user performed after the successful sign- in to establish what, if anything, the attacker touched.

## Conclusion

This lab gave me practical, hands-on experience investigating a real-looking cloud security incident from log evidence alone, rather than from a description of what happened. I learned the practical difference between CloudTrail control-plane and data-plane events, and why that distinction decides what is captured automatically versus what has to be explicitly enabled. I also got comfortable querying raw cloud logs with SQL through Athena entirely from the Console, narrowing a huge, noisy dataset down to one meaningful finding step by step: first confirming volume, then isolating success, then correlating IP and user agent, then widening the search once the first date did not contain everything I needed. Encountering the AccessDenied error on the IAM side was a useful reminder that defenders often work under the same least-privilege restrictions as anyone else, and that a well-scoped analyst role should not need full IAM visibility to do its job. Most importantly, I saw first-hand how a simple credential leak on a public site like Pastebin can translate directly into a brute-force attempt against a cloud account, which is one of the most common real-world attack patterns against cloud environments. The fact that none of this required anything exotic, just default logging and a disciplined, step-by-step query approach, is exactly the kind of skill I want to keep building.

## Module Completion

The  lab  flag,  an  MD5  hash  recovered  from  the  anomalous  user-agent  field ([challenge value redacted]), was submitted on Pwned Labs and accepted, completing the challenge.

![Figure 12 from the CloudTrail and Athena lab](assets/images/cybershujaa/cloudtrail/figure-12.webp)

[Open full-size screenshot](assets/images/cybershujaa/cloudtrail/figure-12.webp)

*Figure 12: Pwned Labs confirmation that the flag was successfully accepted and the challenge completed*

> **Evidence note:** A user-agent string and shared source IP are corroborating signals, not proof of a person’s identity or of a specific tool. The simulated login data supports investigation; any real incident would require additional attribution and scope checks.
