# Reveal Hidden Risks with AWS Security Hub CSPM

*Lab platform: Pwned Labs · Completed as part of the CyberShujaa training programme*

*CyberShujaa · Cloud Monitoring and Incident Response · Week 11, Assignment 1*

This is my original lab walkthrough, adapted for the web. The published screenshots retain their full frame; account and resource identifiers are masked. Lab credentials, object retrieval steps and the challenge answer are not reproduced.

## Introduction

In this assignment I took on the role of a security analyst on my first day in the job, tasked with activating AWS Security Hub CSPM (Cloud Security Posture Management) and using it to identify risks across the organisation’s training environment. Security Hub brings together findings from services such as AWS Config, GuardDuty and Inspector, measures posture against standards, and surfaces individual control failures. My task was to review this dashboard through both the Console and the AWS CLI, identify a flagged S3 misconfiguration (control S3.2), and trace it to the cause.

## Step 1: Sign in and confirm the environment

I signed in with the assigned lab identity and confirmed the Console region was US East (N. Virginia), `us-east-1`. Security Hub findings and commands in this session were scoped to that region.

![Figure 1: Security Hub Summary page](assets/images/cybershujaa/security-hub/figure-01.webp)

[Open full-size screenshot](assets/images/cybershujaa/security-hub/figure-01.webp)

## Step 2: Review the dashboard

On the Summary page I reviewed the overall compliance posture: an overall AWS security score of 75%, with the AWS Foundational Security Best Practices standard scoring separately at 79%. The dashboard surfaces which resources carry the most findings and tracks findings by severity over time.

![Figure 2: Findings over time and resource categories](assets/images/cybershujaa/security-hub/figure-02.webp)

[Open full-size screenshot](assets/images/cybershujaa/security-hub/figure-02.webp)

### Controls and security standards

The Controls page showed 269 failed checks out of 795 in the view I captured. The breakdown was 15 critical, 27 high, 124 medium and 103 low. My lab run showed different numbers from the exercise’s reference screenshots. The security score and the count of individual failed checks are different metrics.

![Figure 3: Control totals and severity breakdown](assets/images/cybershujaa/security-hub/figure-03.webp)

[Open full-size screenshot](assets/images/cybershujaa/security-hub/figure-03.webp)

The Security standards page showed AWS Foundational Security Best Practices v1.0.0 enabled at 79%, while AI Security Best Practices v1.0.0 was available but not yet enabled.

![Figure 4: Enabled and available standards](assets/images/cybershujaa/security-hub/figure-04.webp)

[Open full-size screenshot](assets/images/cybershujaa/security-hub/figure-04.webp)

### Insights and findings

Insights are saved, pre-built searches across the findings data. The “Resources with the most findings” insight grouped by Resource ID; in my run, two IAM access keys and an S3 bucket carried a disproportionate share of findings.

![Figure 5: Severity breakdown from the resources insight](assets/images/cybershujaa/security-hub/figure-05.webp)

[Open full-size screenshot](assets/images/cybershujaa/security-hub/figure-05.webp)

Sorting by critical severity surfaced EC2 security groups allowing unrestricted access to high-risk ports and account-level findings such as an active root-user access key. Opening EC2.19 showed the rule logic, its classification and its workflow status.

![Figure 6: Findings sorted by severity](assets/images/cybershujaa/security-hub/figure-06.webp)

[Open full-size screenshot](assets/images/cybershujaa/security-hub/figure-06.webp)

![Figure 7: EC2.19 control details](assets/images/cybershujaa/security-hub/figure-07.webp)

[Open full-size screenshot](assets/images/cybershujaa/security-hub/figure-07.webp)

## Steps 3 and 4: Confirm the CLI identity and query findings

I used the assigned lab profile and confirmed the CLI identity before querying findings. I filtered for critical severity and selected the ID, title and affected resource from each result.

```bash
aws sts get-caller-identity
aws securityhub get-findings --region us-east-1 \
  --filters '{"SeverityLabel":[{"Value":"CRITICAL","Comparison":"EQUALS"}]}' \
  --query 'Findings[].[Id,Title,Resources[0].Id]'
```

That query exposed the critical-severity picture in one place: the S3.2 finding I needed to investigate, an RDS.2 finding indicating a database marked publicly accessible, and two GuardDuty potential credential-compromise findings. I cross-checked the RDS.2 finding against the Console, then grouped medium, high and critical findings by resource to decide what warranted attention first. A public-access configuration finding is not proof that I could connect to the database from the internet.

## Step 5: Investigate S3.2

S3.2 checks whether a general-purpose S3 bucket allows public read access. The finding showed the affected resource type was an S3 bucket and matched the bucket flagged in the earlier critical findings list. Treat the finding ID, severity, resource and description as separate pieces of evidence, not interchangeable labels.

## Step 6: Inspect the bucket’s public-access configuration

I attempted to check Block Public Access, the computed policy status and the bucket policy itself. The assigned analyst identity wasn’t permitted to read these settings, but it could read the ACL. The ACL showed the owner’s full control plus grants to the AllUsers and AuthenticatedUsers groups. Those grants are broader than an organisation’s own users: AllUsers means anyone, and AuthenticatedUsers is not limited to principals in the organisation’s AWS account.

That was enough to identify the ACL misconfiguration. It did not mean I had visibility into every control that could affect access. A production review should have an authorised owner verify the effective permissions, remove unintended grants, check Block Public Access, and rerun the finding. The exercise’s object-access validation and challenge proof are omitted here.

## Conclusion

I learned to read a Security Hub finding by tying its severity and control ID to the affected resource and the evidence. The Console is useful for orientation; the CLI makes the same questions repeatable. This exercise also showed why an S3 audit should distinguish ACLs, bucket policies and public-access blocks, and why an analyst can reach a useful diagnosis without being granted access to the underlying data.
