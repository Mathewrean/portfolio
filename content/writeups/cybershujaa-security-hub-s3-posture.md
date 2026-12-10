# From Security Hub Finding to S3 Exposure

In this CyberShujaa lab I used Security Hub CSPM to triage cloud posture findings. The console helped me get oriented; the finding details helped me move from a failed control to the resource it referred to. This public version does not include the lab account, affected bucket, screenshots, or challenge answers.

## Read the finding before drawing conclusions

I recorded the control identifier, current compliance state, severity, resource type and identifier, and Region. Those details let me distinguish the S3 findings from unrelated controls and determine what evidence I needed.

| Triage question | Evidence to look for |
| --- | --- |
| What failed? | The Security Hub compliance result and explanation |
| What was affected? | Resource type, identifier, account, and Region |
| How might access have been granted? | ACLs and policies, interpreted alongside Block Public Access and other account controls |
| How do I close it? | Resource-owner confirmation, an effective-access check, and a fresh compliance result |

## Work within the permissions you have

My analyst role could read the bucket ACL but couldn’t inspect the bucket policy or Block Public Access settings directly. The ACL showed a public grant, which was evidence of one potential route to exposure. It was not a complete account of effective access: other controls can override that grant, and the absence of read permissions is not proof those controls are absent.

In production, I would hand the evidence to the bucket owner, have them validate effective access from their authorised role, remove unintended grants, restore the appropriate block settings, and recheck both the access result and the Security Hub finding. I would record who made the change and when.

**Takeaway:** A finding tells me where to look. The access configuration and a follow-up validation tell me whether the risk is real and whether it has been fixed.

[AWS: Security Hub CSPM controls for Amazon S3](https://docs.aws.amazon.com/securityhub/latest/userguide/s3-controls.html) · [AWS: Block Public Access](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html)
