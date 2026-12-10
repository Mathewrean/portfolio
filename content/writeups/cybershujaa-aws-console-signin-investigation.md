# Investigating Suspicious AWS Console Sign-ins with CloudTrail and Athena

In this CyberShujaa cloud security lab, I investigated whether credentials exposed from a fictional company’s tracking application had been reused to sign in to the AWS Console. I worked from CloudTrail records rather than trying the leaked credentials. The turning point was finding a successful sign-in among a much larger set of attempts.

This writeup adapts my lab report for public reading. Account identifiers, usernames, IP addresses, credentials, screenshots, and challenge answers are omitted. The queries use a placeholder Athena table name and assume the standard CloudTrail table schema.

## Start with the timeline, then look at outcomes

I used CloudTrail to establish what AWS recorded and Athena to group the events. Starting with the event source and type kept the first query focused on console sign-ins. Grouping by date and outcome showed where to look next.

```sql
WITH signins AS (
  SELECT
    from_iso8601_timestamp(eventtime) AS event_ts,
    json_extract_scalar(responseelements, '$.ConsoleLogin') AS outcome
  FROM cloudtrail_logs
  WHERE eventsource = 'signin.amazonaws.com'
    AND eventname = 'ConsoleLogin'
)
SELECT CAST(event_ts AT TIME ZONE 'UTC' AS DATE) AS day_utc,
       COALESCE(outcome, 'Unknown') AS result,
       COUNT(*) AS events
FROM signins
GROUP BY 1, 2
ORDER BY events DESC;
```

CloudTrail can show both unsuccessful and successful console sign-ins. A spike in failures is a lead; it does not prove an account was used. In this lab, filtering for success isolated a single successful event inside the noisy window. In a real investigation, I would define the time range explicitly, use partition filters if available, and account for duplicate delivery before quoting a count.

## Pivot from the successful event

I compared the principal, source address, and user agent from the successful event against the surrounding failures. A shared source and an unusual user agent supported the correlation, but neither identified a person. To determine scope, I would look for actions by the same principal after the sign-in, especially privilege or credential changes and access to sensitive resources.

```sql
SELECT eventtime, useridentity.arn AS principal_arn, useridentity.username,
       sourceipaddress, useragent, eventid
FROM cloudtrail_logs
WHERE eventsource = 'signin.amazonaws.com'
  AND eventname = 'ConsoleLogin'
  AND json_extract_scalar(responseelements, '$.ConsoleLogin') = 'Success'
ORDER BY eventtime;
```

The lab account could query logs but did not have permission to list IAM users. That was a useful boundary: I could document the event from the evidence I had and refer the IAM verification to the account owner, rather than broadening my own access. I also widened the search beyond the busiest day. A detection query that answers the first question is not necessarily the query that establishes the full timeline.

## What I’d do next as the defender

- Preserve the original CloudTrail data and record the table, query, time window, and event IDs used.
- Have the authorised IAM owner contain the affected identity, rotate exposed credentials, and review outstanding sessions and credentials.
- Review post-login activity alongside expected user behaviour. Treat unfamiliar user agents or locations as signals to investigate, not automatic attribution.
- Require MFA for console users, prefer federated access and short-lived credentials where possible, and alert on a success after repeated failures for the same principal or from a correlated source.

**Takeaway:** Failed attempts helped me find the window. The successful event justified escalation. What the principal did next would determine the incident’s actual scope.

### References

- [AWS CloudTrail: AWS Console sign-in events](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-aws-console-sign-in-events.html)
- [Amazon Athena: Query AWS CloudTrail logs](https://docs.aws.amazon.com/athena/latest/ug/cloudtrail-logs.html)
